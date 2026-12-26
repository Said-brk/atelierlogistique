import { describe, it, expect } from 'vitest';
import { ssccRefs } from '../workspace';
import { buildDispatch, dispatchCsv, desadvEdifact, toLatin1, latin1Bytes } from '../dispatch';
import { loadingOf } from '../../optimiseur-chargement/loaded';

const item = (kind: string, code: string, label: string, data: Record<string, unknown>) => ({ kind, code, label, data, active: true, sort: 1 });
const refs = ssccRefs([
  item('site', 'RUNGIS', 'Entrepôt Rungis', { gln: '3012345000019', isDefault: true }),
  item('agency', 'LYON', 'Plateforme Lyon', { gln: '3098765000017', buyerGln: '3098765000000' }),
  item('agency', 'NANTES', 'Magasin Nantes', {}),
  item('article', 'EAU6', 'Pack eau 6 × 1,5 L', { gtin: '3012345000123', dateKind: '15', batch: true }),
]);
const site = refs.sites[0];
const pz = {
  id: 'pz1', code: 'PZ-1', external_id: 'CMD-77',
  rows: [{ id: 'r1', reference: 'EAU6', quantity: 100, lots: [{ qty: 60, batch: 'A1', bestBefore: '2027-06-30', dateKind: '15' }, { qty: 40, batch: 'B2', bestBefore: '2027-07-31', dateKind: '15' }] }],
  pallets: [
    { index: 0, id: 'PAL-001', specId: 'EUR', destination: 'LYON', stop: 1, totalWeight: 612.3, contents: [{ definitionId: 'r1~0', reference: 'EAU6 · A1', quantity: 60 }] },
    { index: 1, id: 'PAL-002', specId: 'EUR', destination: 'LYON', stop: 1, totalWeight: 410, contents: [{ definitionId: 'r1~1', reference: 'EAU6 · B2', quantity: 40 }] },
  ],
};
const labels = [
  { palletization_id: 'pz1', pallet_ref: 'PAL-001', sscc: '330123450000000017', status: 'active', gross_weight: 612.3 },
  { palletization_id: 'pz1', pallet_ref: 'PAL-002', sscc: '330123450000000024', status: 'cancelled', gross_weight: 410 },
];
const shipment = {
  code: 'PL-ABC', external_id: 'EXP-9', departure_at: '2026-12-15T06:00:00Z', carrier: 'GEFCO',
  rows: [
    { id: 'p1', reference: 'EAU6', quantity: 6, origin: 'PZ-1', destination: 'LYON' },
    { id: 'x1', reference: 'Carton SAV', quantity: 3, weight: 4, length: 40, destination: 'NANTES' },
  ],
};

describe('liste de colisage', () => {
  const d = buildDispatch({ shipment, palletizations: [pz], labels, refs, site });

  it('regroupe par destination : palettes avec SSCC, lots et colis hors palette', () => {
    expect(d.groups.map((g) => [g.name, g.totals.pallets, g.totals.units])).toEqual([['Plateforme Lyon', 2, 100], ['Magasin Nantes', 0, 3]]);
    const [lyon, nantes] = d.groups;
    expect(lyon.orders).toEqual(['CMD-77']);
    expect(lyon.pallets[0]).toMatchObject({ sscc: '330123450000000017', grossKg: 612.3, lines: [{ gtin: '03012345000123', batch: 'A1', bestBefore: '2027-06-30', qty: 60 }] });
    expect(lyon.pallets[1].sscc).toBe(''); // SSCC annulé : palette à réétiqueter
    expect(nantes.loose).toEqual([expect.objectContaining({ reference: 'Carton SAV', qty: 3, gtin: '' })]);
    expect(nantes.totals.grossKg).toBe(12);
    expect(d.totals).toEqual({ pallets: 2, units: 103, grossKg: 1034.3 });
  });

  it('alertes : palettes sans étiquette, destination sans GLN', () => {
    expect(d.warnings).toEqual(expect.arrayContaining(['unlabeled:PZ-1', 'noGln:Magasin Nantes']));
    expect(d.warnings).not.toContain('noSiteGln');
  });

  it('lots inconnus sur la palette (règle décochée) : une ligne, alerte', () => {
    const whole = { ...pz, pallets: [{ ...pz.pallets[0], contents: [{ definitionId: 'r1', reference: 'EAU6', quantity: 90 }] }] };
    const x = buildDispatch({ shipment: { code: 'PL-2' }, palletizations: [whole], labels: [], refs, site });
    expect(x.groups[0].pallets[0].lines).toEqual([expect.objectContaining({ qty: 90, batch: '' })]);
    expect(x.warnings).toContain('lotsUnknown:EAU6');
  });

  it('CSV : une ligne par palette × lot, séparateur et décimales françaises', () => {
    const csv = dispatchCsv(d, 'fr').replace(/^﻿/, '').split('\r\n');
    expect(csv).toHaveLength(4);
    expect(csv[1]).toBe('PL-ABC;2026-12-15;Plateforme Lyon;3098765000017;CMD-77;330123450000000017;PAL-001;PZ-1;EUR;612,3;EAU6;03012345000123;Pack eau 6 × 1,5 L;60;A1;DDM;2027-06-30');
    expect(dispatchCsv(d, 'en').split('\r\n')[1]).toContain(',612.3,');
  });

  it('DESADV EANCOM : SSCC, lot, DDM, commandeur, compteur de segments', () => {
    const { files, skipped } = desadvEdifact(d, { now: new Date('2026-12-14T16:05:00Z'), interchangeRef: 'REF1' });
    expect(skipped).toEqual(['Magasin Nantes']);
    expect(files).toHaveLength(1);
    const { edi, receiver } = files[0];
    expect(receiver).toBe('3098765000000');
    const seg = edi.trim().split('\n');
    expect(seg[1]).toBe("UNB+UNOC:3+3012345000019:14+3098765000000:14+261214:1605+REF1'");
    expect(seg).toEqual(expect.arrayContaining([
      "BGM+351+PL-ABC-1+9'", "DTM+11:20261215:102'", "RFF+ON:CMD-77'", "NAD+BY+3098765000000::9'", "NAD+DP+3098765000017::9'",
      "PAC+2++201'", "MEA+PD+AAB+KGM:612.3'", "GIN+BJ+330123450000000017'", "LIN+1++03012345000123:SRV'", "QTY+12:60'",
      "DTM+361:20270630:102'", "GIN+BX+A1'", "CNT+2:2'",
    ]));
    const unh = seg.findIndex((s) => s.startsWith('UNH'));
    const unt = seg.findIndex((s) => s.startsWith('UNT'));
    expect(seg[unt]).toBe(`UNT+${unt - unh + 1}+1'`);
    expect(seg.at(-1)).toBe("UNZ+1+REF1'");
  });

  it('EDIFACT : caractères spéciaux échappés ; pas de GLN expéditeur = pas de fichier', () => {
    const x = buildDispatch({ shipment: { ...shipment, carrier: "D'Artagnan+Fils" }, palletizations: [pz], labels, refs, site });
    expect(desadvEdifact(x).files[0].edi).toContain("NAD+CA+++D?'Artagnan?+Fils'");
    const noSite = buildDispatch({ shipment, palletizations: [pz], labels, refs, site: null });
    expect(noSite.warnings).toContain('noSiteGln');
    expect(desadvEdifact(noSite).files).toEqual([]);
  });

  it('jeu de caractères UNOC : accents gardés, le reste converti ; octets Latin-1', () => {
    expect(toLatin1('Bœuf 5 € — Ünïcode ✓ é')).toBe('Boeuf 5 EUR - Ünïcode ? é');
    expect([...latin1Bytes('é×')]).toEqual([0xe9, 0xd7]);
  });
});

