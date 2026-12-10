// Étiquettes SSCC d'une palettisation : une étiquette par palette du plan calculé.
// Pur (sans React ni Supabase) : correspondance article / destination, signature de palette,
// réutilisation des SSCC déjà attribués et formulaire d'étiquette de chaque palette.

import type { LabelInput } from './label';
import type { SsccRefs, Article, Destination } from './workspace';
import { applyDestination } from './workspace';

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

export interface PalletLabelOptions {
  base: LabelInput;        // réglages de l'entreprise, expéditeur, format
  order?: string;          // n° de commande / préparation de la palettisation (AI 400)
  batch?: string; date?: string; // lot et date communs (palettes mono-article)
  siteCountry?: string;
}

/**
 * Formulaire d'étiquette d'une palette. Mono-article connu : GTIN (02) + colis (37). Mixte : SSCC, poids et
 * contenu en clair seulement (règle GS1). Poids brut = poids calculé du plan (tare incluse).
 */
export function palletInput(p: PlanPallet, sscc: string, refs: SsccRefs, o: PalletLabelOptions): { input: LabelInput; article: Article | null; dest: Destination | null; warnings: string[] } {
  const warnings: string[] = [];
  const dest = findDestination(refs, p.destination);
  let input: LabelInput = { ...o.base, mode: 'existing', ssccList: sscc, count: '1', serial: '', order: o.order ?? '', batch: '', date: '', gtin: '', units: '', description: '', homogeneous: false };
  if (dest) input = applyDestination(input, dest, refs, o.siteCountry);
  else { input = { ...input, to: p.destination ?? '', shipToPost: '', shipToGln: '' }; if (p.destination) warnings.push('destUnknown'); }
  const single = p.contents.length === 1 ? p.contents[0] : null;
  const article = single ? findArticle(refs, single.reference) : null;
  if (single) {
    if (article?.gtin) {
      input = { ...input, homogeneous: true, gtin: article.gtin, units: String(single.quantity), description: article.label, batch: o.batch ?? '', date: o.date ?? '', dateKind: dest?.dateKind || article.dateKind || input.dateKind };
    } else {
      input = { ...input, description: `${single.quantity} × ${single.reference}` };
      warnings.push(article ? 'noGtin' : 'articleUnknown');
    }
  } else {
    const total = p.contents.reduce((s, c) => s + c.quantity, 0);
    input = { ...input, units: String(total), description: p.contents.map((c) => `${c.quantity} × ${c.reference}`).join(' · ').slice(0, 160) };
  }
  const kg = Math.round(p.totalWeight * 10) / 10;
  const w = input.weightUnit === 'lb' ? Math.round((kg / 0.45359237) * 10) / 10 : kg;
  input.weight = w > 0 ? String(w) : '';
  return { input, article, dest, warnings };
}
