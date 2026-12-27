import { describe, it, expect } from 'vitest';
import { ssccRefs } from '../etiquette-sscc/workspace';
import { applyEdits, buildWaybills, checkLetters, cityLine, copiesOf, countryCode, describes, isPlanned, issuesOf, kindOf, notLoaded, numberOf, palletRange, totalsOf, waybillSettings, type WaybillShipment } from './waybill';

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

  it('palettisation : une ligne par article, support, nombre de colis, commande', () => {
    const pz = { id: 'p', code: 'PZ-1', external_id: 'CMD-9', rows: [{ id: 'r1', reference: 'CAFE' }, { id: 'r2', reference: 'EAU' }], specs: [{ id: 'eur', label: 'EUR 120×80' }],
      pallets: [{ id: 'P1', specId: 'eur', contents: [{ definitionId: 'r1', reference: 'CAFE', quantity: 40 }] }, { id: 'P2', specId: 'eur', contents: [{ definitionId: 'r2~0', reference: 'EAU', quantity: 30 }] }] as never };
    const rows = [row('x', { quantity: 1, origin: 'PZ-1', unitIds: ['P1'] }), row('y', { quantity: 1, origin: 'PZ-1', unitIds: ['P2'], weight: 200 })];
    const [w] = build(load(rows), { palletizations: [pz], listDoc: 'Liste de colisage' });
expect(w.lines.map((l) => [l.marks, l.packages, l.packaging, l.nature, l.units, l.weightKg, l.volumeM3])).toEqual([['PZ-1 · P1', 1, 'Palette EUR 120×80', 'Café 1 kg', 40, 300, 0.96], ['PZ-1 · P2', 1, 'Palette EUR 120×80', 'Pack eau', 30, 200, 0.96]]);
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

  it('beaucoup de lignes ou d’articles : tout est nommé, rien n’est réuni ni abrégé', () => {
    const [w] = build(load(Array.from({ length: 20 }, (_, i) => row(`l${i}`))));
    expect(w.lines).toHaveLength(20);
    const names = ['Alpha', 'Bravo', 'Carton', 'Delta', 'Echo', 'Fibre'];
    const pz = { id: 'p', code: 'PZ-9', rows: names.map((x, i) => ({ id: `r${i}`, reference: `${x} article`, quantity: 2 })), pallets: [{ id: 'PAL-001', contents: names.map((x, i) => ({ definitionId: `r${i}`, reference: x, quantity: 2 })) }] as never };
    const s = load([row('m', { quantity: 1, origin: 'PZ-9', unitIds: ['PAL-001'] })]);
    const letters = build(s, { palletizations: [pz] });
    for (const x of names) expect(letters[0].lines[0].nature).toContain(`${x} article (2)`);
    expect(checkLetters({ shipment: s, palletizations: [pz], refs }, letters)).toMatchObject({ complete: true, gaps: [] });
  });

  it('ville : code postal après la ville pour les pays anglo-saxons', () => {
    const [w] = build(load([row('CAFE')]));
    expect(cityLine(w.sender)).toBe('94150 Rungis');
    expect(cityLine({ ...w.sender, city: 'Newark', postalCode: 'NJ 07105', country: 'USA' })).toBe('Newark, NJ 07105');
  });

  it('chargement vide : aucune lettre', () => { expect(build(load([]))).toEqual([]); });
});

