import { describe, it, expect } from 'vitest';
import { ssccRefs } from '../etiquette-sscc/workspace';
import { applyEdits, buildWaybills, cityLine, copiesOf, countryCode, describes, isPlanned, issuesOf, kindOf, maxLines, notLoaded, numberOf, printedLines, totalsOf, waybillSettings, type WaybillShipment } from './waybill';

const item = (kind: string, code: string, label: string, data: Record<string, unknown> = {}) => ({ kind, code, label, data, active: true, sort: 1 });
const items = [
  item('site', 'RUN', 'Entrepôt Rungis', { address: '1 rue de la Tour', postalCode: '94150', city: 'Rungis', country: 'FR', isDefault: true }),
  item('agency', 'LIL', 'Lille Lesquin', { address: 'rue des Saules', postalCode: '59810', city: 'Lesquin', country: 'France' }),
  item('agency', 'BRU', 'Bruxelles', { address: 'quai 3', postalCode: '1000', city: 'Bruxelles', country: 'Belgique' }),
  item('carrier', 'TX', 'Transports X', { address: '3 rue du Port', postalCode: '69200', city: 'Vénissieux', country: 'FR', regId: '123 456 789' }),
  item('article', 'CAFE', 'Café 1 kg'), item('article', 'EAU', 'Pack eau'),
];
const refs = ssccRefs(items);
const row = (id: string, p: Record<string, unknown> = {}) => ({ id, reference: id, quantity: 2, length: 120, width: 80, height: 100, weight: 300, destination: 'LIL', stop: 1, ...p });
const load = (rows: Record<string, unknown>[], plan: unknown = null, more = {}): WaybillShipment =>
  ({ code: 'PL-1', carrier: 'TX', departure_at: '2026-12-26T08:00:00Z', input: { rows: rows as never }, result: { summary: { vehicle: 'Semi' }, plan: plan as never }, ...more });
const build = (shipment: WaybillShipment, more = {}) => buildWaybills({ shipment, items, refs, palletizations: [], site: refs.sites[0], today: '2026-12-25', ...more });

