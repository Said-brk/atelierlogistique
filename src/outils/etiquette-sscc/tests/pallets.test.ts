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

function demoPlan(): PlanPallet[] {
  const pz = demoPalletizations('fr')[0];
  const supports = defaultReferences().filter((i) => i.kind === 'pallet').map((i) => ({ id: i.code, label: i.label, ...(i.data as object), available: true }));
  const res = palletizeMulti(rowsToDefinitions(pz.rows), supports.filter((s: any) => s.length > 0) as never, { fullPalletsFirst: true, separateStops: true, oneFormatPerStop: true, oneFormatPerShipment: false, forcedByDefinition: {}, forcedByStop: {} });
  return res.pallets as never;
}

describe('étiquettes SSCC d’une palettisation', () => {
  it('articles de démo retrouvés par désignation (lignes de palettisation)', () => {
    for (const r of demoPalletizations('fr')[0].rows.filter((x) => x.reference !== 'Carton 25')) expect(findArticle(refs, r.reference)?.gtin).toMatch(/^\d{14}$/);
    expect(findArticle(refs, 'eau-6x15')?.code).toBe('EAU-6X15');
  });
  it('chaque palette du plan démo donne une étiquette valide', () => {
    const pallets = demoPlan();
    expect(pallets.length).toBeGreaterThan(3);
    pallets.forEach((p, i) => {
      const { input, warnings } = palletInput(p, '', refs, { base, order: 'CDE-DEMO-0417' });
      const b = buildLabels({ ...input, mode: 'gs1', prefix: '3012345', extension: '0', serial: String(1000 + i), count: '1' });
      expect(b.errors).toEqual([]);
      expect(warnings.filter((w) => w !== 'articleUnknown')).toEqual([]);
      if (p.contents.length === 1 && p.contents[0].reference !== 'Carton 25') expect(input.gtin).toMatch(/^\d{14}$/);
      if (p.contents.length > 1) expect(input.gtin).toBe('');
      expect(Number(input.weight)).toBeCloseTo(p.totalWeight, 0);
    });
  });
  it('SSCC réutilisés si la palette est identique, annulés sinon', () => {
    const [a, b] = demoPlan();
    const stored = [
      { id: '1', sscc: '1'.repeat(18), pallet_ref: a.id, signature: palletSignature(a), status: 'active', print_count: 1 },
      { id: '2', sscc: '2'.repeat(18), pallet_ref: b.id, signature: 'autre', status: 'active', print_count: 1 },
      { id: '3', sscc: '3'.repeat(18), pallet_ref: 'PAL-999', signature: 'x', status: 'active', print_count: 1 },
    ];
    const plan = planAssignments([a, b], stored);
    expect(plan.reuse.get(a.id)?.id).toBe('1');
    expect(plan.fresh.map((p) => p.id)).toEqual([b.id]);
    expect(plan.cancel.map((c) => c.id).sort()).toEqual(['2', '3']);
  });
  it('destination inconnue : texte libre et alerte', () => {
    const p = { ...demoPlan()[0], destination: 'Client X' };
    const { input, warnings } = palletInput(p, '', refs, { base });
    expect(input.to).toBe('Client X');
    expect(warnings).toContain('destUnknown');
  });
});
