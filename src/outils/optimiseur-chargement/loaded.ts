// Ce qui est réellement chargé dans un chargement enregistré, d'après son plan. Pur, testé seul.
// Une seule règle pour tous les documents d'expédition : lettre de voiture, liste de colisage, DESADV.
//
//  • Plan calculé : il fait foi, MÊME VIDE (tout retiré à la main, ou rien ne rentre).
//  • Pas de plan (jamais calculé, ou calculé pour d'autres lignes) : toutes les lignes saisies, sauf les arrêts retirés
//    du camion ; planned = false, l'écran le signale.
//  • Quelles unités d'une ligne : connues par leur rang (« <ligne>#<rang> », 0 = la première, dans l'ordre de unitIds).
//    Inconnues seulement si la ligne est répartie entre plusieurs camions et chargée en partie.

export interface LoadRow {
  id: string; reference?: string; quantity?: number | string; length?: number | string; stop?: number;
  origin?: string; unitIds?: string[];
}
interface Placed { id?: string; definitionId: string }
interface Defs { id: string; quantity: number }
interface Truck { index: number; container?: { label?: string }; definitions?: Defs[]; edit?: { placed: Placed[]; computed?: { definitions?: Defs[] } } }
export interface LoadPlan {
  base?: { placedItems?: Placed[] }; manual?: { placed?: Placed[] } | null; fleet?: { trucks?: Truck[] };
}
export interface LoadDoc<R extends LoadRow = LoadRow> {
  input?: { rows?: R[]; excludedStops?: number[] } | null;
  result?: { summary?: { vehicle?: string; packed?: number; unpacked?: number } | null; plan?: LoadPlan | null } | null;
}

/** Un véhicule (index null : il est seul) : quantité par ligne, et rangs des unités quand on les connaît. */
export interface LoadedTruck { index: number | null; label: string; qty: Map<string, number>; units: Map<string, number[]> }
export interface Loaded {
  planned: boolean;          // les quantités viennent d'un calcul
  trucks: LoadedTruck[];
  /** Une ligne, tous véhicules confondus ; units null : on ne sait pas lesquelles. */
  of: (rowId: string) => { qty: number; units: number[] | null };
}

const s = (v: unknown) => (v == null ? '' : String(v).trim());
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const ranks = (count: number) => Array.from({ length: count }, (_, i) => i);
const rankOf = (id?: string) => { const m = /#(\d+)$/.exec(id ?? ''); return m ? Number(m[1]) : null; };

/** Lignes saisies (les lignes vides du tableau ne comptent pas). */
export const rowsOf = <R extends LoadRow>(doc: LoadDoc<R>): R[] => (doc.input?.rows ?? []).filter((r) => r.reference || n(r.length));
export const quantityOf = (r: LoadRow) => Math.max(0, Math.floor(n(r.quantity)));

function countPlaced(placed: Placed[]) {
  const qty = new Map<string, number>(), units = new Map<string, number[]>(), unknown = new Set<string>();
  for (const p of placed) {
    qty.set(p.definitionId, (qty.get(p.definitionId) ?? 0) + 1);
    const k = rankOf(p.id);
    if (k == null) unknown.add(p.definitionId); else units.set(p.definitionId, [...(units.get(p.definitionId) ?? []), k]);
  }
  for (const id of unknown) units.delete(id);
  for (const list of units.values()) list.sort((a, b) => a - b);
  return { qty, units };
}

function trucksOfFleet(fleet: Truck[], rows: LoadRow[]): LoadedTruck[] {
  const total = new Map(rows.map((r) => [r.id, quantityOf(r)]));
  const planned = (t: Truck) => t.edit?.computed?.definitions ?? t.definitions ?? [];
  return fleet.map((t) => {
    const qty = new Map<string, number>(), units = new Map<string, number[]>();
    for (const d of t.definitions ?? []) qty.set(d.id, (qty.get(d.id) ?? 0) + n(d.quantity));
    const placed = t.edit ? countPlaced(t.edit.placed).units : null;
    // Ligne entière prévue dans ce camion : ses unités gardent leur rang. Ligne répartie : rangs inconnus.
    for (const d of planned(t)) {
      if (n(d.quantity) !== total.get(d.id)) continue;
      const list = placed ? placed.get(d.id) : ranks(n(d.quantity));
      if (list) units.set(d.id, list);
    }
    return { index: fleet.length > 1 ? t.index : null, label: s(t.container?.label), qty, units };
  });
}

export function loadingOf(doc: LoadDoc): Loaded {
  const rows = rowsOf(doc);
  const ids = new Set(rows.map((r) => r.id));
  /** Plan de ces lignes-ci : vide, ou dont au moins un colis correspond. */
  const matches = (list: string[]) => !list.length || list.some((id) => ids.has(id));
  const plan = doc.result?.plan, summary = doc.result?.summary;
  const label = s(summary?.vehicle);
  const result = (planned: boolean, trucks: LoadedTruck[]): Loaded => ({
    planned, trucks,
    of: (id) => {
      const qty = trucks.reduce((t, x) => t + (x.qty.get(id) ?? 0), 0);
      const row = rows.find((r) => r.id === id);
      if (!qty || (row && qty === quantityOf(row))) return { qty, units: ranks(qty) };
      const holders = trucks.filter((x) => x.qty.get(id));
      return { qty, units: holders.length === 1 ? holders[0].units.get(id) ?? null : null };
    },
  });

  const fleet = plan?.fleet?.trucks;
  if (fleet?.length && matches(fleet.flatMap((t) => (t.definitions ?? []).map((d) => d.id)))) return result(true, trucksOfFleet(fleet, rows));
  const placed = plan?.manual?.placed ?? plan?.base?.placedItems;
  if (placed && matches(placed.map((p) => p.definitionId))) return result(true, [{ index: null, label, ...countPlaced(placed) }]);

  // Résumé enregistré sans le détail du plan : il suffit quand tout est chargé, ou quand rien ne l'est.
  const nothing = !plan && summary?.packed === 0, everything = !plan && summary?.unpacked === 0;
  const out = new Set(doc.input?.excludedStops ?? []);
  const qty = new Map(rows.map((r) => [r.id, nothing || out.has(r.stop ?? 1) ? 0 : quantityOf(r)]));
  return result(nothing || everything, [{ index: null, label, qty, units: new Map([...qty].map(([id, q]) => [id, ranks(q)])) }]);
}

/** Les quantités viennent-elles d'un plan calculé ? Sinon les documents reprennent toutes les lignes saisies. */
export const isPlanned = (doc: LoadDoc) => loadingOf(doc).planned;

/** Colis saisis mais absents du plan : ils ne figurent sur aucun document. */
export function notLoaded(doc: LoadDoc): number {
  const loaded = loadingOf(doc);
  return rowsOf(doc).reduce((t, r) => t + Math.max(0, quantityOf(r) - loaded.of(r.id).qty), 0);
}
