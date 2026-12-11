// Lots d'une ligne de colis : une ligne de 5 colis peut porter 2 colis du lot A, 1 du lot B, 2 du lot C.
// Règle de palettisation « Une palette = un seul lot » : chaque lot devient une ligne à part pour le calcul
// (identifiant `ligne~k`, reliquat sans lot `ligne~r`) ; les palettes complètes ne mélangent jamais deux lots.

export interface Lot { qty: number; batch: string; bestBefore: string; dateKind: '' | '15' | '17' }
export interface LotRow { id: string; reference: string; quantity: number | string; lots?: { qty?: number | string; batch?: string; bestBefore?: string; dateKind?: string }[]; batch?: string; bestBefore?: string; dateKind?: string }

const kind = (v: unknown): Lot['dateKind'] => (v === '15' || v === '17' ? v : '');

/** Lots saisis sur la ligne (ancien format : un lot unique batch / bestBefore pour toute la quantité). */
export function lineLots(row: LotRow | null | undefined): Lot[] {
  if (!row) return [];
  if (Array.isArray(row.lots) && row.lots.length) {
    return row.lots.map((l) => ({ qty: Math.max(0, Math.floor(Number(l.qty) || 0)), batch: String(l.batch ?? '').trim(), bestBefore: String(l.bestBefore ?? ''), dateKind: kind(l.dateKind) }))
      .filter((l) => l.qty > 0 && (l.batch || l.bestBefore));
  }
  if (row.batch || row.bestBefore) return [{ qty: Math.max(0, Math.floor(Number(row.quantity) || 0)), batch: String(row.batch ?? '').trim(), bestBefore: String(row.bestBefore ?? ''), dateKind: kind(row.dateKind) }];
  return [];
}

/** Colis de la ligne répartis dans des lots, et reste sans lot. */
export function lotTotals(row: LotRow) {
  const qty = Math.max(0, Math.floor(Number(row.quantity) || 0));
  const assigned = lineLots(row).reduce((s, l) => s + l.qty, 0);
  return { qty, assigned, rest: qty - assigned };
}

/** Ligne de calcul d'un lot : désignation suivie du lot, pour s'y retrouver sur le plan. */
const lotLabel = (ref: string, l: Lot) => `${ref} · ${l.batch || l.bestBefore.split('-').reverse().join('/')}`;

/**
 * Lignes de calcul : une par lot (quantité du lot) + reliquat sans lot. Lignes sans lot inchangées.
 * Un excédent (lots > quantité) est ramené à la quantité de la ligne.
 */
export function splitByLot<T extends LotRow>(rows: T[]): T[] {
  const out: T[] = [];
  for (const r of rows) {
    const lots = lineLots(r);
    if (!lots.length) { out.push(r); continue; }
    let left = Math.max(0, Math.floor(Number(r.quantity) || 0));
    lots.forEach((l, k) => {
      const q = Math.min(l.qty, left);
      if (q > 0) out.push({ ...r, id: `${r.id}~${k}`, quantity: q, reference: lotLabel(r.reference, l) });
      left -= q;
    });
    if (left > 0) out.push({ ...r, id: `${r.id}~r`, quantity: left });
  }
  return out;
}

/** Ligne d'origine d'un identifiant de calcul (`ligne~k` → `ligne`). */
export const baseRowId = (definitionId: string) => String(definitionId).split('~')[0];

/**
 * Lots d'un contenu de palette : lot précis (ligne découpée), aucun (reliquat), ou tous les lots de la ligne
 * (règle désactivée : on ne sait pas lesquels sont sur la palette).
 */
export function lotsOfContent(definitionId: string, row: LotRow | null | undefined): Lot[] {
  const all = lineLots(row);
  const m = String(definitionId).match(/~(\d+|r)$/);
  if (!m) return all;
  if (m[1] === 'r') return [];
  return all[Number(m[1])] ? [all[Number(m[1])]] : [];
}
