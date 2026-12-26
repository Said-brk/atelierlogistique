// Expédition d'un chargement : liste de colisage et avis d'expédition (DESADV).
// Pur (sans React ni Supabase), testé seul.
//
//  • Palettes : celles des palettisations reliées au chargement (et aux chargements regroupés dedans),
//    avec leur SSCC (étiquettes imprimées), leur contenu par article et par lot, leur poids brut.
//  • Colis hors palettisation : lignes du chargement saisies directement (sans SSCC).
//  • Seulement ce qui est chargé dans le plan (loaded) : une palette retirée du camion n'est ni dans la liste ni dans
//    le DESADV ; elle est nommée dans les alertes.
//  • Un groupe par destination : une liste de colisage et un message DESADV par lieu de livraison.
//
// DESADV : EANCOM D96A (EAN005), structure palette → article (CPS / PAC / GIN+BJ / LIN / QTY+12),
// lot (GIN+BX) et date (DTM+361 DDM, DTM+36 DLC). Fichier .edi à transmettre par votre plateforme EDI.

import type { SsccRefs, Destination, Site, Article } from './workspace';
import { findArticle, findDestination, type PlanPallet } from './pallets';
import { baseRowId, lotsOfContent, type LotRow } from '../palettisation/lots';
import { toGtin14 } from './gs1';
import type { Loaded } from '../optimiseur-chargement/loaded';

export interface DispatchShipment {
  code: string; label?: string | null; external_id?: string | null; departure_at?: string | null;
  carrier?: string | null; vehicle?: string | null;
  rows?: (LotRow & { origin?: string; unitIds?: string[]; destination?: string; weight?: number | string; length?: number | string })[];
}
export interface DispatchPalletization {
  id: string; code: string; label?: string | null; external_id?: string | null;
  rows: LotRow[]; pallets: PlanPallet[];
  specs?: { id: string; label: string }[];   // supports du calcul : libellé imprimé (EUR / EPAL 120×80)
}
export interface DispatchLabel { palletization_id: string | null; pallet_ref: string; sscc: string; status: string; gross_weight?: number | null }

