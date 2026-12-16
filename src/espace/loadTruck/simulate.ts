// « Charger le camion » : simulation réelle (moteur 3D de l'outil) de l'ajout des palettes à un chargement en cours.
// Pour chaque candidat : combien de palettes rentrent dans SON camion, remplissage avant → après, mètres
// plancher, poids, essieux, arrêts ajoutés, et l'économie par rapport à un camion à part pour ces palettes.
// Quand tout ne rentre pas : les palettes qui rentrent (ajout partiel), le reste partant dans un nouveau chargement.

import { optimize } from '../../outils/optimiseur-chargement/engine/optimizer';
import { floorMeters } from '../../outils/optimiseur-chargement/engine/floorMeters';
import { analyzeBalance, defaultAxleProfile, type AxleProfile, type BalanceStatus } from '../../outils/optimiseur-chargement/engine/balance';
import type { FleetVehicle } from '../../outils/optimiseur-chargement/engine/fleet';
import type { ContainerDefinition, OptimizationResult } from '../../outils/optimiseur-chargement/engine/types';
import { rowsToDefinitions } from '../../outils/optimiseur-chargement/uiHelpers';
import { evaluate, mergeRows, type Row, type Agency } from '../consolidation/engine';

export interface Truckload {
  fill: number; ldm: number; ldmCap: number; weight: number; maxWeight: number | null; axles: BalanceStatus | null; trucks: number;
}
export interface Simulation {
  code: string;
  ok: boolean; error?: string;
  /** Unités (palettes) ajoutées : qui rentrent dans le(s) camion(s) actuel(s) / total. */
  fit: number; total: number;
  all: boolean;
  /** Au-delà de la marge de sécurité (remplissage ou poids). */
  tight: boolean;
  before: Truckload; after: Truckload;
  stopsAdded: string[];
  /** Coût évité (€) : un véhicule à part pour ces palettes − le surcoût de les ajouter ici. */
  saving: number;
  costAlone: number;
  /** Ajout partiel : lignes à ajouter ici / à mettre dans un nouveau chargement. */
  fitRows: Row[]; restRows: Row[];
}

const OPTS = { deliveryMode: 'STRICT' as const, loading: { mode: 'WALLS' as const } };
const units = (rows: Row[]) => rows.reduce((n, r) => n + r.quantity, 0);
const up = (s: unknown) => String(s ?? '').trim().toUpperCase();
const valid = (rows: Row[]) => rows.filter((r) => String(r.reference ?? '').trim() && r.quantity > 0 && r.length > 0 && r.width > 0 && r.height > 0);

/** Les k premières unités (dans l'ordre des lignes) ; le reste. */
export function takeUnits(rows: Row[], k: number): { fit: Row[]; rest: Row[] } {
  const fit: Row[] = []; const rest: Row[] = [];
  let left = Math.max(0, k);
  for (const r of rows) {
    const take = Math.min(r.quantity, left);
    left -= take;
    if (take > 0) fit.push({ ...r, quantity: take });
    if (r.quantity - take > 0) rest.push({ ...r, quantity: r.quantity - take });
  }
  return { fit, rest };
}

function loadOf(res: OptimizationResult, c: ContainerDefinition, profile: AxleProfile | null): Truckload {
  const fm = floorMeters(res.placedItems, c);
  return {
    fill: res.volumeUtilization, ldm: fm.ldm, ldmCap: fm.containerLength, weight: res.usedWeight, maxWeight: c.maxWeight ?? null,
    axles: res.placedItems.length ? analyzeBalance(c, res.placedItems, profile ?? defaultAxleProfile(c)).status : null, trucks: 1,
  };
}

export interface SimulateInput {
  code: string;
  existing: Row[];
  incoming: Row[];
  /** Véhicule du chargement (mode « un véhicule ») ou flotte de l'entreprise. */
  vehicles: FleetVehicle[];
  single: boolean;
  /** Flotte de l'entreprise : coût d'un camion à part pour les palettes. */
  fleet: FleetVehicle[];
  agencies: Agency[];
  axle?: AxleProfile | null;
  margin?: number;
}

