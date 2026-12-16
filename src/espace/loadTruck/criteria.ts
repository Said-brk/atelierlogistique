// « Charger le camion » : quels chargements en cours proposer pour recevoir les palettes d'une palettisation.
// Critères à cocher (réglages par défaut dans Paramètres › Regroupement, puis mémorisés par navigateur) :
//  - date : même jour de départ, ou ±1 jour (au moins un des deux coché = filtre actif) ;
//  - lieu : même destination, même ville, même département, même tournée (au moins UN des cochés suffit) ;
//  - même transporteur (strict, si un transporteur est choisi) ;
//  - seulement si tout rentre (appliqué après la simulation).

export interface Criteria {
  sameDay: boolean; nearDay: boolean;
  dest: boolean; city: boolean; dept: boolean; tour: boolean;
  carrier: boolean; fitsOnly: boolean;
  /** Marge de sécurité (%) : au-delà, le camion est signalé « juste ». */
  margin: number;
}
export type CriterionKey = Exclude<keyof Criteria, 'margin'>;
export const CRITERIA_KEYS: CriterionKey[] = ['sameDay', 'nearDay', 'dest', 'city', 'dept', 'tour', 'carrier', 'fitsOnly'];
export const GEO_KEYS: CriterionKey[] = ['dest', 'city', 'dept', 'tour'];

export const DEFAULT_CRITERIA: Criteria = {
  sameDay: true, nearDay: false, dest: false, city: false, dept: false, tour: true, carrier: false, fitsOnly: false, margin: 95,
};

/** Réglages enregistrés (clés lt_*) ou objet partiel → critères complets. */
export function criteriaOf(data: Record<string, unknown> | null | undefined, prefix = 'lt_'): Criteria {
  const out = { ...DEFAULT_CRITERIA };
  for (const k of CRITERIA_KEYS) {
    const v = data?.[`${prefix}${k}`];
    if (typeof v === 'boolean') out[k] = v;
  }
  const m = Number(data?.[`${prefix}margin`]);
  if (Number.isFinite(m) && m >= 50 && m <= 100) out.margin = m;
  return out;
}

export interface AgencyRef { code: string; city?: string | null; postalCode?: string | null; tour?: string | null }
export interface CandidateShipment {
  code: string; departure_at: string | null; tour?: string | null; carrier?: string | null;
  input?: { rows?: { destination?: string | null; quantity?: number }[] } | null;
}
export interface Context {
  /** Départ prévu des palettes (AAAA-MM-JJ) ; null = inconnu (critères de date ignorés). */
  departure: string | null;
  carrier: string | null;
  /** Destinations des palettes (codes saisis). */
  dests: string[];
  agencies: AgencyRef[];
}
export interface Match {
  ok: boolean;
  /** Critères vérifiés (pour les pastilles « même tournée », « même ville »…). */
  hits: CriterionKey[];
  /** Écart de jours au départ des palettes (null si inconnu). */
  dayGap: number | null;
}