export interface DispatchLine {
  reference: string; articleCode: string; gtin: string; description: string;
  qty: number; batch: string; bestBefore: string; dateKind: '' | '15' | '17';
}
export interface DispatchPallet {
  ref: string; pzCode: string; order: string; sscc: string; support: string; grossKg: number; lines: DispatchLine[];
}
export interface DispatchGroup {
  key: string; name: string; dest: Destination | null; orders: string[];
  pallets: DispatchPallet[]; loose: DispatchLine[];
  totals: { pallets: number; units: number; grossKg: number };
}
export interface Dispatch {
  shipment: DispatchShipment; site: Site | null; groups: DispatchGroup[];
  totals: { pallets: number; units: number; grossKg: number };
  /** Palettes dont on n'est pas sûr (ligne répartie entre plusieurs camions, chargée en partie) : à vérifier avant le DESADV. */
  unsure: boolean;
  // codes : noPlan, leftOut:<pz>:<palettes>, leftOutLoose:<n>, unsure:<pz>:<chargées>:<total>, unlabeled:<pz>,
  //         lotsUnknown:<ref>, noGln:<dest>, noSiteGln
  warnings: string[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const uniq = <T,>(v: T[]) => [...new Set(v)];

function lineOf(reference: string, article: Article | null, qty: number, lot?: { batch: string; bestBefore: string; dateKind: '' | '15' | '17' }): DispatchLine {
  return {
    reference, articleCode: article?.code ?? '', gtin: article?.gtin ? toGtin14(article.gtin) ?? '' : '', description: article?.label ?? reference,
    qty, batch: lot?.batch ?? '', bestBefore: lot?.bestBefore ?? '', dateKind: lot?.dateKind || (lot?.bestBefore ? article?.dateKind || '15' : ''),
  };
}

/** Lignes d'une palette : par article et par lot (quantités exactes quand le lot est connu). */
function palletLines(p: PlanPallet, pz: DispatchPalletization, refs: SsccRefs, warnings: string[]): DispatchLine[] {
  const rowOf = new Map(pz.rows.map((r) => [r.id, r]));
  const out: DispatchLine[] = [];
  for (const c of p.contents) {
    const row = rowOf.get(baseRowId(c.definitionId)) ?? null;
    const reference = row?.reference ?? c.reference;
    const article = findArticle(refs, reference);
    const lots = lotsOfContent(c.definitionId, row);
    if (lots.length === 1) out.push(lineOf(reference, article, c.quantity, lots[0]));
    else if (lots.length > 1 && lots.reduce((s, l) => s + l.qty, 0) === c.quantity) lots.forEach((l) => out.push(lineOf(reference, article, l.qty, l)));
    else {
      // Plusieurs lots sur la ligne, répartition sur la palette inconnue (règle « palettes complètes par lot » décochée).
      if (lots.length > 1) warnings.push(`lotsUnknown:${reference}`);
      out.push(lineOf(reference, article, c.quantity));
    }
  }
  return out;
}

/** Palettes d'une palettisation présentes dans le chargement ; unsure : le nombre est juste, le choix est supposé. */
function loadedPallets(pz: DispatchPalletization, rows: NonNullable<DispatchShipment['rows']>, loaded: Loaded): { pallets: PlanPallet[]; unsure: boolean } {
  const mine = rows.filter((r) => r.origin === pz.code);
  const on = new Set<string>();
  let unnamed = 0, unsure = false; // unnamed : unités chargées dont la ligne ne nomme pas les palettes
  for (const r of mine) {
    const { qty, units } = loaded.of(r.id);
    if (!r.unitIds?.length) { unnamed += qty; continue; }
    if (!units) unsure = true;
    (units ? units.map((k) => r.unitIds![k]) : r.unitIds.slice(0, qty)).forEach((id) => id && on.add(id));
  }
  if (unnamed) {
    const named = new Set(mine.flatMap((r) => r.unitIds ?? []));
    const rest = pz.pallets.filter((p) => !named.has(p.id));
    if (unnamed < rest.length) unsure = true;
    rest.slice(0, unnamed).forEach((p) => on.add(p.id));
  }
  return { pallets: pz.pallets.filter((p) => on.has(p.id)), unsure };
}

/** Liste de colisage du chargement, groupée par destination. loaded : ce qui est chargé (loadingOf) ; absent = tout. */
export function buildDispatch(o: { shipment: DispatchShipment; palletizations: DispatchPalletization[]; labels: DispatchLabel[]; refs: SsccRefs; site: Site | null; loaded?: Loaded }): Dispatch {
  const { loaded } = o;
  const warnings: string[] = loaded && !loaded.planned ? ['noPlan'] : [];
  let unsure = false;
  const groups = new Map<string, DispatchGroup>();
  const groupOf = (raw: string) => {
    const dest = findDestination(o.refs, raw);
    const key = dest ? `ref:${dest.code}` : `txt:${raw.trim().toLowerCase()}`;
    let g = groups.get(key);
    if (!g) {
      g = { key, name: dest?.label ?? (raw.trim() || '—'), dest, orders: [], pallets: [], loose: [], totals: { pallets: 0, units: 0, grossKg: 0 } };
      groups.set(key, g);
    }
    return g;
  };
  const sscc = new Map(o.labels.filter((l) => l.status === 'active').map((l) => [`${l.palletization_id}|${l.pallet_ref}`, l]));

  for (const pz of o.palletizations) {
    let unlabeled = 0;
    const on = loaded ? loadedPallets(pz, o.shipment.rows ?? [], loaded) : { pallets: pz.pallets, unsure: false };
    if (on.unsure) { unsure = true; warnings.push(`unsure:${pz.code}:${on.pallets.length}:${pz.pallets.length}`); }
    else if (on.pallets.length < pz.pallets.length) warnings.push(`leftOut:${pz.code}:${pz.pallets.filter((p) => !on.pallets.includes(p)).map((p) => p.id).join(', ')}`);
    for (const p of on.pallets) {
      const lab = sscc.get(`${pz.id}|${p.id}`);
      if (!lab) unlabeled++;
      const g = groupOf(p.destination ?? '');
      const order = pz.external_id ?? '';
      if (order && !g.orders.includes(order)) g.orders.push(order);
      g.pallets.push({ ref: p.id, pzCode: pz.code, order, sscc: lab?.sscc ?? '', support: pz.specs?.find((x) => x.id === p.specId)?.label ?? p.specId, grossKg: round1(Number(lab?.gross_weight ?? p.totalWeight) || 0), lines: palletLines(p, pz, o.refs, warnings) });
    }
    if (unlabeled) warnings.push(`unlabeled:${pz.code}`);
  }

  // Colis saisis directement dans le chargement (lignes qui ne viennent pas d'une palettisation).
  let looseOut = 0;
  for (const r of o.shipment.rows ?? []) {
    if (r.origin || !(r.reference || Number(r.length))) continue;
    const entered = Math.max(0, Math.floor(Number(r.quantity) || 0));
    const qty = loaded ? loaded.of(r.id).qty : entered;
    looseOut += Math.max(0, entered - qty);
    if (!qty) continue;
    const g = groupOf(r.destination ?? '');
    const article = findArticle(o.refs, r.reference);
    const lots = lotsOfContent(r.id, r);
    if (lots.length && lots.reduce((s, l) => s + l.qty, 0) === qty) lots.forEach((l) => g.loose.push(lineOf(r.reference, article, l.qty, l)));
    else {
      if (lots.length > 1) warnings.push(`lotsUnknown:${r.reference}`);
      g.loose.push(lineOf(r.reference, article, qty, lots.length === 1 ? lots[0] : undefined));
    }
    g.totals.grossKg += (Number(r.weight) || 0) * qty;
  }

  if (looseOut) warnings.push(`leftOutLoose:${looseOut}`);

  const list = [...groups.values()];
  for (const g of list) {
    g.totals.pallets = g.pallets.length;
    g.totals.units = g.pallets.reduce((s, p) => s + p.lines.reduce((t, l) => t + l.qty, 0), 0) + g.loose.reduce((s, l) => s + l.qty, 0);
    g.totals.grossKg = round1(g.totals.grossKg + g.pallets.reduce((s, p) => s + p.grossKg, 0));
    if (!g.dest?.gln) warnings.push(`noGln:${g.name}`);
  }
  if (!o.site?.gln) warnings.push('noSiteGln');
  const totals = {
    pallets: list.reduce((s, g) => s + g.totals.pallets, 0),
    units: list.reduce((s, g) => s + g.totals.units, 0),
    grossKg: round1(list.reduce((s, g) => s + g.totals.grossKg, 0)),
  };
  return { shipment: o.shipment, site: o.site, groups: list, totals, unsure, warnings: uniq(warnings) };
}

// ---------------------------------------------------------------- Export tableur (CSV)
const CSV_HEAD = {
  fr: ['Chargement', 'Date de départ', 'Destination', 'GLN livraison', 'N° de commande', 'SSCC', 'Palette', 'Palettisation', 'Support', 'Poids brut palette (kg)', 'Code article', 'GTIN', 'Désignation', 'Quantité (colis)', 'N° de lot', 'Type de date', 'Date'],
  en: ['Load', 'Departure date', 'Destination', 'Ship-to GLN', 'PO number', 'SSCC', 'Pallet', 'Palletization', 'Support', 'Pallet gross weight (kg)', 'Item code', 'GTIN', 'Description', 'Quantity (cases)', 'Batch / lot', 'Date type', 'Date'],
};

/** Une ligne par palette × article × lot (colis hors palette : SSCC vide). Séparateur « ; » en français. */
export function dispatchCsv(d: Dispatch, lang: 'fr' | 'en' = 'fr'): string {
  const sep = lang === 'fr' ? ';' : ',';
  const q = (v: unknown) => { const s = v == null ? '' : String(v); return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const num = (n: number) => (lang === 'fr' ? String(n).replace('.', ',') : String(n));
  const kind = (k: string) => (k === '17' ? (lang === 'fr' ? 'DLC' : 'Use by') : k === '15' ? (lang === 'fr' ? 'DDM' : 'Best before') : '');
  const day = (d.shipment.departure_at ?? '').slice(0, 10);
  const lines = [CSV_HEAD[lang].map(q).join(sep)];
  for (const g of d.groups) {
    const base = [d.shipment.code, day, g.name, g.dest?.gln ?? ''];
    for (const p of g.pallets) for (const l of p.lines) {
      lines.push([...base, p.order, p.sscc, p.ref, p.pzCode, p.support, num(p.grossKg), l.articleCode, l.gtin, l.description, l.qty, l.batch, kind(l.dateKind), l.bestBefore].map(q).join(sep));
    }
    for (const l of g.loose) lines.push([...base, g.orders.join(' '), '', '', '', '', '', l.articleCode, l.gtin, l.description, l.qty, l.batch, kind(l.dateKind), l.bestBefore].map(q).join(sep));
  }
  return `﻿${lines.join('\r\n')}`;
}

// ---------------------------------------------------------------- DESADV EANCOM D96A
/** Texte limité au jeu UNOC (Latin-1) : accents français conservés, autres caractères décomposés ou remplacés. */
export function toLatin1(s: string): string {
  return String(s ?? '').replace(/[œŒ€’‘“”–—…]/g, (c) => ({ œ: 'oe', Œ: 'OE', '€': 'EUR', '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...' } as Record<string, string>)[c])
    .replace(/[^\x00-\xff]/g, (c) => c.normalize('NFD').replace(/[^\x00-\xff]/g, '') || '?');
}
/** Caractères spéciaux EDIFACT échappés par « ? ». */
const esc = (s: string) => toLatin1(s).replace(/[?:+']/g, (c) => `?${c}`).replace(/[\r\n]+/g, ' ').trim();

/** Fichier .edi en octets Latin-1 (UNOC), comme l'attendent les plateformes EDI. */
export function latin1Bytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = Math.min(255, s.charCodeAt(i));
  return out;
}
const ccyymmdd = (iso: string) => iso.replace(/-/g, '').slice(0, 8);

export interface DesadvOptions {
  now?: Date;               // date du document (tests : fixe)
  interchangeRef?: string;  // n° d'échange UNB (14 caractères max)
}

/** Destinataire du message EDI d'une destination : adresse EDI, sinon commandeur, sinon lieu de livraison. */
export const ediReceiver = (dest: Destination) => dest.ediGln || dest.buyerGln || dest.gln;

export interface DesadvFile { receiver: string; names: string[]; edi: string }

/**
 * Fichiers DESADV : un échange (UNB … UNZ) par destinataire EDI, un message (UNH … UNT) par lieu de livraison.
 * Destinations sans GLN, ou expéditeur sans GLN : rien n'est produit pour elles (voir warnings de la liste).
 */
export function desadvEdifact(d: Dispatch, o: DesadvOptions = {}): { files: DesadvFile[]; skipped: string[] } {
  const now = o.now ?? new Date();
  const iso = now.toISOString();
  const stamp = `${iso.slice(2, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}:${iso.slice(11, 13)}${iso.slice(14, 16)}`;
  const sender = d.site?.gln ?? '';
  const ok = d.groups.filter((g) => sender && g.dest?.gln && (g.pallets.length || g.loose.length));
  const skipped = d.groups.filter((g) => !ok.includes(g)).map((g) => g.name);
  const departure = d.shipment.departure_at ? ccyymmdd(d.shipment.departure_at) : ccyymmdd(iso);
  const byReceiver = new Map<string, DispatchGroup[]>();
  for (const g of ok) byReceiver.set(ediReceiver(g.dest!), [...(byReceiver.get(ediReceiver(g.dest!)) ?? []), g]);

  let docIndex = 0;
  const files = [...byReceiver.entries()].map(([receiver, groups], fi) => {
    const ref = (o.interchangeRef ?? `${d.shipment.code.replace(/\W/g, '')}${iso.slice(11, 13)}${iso.slice(14, 16)}`).slice(0, 12) + (byReceiver.size > 1 ? String(fi + 1).padStart(2, '0') : '');
    const out: string[] = ["UNA:+.? '", `UNB+UNOC:3+${sender}:14+${receiver}:14+${stamp}+${esc(ref)}'`];
    groups.forEach((g, gi) => {
      const seg: string[] = [];
      docIndex++;
      const docNo = `${d.shipment.code}-${docIndex}`;
      seg.push(`UNH+${gi + 1}+DESADV:D:96A:UN:EAN005'`);
      seg.push(`BGM+351+${esc(docNo)}+9'`);
      seg.push(`DTM+137:${iso.slice(0, 10).replace(/-/g, '')}${iso.slice(11, 13)}${iso.slice(14, 16)}:203'`);
      seg.push(`DTM+11:${departure}:102'`);
      for (const order of g.orders) seg.push(`RFF+ON:${esc(order)}'`);
      if (d.shipment.external_id) seg.push(`RFF+CU:${esc(d.shipment.external_id)}'`);
      seg.push(`NAD+BY+${g.dest!.buyerGln || g.dest!.gln}::9'`);
      seg.push(`NAD+SU+${sender}::9'`);
      seg.push(`NAD+DP+${g.dest!.gln}::9'`);
      if (d.shipment.carrier) seg.push(`NAD+CA+++${esc(d.shipment.carrier).slice(0, 35)}'`);
      seg.push(`TDT+20++30'`);
      // Niveau 1 : l'expédition (nombre de palettes) ; puis un niveau par palette (SSCC), articles dessous.
      let cps = 1;
      let lin = 0;
      seg.push(`CPS+${cps}'`);
      if (g.pallets.length) seg.push(`PAC+${g.pallets.length}++201'`);
      const item = (l: DispatchLine) => {
        lin++;
        seg.push(l.gtin ? `LIN+${lin}++${l.gtin}:SRV'` : `LIN+${lin}'`);
        if (l.articleCode) seg.push(`PIA+1+${esc(l.articleCode)}:SA'`);
        seg.push(`IMD+F++:::${esc(l.description).slice(0, 35)}'`);
        seg.push(`QTY+12:${l.qty}'`);
        if (l.batch || l.bestBefore) {
          seg.push(`PCI+36E'`);
          if (l.bestBefore) seg.push(`DTM+${l.dateKind === '17' ? '36' : '361'}:${ccyymmdd(l.bestBefore)}:102'`);
          if (l.batch) seg.push(`GIN+BX+${esc(l.batch)}'`);
        }
      };
      for (const p of g.pallets) {
        cps++;
        seg.push(`CPS+${cps}+1'`);
        seg.push(`PAC+1++201'`);
        if (p.grossKg) seg.push(`MEA+PD+AAB+KGM:${p.grossKg}'`);
        if (p.sscc) { seg.push(`PCI+33E'`); seg.push(`GIN+BJ+${p.sscc}'`); }
        p.lines.forEach(item);
      }
      if (g.loose.length) { cps++; seg.push(`CPS+${cps}+1'`); g.loose.forEach(item); }
      seg.push(`CNT+2:${lin}'`);
      seg.push(`UNT+${seg.length + 1}+${gi + 1}'`);
      out.push(...seg);
    });
    out.push(`UNZ+${groups.length}+${esc(ref)}'`);
    return { receiver, names: groups.map((g) => g.name), edi: `${out.join('\n')}\n` };
  });
  return { files, skipped };
}
