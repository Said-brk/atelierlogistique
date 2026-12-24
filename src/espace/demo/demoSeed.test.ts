import { describe, it, expect, vi, beforeEach } from 'vitest';
import { defaultReferences } from '../../shared/references/defaults';

// Base en mémoire : juste ce qu'utilisent les données de démonstration (filtres, insertions, suppressions en cascade).
type Row = Record<string, any>;
const db: Record<string, Row[]> = {};
let seq = 0;
const like = (v: unknown, pat: string) => String(v ?? '').startsWith(pat.replace(/[*%]$/, ''));

function from(table: string) {
  const rows = () => (db[table] ??= []);
  const tests: ((r: Row) => boolean)[] = [];
  let op: { kind: 'select' | 'insert' | 'update' | 'delete'; payload?: any } = { kind: 'select' };
  let max = Infinity; let one: '' | 'single' | 'maybe' = '';
  const run = () => {
    if (op.kind === 'insert') {
      const added = [op.payload].flat().map((r: Row) => { seq += 1; return { id: `${table}-${seq}`, code: `N-${seq}`, shipment_id: null, merged_into: null, ...r }; });
      rows().push(...added);
      return { data: one ? added[0] : added, error: null, count: added.length };
    }
    const hit = rows().filter((r) => tests.every((f) => f(r)));
    if (op.kind === 'update') hit.forEach((r) => Object.assign(r, op.payload));
    if (op.kind === 'delete') db[table] = rows().filter((r) => !hit.includes(r));
    const out = hit.slice(0, max);
    return { data: one ? out[0] ?? null : out, error: null, count: hit.length };
  };
  const q: Row = {
    select: () => q, insert: (p: any) => { op = { kind: 'insert', payload: p }; return q; }, update: (p: any) => { op = { kind: 'update', payload: p }; return q; }, delete: () => { op = { kind: 'delete' }; return q; },
    eq: (k: string, v: any) => { tests.push((r) => r[k] === v); return q; }, in: (k: string, v: any[]) => { tests.push((r) => v.includes(r[k])); return q; },
    is: (k: string, v: any) => { tests.push((r) => (r[k] ?? null) === v); return q; },
    or: (e: string) => { const pats = e.split(',').map((x) => x.replace('label.like.', '')); tests.push((r) => pats.some((p) => like(r.label, p))); return q; },
    limit: (n: number) => { max = n; return q; }, single: () => { one = 'single'; return q; }, maybeSingle: () => { one = 'maybe'; return q; },
    then: (ok: any, ko: any) => Promise.resolve().then(run).then(ok, ko),
  };
  return q;
}
const sb = {
  from,
  rpc: async (fn: string, a: Row) => {
    if (fn === 'reserve_sscc_serials') return { data: 1, error: null };
    const t = fn === 'delete_shipment' ? 'shipments' : 'palletizations';
    const doc = (db[t] ?? []).find((r) => r.id === a.p_id);
    if (!doc) return { data: null, error: { message: 'Chargement introuvable' } }; // comme la fonction SQL
    if (t === 'shipments') {
      db.palletizations = (db.palletizations ?? []).filter((p) => p.shipment_id !== doc.id);
      db.shipments = db.shipments.filter((s) => s.merged_into !== doc.code);
    }
    db[t] = db[t].filter((r) => r.id !== doc.id);
    return { data: {}, error: null };
  },
  storage: { from: () => ({ remove: async () => ({}) }) },
};
vi.mock('../../shared/account/supabase', () => ({ getSupabase: async () => sb, accountEnabled: true, hasStoredSession: () => true }));

const demo = await import('./demoData');
const ORG = 'o1';
const start = () => { Object.keys(db).forEach((k) => delete db[k]); seq = 0; db.reference_items = defaultReferences().map((r, i) => ({ id: `d${i}`, org_id: ORG, ...r })) as Row[]; };
const linkedTo = (s: Row) => db.palletizations.filter((p) => p.shipment_id === s.id).length;