describe('liste de colisage et DESADV : seulement ce qui est chargé', () => {
  // Ligne « p1 » : les 2 palettes de PZ-1 ; « x1 » : 3 colis hors palettisation.
  const rows = [{ ...shipment.rows[0], quantity: 2, unitIds: ['PAL-001', 'PAL-002'] }, shipment.rows[1]];
  const both = labels.map((l) => ({ ...l, status: 'active' }));
  const at = (...ids: string[]) => ids.map((id) => ({ id, definitionId: id.split('#')[0] }));
  const base = { placedItems: at('p1#0', 'p1#1', 'x1#0', 'x1#1', 'x1#2') };
  const build = (plan: unknown) => buildDispatch({ shipment: { ...shipment, rows }, palletizations: [pz], labels: both, refs, site, loaded: loadingOf({ input: { rows }, result: plan ? { plan: plan as never } : null }) });
  const edi = (d: ReturnType<typeof build>) => desadvEdifact(d).files.map((f) => f.edi).join('');

  it('tout est chargé : comme avant, sans alerte de plus', () => {
    const d = build({ base });
    expect(d.totals).toEqual({ pallets: 2, units: 103, grossKg: 1034.3 });
    expect(d.warnings.filter((w) => /noPlan|leftOut|unsure/.test(w))).toEqual([]);
  });

  it('palette retirée du camion : ni dans la liste, ni dans le DESADV, et nommée', () => {
    const d = build({ base, manual: { placed: at('p1#1', 'x1#0') } });
    expect(d.groups.map((g) => [g.name, g.pallets.map((p) => p.ref), g.loose.map((l) => l.qty)])).toEqual([['Plateforme Lyon', ['PAL-002'], []], ['Magasin Nantes', [], [1]]]);
    expect(d.warnings).toEqual(expect.arrayContaining(['leftOut:PZ-1:PAL-001', 'leftOutLoose:2']));
    expect(edi(d)).toContain('330123450000000024'); expect(edi(d)).not.toContain('330123450000000017');
    expect(dispatchCsv(d)).not.toContain('PAL-001');
    expect(d.unsure).toBe(false);
  });

  it('camion vide : rien à expédier, aucun DESADV', () => {
    const d = build({ base, manual: { placed: [] } });
    expect([d.groups, d.totals.pallets, desadvEdifact(d).files]).toEqual([[], 0, []]);
  });

  it('pas de plan calculé : tout est repris, et signalé', () => {
    const d = build(null);
    expect([d.totals.pallets, d.warnings.includes('noPlan')]).toEqual([2, true]);
  });

  it('ligne répartie entre deux camions et chargée en partie : nombre juste, palettes à vérifier', () => {
    const fleet = { trucks: [{ index: 1, definitions: [], edit: { placed: [], computed: { definitions: [{ id: 'p1', quantity: 1 }] } } }, { index: 2, definitions: [{ id: 'p1', quantity: 1 }, { id: 'x1', quantity: 3 }] }] };
    const d = build({ fleet });
    expect([d.totals.pallets, d.unsure, d.warnings.includes('unsure:PZ-1:1:2')]).toEqual([1, true, true]);
  });

  it('palettes absentes des lignes du chargement : pas expédiées', () => {
    const d = buildDispatch({ shipment: { ...shipment, rows: [rows[1]] }, palletizations: [pz], labels: both, refs, site, loaded: loadingOf({ input: { rows: [rows[1]] }, result: null }) });
    expect([d.totals.pallets, d.warnings.includes('leftOut:PZ-1:PAL-001, PAL-002')]).toEqual([0, true]);
  });
});
