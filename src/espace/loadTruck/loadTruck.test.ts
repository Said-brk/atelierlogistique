import { describe, it, expect } from 'vitest';
import { matchCandidate, rankCandidates, criteriaOf, deptOf, defaultCarrier, DEFAULT_CRITERIA, type Criteria } from './criteria';
import { simulate, takeUnits, sortSimulations } from './simulate';
import { toToolReferences, defaultReferences } from '../../shared/references/defaults';

const agencies = [
  { code: 'LYO', city: 'Lyon', postalCode: '69007', tour: 'NORD' },
  { code: 'VIL', city: 'Villeurbanne', postalCode: '69100', tour: 'NORD' },
  { code: 'LYO2', city: 'Lyon', postalCode: '69003', tour: null },
  { code: 'GRE', city: 'Grenoble', postalCode: '38000', tour: 'SUD' },
];
const ctx = { departure: '2026-12-16', carrier: null, dests: ['LYO'], agencies };
const ship = (code: string, departure_at: string | null, dests: string[], extra = {}) => ({ code, departure_at, input: { rows: dests.map((destination) => ({ destination, quantity: 2 })) }, ...extra });
const crit = (p: Partial<Criteria>): Criteria => ({ ...DEFAULT_CRITERIA, sameDay: false, tour: false, ...p });

describe('Charger le camion — critères', () => {
  it('département : métropole, Corse, outre-mer', () => {
    expect(deptOf('69007')).toBe('69');
    expect(deptOf('20090')).toBe('2A');
    expect(deptOf('20200')).toBe('2B');
    expect(deptOf('97400')).toBe('974');
    expect(deptOf('')).toBeNull();
  });

  it('date : même jour, ±1 jour', () => {
    expect(matchCandidate(ship('A', '2026-12-16T08:00:00Z', []), ctx, crit({ sameDay: true })).ok).toBe(true);
    expect(matchCandidate(ship('B', '2026-12-17', []), ctx, crit({ sameDay: true })).ok).toBe(false);
    expect(matchCandidate(ship('B', '2026-12-17', []), ctx, crit({ sameDay: true, nearDay: true })).ok).toBe(true);
    expect(matchCandidate(ship('C', null, []), ctx, crit({ sameDay: true })).ok).toBe(false);
    expect(matchCandidate(ship('C', null, []), ctx, crit({})).ok).toBe(true);
  });

  it('lieu : un des critères cochés suffit', () => {
    const vil = ship('V', '2026-12-16', ['VIL']);
    expect(matchCandidate(vil, ctx, crit({ dest: true })).ok).toBe(false);
    expect(matchCandidate(vil, ctx, crit({ city: true })).ok).toBe(false);
    expect(matchCandidate(vil, ctx, crit({ dept: true })).ok).toBe(true);
    expect(matchCandidate(vil, ctx, crit({ tour: true })).ok).toBe(true);
    expect(matchCandidate(ship('L', null, ['LYO2']), ctx, crit({ city: true, tour: true })).hits).toEqual(['city', 'dept']);
    expect(matchCandidate(ship('G', null, ['GRE']), ctx, crit({ dest: true, city: true, dept: true, tour: true })).ok).toBe(false);
    // Tournée choisie sur le chargement
    expect(matchCandidate(ship('T', null, ['XXX'], { tour: 'NORD' }), ctx, crit({ tour: true })).ok).toBe(true);
  });

  it('transporteur : strict quand il est choisi', () => {
    const c = { ...ctx, carrier: 'GEO' };
    expect(matchCandidate(ship('A', null, [], { carrier: 'geo' }), c, crit({ carrier: true })).ok).toBe(true);
    expect(matchCandidate(ship('B', null, [], { carrier: 'DHL' }), c, crit({ carrier: true })).ok).toBe(false);
    expect(matchCandidate(ship('B', null, [], { carrier: 'DHL' }), ctx, crit({ carrier: true })).ok).toBe(true);
  });

  it('tri : jour le plus proche, puis le plus de critères', () => {
    const list = [ship('A', '2026-12-17', ['LYO']), ship('B', '2026-12-16', ['GRE']), ship('C', '2026-12-16', ['LYO'])];
    expect(rankCandidates(list, ctx, crit({ nearDay: true })).map((x) => x.shipment.code)).toEqual(['C', 'B', 'A']);
  });

  it('réglages enregistrés et transporteur par défaut', () => {
    expect(criteriaOf({ lt_city: true, lt_sameDay: false, lt_margin: 90 })).toMatchObject({ city: true, sameDay: false, tour: true, margin: 90 });
    expect(criteriaOf({ lt_margin: 10 }).margin).toBe(95);
    expect(defaultCarrier(['LYO', 'VIL'], agencies, [{ code: 'NORD', carrier: 'GEO' }])).toBe('GEO');
    expect(defaultCarrier(['LYO', 'GRE'], agencies, [{ code: 'NORD', carrier: 'GEO' }, { code: 'SUD', carrier: 'DHL' }])).toBeNull();
  });
});

