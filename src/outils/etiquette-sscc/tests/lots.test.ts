import { describe, it, expect } from 'vitest';
import { lineLots, lotTotals, splitByLot, lotsOfContent, baseRowId } from '../../palettisation/lots';
import { ssccRefs, workspaceInput } from '../workspace';
import { palletInput } from '../pallets';
import { buildLabels } from '../label';
import { palletizeMulti } from '../../palettisation/engine/palletize';
import { rowsToDefinitions } from '../../optimiseur-chargement/uiHelpers';
import { demoReferences } from '../../../espace/demo/demoData';
import { defaultReferences } from '../../../shared/references/defaults';

const row = { id: 'r1', reference: 'Pack eau 6 × 1,5 L', quantity: 300, length: 30, width: 20, height: 33, weight: 9.5, rotationMode: 'HORIZONTAL', stackable: true, floorOnly: false, stop: 1, destination: 'PAR',
  lots: [{ qty: 260, batch: 'A', bestBefore: '2030-01-31', dateKind: '15' }, { qty: 30, batch: 'B', bestBefore: '2030-02-28', dateKind: '15' }] };

describe('lots d’une ligne de colis', () => {
  it('répartition et reste sans lot', () => {
    expect(lineLots(row)).toHaveLength(2);
    expect(lotTotals(row)).toEqual({ qty: 300, assigned: 290, rest: 10 });
    expect(lineLots({ id: 'x', reference: 'x', quantity: 4, batch: 'L1' })).toEqual([{ qty: 4, batch: 'L1', bestBefore: '', dateKind: '' }]);
  });
  it('découpage pour le calcul : un lot = une ligne, + reliquat', () => {
    const out = splitByLot([row, { ...row, id: 'r2', lots: [] }]);
    expect(out.map((r) => [r.id, r.quantity])).toEqual([['r1~0', 260], ['r1~1', 30], ['r1~r', 10], ['r2', 300]]);
    expect(out[0].reference).toBe('Pack eau 6 × 1,5 L · A');
    expect(baseRowId('r1~1')).toBe('r1');
    expect(lotsOfContent('r1~1', row)[0].batch).toBe('B');
    expect(lotsOfContent('r1~r', row)).toEqual([]);
    expect(lotsOfContent('r1', row)).toHaveLength(2);
  });
  it('palettes d’un seul lot : lot et date en code-barres', () => {
    const refs = ssccRefs([...defaultReferences(), ...demoReferences('fr')] as never);
    const supports = defaultReferences().filter((i) => i.kind === 'pallet').map((i) => ({ id: i.code, label: i.label, ...(i.data as object), available: true })).filter((s: any) => s.id === 'eur') as never;
    const res = palletizeMulti(rowsToDefinitions(splitByLot([row]) as never), supports, { fullPalletsFirst: true, separateStops: true, oneFormatPerStop: true, oneFormatPerShipment: false, forcedByDefinition: {}, forcedByStop: {} } as never);
    const base = workspaceInput(refs, 'kg');
    const single = res.pallets.filter((p) => p.contents.length === 1 && p.contents[0].definitionId === 'r1~0');
    expect(single.length).toBeGreaterThan(0);
    const { input } = palletInput(single[0] as never, '', refs, { base, lines: [row as never] });
    expect(input.batch).toBe('A');
    const hri = buildLabels({ ...input, mode: 'gs1', prefix: '3012345', extension: '0', serial: '1', count: '1' }).labels[0].bars.map((b) => b.hri).join(' ');
    expect(hri).toContain('(10) A');
    expect(hri).toContain('(15) 300131');
  });
});
