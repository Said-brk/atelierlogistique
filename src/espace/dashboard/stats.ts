// Tableau de bord : indicateurs mensuels de l'entreprise. Pur (sans base ni React), testé dans stats.test.ts.
//
// Mois d'un chargement = mois de départ (sinon de création). Chargements comptés : non annulés et non regroupés
// (un chargement regroupé dans un autre est compté une fois, dans le regroupement).

export interface DashShipment {
  id: string; code: string; status: string; departure_at: string | null; created_at: string;
  carrier_cost: number | string | null; invoiced_amount: number | string | null; merged_into?: string | null;
  summary: { fill?: number; ldm?: number | null; pallets?: number | null; packed?: number; weight?: number; fleet?: number } | null;
}
export interface DashPalletization { created_at: string; summary: { pallets?: number } | null }
export interface DashLabel { created_at: string; status: string }

export interface MonthStats {
  month: string;              // AAAA-MM
  loads: number;              // chargements (hors annulés et regroupés)
  loaded: number;             // confirmés chargés au quai
  trucks: number;             // véhicules (flotte : plusieurs par chargement)
  fill: number | null;        // remplissage moyen (0-1), chargements calculés
  ldm: number;                // mètres plancher
  pallets: number;            // palettes (ou colis) chargées
  weight: number;             // kg
  cost: number | null;        // coût transport calculé (grilles des transporteurs)
  costPerPallet: number | null;
  costPerLdm: number | null;
  invoiced: number;           // chargements facturés (montant saisi)
  gap: number | null;         // facturé - calculé, sur les chargements facturés et chiffrés
  gapPct: number | null;
  overbilled: number;         // chargements facturés au-delà de la tolérance
  merged: number;             // chargements d'origine regroupés
  savings: number | null;     // coût des chargements d'origine - coût du regroupement
  palletized: number;         // palettes préparées (palettisations)
  sscc: number;               // étiquettes SSCC attribuées
}

const num = (v: unknown): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const r2 = (v: number) => Math.round(v * 100) / 100;
export const monthOf = (s: { departure_at?: string | null; created_at: string }) => (s.departure_at ?? s.created_at).slice(0, 7);

/** Les n derniers mois jusqu'à `last` inclus (AAAA-MM), du plus ancien au plus récent. */
export function lastMonths(last: string, n: number): string[] {
  const [y, m] = last.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

export function monthStats(o: { shipments: DashShipment[]; palletizations?: DashPalletization[]; labels?: DashLabel[]; months: string[]; tolerancePct?: number }): MonthStats[] {
  const tol = o.tolerancePct ?? 3;
  const live = o.shipments.filter((s) => s.status !== 'cancelled' && !s.merged_into);
  const sourcesOf = new Map<string, DashShipment[]>();
  for (const s of o.shipments) if (s.merged_into) sourcesOf.set(s.merged_into, [...(sourcesOf.get(s.merged_into) ?? []), s]);

  return o.months.map((month) => {
    const rows = live.filter((s) => monthOf(s) === month);
    const withFill = rows.filter((s) => s.summary?.fill != null);
    const palletsOf = (s: DashShipment) => num(s.summary?.pallets) ?? num(s.summary?.packed) ?? 0;
    const priced = rows.filter((s) => num(s.carrier_cost) != null);
    const cost = priced.length ? r2(priced.reduce((t, s) => t + num(s.carrier_cost)!, 0)) : null;
    const pricedPallets = priced.reduce((t, s) => t + palletsOf(s), 0);
    const pricedLdm = priced.reduce((t, s) => t + (num(s.summary?.ldm) ?? 0), 0);
    const billed = rows.filter((s) => num(s.invoiced_amount) != null);
    const both = billed.filter((s) => num(s.carrier_cost) != null);
    const theo = both.reduce((t, s) => t + num(s.carrier_cost)!, 0);
    const gap = both.length ? r2(both.reduce((t, s) => t + num(s.invoiced_amount)! - num(s.carrier_cost)!, 0)) : null;
    const overbilled = both.filter((s) => { const c = num(s.carrier_cost)!; return c > 0 && ((num(s.invoiced_amount)! - c) / c) * 100 > tol; }).length;
    // Regroupements du mois : économie = coût des chargements d'origine - coût du regroupement (si tout est chiffré).
    let merged = 0;
    let savings: number | null = null;
    for (const t of rows) {
      const src = sourcesOf.get(t.code);
      if (!src?.length) continue;
      merged += src.length;
      const before = src.map((s) => num(s.carrier_cost));
      const after = num(t.carrier_cost);
      if (after != null && before.every((v) => v != null)) savings = r2((savings ?? 0) + before.reduce((a, b) => a! + b!, 0)! - after);
    }
    return {
      month,
      loads: rows.length,
      loaded: rows.filter((s) => s.status === 'loaded').length,
      trucks: rows.reduce((t, s) => t + (num(s.summary?.fleet) ?? (s.summary ? 1 : 0)), 0),
      fill: withFill.length ? withFill.reduce((t, s) => t + num(s.summary!.fill)!, 0) / withFill.length : null,
      ldm: r2(rows.reduce((t, s) => t + (num(s.summary?.ldm) ?? 0), 0)),
      pallets: rows.reduce((t, s) => t + palletsOf(s), 0),
      weight: Math.round(rows.reduce((t, s) => t + (num(s.summary?.weight) ?? 0), 0)),
      cost,
      costPerPallet: cost != null && pricedPallets ? r2(cost / pricedPallets) : null,
      costPerLdm: cost != null && pricedLdm ? r2(cost / pricedLdm) : null,
      invoiced: billed.length,
      gap,
      gapPct: gap != null && theo ? (gap / theo) * 100 : null,
      overbilled,
      merged,
      savings,
      palletized: (o.palletizations ?? []).filter((p) => p.created_at.slice(0, 7) === month).reduce((t, p) => t + (num(p.summary?.pallets) ?? 0), 0),
      sscc: (o.labels ?? []).filter((l) => l.created_at.slice(0, 7) === month).length,
    };
  });
}

/** Évolution d'un indicateur entre deux mois (en %), null si non comparable. */
export function delta(cur: number | null, prev: number | null): number | null {
  if (cur == null || prev == null || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}