export function simulate({ code, existing, incoming, vehicles, single, fleet, agencies, axle = null, margin = 95 }: SimulateInput): Simulation {
  const agencyMap = new Map(agencies.map((a) => [a.code, a]));
  const mine = valid(existing); const theirs = valid(incoming);
  const total = units(theirs);
  const known = new Set(mine.map((r) => up(r.destination)).filter(Boolean));
  const stopsAdded = [...new Set(theirs.map((r) => up(r.destination)).filter((d) => d && !known.has(d)))];
  const empty: Truckload = { fill: 0, ldm: 0, ldmCap: 0, weight: 0, maxWeight: null, axles: null, trucks: 0 };
  const base = { code, total, stopsAdded, fitRows: [] as Row[], restRows: theirs, fit: 0, all: false, tight: false, saving: 0, costAlone: 0, before: empty, after: empty };
  if (!theirs.length) return { ...base, ok: false, error: 'Aucune palette' };

  const alone = evaluate(theirs, fleet.length ? fleet : vehicles);
  const costAlone = alone.ev.ok ? alone.ev.cost : 0;
  const merge = (rows: Row[]) => mergeRows([
    { id: 'a', code, label: null, status: 'new', departure_at: null, input: { rows: mine } },
    { id: 'b', code: '+', label: null, status: 'new', departure_at: null, input: { rows } },
  ], agencyMap);

  // Un seul véhicule : tout se joue dans ce camion (calcul 3D direct, détail complet).
  if (single || vehicles.length === 1) {
    const c = vehicles[0]?.container;
    if (!c) return { ...base, ok: false, error: 'Aucun véhicule' };
    const run = (rows: Row[]) => optimize(c, rowsToDefinitions(merge(rows)), OPTS);
    const before = mine.length ? loadOf(optimize(c, rowsToDefinitions(merge([])), OPTS), c, axle) : { ...empty, ldmCap: c.length / 1000, maxWeight: c.maxWeight ?? null, trucks: 1 };
    let res = run(theirs);
    let fit = total;
    if (res.unpackedItems.length) {
      // Tout ne rentre pas : plus grand nombre de palettes (dans l'ordre des lignes) qui rentrent sans rien retirer
      // du chargement (dichotomie : quelques calculs).
      let lo = 0; let hi = total - 1; let best = run([]);
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const r = run(takeUnits(theirs, mid).fit);
        if (!r.unpackedItems.length) { lo = mid; best = r; } else hi = mid - 1;
      }
      fit = lo; res = best;
    }
    const { fit: fitRows, rest: restRows } = takeUnits(theirs, fit);
    const after = loadOf(res, c, axle);
    const all = fit === total && total > 0;
    const tight = after.fill * 100 > margin || (after.maxWeight ? (after.weight / after.maxWeight) * 100 > margin : false);
    // Tout rentre : le camion à part est évité. Ajout partiel : il en faut encore un pour le reste.
    const saving = all ? Math.round(costAlone * 100) / 100 : 0;
    return { ...base, ok: true, fit, all, tight, before, after, fitRows, restRows, saving, costAlone };
  }

  // Flotte : on compare la flotte calculée avant / après, et un camion à part pour les palettes.
  const b = evaluate(mine, vehicles); const a = evaluate(merge(theirs), vehicles);
  const agg = (ev: typeof a.ev, plan: typeof a.plan): Truckload => {
    const cap = plan.trucks.reduce((s, t) => s + t.container.length * t.container.width * t.container.height, 0);
    const used = plan.trucks.reduce((s, t) => s + t.volumeUtilization * t.container.length * t.container.width * t.container.height, 0);
    return {
      fill: cap ? used / cap : 0, ldm: 0, ldmCap: plan.trucks.reduce((s, t) => s + t.container.length / 1000, 0),
      weight: plan.trucks.reduce((s, t) => s + t.weight, 0), maxWeight: plan.trucks.reduce((s, t) => s + (t.container.maxWeight ?? 0), 0) || null,
      axles: null, trucks: ev.trucks.length,
    };
  };
  if (!a.ev.ok) return { ...base, ok: false, error: a.ev.reason, costAlone };
  const before = agg(b.ev, b.plan); const after = agg(a.ev, a.plan);
  const all = after.trucks <= before.trucks;
  const saving = Math.round(((b.ev.ok ? b.ev.cost : 0) + costAlone - a.ev.cost) * 100) / 100;
  const tight = after.fill * 100 > margin;
  return { ...base, ok: true, fit: all ? total : 0, all, tight, before, after, fitRows: all ? theirs : [], restRows: all ? [] : theirs, saving: Math.max(0, saving), costAlone };
}

/** Meilleurs d'abord : tout rentre, puis l'économie, puis le moins d'arrêts ajoutés. */
export function sortSimulations(list: Simulation[]): Simulation[] {
  return [...list].sort((x, y) => Number(y.ok) - Number(x.ok) || Number(y.all) - Number(x.all) || y.saving - x.saving
    || x.stopsAdded.length - y.stopsAdded.length || y.fit - x.fit);
}
