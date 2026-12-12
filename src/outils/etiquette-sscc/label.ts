// Modèle d'étiquette palette : données saisies → étiquettes (une par palette), et export ZPL.
import { AI, Element, checkElement, makeSscc, toGtin14, weightValue, yymmdd, splitBarcodes, maxSymbolChars, hriText, encodeText, formatSscc, validKey, isDigits } from './gs1';

export type Mode = 'gs1' | 'existing' | 'internal';
export type Format = 'A6' | 'A5';
export const FORMATS: Record<Format, { w: number; h: number }> = { A6: { w: 105, h: 148 }, A5: { w: 148, h: 210 } };
export const X_MM = 0.5; // dimension X : 0,495 à 1,016 mm pour l'étiquette logistique
/** Dernier niveau de resserrement (voir LabelInput.compact) avant de déclarer l'étiquette trop pleine. */
export const MAX_COMPACT = 4;

export interface LabelInput {
  mode: Mode;
  prefix: string; extension: string; serial: string; count: string; // mode gs1 : préfixe, extension, première série, nb de palettes
  ssccList: string;                                                   // mode existing : SSCC collés, un par ligne
  internalPrefix: string;                                             // mode internal : ex. PAL-
  from: string; to: string; shipToPost: string; shipToGln: string;
  homogeneous: boolean; gtin: string; units: string; description: string;
  batch: string; dateKind: '15' | '17'; date: string;
  weight: string; weightUnit: 'kg' | 'lb'; order: string;
  /** Coder aussi commande, GLN et code postal de livraison (AI 400, 410, 420) : sinon en clair seulement. */
  shipBarcodes?: boolean;
  /**
   * Étiquette trop pleine (priorités de l'étiquette logistique GS1) : 1 = commande / GLN / code postal en clair
   * seulement, 2 = + poids en clair, 3 = texte resserré (adresses sur une ligne, données sur 3 colonnes),
   * 4 = + expéditeur et désignation retirés. Le SSCC et le contenu (02, 37, 10, 15/17) restent toujours en code-barres.
   */
  compact?: number;
  format: Format; copies: number;
}

export const DEFAULT_INPUT: LabelInput = {
  mode: 'gs1', prefix: '', extension: '0', serial: '1', count: '1', ssccList: '', internalPrefix: 'PAL-',
  from: '', to: '', shipToPost: '', shipToGln: '',
  homogeneous: true, gtin: '', units: '', description: '', batch: '', dateKind: '15', date: '',
  weight: '', weightUnit: 'kg', order: '', format: 'A5', copies: 2,
};

/** Exemple réaliste (préfixes de démonstration GS1 : 3012345 en France, 0614141 aux États-Unis). */
export function exampleInput(imperial = false): LabelInput {
  const y = new Date().getFullYear() + 1;
  return imperial
    ? { ...DEFAULT_INPUT, prefix: '0614141', extension: '0', serial: '1001', count: '3',
        from: 'Demo Foods Inc.\n1200 Industrial Pkwy\nColumbus, OH 43215', to: 'Midwest Grocery DC\nDock 12, 4500 Logistics Dr\nIndianapolis, IN 46241',
        shipToPost: '46241', gtin: '00614141123452', units: '48', batch: `L${y}-0417`, dateKind: '15', date: `${y}-06-30`,
        weight: '1350', weightUnit: 'lb', order: 'PO-458812' }
    : { ...DEFAULT_INPUT, prefix: '3012345', extension: '0', serial: '1001', count: '3',
        from: 'Biscuiterie Démo\nZI des Prés\n59000 Lille', to: 'Plateforme Client SA\nQuai 12, 12 rue des Docks\n69007 Lyon',
        shipToPost: '69007', gtin: '03012345678902', units: '48', batch: `L${y}-0417`, dateKind: '15', date: `${y}-06-30`,
        weight: '612,4', weightUnit: 'kg', order: 'CDE-458812' };
}