describe('création des données de démonstration', () => {
  beforeEach(start);
  for (const lang of ['fr', 'en'] as const) {
    it(`${lang} : 4 chargements calculés (2 avec palettisation, 2 sans) et 3 palettisations`, async () => {
      await demo.seedDemoData(ORG, lang);
      expect(db.palletizations).toHaveLength(3);
      expect(db.shipments).toHaveLength(4);
      expect(db.shipments.map(linkedTo).sort()).toEqual([0, 0, 1, 1]);
      expect(db.palletizations.filter((p) => !p.shipment_id).map((p) => p.label)).toEqual([demo.demoLoadTruckLabel(lang)]); // libre : « Charger le camion »
      for (const s of db.shipments) {
        expect(s.result.summary.unpacked).toBe(0);      // tout rentre
        expect(s.carrier_cost).toBeGreaterThan(0);      // coût transporteur calculé
      }
      expect(db.pallet_labels.length).toBeGreaterThan(0); // SSCC de la livraison magasins
      expect(await demo.demoStatus(ORG)).toMatchObject({ present: true, surplus: 0, ssccMissing: false });
    }, 120000);
  }
});

describe('allègement d’une ancienne démonstration', () => {
  it('retire l’historique, garde le paramétrage et les documents de l’entreprise', async () => {
    start();
    await demo.seedDemoData(ORG, 'fr');
    // Ancienne version : pas de chargement « export », mais un historique, un regroupement et deux camions du jour.
    const exp = db.shipments.find((s) => s.label.includes('Export Marseille'))!;
    db.shipments = db.shipments.filter((s) => s !== exp);
    db.palletizations.forEach((p) => { if (p.shipment_id === exp.id) p.shipment_id = null; });
    const add = (label: string, more: Row = {}) => { const s = { id: `x${db.shipments.length}`, code: `X-${db.shipments.length}`, org_id: ORG, label, status: 'loaded', merged_into: null, ...more }; db.shipments.push(s); return s; };
    for (let i = 1; i <= 14; i++) add(`DÉMO · Historique ${i}`);
    const group = add('DÉMO · Historique · regroupement');
    add('DÉMO · Historique · regroupé A', { merged_into: group.code, status: 'cancelled' }); add('DÉMO · Historique · regroupé B', { merged_into: group.code, status: 'cancelled' });
    const day = add('DÉMO · Tournée Sud du jour : camion à compléter', { status: 'new' }); add('DÉMO · Lyon express : semi presque pleine');
    const mine = add('Mon chargement'); const copy = add('Copie de DÉMO · Historique 1');
    db.palletizations.push({ id: 'pz-mine', org_id: ORG, label: 'Ma palettisation', shipment_id: day.id });
    const refs = JSON.stringify(db.reference_items);

    expect((await demo.demoStatus(ORG)).surplus).toBe(19);
    expect(await demo.lightenDemoData(ORG, 'fr')).toBe(19);

    expect(JSON.stringify(db.reference_items)).toBe(refs);
    expect(db.shipments).toEqual(expect.arrayContaining([mine, copy]));
    expect(db.shipments.filter((s) => s.label.startsWith('DÉMO · '))).toHaveLength(4);
    expect(db.palletizations.filter((p) => p.label.startsWith('DÉMO · '))).toHaveLength(3);
    expect(db.palletizations.find((p) => p.id === 'pz-mine')).toMatchObject({ shipment_id: null }); // détachée, pas supprimée
    expect(await demo.demoStatus(ORG)).toMatchObject({ surplus: 0, ssccMissing: false });
  }, 120000);
  it('retirer toute la démonstration marche encore, regroupement compris', async () => {
    start();
    await demo.seedDemoData(ORG, 'fr');
    db.shipments.push({ id: 'g', code: 'G', org_id: ORG, label: 'DÉMO · Historique · regroupement', merged_into: null }, { id: 'ga', code: 'GA', org_id: ORG, label: 'DÉMO · Historique · regroupé A', merged_into: 'G' });
    await demo.removeDemoData(ORG);
    expect(db.shipments).toHaveLength(0); expect(db.palletizations).toHaveLength(0);
    expect(db.reference_items.some((r) => r.code === 'DEMO-MESS')).toBe(false);
  }, 120000);
});
