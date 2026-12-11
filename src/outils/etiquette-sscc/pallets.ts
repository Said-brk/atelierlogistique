// Étiquettes SSCC d'une palettisation : une étiquette par palette du plan calculé.
// Pur (sans React ni Supabase) : correspondance article / destination, signature de palette,
// réutilisation des SSCC déjà attribués et formulaire d'étiquette de chaque palette.

import type { LabelInput } from './label';
import type { SsccRefs, Article, Destination } from './workspace';
import { applyDestination } from './workspace';
import { baseRowId, lotsOfContent, type LotRow } from '../palettisation/lots';

export interface PlanPallet {
  index: number; id: string; specId: string; destination: string; stop: number;
  contents: { definitionId: string; reference: string; quantity: number }[];
  totalWeight: number;
}
export interface StoredLabel { id: string; sscc: string; pallet_ref: string; signature: string; status: string; print_count: number }

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Article d'une ligne de colis : par code, sinon par désignation exacte (accents et casse ignorés). */
export function findArticle(refs: SsccRefs, reference: string): Article | null {
  const r = norm(reference ?? '');
  if (!r) return null;
  return refs.articles.find((a) => norm(a.code) === r) ?? refs.articles.find((a) => norm(a.label) === r) ?? null;
}

/** Destination d'une palette : code d'agence, sinon libellé. */
export function findDestination(refs: SsccRefs, destination: string): Destination | null {
  const d = norm(destination ?? '');
  if (!d) return null;
  return refs.destinations.find((x) => norm(x.code) === d) ?? refs.destinations.find((x) => norm(x.label) === d) ?? null;
}

/** Signature d'une palette : un SSCC n'est réutilisé que si destination, support et contenu sont identiques. */
export function palletSignature(p: PlanPallet): string {
  const c = [...p.contents].map((x) => `${x.reference}×${x.quantity}`).sort().join(';');
  return `${p.destination ?? ''}|${p.specId}|${c}`;
}

/** Palettes déjà étiquetées et inchangées (SSCC réutilisé), SSCC à annuler, palettes à numéroter. */
export function planAssignments(pallets: PlanPallet[], stored: StoredLabel[]) {
  const active = stored.filter((s) => s.status === 'active');
  const byRef = new Map(active.map((s) => [s.pallet_ref, s]));
  const reuse = new Map<string, StoredLabel>();
  const fresh: PlanPallet[] = [];
  for (const p of pallets) {
    const s = byRef.get(p.id);
    if (s && s.signature === palletSignature(p)) reuse.set(p.id, s); else fresh.push(p);
  }
  const kept = new Set([...reuse.values()].map((s) => s.id));
  const cancel = active.filter((s) => !kept.has(s.id));
  return { reuse, fresh, cancel };
}

/** Ligne de colis de la palettisation (lots saisis par ligne : quantité, n° de lot, DLC / DDM). */
export type LineInfo = LotRow;

export interface PalletLabelOptions {
  base: LabelInput;        // réglages de l'entreprise, expéditeur, format
  order?: string;          // n° de commande / préparation de la palettisation (AI 400)
  lines?: LineInfo[];      // lignes de colis : lot, DLC / DDM
  siteCountry?: string;
}

const uniq = <T,>(v: T[]) => [...new Set(v)];

/**
 * Formulaire d'étiquette d'une palette.
 *  • Un seul article (une ou plusieurs lignes) avec GTIN : GTIN (02) + total des colis (37) ;
 *    lot (10) et date (15 / 17) seulement s'ils sont identiques sur toutes ses lignes.
 *  • Palette mixte : SSCC, poids et contenu en clair (règle GS1).
 *  Poids brut = poids calculé du plan (tare incluse).
 */
export function palletInput(p: PlanPallet, sscc: string, refs: SsccRefs, o: PalletLabelOptions): { input: LabelInput; article: Article | null; dest: Destination | null; warnings: string[] } {
  const warnings: string[] = [];
  const dest = findDestination(refs, p.destination);
  let input: LabelInput = { ...o.base, mode: 'existing', ssccList: sscc, count: '1', serial: '', order: o.order ?? '', batch: '', date: '', gtin: '', units: '', description: '', homogeneous: false };
  if (dest) input = applyDestination(input, dest, refs, o.siteCountry);
  else { input = { ...input, to: p.destination ?? '', shipToPost: '', shipToGln: '' }; if (p.destination) warnings.push('destUnknown'); }

  const lineOf = new Map((o.lines ?? []).map((l) => [l.id, l]));
  // Article d'un contenu : d'après la ligne d'origine (le contenu d'un lot porte « désignation · lot »).
  const rowOf = (c: PlanPallet['contents'][number]) => lineOf.get(baseRowId(c.definitionId)) ?? null;
  const arts = p.contents.map((c) => findArticle(refs, rowOf(c)?.reference ?? c.reference));
  const lots = p.contents.map((c) => lotsOfContent(c.definitionId, rowOf(c)));
  const total = p.contents.reduce((s, c) => s + c.quantity, 0);
  const sameArticle = arts.length > 0 && arts.every((a) => a && a.code === arts[0]!.code);
  const article = sameArticle ? arts[0] : null;
  // Traçabilité exigée par la fiche article mais absente : alerte (non bloquante).
  p.contents.forEach((c, k) => {
    const a = arts[k]; const ref = rowOf(c)?.reference ?? c.reference;
    if (a?.batch && !lots[k].some((l) => l.batch)) warnings.push(`batchMissing:${ref}`);
    if (a?.dateKind && !lots[k].some((l) => l.bestBefore)) warnings.push(`dateMissing:${ref}`);
  });
  if (article?.gtin) {
    // Lot et date en code-barres seulement si toute la palette porte un seul lot (une seule valeur, sans reliquat sans lot).
    const flat = lots.flatMap((ls) => (ls.length ? ls : [{ batch: '', bestBefore: '', dateKind: '' as const, qty: 0 }]));
    const batches = uniq(flat.map((l) => l.batch));
    const dates = uniq(flat.map((l) => l.bestBefore));
    const kinds = uniq(flat.map((l) => l.dateKind).filter(Boolean));
    const one = (v: string[]) => (v.length === 1 ? v[0] : '');
    input = {
      ...input, homogeneous: true, gtin: article.gtin, units: String(total), description: article.label,
      batch: one(batches), date: one(dates),
      dateKind: (kinds.length === 1 ? kinds[0] : '') || article.dateKind || dest?.dateKind || input.dateKind,
    };
    if (batches.length > 1 || dates.length > 1) warnings.push('severalLots');
  } else {
    input = { ...input, units: String(total), description: p.contents.map((c) => `${c.quantity} × ${c.reference}`).join(' · ').slice(0, 160) };
  }
  const kg = Math.round(p.totalWeight * 10) / 10;
  const w = input.weightUnit === 'lb' ? Math.round((kg / 0.45359237) * 10) / 10 : kg;
  input.weight = w > 0 ? String(w) : '';
  return { input, article, dest, warnings: uniq(warnings) };
}
