import { N_, t as tr } from '../../shared/i18n/core';
import { parseInvoiceCsv } from './control';
import { fmtMoney } from '../../shared/units/units';
// Factures transporteurs : lignes, contrôles et collage simplifié. Pur (sans base ni React) : testé dans invoice.test.ts.

export type LineKind = 'transport' | 'fuel' | 'waiting' | 'tailgate' | 'appointment' | 'redelivery' | 'toll' | 'other';
export const LINE_KINDS: { value: LineKind; label: string; extra: boolean }[] = [
  { value: 'transport', label: N_('Transport'), extra: false },
  { value: 'fuel', label: N_('Gazole'), extra: false },
  { value: 'waiting', label: N_('Attente'), extra: true },
  { value: 'tailgate', label: N_('Hayon'), extra: true },
  { value: 'appointment', label: N_('Prise de rendez-vous'), extra: true },
  { value: 'redelivery', label: N_('2e présentation'), extra: true },
  { value: 'toll', label: N_('Péage'), extra: true },
  { value: 'other', label: N_('Autre'), extra: true },
];
export const isExtra = (k: LineKind) => LINE_KINDS.find((x) => x.value === k)?.extra ?? true;
export type InvoiceStatus = 'to_check' | 'approved' | 'disputed';

export interface InvLine { kind: LineKind; shipment_id: string | null; shipment_code?: string | null; label?: string | null; qty?: number | null; amount: number | null }
export interface InvShipment { id: string; code: string; external_id?: string | null; carrier_cost?: number | string | null; summary?: { ldm?: number | null } | null; carrier_quote?: { basis?: string } | null }

const num = (v: unknown): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface ShipmentCheck {
  shipment_id: string; code: string;
  billed: number; extras: number; qty: number | null; theoretical: number | null;
  gap: number | null; gapPct: number | null; flag: 'ok' | 'over' | 'under' | 'no_quote'; ldm: number | null; qtyOver: boolean;
  /** Autres factures où ce chargement apparaît déjà (transport). */
  duplicates: string[];
}
export interface Alert { level: 'error' | 'warn' | 'info'; text: string }

/**
 * Contrôle d'une facture :
 *  - par chargement : transport + gazole facturés face au coût théorique (tolérance), quantité facturée face aux MPL réalisés ;
 *  - doublons (chargement déjà sur une autre facture, ou deux fois sur celle-ci) ;
 *  - total des lignes face au total annoncé ; frais annexes à justifier ; chargements de la période non facturés.
 */
