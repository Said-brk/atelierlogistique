// Ce qui est réellement chargé : la règle commune à la lettre de voiture, à la liste de colisage et au DESADV.
import { describe, it, expect } from 'vitest';
import { loadingOf, notLoaded, isPlanned, type LoadDoc } from '../loaded';

const rows = [{ id: 'a', reference: 'A', quantity: 3 }, { id: 'b', reference: 'B', quantity: 2, stop: 2 }];
const doc = (plan: unknown, input = {}): LoadDoc => ({ input: { rows, ...input }, result: plan ? { plan: plan as never } : null });
const at = (...ids: string[]) => ids.map((id) => ({ id, definitionId: id.split('#')[0] }));

describe('ce qui est réellement chargé', () => {
  it('un véhicule : on sait quelles unités sont placées', () => {
    const base = { placedItems: at('a#0', 'a#1', 'a#2', 'b#0', 'b#1') };
    expect(loadingOf(doc({ base })).of('a')).toEqual({ qty: 3, units: [0, 1, 2] });
    const l = loadingOf(doc({ base, manual: { placed: at('a#2', 'a#0', 'b#1') } }));
    expect([l.of('a'), l.of('b')]).toEqual([{ qty: 2, units: [0, 2] }, { qty: 1, units: [1] }]);
  });

  it('plan vide, plan absent, arrêt retiré', () => {
    expect([notLoaded(doc({ base: { placedItems: [] } })), isPlanned(doc({ base: { placedItems: [] } }))]).toEqual([5, true]);
    expect([notLoaded(doc(null)), isPlanned(doc(null))]).toEqual([0, false]);
    expect(loadingOf(doc(null, { excludedStops: [2] })).of('b')).toEqual({ qty: 0, units: [] });
  });

  it('flotte : unités connues si la ligne tient dans un seul camion, même retouché', () => {
    const fleet = { trucks: [{ index: 1, definitions: [{ id: 'a', quantity: 3 }] }, { index: 2, definitions: [{ id: 'b', quantity: 2 }] }] };
    expect(loadingOf(doc({ fleet })).of('b')).toEqual({ qty: 2, units: [0, 1] });
    const edited = { trucks: [{ index: 1, definitions: [{ id: 'a', quantity: 2 }], edit: { placed: at('a#0', 'a#2'), computed: { definitions: [{ id: 'a', quantity: 3 }] } } }, fleet.trucks[1]] };
    expect([loadingOf(doc({ fleet: edited })).of('a'), notLoaded(doc({ fleet: edited }))]).toEqual([{ qty: 2, units: [0, 2] }, 1]);
  });

  it('flotte : ligne répartie sur deux camions — tout chargé : connu ; une partie retirée : on ne sait pas lesquelles', () => {
    const split = { trucks: [{ index: 1, definitions: [{ id: 'a', quantity: 2 }] }, { index: 2, definitions: [{ id: 'a', quantity: 1 }, { id: 'b', quantity: 2 }] }] };
    expect(loadingOf(doc({ fleet: split })).of('a')).toEqual({ qty: 3, units: [0, 1, 2] });
    const edited = { trucks: [{ index: 1, definitions: [{ id: 'a', quantity: 1 }], edit: { placed: at('a#1'), computed: { definitions: [{ id: 'a', quantity: 2 }] } } }, split.trucks[1]] };
    expect(loadingOf(doc({ fleet: edited })).of('a')).toEqual({ qty: 2, units: null });
  });
});