const up = (s: unknown) => String(s ?? '').trim().toUpperCase();
const norm = (s: unknown) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** Département d'un code postal français : 2 chiffres, 3 pour l'outre-mer (97x / 98x), 2A / 2B pour la Corse. */
export function deptOf(postal: unknown): string | null {
  const p = String(postal ?? '').replace(/\s/g, '').toUpperCase();
  if (!/^\d[\dAB]\d{3}$/.test(p)) return null;
  if (/^9[78]/.test(p)) return p.slice(0, 3);
  if (p.startsWith('20')) return Number(p) < 20200 ? '2A' : '2B';
  return p.slice(0, 2);
}
const dayNum = (d: string | null | undefined) => (d ? Math.round(Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`) / 86400000) : null);

interface Place { codes: Set<string>; cities: Set<string>; depts: Set<string>; tours: Set<string> }
function placeOf(dests: (string | null | undefined)[], agencies: Map<string, AgencyRef>, tour?: string | null): Place {
  const p: Place = { codes: new Set(), cities: new Set(), depts: new Set(), tours: new Set() };
  for (const d of dests) {
    const code = up(d);
    if (!code) continue;
    p.codes.add(code);
    const a = agencies.get(code);
    if (a?.city) p.cities.add(norm(a.city));
    const dep = deptOf(a?.postalCode);
    if (dep) p.depts.add(dep);
    if (a?.tour) p.tours.add(a.tour);
  }
  if (tour) p.tours.add(tour);
  return p;
}
const meets = (a: Set<string>, b: Set<string>) => [...a].some((x) => b.has(x));

export function agencyMap(agencies: AgencyRef[]) { return new Map(agencies.map((a) => [up(a.code), a])); }

/** Le chargement candidat respecte-t-il les critères cochés ? (« seulement si tout rentre » : après simulation). */
export function matchCandidate(c: CandidateShipment, ctx: Context, crit: Criteria, agencies = agencyMap(ctx.agencies)): Match {
  const hits: CriterionKey[] = [];
  const a = dayNum(ctx.departure); const b = dayNum(c.departure_at);
  const dayGap = a == null || b == null ? null : Math.abs(a - b);

  // Date : filtre actif dès qu'une case est cochée (et que le départ des palettes est connu).
  let ok = true;
  if ((crit.sameDay || crit.nearDay) && a != null) {
    const okDay = dayGap != null && (dayGap === 0 || (crit.nearDay && dayGap <= 1));
    if (okDay) hits.push(dayGap === 0 ? 'sameDay' : 'nearDay');
    ok = okDay;
  } else if (dayGap === 0) hits.push('sameDay');

  // Lieu : au moins un des critères cochés.
  const mine = placeOf(ctx.dests, agencies);
  const theirs = placeOf((c.input?.rows ?? []).filter((r) => (r.quantity ?? 1) > 0).map((r) => r.destination), agencies, c.tour);
  const geo: Record<string, boolean> = {
    dest: meets(mine.codes, theirs.codes), city: meets(mine.cities, theirs.cities),
    dept: meets(mine.depts, theirs.depts), tour: meets(mine.tours, theirs.tours),
  };
  for (const k of GEO_KEYS) if (geo[k]) hits.push(k);
  const geoOn = GEO_KEYS.filter((k) => crit[k]);
  if (geoOn.length && !geoOn.some((k) => geo[k])) ok = false;

  // Transporteur : strict quand un transporteur est choisi.
  if (ctx.carrier && c.carrier && up(c.carrier) === up(ctx.carrier)) hits.push('carrier');
  if (crit.carrier && ctx.carrier && up(c.carrier) !== up(ctx.carrier)) ok = false;

  return { ok, hits, dayGap };
}

/** Tri des candidats avant simulation : jour le plus proche, puis le plus de critères vérifiés. */
export function rankCandidates<T extends CandidateShipment>(list: T[], ctx: Context, crit: Criteria): { shipment: T; match: Match }[] {
  const agencies = agencyMap(ctx.agencies);
  return list.map((shipment) => ({ shipment, match: matchCandidate(shipment, ctx, crit, agencies) }))
    .filter((x) => x.match.ok)
    .sort((x, y) => (x.match.dayGap ?? 99) - (y.match.dayGap ?? 99) || y.match.hits.length - x.match.hits.length);
}

/** Transporteur proposé par défaut : celui de la tournée des palettes (une seule tournée avec transporteur). */
export function defaultCarrier(dests: string[], agencies: AgencyRef[], tours: { code: string; carrier: string | null }[]): string | null {
  const t = placeOf(dests, agencyMap(agencies)).tours;
  const carriers = new Set([...t].map((c) => tours.find((x) => x.code === c)?.carrier).filter(Boolean) as string[]);
  return carriers.size === 1 ? [...carriers][0] : null;
}
