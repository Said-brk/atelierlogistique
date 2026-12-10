import { describe, it, expect } from 'vitest';
import { ssccRefs, workspaceInput } from '../workspace';
import { palletInput, planAssignments, palletSignature, findArticle, type PlanPallet } from '../pallets';
import { buildLabels } from '../label';
import { demoReferences, demoPalletizations } from '../../../espace/demo/demoData';
import { defaultReferences } from '../../../shared/references/defaults';
import { palletizeMulti } from '../../palettisation/engine/palletize';
import { rowsToDefinitions } from '../../optimiseur-chargement/uiHelpers';

const refs = ssccRefs([...defaultReferences(), ...demoReferences('fr')] as never);
const base = workspaceInput(refs, 'kg');
const supports = defaultReferences().filter((i) => i.kind === 'pallet').map((i) => ({ id: i.code, label: i.label, ...(i.data as object), available: true })) as never;
const plan = (k: number): PlanPallet[] => palletizeMulti(rowsToDefinitions(demoPalletizations('fr')[k].rows), supports,
  { fullPalletsFirst: true, separateStops: true, oneFormatPerStop: true, oneFormatPerShipment: false, forcedByDefinition: {}, forcedByStop: {} } as never).pallets as never;
const gs1 = (input: object, i: number) => buildLabels({ ...(input as never), mode: 'gs1', prefix: '3012345', extension: '0', serial: String(1000 + i), count: '1' });

describe('étiquettes SSCC d’une palettisation', () => {
  it('articles de démo retrouvés par désignation ou code', () => {
    for (const r of demoPalletizations('fr')[0].rows.filter((x) => x.reference !== 'Carton 25')) expect(findArticle(refs, r.reference)?.gtin).toMatch(/^\d{14}$/);
    expect(findArticle(refs, 'eau-6x15')?.code).toBe('EAU-6X15');
  });
  it('palettisation magasins : chaque palette donne une étiquette valide', () => {
    const lines = demoPalletizations('fr')[0].rows;
    plan(0).forEach((p, i) => {
      const { input, warnings } = palletInput(p, '', refs, { base, order: 'CDE-DEMO-0417', lines });
      expect(gs1(input, i).errors).toEqual([]);
      expect(warnings).toEqual([]);
      if (p.contents.length > 1) expect(input.gtin).toBe('');
      expect(Number(input.weight)).toBeCloseTo(p.totalWeight, 0);
    });
  });
  it('export : palettes mono-article avec lot et date de la ligne', () => {
    const lines = demoPalletizations('fr')[1].rows;
    const pallets = plan(1);
    const huile = pallets.find((p) => p.contents[0].reference.startsWith('Carton huile'))!;
    const { input } = palletInput(huile, '', refs, { base, lines });
    expect(input.gtin).toMatch(/^\d{14}$/);
    expect(input.batch).toBe('H2611');
    expect(input.date).toMatch(/^\d{4}-03-31$/);
    const hri = gs1(input, 0).labels[0].bars.map((b) => b.hri).join(' ');
    expect(hri).toContain('(10) H2611');
    expect(hri).toContain('(15)');
  });
  it('même article, deux lots : GTIN + total, sans lot ni date', () => {
    const p = { ...plan(1)[0] };
    const ref = p.contents[0].reference;
    p.contents = [{ definitionId: 'x1', reference: ref, quantity: 10 }, { definitionId: 'x2', reference: ref, quantity: 5 }];
    const lines = [{ id: 'x1', batch: 'A', bestBefore: '2030-01-01' }, { id: 'x2', batch: 'B', bestBefore: '2030-01-01' }];
    const { input, warnings } = palletInput(p, '', refs, { base, lines });
    expect(input.gtin).not.toBe('');
    expect(input.units).toBe('15');
    expect(input.batch).toBe('');
    expect(input.date).toBe('2030-01-01');
    expect(warnings).toContain('severalLots');
  });
  it('lot exigé par la fiche article mais absent : alerte', () => {
    const p = plan(1)[0];
    const { warnings } = palletInput(p, '', refs, { base, lines: [] });
    const a = findArticle(refs, p.contents[0].reference)!;
    if (a.dateKind) expect(warnings.some((w) => w.startsWith('dateMissing:'))).toBe(true);
  });
  it('SSCC réutilisés si la palette est identique, annulés sinon', () => {
    const [a, b] = plan(0);
    const stored = [
      { id: '1', sscc: '1'.repeat(18), pallet_ref: a.id, signature: palletSignature(a), status: 'active', print_count: 1 },
      { id: '2', sscc: '2'.repeat(18), pallet_ref: b.id, signature: 'autre', status: 'active', print_count: 1 },
      { id: '3', sscc: '3'.repeat(18), pallet_ref: 'PAL-999', signature: 'x', status: 'active', print_count: 1 },
    ];
    const r = planAssignments([a, b], stored);
    expect(r.reuse.get(a.id)?.id).toBe('1');
    expect(r.fresh.map((p) => p.id)).toEqual([b.id]);
    expect(r.cancel.map((c) => c.id).sort()).toEqual(['2', '3']);
  });
  it('destination inconnue : texte libre et alerte', () => {
    const p = { ...plan(0)[0], destination: 'Client X' };
    const { input, warnings } = palletInput(p, '', refs, { base });
    expect(input.to).toBe('Client X');
    expect(warnings).toContain('destUnknown');
  });
});