describe('lettres de voiture', () => {
  it('une lettre par lieu de livraison, dans l’ordre des arrêts, préremplie', () => {
    const w = build(load([row('a', { destination: 'BRU', stop: 2 }), row('CAFE'), row('c', { destination: 'Lille Lesquin', reference: 'EAU' })]));
    expect(w.map((x) => x.receiver.name)).toEqual(['Lille Lesquin', 'Bruxelles']);
    expect(w[0]).toMatchObject({ pickupDate: '2026-12-26', issuedPlace: 'Rungis', issuedDate: '2026-12-25', truck: null, truckLabel: 'Semi', sender: { city: 'Rungis' }, carrier: { regId: '123 456 789' } });
    expect(w[0].lines.map((l) => [l.nature, l.packages, l.packaging, l.weightKg, l.volumeM3])).toEqual([['Café 1 kg', 2, 'Palette', 600, 1.92], ['Pack eau', 2, 'Palette', 600, 1.92]]);
    expect(totalsOf(w[0])).toEqual({ packages: 4, units: null, weightKg: 1200, volumeM3: 3.84 });
  });

  it('nationale ou CMR selon les pays, quelle que soit leur écriture ; numéro et exemplaires suivent', () => {
    expect([countryCode('france'), countryCode('FR'), countryCode('Belgium'), countryCode('Espagne'), countryCode('')]).toEqual(['FR', 'FR', 'BE', 'ES', '']);
    const [lil, bru] = build(load([row('a'), row('b', { destination: 'BRU', stop: 2 })]));
    expect([kindOf(lil), kindOf(bru)]).toEqual(['national', 'cmr']);
    expect([numberOf(lil, 'national', 'PL-1'), numberOf(bru, 'cmr', 'PL-1')]).toEqual(['LV-PL-1-1', 'CMR-PL-1-2']);
    const set = waybillSettings(items);
    expect([copiesOf('national', set), copiesOf('cmr', set)]).toEqual([3, 4]);
    expect(copiesOf('cmr', waybillSettings([item('setting', 'waybill', '', { copies: 2 })]))).toBe(2);
  });

  it('seul ce qui est placé dans le plan figure sur la lettre ; les retouches à la main priment', () => {
    const base = { placedItems: [{ definitionId: 'a' }, { definitionId: 'a' }, { definitionId: 'b' }] };
    const s = load([row('a'), row('b')], { base });
    expect(build(s)[0].lines.map((l) => l.packages)).toEqual([2, 1]);
    expect(notLoaded(s)).toBe(1);
    const m = load([row('a'), row('b')], { base, manual: { placed: [{ definitionId: 'a' }] } });
    expect(build(m)[0].lines.map((l) => [l.id, l.packages])).toEqual([['row:a', 1]]);
    expect(notLoaded(load([row('a')]))).toBe(0); // pas de plan : tout est repris
  });

  it('plan calculé mais vide : aucune lettre, tout est signalé comme non chargé', () => {
    const base = { placedItems: Array.from({ length: 10 }, () => ({ definitionId: 'a' })) };
    const rows = [row('a', { quantity: 10 })];
    const emptied = load(rows, { base, manual: { placed: [] } });          // les 10 retirés à la main
    expect([build(emptied), notLoaded(emptied)]).toEqual([[], 10]);
    const one = load(rows, { base, manual: { placed: [{ definitionId: 'a' }] } });
    expect([totalsOf(build(one)[0]).packages, notLoaded(one)]).toEqual([1, 9]);
    const nothingFits = load(rows, { base: { placedItems: [] }, manual: null }); // rien ne rentre
    expect([build(nothingFits), notLoaded(nothingFits)]).toEqual([[], 10]);
    const fleet = load(rows, { fleet: { trucks: [{ index: 1, definitions: [] }] } });
    expect([build(fleet), notLoaded(fleet)]).toEqual([[], 10]);
  });

  it('sans plan : toutes les lignes, sauf les arrêts retirés, et l’écran en est averti', () => {
    const rows = [row('a'), row('b', { destination: 'BRU', stop: 2 })];
    const none = load(rows, null, { result: null });
    expect([build(none).length, notLoaded(none), isPlanned(none)]).toEqual([2, 0, false]);
    const without = { ...none, input: { rows: rows as never, excludedStops: [2] } };
    expect([build(without).map((w) => w.receiver.name), notLoaded(without)]).toEqual([['Lille Lesquin'], 2]);
    const other = load(rows, { base: { placedItems: [{ definitionId: 'ancienne-ligne' }] } }); // plan d'autres lignes
    expect([build(other).length, isPlanned(other)]).toEqual([2, false]);
    expect(isPlanned(load(rows, { base: { placedItems: [] } }))).toBe(true);
  });

  it('résumé enregistré sans le détail du plan', () => {
    const summary = (packed: number, unpacked: number) => load([row('a')], null, { result: { summary: { vehicle: 'Semi', packed, unpacked }, plan: null } });
    expect([build(summary(0, 2)), isPlanned(summary(0, 2))]).toEqual([[], true]);                                    // rien de chargé
    expect([totalsOf(build(summary(2, 0))[0]).packages, isPlanned(summary(2, 0))]).toEqual([2, true]);               // tout est chargé
    expect([totalsOf(build(summary(1, 1))[0]).packages, isPlanned(summary(1, 1))]).toEqual([2, false]);              // on ne sait pas lesquels
  });

  it('flotte : une lettre par camion et par destination', () => {
    const w = build(load([row('a', { quantity: 5 }), row('b', { destination: 'BRU', stop: 2 })], { fleet: { trucks: [
      { index: 1, container: { label: 'Semi' }, definitions: [{ id: 'a', quantity: 4 }] },
      { index: 2, container: { label: 'Porteur' }, definitions: [{ id: 'a', quantity: 1 }, { id: 'b', quantity: 2 }] },
    ] } }));
    expect(w.map((x) => [x.index, x.truck, x.truckLabel, x.receiver.name, totalsOf(x).packages])).toEqual([[1, 1, 'Semi', 'Lille Lesquin', 4], [2, 2, 'Porteur', 'Lille Lesquin', 1], [3, 2, 'Porteur', 'Bruxelles', 2]]);
  });

  it('palettisation : une ligne, support, articles contenus, nombre de colis, commande', () => {
    const pz = { id: 'p', code: 'PZ-1', external_id: 'CMD-9', rows: [{ id: 'r1', reference: 'CAFE' }, { id: 'r2', reference: 'EAU' }], specs: [{ id: 'eur', label: 'EUR 120×80' }],
      pallets: [{ id: 'P1', specId: 'eur', contents: [{ definitionId: 'r1', reference: 'CAFE', quantity: 40 }] }, { id: 'P2', specId: 'eur', contents: [{ definitionId: 'r2~0', reference: 'EAU', quantity: 30 }] }] as never };
    const rows = [row('x', { quantity: 1, origin: 'PZ-1', unitIds: ['P1'] }), row('y', { quantity: 1, origin: 'PZ-1', unitIds: ['P2'], weight: 200 })];
    const [w] = build(load(rows), { palletizations: [pz], listDoc: 'Liste de colisage' });
    expect(w.lines).toEqual([{ id: 'pz:PZ-1', marks: 'PZ-1', packages: 2, packaging: 'Palette EUR 120×80', nature: 'Café 1 kg, Pack eau', weightKg: 500, volumeM3: 1.92, units: 70 }]);
    expect([w.orders, w.docs]).toEqual([['CMD-9'], 'Liste de colisage']);
    // Une palette retirée du camion : la nature et le nombre de colis sont ceux de la palette restante.
    const both = [row('x', { quantity: 2, origin: 'PZ-1', unitIds: ['P1', 'P2'] })];
    const [left] = build(load(both, { base: { placedItems: [{ id: 'x#1', definitionId: 'x' }] } }), { palletizations: [pz] });
    expect(left.lines[0]).toMatchObject({ packages: 1, nature: 'Pack eau', units: 30 });
  });

  it('nature : article, sinon référence rédigée, sinon réglage ; un code n’est jamais pris pour une nature', () => {
    expect([describes('Café moulu'), describes('PAL-0012'), describes('Palette 3'), describes('CARTON-LIL-DPH')]).toEqual([true, false, false, false]);
    const rows = [row('a', { reference: 'Textile en rouleaux' }), row('b', { reference: 'PAL-7', length: 60, width: 40 })];
    expect(build(load(rows))[0].lines.map((l) => [l.nature, l.packaging])).toEqual([['Textile en rouleaux', 'Palette'], ['', 'Colis']]);
    const set = [...items, item('setting', 'waybill', '', { nature: 'Épicerie', instructions: 'Hayon', payment: 'receiver' })];
    expect(build(load(rows), { items: set })[0]).toMatchObject({ instructions: 'Hayon', payment: 'receiver', lines: [{ nature: 'Textile en rouleaux' }, { nature: 'Épicerie' }] });
  });

  it('ce qui manque est listé, puis disparaît une fois complété sur la lettre', () => {
    const [w] = build(load([row('PAL-7', { destination: 'Chez Dupont' })], null, { carrier: null, departure_at: null }));
    expect(issuesOf(w, 'national')).toEqual(['carrier', 'receiverUnknown', 'pickupDate', 'nature']);
    const done = applyEdits(w, {
      common: { pickupDate: '2026-12-28', nature: 'Mobilier' }, carrier: { name: 'Y', address: 'z', city: 'Lyon', regId: '1' },
      letters: { [w.key]: { receiver: { address: 'rue A', city: 'Lens' }, lines: { 'row:PAL-7': { weightKg: 50 } } } },
    });
    expect(issuesOf(done, 'national')).toEqual([]);
    expect(done.lines[0]).toMatchObject({ nature: 'Mobilier', weightKg: 50, packages: 2 });
    expect(w.lines[0].weightKg).toBe(600); // les données du chargement ne bougent pas
  });

  it('cabotage : transporteur étranger sur un trajet national, immatriculation et livraison demandées', () => {
    const [w] = build(load([row('CAFE')]));
    expect(issuesOf(w, 'national')).toEqual([]);
    const es = applyEdits(w, { carrier: { country: 'Espagne' } });
    expect(issuesOf(es, 'national')).toEqual(['cabotage']);
    expect(issuesOf(applyEdits(es, { trucks: { 0: { plate: '1234 ABC' } }, letters: { [w.key]: { deliveryDate: '2026-12-27' } } }), 'national')).toEqual([]);
  });

  it('beaucoup de lignes : les dernières sont réunies sans perdre le total', () => {
    const [w] = build(load(Array.from({ length: 20 }, (_, i) => row(`l${i}`))));
    const p = printedLines(w, maxLines('national'), (n) => `${n} autres`);
    expect([p.length, p[11].marks, p[11].packages]).toEqual([12, '9 autres', 18]);
    expect(totalsOf({ ...w, lines: p })).toEqual(totalsOf(w));
  });

  it('ville : code postal après la ville pour les pays anglo-saxons', () => {
    const [w] = build(load([row('CAFE')]));
    expect(cityLine(w.sender)).toBe('94150 Rungis');
    expect(cityLine({ ...w.sender, city: 'Newark', postalCode: 'NJ 07105', country: 'USA' })).toBe('Newark, NJ 07105');
  });

  it('chargement vide : aucune lettre', () => { expect(build(load([]))).toEqual([]); });
});
