import { describe, it, expect } from 'vitest';
import { ssccRefs, workspaceInput, applyDestination, applyArticle, missingForDestination, grossWeightKg } from '../workspace';
import { buildLabels } from '../label';
import { validKey, toGtin14 } from '../gs1';
import { demoReferences } from '../../../espace/demo/demoData';
import { defaultReferences } from '../../../shared/references/defaults';

const items = () => [...defaultReferences(), ...demoReferences('fr')] as never;

describe('étiquettes SSCC dans l’espace', () => {
  it('démo : GLN et GTIN valides, préfixe et site par défaut', () => {
    const r = ssccRefs(items());
    expect(r.settings.prefix).toBe('3012345');
    expect(r.sites.find((s) => s.isDefault)?.code).toBe('RUNGIS');
    for (const p of [...r.sites, ...r.destinations]) expect(validKey(p.gln, 13)).toBe(true);
    for (const a of r.articles) expect(toGtin14(a.gtin)).toBe(a.gtin);
    expect(r.palletTare.eur).toBe(25);
  });
  it('remplissage automatique : destination + article → étiquette complète sans erreur', () => {
    const r = ssccRefs(items());
    let input = workspaceInput(r, 'kg');
    expect(input.from).toContain('Rungis');
    const dest = r.destinations.find((d) => d.code === 'LYO')!;
    input = applyDestination(input, dest, r, 'FR');
    expect(input.shipToPost).toBe('69960');
    expect(input.shipToGln).toBe(dest.gln);
    expect(input.dateKind).toBe('17'); // date imposée par le client
    expect(input.to).not.toContain('FR'); // même pays que l'expéditeur
    const art = r.articles.find((a) => a.code === 'EAU-6X15')!;
    input = applyArticle({ ...input, units: '84', batch: 'L1', date: '2027-06-30' }, art, r, dest);
    expect(input.units).toBe('84');
    expect(input.weight).toBe('798'); // 84 × 9,5 (poids des colis)
    expect(input.dateKind).toBe('17');
    const b = buildLabels(input);
    expect(b.errors).toEqual([]);
    expect(b.labels[0].fields.some((f) => f.value === dest.gln)).toBe(true); // en clair par défaut
    const coded = buildLabels({ ...input, shipBarcodes: true });
    expect(coded.labels[0].bars.map((x) => x.hri).join(' ')).toContain('(410) ' + dest.gln);
  });
  it('n° de commande obligatoire pour un client', () => {
    const r = ssccRefs(items());
    const par = r.destinations.find((d) => d.code === 'PAR')!;
    const input = applyDestination(workspaceInput(r, 'kg'), par, r);
    expect(missingForDestination(input, par)).toEqual(['order']);
    expect(missingForDestination({ ...input, order: 'CDE1' }, par)).toEqual([]);
  });
  it('sans préfixe : identifiant interne ; poids en lb', () => {
    const r = ssccRefs([] as never);
    expect(workspaceInput(r, 'kg').mode).toBe('internal');
    expect(grossWeightKg({ code: 'a', label: 'a', gtin: '', unitWeight: 2, dateKind: '', batch: false }, 10, 20)).toBe(40);
    const r2 = ssccRefs(items());
    const lb = applyArticle({ ...workspaceInput(r2, 'lb'), units: '84' }, r2.articles[0], r2, null);
    expect(Number(lb.weight)).toBeCloseTo(798 / 0.45359237, 0);
  });
});