// Cas réel signalé le 27/12/2026 : 3 articles, 30 palettes, 2 destinations. Le 3e article semblait manquer.
describe('tous les articles sont sur les lettres', () => {
  const pal = (from: number, count: number, contents: [string, number][]) => Array.from({ length: count }, (_, i) => ({ id: `PAL-${String(from + i).padStart(3, '0')}`, specId: 's', contents: contents.map(([definitionId, quantity]) => ({ definitionId, reference: definitionId, quantity })) }));
  const pallets = [...pal(1, 2, [['b', 24]]), ...pal(3, 16, [['p', 3]]), ...pal(19, 1, [['b', 22], ['p', 1]]), ...pal(20, 1, [['p', 1]]), ...pal(21, 10, [['a', 5]])];
  const pz = { id: 'z', code: 'PZ-1', rows: [{ id: 'b', reference: 'Bande résiliente', quantity: '70' }, { id: 'p', reference: 'Plaque BA13', quantity: '50' }, { id: 'a', reference: 'Acoustiplus', quantity: '50' }], specs: [{ id: 's', label: '320×120' }], pallets: pallets as never };
  const ids = (from: number, count: number) => pallets.slice(from - 1, from - 1 + count).map((p) => p.id);
  const line = (id: string, from: number, quantity: number, destination: string, stop: number, weight: number) => row(id, { quantity, destination, stop, weight, origin: 'PZ-1', unitIds: ids(from, quantity) });
  const rows = [line('l1', 1, 2, 'LIL', 1, 217.2), line('l2', 3, 16, 'LIL', 1, 300), line('l3', 19, 1, 'LIL', 1, 291.6), line('l4', 20, 1, 'LIL', 1, 120), line('l5', 21, 10, 'BRU', 2, 92.2)];
  const fleet = (q5 = 10) => ({ fleet: { trucks: [{ index: 1, container: { label: 'Semi' }, definitions: [['l1', 2], ['l2', 16], ['l3', 1], ['l4', 1], ['l5', q5]].map(([id, quantity]) => ({ id, quantity })) }] } });
  const check = (s: WaybillShipment) => checkLetters({ shipment: s, palletizations: [pz], refs }, build(s, { palletizations: [pz] }));

  it('une ligne par article, une par composition mixte, palettes et colis comptés', () => {
    const w = build(load(rows, fleet()), { palletizations: [pz] });
    expect(w.map((x) => [x.receiver.name, x.lines.map((l) => [l.marks, l.packages, l.nature, l.units])])).toEqual([
      ['Lille Lesquin', [['PZ-1 · PAL-001, 002', 2, 'Bande résiliente', 48], ['PZ-1 · PAL-003 → 018, 020', 17, 'Plaque BA13', 49], ['PZ-1 · PAL-019', 1, 'Bande résiliente (22), Plaque BA13 (1)', 23]]],
      ['Bruxelles', [['PZ-1 · PAL-021 → 030', 10, 'Acoustiplus', 50]]],
    ]);
  });

  it('contrôle : colis saisis au départ = colis sur les lettres', () => {
    expect(check(load(rows, fleet()))).toEqual({ complete: true, gaps: [], packages: { onLetters: 30, entered: 30 }, articles: [{ label: 'Bande résiliente', entered: 70, onLetters: 70 }, { label: 'Plaque BA13', entered: 50, onLetters: 50 }, { label: 'Acoustiplus', entered: 50, onLetters: 50 }] });
  });

  it('contrôle : palettes restées à quai ou absentes du chargement, l’écart est chiffré par article', () => {
    expect(check(load(rows, { base: { placedItems: rows.slice(0, 4).flatMap((r) => Array.from({ length: Number(r.quantity) }, (_, k) => ({ id: `${r.id}#${k}`, definitionId: r.id }))) } }))).toMatchObject({ complete: false, packages: { onLetters: 20, entered: 30 }, gaps: [{ label: 'Acoustiplus', entered: 50, onLetters: 0 }] });
    expect(check(load(rows.slice(0, 4)))).toMatchObject({ complete: false, packages: { onLetters: 20, entered: 20 }, gaps: [{ label: 'Acoustiplus', entered: 50, onLetters: 0 }] });
  });

  it('palettes identiques réparties entre deux camions : article et colis justes sur chaque lettre', () => {
    const s = load(rows, { fleet: { trucks: [{ index: 1, definitions: [{ id: 'l5', quantity: 4 }] }, { index: 2, definitions: [['l1', 2], ['l2', 16], ['l3', 1], ['l4', 1], ['l5', 6]].map(([id, quantity]) => ({ id, quantity })) }] } });
    const w = build(s, { palletizations: [pz] });
    expect(w.filter((x) => x.receiver.name === 'Bruxelles').map((x) => [x.truck, x.lines[0].marks, x.lines[0].nature, x.lines[0].units])).toEqual([[1, 'PZ-1', 'Acoustiplus', 20], [2, 'PZ-1', 'Acoustiplus', 30]]);
    expect(check(s).complete).toBe(true);
  });

  it('palettes disparues de la palettisation (recalculée depuis) : la ligne reste nommée et l’écart est signalé', () => {
    const s = load([row('l9', { quantity: 1, reference: 'PAL 5 × Laine de verre · 320×120', origin: 'PZ-1', unitIds: ['PAL-999'] })]);
    expect(build(s, { palletizations: [pz] })[0].lines[0]).toMatchObject({ nature: 'PAL 5 × Laine de verre · 320×120', units: null, packages: 1 });
    expect(check(s).complete).toBe(false);
  });

  it('numéros de palettes : suites réunies', () => {
    expect([palletRange(['PAL-001']), palletRange(['PAL-002', 'PAL-001']), palletRange(['PAL-001', 'PAL-002', 'PAL-003', 'PAL-007']), palletRange(['A', 'B'])]).toEqual(['PAL-001', 'PAL-001, 002', 'PAL-001 → 003, 007', 'A, B']);
  });
});