export interface Label {
  index: number;
  id: string;             // SSCC (18 chiffres) ou identifiant interne
  gs1: boolean;
  idText: string;         // SSCC lisible ou identifiant interne
  fields: { title: string; value: string }[]; // bloc « contenu » lisible
  bars: { encode: string; hri: string; bcid: 'gs1-128' | 'code128' }[];
}

export interface Built { labels: Label[]; errors: string[] }

/** Construit toutes les étiquettes. errors : codes de champ (pour l'affichage), étiquettes vides si bloquant. */
export function buildLabels(i: LabelInput): Built {
  const errors: string[] = [];
  const shipCoded = !!i.shipBarcodes && (i.compact ?? 0) < 1;
  const n = Math.max(1, Math.min(500, Math.floor(Number(i.count) || 1)));

  // Identifiants
  let ids: string[] = [];
  if (i.mode === 'gs1') {
    const ext = Number(i.extension); const serial = Number(i.serial);
    try { ids = Array.from({ length: n }, (_, k) => makeSscc(ext, i.prefix.trim(), serial + k)); } catch (e) { errors.push((e as Error).message); }
  } else if (i.mode === 'existing') {
    ids = i.ssccList.split(/\s*[\n,;]\s*/).map((s) => s.replace(/\s|\(00\)/g, '')).filter(Boolean);
    if (!ids.length) errors.push('sscc');
    if (ids.some((s) => !validKey(s, 18))) errors.push('ssccCheck');
  } else {
    const p = i.internalPrefix.trim().toUpperCase().slice(0, 12);
    const serial = Math.max(0, Math.floor(Number(i.serial) || 0));
    ids = Array.from({ length: n }, (_, k) => `${p}${String(serial + k).padStart(6, '0')}`);
  }

  // Éléments communs (contenu)
  const els: Element[] = [];
  const fields: { title: string; value: string }[] = [];
  if (i.homogeneous && i.gtin.trim()) {
    const g = toGtin14(i.gtin);
    if (!g) errors.push('gtin'); else { els.push({ ai: '02', value: g }); fields.push({ title: AI['02'].title, value: g }); }
  }
  if (i.units.trim()) {
    if (!isDigits(i.units.trim()) || i.units.trim().length > 8) errors.push('units');
    else { const v = String(Number(i.units)); if (i.homogeneous && i.gtin.trim()) els.push({ ai: '37', value: v }); fields.push({ title: AI['37'].title, value: v }); }
  }
  if (i.batch.trim()) {
    const e = { ai: '10', value: i.batch.trim() };
    if (checkElement(e)) errors.push('batch'); else { els.push(e); fields.push({ title: AI['10'].title, value: e.value }); }
  }
  if (i.date) {
    const v = yymmdd(i.date);
    if (!v) errors.push('date'); else { els.push({ ai: i.dateKind, value: v }); fields.push({ title: AI[i.dateKind].title, value: i.date.split('-').reverse().join('.') }); }
  }
  if (i.weight.trim()) {
    const v = weightValue(Number(i.weight.replace(',', '.')));
    const ai = i.weightUnit === 'lb' ? '3401' : '3301';
    if (!v) errors.push('weight'); else { if ((i.compact ?? 0) < 2) els.push({ ai, value: v }); fields.push({ title: AI[ai].title, value: (Number(v) / 10).toLocaleString('fr-FR', { minimumFractionDigits: 1 }) }); }
  }
  if (i.order.trim()) {
    const e = { ai: '400', value: i.order.trim() };
    if (checkElement(e)) errors.push('order'); else { if (shipCoded) els.push(e); fields.push({ title: AI['400'].title, value: e.value }); }
  }
  if (i.shipToGln.trim()) {
    const e = { ai: '410', value: i.shipToGln.trim() };
    if (checkElement(e)) errors.push('gln'); else if (shipCoded) els.push(e); else fields.push({ title: AI['410'].title, value: e.value });
  }
  if (i.shipToPost.trim()) {
    const e = { ai: '420', value: i.shipToPost.trim().toUpperCase() };
    if (checkElement(e)) errors.push('post'); else if (shipCoded) els.push(e);
  }
  if (errors.length) return { labels: [], errors };

  const { w } = FORMATS[i.format];
  const maxChars = maxSymbolChars(w - 10, X_MM);
  const labels: Label[] = ids.map((id, index) => {
    if (i.mode === 'internal') {
      const contentBars = els.length ? splitBarcodes(els, maxChars).map((b) => ({ encode: encodeText(b), hri: hriText(b), bcid: 'gs1-128' as const })) : [];
      return { index, id, gs1: false, idText: id, fields, bars: [...contentBars, { encode: id, hri: id, bcid: 'code128' as const }] };
    }
    const bars = splitBarcodes([...els, { ai: '00', value: id }], maxChars).map((b) => ({ encode: encodeText(b), hri: hriText(b), bcid: 'gs1-128' as const }));
    const prefixLen = i.mode === 'gs1' ? i.prefix.trim().length : 7;
    return { index, id, gs1: true, idText: formatSscc(id, prefixLen), fields, bars };
  });
  return { labels, errors };
}