const refs = toToolReferences(defaultReferences());
const fleet = refs.vehicles.filter((v) => v.active && !v.container.id.startsWith('40') && v.container.id !== '20ft').map((v) => ({ container: v.container, cost: v.cost }));
const semi = fleet.find((v) => v.container.id === 'semi')!;
const pal = (id: string, n: number, dest: string) => ({ id, reference: `PAL-${id}`, quantity: n, length: 120, width: 80, height: 150, weight: 300, stop: 1, destination: dest, rotationMode: 'HORIZONTAL', stackable: false });

describe('Charger le camion — simulation', () => {
  it('prend les k premières unités', () => {
    const { fit, rest } = takeUnits([pal('a', 3, 'X'), pal('b', 2, 'Y')], 4);
    expect(fit.map((r) => [r.id, r.quantity])).toEqual([['a', 3], ['b', 1]]);
    expect(rest.map((r) => [r.id, r.quantity])).toEqual([['b', 1]]);
  });

  it('tout rentre dans la semi : remplissage avant → après, arrêt ajouté, camion à part évité', () => {
    const s = simulate({ code: 'PL-1', existing: [pal('1', 20, 'LYO')], incoming: [pal('p', 9, 'VIL')], vehicles: [semi], single: true, fleet, agencies: [] });
    expect(s.ok).toBe(true);
    expect(s.all).toBe(true);
    expect(s.fit).toBe(9);
    expect(s.after.fill).toBeGreaterThan(s.before.fill);
    expect(s.after.ldm).toBeGreaterThan(s.before.ldm);
    expect(s.stopsAdded).toEqual(['VIL']);
    expect(s.saving).toBeGreaterThan(0);
    expect(s.after.axles).not.toBeNull();
  }, 60000);

  it('ajout partiel : ce qui rentre ici, le reste dans un nouveau chargement', () => {
    const s = simulate({ code: 'PL-2', existing: [pal('1', 30, 'LYO')], incoming: [pal('p', 9, 'LYO')], vehicles: [semi], single: true, fleet, agencies: [] });
    expect(s.all).toBe(false);
    expect(s.fit).toBeGreaterThan(0);
    expect(s.fit).toBeLessThan(9);
    expect(s.fitRows.reduce((n, r) => n + r.quantity, 0) + s.restRows.reduce((n, r) => n + r.quantity, 0)).toBe(9);
    expect(s.stopsAdded).toEqual([]);
    expect(s.saving).toBe(0);
  }, 60000);

  it('tri : tout rentre d’abord, puis l’économie', () => {
    const base = { ok: true, all: false, saving: 0, stopsAdded: [], fit: 0 } as never;
    const out = sortSimulations([{ ...(base as object), code: 'A' }, { ...(base as object), code: 'B', all: true, saving: 10 }, { ...(base as object), code: 'C', all: true, saving: 50 }] as never);
    expect(out.map((x) => x.code)).toEqual(['C', 'B', 'A']);
  });
});
