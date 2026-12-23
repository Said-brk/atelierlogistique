// Palettes ajoutées à un chargement qui contient déjà des lignes : chaque palettisation numérote ses arrêts à
// partir de 1, il faut donc les accorder. Même destination = même arrêt ; sinon, un numéro libre à la suite
// (jamais deux destinations différentes sur un même arrêt à cause de l'ajout).

interface StopRow { stop?: number | null; destination?: string | null }
const destOf = (r: StopRow) => String(r.destination ?? '').trim().toUpperCase();

export function alignStops<T extends StopRow>(existing: StopRow[], incoming: T[]): T[] {
  if (!existing.length) return incoming;
  const stopOf = new Map<string, number>();
  const used = new Set<number>();
  for (const r of existing) {
    const s = r.stop ?? 1;
    used.add(s);
    if (destOf(r) && !stopOf.has(destOf(r))) stopOf.set(destOf(r), s);
  }
  // Sans destination : on garde l'arrêt saisi, rien ne permet de le distinguer.
  const news = [...new Map(incoming.filter((r) => destOf(r) && !stopOf.has(destOf(r))).map((r) => [destOf(r), r.stop ?? 1] as const))].sort((a, b) => a[1] - b[1]);
  for (const [dest, wanted] of news) {
    let s = wanted;
    if (used.has(s)) s = Math.max(...used) + 1;
    used.add(s);
    stopOf.set(dest, s);
  }
  return incoming.map((r) => (destOf(r) ? { ...r, stop: stopOf.get(destOf(r))! } : r));
}