/** Liste CSV des identifiants (n°, SSCC / identifiant). */
export const idsCsv = (labels: Label[]) => `﻿n;id\r\n${labels.map((l) => `${l.index + 1};${l.id}`).join('\r\n')}`;

// ---------------------------------------------------------------- ZPL (imprimantes Zebra)
const zplText = (s: string) => s.replace(/[\^~\\]/g, ' ');
/**
 * Une étiquette ZPL par palette et par exemplaire. Codes-barres GS1-128 en mode D (« (AI)valeur »,
 * FNC1 insérés par l'imprimante), dimension X ≈ 0,5 mm, hauteur 32 mm.
 */
export function toZpl(labels: Label[], input: LabelInput, dpi: 203 | 300): string {
  const mm = (v: number) => Math.round((v / 25.4) * dpi);
  const { w, h } = FORMATS[input.format];
  const module = dpi === 300 ? 6 : 4; // 0,508 mm / 0,500 mm
  const big = input.format === 'A5' ? 1.35 : 1;
  const out: string[] = [];
  for (const l of labels) {
    const z: string[] = ['^XA', '^CI28', `^PW${mm(w)}`, `^LL${mm(h)}`, '^LH0,0'];
    let y = mm(5);
    const text = (s: string, size: number, x = mm(5)) => { z.push(`^FO${x},${y}^A0N,${mm(size * big)},${mm(size * big)}^FB${mm(w - 10)},3,0,L^FD${zplText(s)}^FS`); };
    const c = input.compact ?? 0;
    if (input.from && c < 4) { text(`FROM: ${input.from.replace(/\n/g, ', ')}`, 2.6); y += mm(7 * big); }
    if (input.to) { text(`TO: ${input.to.replace(/\n/g, ', ')}`, 3.4); y += mm(10 * big); }
    z.push(`^FO${mm(5)},${y}^GB${mm(w - 10)},2,2^FS`); y += mm(3);
    text(`${l.gs1 ? 'SSCC' : 'ID'}: ${l.idText}`, 4); y += mm(6.5 * big);
    for (const f of l.fields) { text(`${f.title}: ${f.value}`, 3); y += mm(4.6 * big); }
    if (input.description && c < 4) { text(input.description, 3); y += mm(4.6 * big); }
    // Codes-barres en partant du bas : le dernier (SSCC) tout en bas.
    let yb = mm(h - 5);
    for (const b of [...l.bars].reverse()) {
      yb -= mm(4); z.push(`^FO${mm(5)},${yb}^A0N,${mm(2.6)},${mm(2.6)}^FD${zplText(b.hri)}^FS`);
      yb -= mm(33);
      z.push(`^BY${module},2,${mm(32)}`);
      z.push(b.bcid === 'gs1-128' ? `^FO${mm(5)},${yb}^BCN,${mm(32)},N,N,N,D^FD${b.encode}^FS` : `^FO${mm(5)},${yb}^BCN,${mm(32)},N,N,N^FD${zplText(b.encode)}^FS`);
      yb -= mm(3);
    }
    z.push(`^PQ${Math.max(1, input.copies)}`, '^XZ');
    out.push(z.join('\n'));
  }
  return out.join('\n');
}