export function checkInvoice(opts: {
  lines: InvLine[]; shipments: Record<string, InvShipment>; totalHt: number | null; tolerancePct?: number;
  elsewhere?: Record<string, string[]>; uninvoiced?: { code: string }[];
}): { rows: ShipmentCheck[]; alerts: Alert[]; total: number; extras: number; theoretical: number; gap: number } {
  const { lines, shipments, totalHt, tolerancePct = 3, elsewhere = {}, uninvoiced = [] } = opts;
  const by = new Map<string, InvLine[]>();
  for (const l of lines) if (l.shipment_id) by.set(l.shipment_id, [...(by.get(l.shipment_id) ?? []), l]);
  const rows: ShipmentCheck[] = [...by.entries()].map(([id, ls]) => {
    const s = shipments[id];
    const billed = r2(ls.filter((l) => !isExtra(l.kind)).reduce((t, l) => t + (num(l.amount) ?? 0), 0));
    const extras = r2(ls.filter((l) => isExtra(l.kind)).reduce((t, l) => t + (num(l.amount) ?? 0), 0));
    const qtys = ls.filter((l) => l.kind === 'transport').map((l) => num(l.qty)).filter((q): q is number => q != null);
    const qty = qtys.length ? r2(qtys.reduce((a, b) => a + b, 0)) : null;
    const theoretical = num(s?.carrier_cost);
    const gap = theoretical != null ? r2(billed - theoretical) : null;
    const gapPct = gap != null && theoretical ? (gap / theoretical) * 100 : null;
    const ldm = num(s?.summary?.ldm);
    return {
      shipment_id: id, code: s?.code ?? ls[0].shipment_code ?? '—', billed, extras, qty, theoretical, gap, gapPct, ldm,
      flag: theoretical == null ? 'no_quote' : gapPct != null && gapPct > tolerancePct ? 'over' : gapPct != null && gapPct < -tolerancePct ? 'under' : 'ok',
      qtyOver: qty != null && ldm != null && s?.carrier_quote?.basis === 'ldm' && qty > ldm * 1.02 + 0.05,
      duplicates: elsewhere[id] ?? [],
    };
  });
  const total = r2(lines.reduce((t, l) => t + (num(l.amount) ?? 0), 0));
  const extras = r2(lines.filter((l) => isExtra(l.kind)).reduce((t, l) => t + (num(l.amount) ?? 0), 0));
  const theoretical = r2(rows.reduce((t, r) => t + (r.theoretical ?? 0), 0));
  const gap = r2(rows.reduce((t, r) => t + (r.gap ?? 0), 0));
  const alerts: Alert[] = [];
  const dupIn = rows.filter((r) => r.duplicates.length);
  for (const r of dupIn) alerts.push({ level: 'error', text: tr('{c} déjà facturé sur la facture {f}.', { c: r.code, f: r.duplicates.join(', ') }) });
  const twice = [...by.entries()].filter(([, ls]) => ls.filter((l) => l.kind === 'transport').length > 1).map(([id]) => shipments[id]?.code ?? id);
  if (twice.length) alerts.push({ level: 'error', text: tr('Transport facturé deux fois sur cette facture : {c}.', { c: twice.join(', ') }) });
  if (totalHt != null && Math.abs(totalHt - total) > 0.01) alerts.push({ level: 'error', text: tr('Total des lignes {a} ≠ total annoncé {b} (écart {d}).', { a: money(total), b: money(totalHt), d: money(r2(totalHt - total)) }) });
  const over = rows.filter((r) => r.flag === 'over');
  if (over.length) alerts.push({ level: 'warn', text: tr('{n} transport(s) au-dessus de la grille (> {t} %) : {c}.', { n: over.length, t: tolerancePct, c: over.map((r) => r.code).join(', ') }) });
  const qOver = rows.filter((r) => r.qtyOver);
  if (qOver.length) alerts.push({ level: 'warn', text: tr('Mètres plancher facturés supérieurs aux mètres réalisés : {c}.', { c: qOver.map((r) => r.code).join(', ') }) });
  if (extras > 0) alerts.push({ level: 'warn', text: tr('{v} de frais annexes à justifier (attente, hayon, rendez-vous…).', { v: money(extras) }) });
  const noQuote = rows.filter((r) => r.flag === 'no_quote');
  if (noQuote.length) alerts.push({ level: 'info', text: tr('Sans coût théorique (plan non calculé ou pas de grille) : {c}.', { c: noQuote.map((r) => r.code).join(', ') }) });
  if (uninvoiced.length) alerts.push({ level: 'info', text: tr('{n} chargement(s) de la période pas encore facturé(s) : {c}.', { n: uninvoiced.length, c: uninvoiced.slice(0, 8).map((s) => s.code).join(', ') + (uninvoiced.length > 8 ? '…' : '') }) });
  if (!alerts.some((a) => a.level !== 'info') && lines.length) alerts.unshift({ level: 'info', text: tr('Aucun écart : facture conforme à la grille.') });
  return { rows, alerts, total, extras, theoretical, gap };
}
const money = (v: number) => fmtMoney(v, { min: 2 });

/**
 * Collage simplifié : une ligne par transport, « référence ; montant [; quantité] » (tabulation, ; ou espace).
 * Avec un en-tête reconnu (Référence, Montant, MPL…), on passe par l'import complet.
 */
export function parseQuickLines(text: string): { lines: { ref: string; amount: number; qty: number | null; line: number }[]; errors: string[] } {
  const raw = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!raw.length) return { lines: [], errors: [] };
  if (/(montant|amount|total)/i.test(raw[0]) && /(r[ée]f|code|chargement|load|exp[ée]dition)/i.test(raw[0])) {
    const r = parseInvoiceCsv(text);
    return { lines: r.lines.map((l) => ({ ref: l.ref, amount: l.amount, qty: l.qty, line: l.line })), errors: r.errors };
  }
  const toNum = (s: string) => { const t = s.replace(/[€\s ]/g, ''); const v = t.includes(',') && !t.includes('.') ? t.replace(',', '.') : t.replace(/,(?=\d{3}\b)/g, ''); const x = Number(v); return v && Number.isFinite(x) ? x : null; };
  const lines: { ref: string; amount: number; qty: number | null; line: number }[] = []; const errors: string[] = [];
  raw.forEach((l, i) => {
    const cells = l.split(/\t|;|\s{2,}|\s(?=[\d-])/).map((c) => c.trim()).filter(Boolean);
    const ref = cells[0] ?? '';
    const nums = cells.slice(1).map(toNum);
    const amount = nums[0];
    if (!ref || amount == null) { errors.push(tr('Ligne {n} illisible : {v}', { n: i + 1, v: l.slice(0, 60) })); return; }
    lines.push({ ref, amount, qty: nums[1] ?? null, line: i + 1 });
  });
  return { lines, errors };
}

export const STATUS: Record<InvoiceStatus, { label: string; cls: string }> = {
  to_check: { label: N_('À contrôler'), cls: 'bg-slate-100 text-slate-700' },
  approved: { label: N_('Bon à payer'), cls: 'bg-emerald-50 text-emerald-700' },
  disputed: { label: N_('En litige'), cls: 'bg-red-50 text-red-700' },
};
