// Palettisation : l'arrêt n'est pas saisi, il suit la destination.

interface StopRow { destination?: string | null; stop?: number | null }
interface AgencyRank { code: string; tour?: string | null; order?: number | null }

/**
 * Arrêt de chaque ligne : rang de l'agence dans sa tournée (espace), sinon ordre d'apparition de la destination.
 * Sans aucune destination, on garde l'arrêt des lignes (import d'un fichier avec colonne Arrêt).
 */
export function withStops<T extends StopRow>(rows: T[], agencies: AgencyRank[] | null = null): T[] {
  const key = (r: StopRow) => String(r.destination ?? '').trim();
  if (!rows.some(key)) return rows;
  const seen = new Map<string, number>();
  for (const r of rows) if (!seen.has(key(r))) seen.set(key(r), seen.size + 1);
  const rank = (d: string) => { const a = agencies?.find((x) => x.code === d); return a?.tour && (a.order ?? 0) > 0 ? Math.round(a.order!) : null; };
  const ranked = [...seen.keys()].map((d) => ({ d, k: rank(d) ?? 1000 + seen.get(d)! })).sort((a, b) => a.k - b.k);
  const stop = new Map(ranked.map((x, i) => [x.d, i + 1]));
  return rows.map((r) => ({ ...r, stop: stop.get(key(r))! }));
}
