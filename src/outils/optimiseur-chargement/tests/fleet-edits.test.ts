// Flotte retouchée à la main : ce qui est enregistré est ce qui est réellement chargé, et tout se rouvre à l'identique.
import { describe, it, expect } from 'vitest';
import { planFleet } from '../engine/fleet';
import { optimizeWithInsights } from '../engine/optimizer';
import { CONTAINER_PRESETS } from '../constants/containers';
import { removeItem } from '../manual/editPlan';
import { applyFleetEdits, splitFleetEdits, type PlanEdit } from '../manual/fleetEdits';
// @ts-ignore — module JS sans types
import { guidesWithEdits } from '../guide/fleetGuides';
import { decodePlan, encodePlan } from '../guide/planLink';
import { buildWaybills, notLoaded } from '../../lettre-voiture/waybill';
import { ssccRefs } from '../../etiquette-sscc/workspace';

const semi = CONTAINER_PRESETS.find((c) => c.id === 'semi')!;
const pallet = (id: string, quantity: number, stop: number, destination: string) => ({ id, reference: id.toUpperCase(), quantity, stop, destination, length: 1200, width: 800, height: 1500, weight: 400, rotationMode: 'HORIZONTAL' as const, stackable: false });
const plan = planFleet([pallet('a', 30, 1, 'Lille'), pallet('b', 30, 2, 'Lyon')], [{ container: semi, cost: 1 }]);
const base = (i: number) => optimizeWithInsights(plan.trucks[i].container, plan.trucks[i].definitions, {});
/** Retire les n premiers colis d'une ligne dans le camion i. */
const without = (i: number, id: string, n: number): PlanEdit => {
  let placed = base(i).placedItems; const staged = [];
  for (const it of placed.filter((p) => p.definitionId === id).slice(0, n)) { const r = removeItem(placed, it.id); placed = r.placed; staged.push(r.removed!); }
  return { placed, staged, touched: [] };
};
const roundTrip = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe('flotte retouchée à la main', () => {
  it('la flotte de test a deux camions', () => { expect(plan.trucks.map((t) => t.units)).toEqual([30, 30]); });

  it('sans retouche, la flotte est celle du calcul', () => { expect(applyFleetEdits(plan, {})).toBe(plan); });

  it('quantités, poids, remplissage et non chargés suivent les colis retirés', () => {
    const f = applyFleetEdits(plan, { 1: without(0, 'a', 4) });
    expect(f.trucks.map((t) => [t.units, t.weight, t.definitions.map((d) => d.quantity)])).toEqual([[26, 26 * 400, [26]], [30, 30 * 400, [30]]]);
    expect(f.trucks[0].volumeUtilization).toBeCloseTo(plan.trucks[0].volumeUtilization * 26 / 30);
    expect(f.trucks[1]).toBe(plan.trucks[1]);
    expect(f.unplaced).toEqual([{ definitionId: 'a', reference: 'A', quantity: 4, reason: 'retiré à la main', byHand: true }]);
  });

  it('camion entièrement vidé : plus de colis, plus d’arrêt, le camion reste numéroté', () => {
    const f = applyFleetEdits(plan, { 2: without(1, 'b', 30) });
    expect(f.trucks[1]).toMatchObject({ index: 2, units: 0, weight: 0, volumeUtilization: 0, stops: [], destinations: [], definitions: [] });
  });

  it('enregistrer puis rouvrir redonne le plan calculé, les retouches, et la même flotte chargée', () => {
    const edits = { 1: without(0, 'a', 4), 2: without(1, 'b', 30) };
    const saved = roundTrip(applyFleetEdits(plan, edits));
    const again = splitFleetEdits(saved);
    expect(again.plan).toEqual(roundTrip(plan));
    expect(again.edits).toEqual(roundTrip(edits));
    expect(roundTrip(applyFleetEdits(again.plan, again.edits))).toEqual(saved);
    expect(splitFleetEdits(plan)).toEqual({ plan, edits: {} }); // flottes enregistrées avant : inchangées
  });

  it('le guide du cariste est refait pour le camion retouché seulement', async () => {
    const guides = await Promise.all(plan.trucks.map(async (t, i) => ({ index: t.index, label: `${t.index}. Semi`, units: 30, guide: await encodePlan(t.container, base(i).placedItems) })));
    const out = await guidesWithEdits(guides, plan.trucks, { 1: without(0, 'a', 4) }, (i: number) => base(i - 1), 'fr');
    expect([out[0].units, (await decodePlan(out[0].guide)).items.length]).toEqual([26, 26]);
    expect(out[1]).toBe(guides[1]);
    const empty = await guidesWithEdits(guides, plan.trucks, { 1: without(0, 'a', 30) }, (i: number) => base(i - 1), 'fr');
    expect((await decodePlan(empty[0].guide)).items).toEqual([]);
  });

  it('lettres de voiture : les colis retirés n’y figurent plus, un camion vidé n’a pas de lettre', () => {
    const rows = [{ id: 'a', reference: 'A', quantity: 30, length: 120, width: 80, height: 150, weight: 400, destination: 'Lille', stop: 1 }, { id: 'b', reference: 'B', quantity: 30, length: 120, width: 80, height: 150, weight: 400, destination: 'Lyon', stop: 2 }];
    const doc = (edits: Record<number, PlanEdit>) => ({ code: 'CH-1', input: { rows }, result: { plan: { fleet: roundTrip(applyFleetEdits(plan, edits)) } } });
    const letters = (d: ReturnType<typeof doc>) => buildWaybills({ shipment: d, items: [], refs: ssccRefs([]), palletizations: [], site: null, today: '2026-12-26' }).map((w) => [w.truck, w.receiver.name, w.lines[0].packages]);
    expect(letters(doc({}))).toEqual([[1, 'Lille', 30], [2, 'Lyon', 30]]);
    expect(letters(doc({ 1: without(0, 'a', 4) }))).toEqual([[1, 'Lille', 26], [2, 'Lyon', 30]]);
    const emptied = doc({ 2: without(1, 'b', 30) });
    expect([letters(emptied), notLoaded(emptied)]).toEqual([[[1, 'Lille', 30]], 30]);
  });
});
