// Retouches à la main dans une flotte (un plan 3D par camion).
//
// La flotte enregistrée est la flotte RÉELLEMENT CHARGÉE : quantités, poids et remplissage de chaque camion tiennent
// compte des colis déplacés ou retirés. Tout ce qui la lit (lettre de voiture, API, coût transporteur, cartes) est donc
// juste sans rien savoir des retouches. Chaque camion retouché garde à côté (edit) ses positions et ce qui était calculé,
// pour rouvrir le chargement à l'identique et pouvoir revenir au plan calculé.
//
//   applyFleetEdits(calculée, retouches) → chargée        splitFleetEdits(chargée) → { plan calculé, retouches }

import type { FleetPlan, FleetTruck } from '../engine/fleet';
import type { PlacedItem } from '../engine/types';
import { N_ } from '../../../shared/i18n/core';

/** Retouches d'un plan : colis placés, colis retirés (zone d'attente), colis déplacés. */
export interface PlanEdit { placed: PlacedItem[]; staged: PlacedItem[]; touched: string[] }
/** Retouches par n° de camion. */
export type FleetEdits = Record<number, PlanEdit>;

type Computed = Pick<FleetTruck, 'definitions' | 'units' | 'weight' | 'volumeUtilization' | 'weightUtilization' | 'stops' | 'destinations'>;
export type LoadedTruck = FleetTruck & { edit?: PlanEdit & { computed: Computed } };
export type LoadedFleet = Omit<FleetPlan, 'trucks' | 'unplaced'> & {
  trucks: LoadedTruck[]; unplaced: (FleetPlan['unplaced'][number] & { byHand?: boolean })[];
};

export const REMOVED_BY_HAND = N_('retiré à la main');

const volume = (p: { length: number; width: number; height: number }) => p.length * p.width * p.height;

function loadedTruck(t: FleetTruck, e: PlanEdit): LoadedTruck {
  const qty = new Map<string, number>();
  for (const p of e.placed) qty.set(p.definitionId, (qty.get(p.definitionId) ?? 0) + 1);
  const definitions = t.definitions.map((d) => ({ ...d, quantity: qty.get(d.id) ?? 0 })).filter((d) => d.quantity > 0);
  const weight = e.placed.reduce((s, p) => s + p.weight, 0);
  const { definitions: defs, units, weight: w, volumeUtilization, weightUtilization, stops, destinations } = t;
  return {
    ...t, definitions, units: e.placed.length, weight: Math.round(weight),
    volumeUtilization: e.placed.reduce((s, p) => s + volume(p), 0) / volume(t.container),
    weightUtilization: t.container.maxWeight ? weight / t.container.maxWeight : null,
    stops: [...new Set(definitions.map((d) => d.stop ?? 1))].sort((a, b) => a - b),
    destinations: [...new Set(definitions.map((d) => d.destination ?? '').filter(Boolean))],
    edit: { ...e, computed: { definitions: defs, units, weight: w, volumeUtilization, weightUtilization, stops, destinations } },
  };
}

/** Flotte chargée : la flotte calculée, corrigée des retouches. Sans retouche : la flotte calculée elle-même. */
export function applyFleetEdits(plan: FleetPlan, edits: FleetEdits): LoadedFleet {
  if (!plan.trucks.some((t) => edits[t.index])) return plan;
  const removed = new Map<string, LoadedFleet['unplaced'][number]>();
  const trucks = plan.trucks.map((t) => {
    const e = edits[t.index];
    if (!e) return t;
    const out = loadedTruck(t, e);
    for (const d of t.definitions) {
      const gone = d.quantity - (out.definitions.find((x) => x.id === d.id)?.quantity ?? 0);
      if (gone <= 0) continue;
      const u = removed.get(d.id) ?? { definitionId: d.id, reference: d.reference, quantity: 0, reason: REMOVED_BY_HAND, byHand: true };
      removed.set(d.id, { ...u, quantity: u.quantity + gone });
    }
    return out;
  });
  return { ...plan, trucks, unplaced: [...plan.unplaced, ...removed.values()] };
}

/** Inverse : flotte enregistrée → flotte calculée + retouches. */
export function splitFleetEdits(saved: LoadedFleet): { plan: FleetPlan; edits: FleetEdits } {
  const edits: FleetEdits = {};
  if (!saved.trucks.some((t) => t.edit)) return { plan: saved, edits };
  const trucks = saved.trucks.map(({ edit, ...t }) => {
    if (!edit) return t;
    const { computed, ...e } = edit;
    edits[t.index] = e;
    return { ...t, ...computed };
  });
  return { plan: { ...saved, trucks, unplaced: saved.unplaced.filter((u) => !u.byHand) }, edits };
}
