// API v1 : parcours complet sur une base en mémoire (même contrat que Supabase).
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { handle, RATE_LIMIT, type Db, type ApiRequest } from './handler';
import type { ShipmentRow } from './present';

const KEY = 'al_live_test0123456789';
function memoryDb() {
  const keys = [{ id: 'k1', org_id: 'o1', revoked_at: null as string | null, scopes: [], key_hash: createHash('sha256').update(KEY).digest('hex') }];
  const ships: ShipmentRow[] = [];
  const usage: unknown[] = [];
  let n = 0;
  const db: Db = {
    keyByHash: async (h) => keys.find((k) => k.key_hash === h) ?? null,
    touchKey: async () => {},
    logUsage: async (e) => { usage.push(e); },
    findShipment: async (org, ref) => ships.find((s) => (s as any).org_id === org && (s.code === ref || s.external_id === ref)) ?? null,
    insertShipment: async (row) => {
      const s = { id: `s${++n}`, code: `PL-TEST${n}`, version: 1, created_at: 'c', updated_at: 'u', share_token: 'tok', validated_at: null, ...row } as unknown as ShipmentRow;
      ships.push(s); return s;
    },
    updateShipment: async (id, patch) => { const s = ships.find((x) => x.id === id)!; Object.assign(s, patch, { version: s.version + 1 }); return s; },
    listShipments: async (org, q) => ships.filter((s) => (s as any).org_id === org && (!q.status || q.status.includes(s.status))).slice(0, q.limit),
  };
  return { db, keys, ships, usage };
}
const req = (method: string, path: string, body?: unknown, key: string | null = KEY, query = ''): ApiRequest => ({
  method, path, query: new URLSearchParams(query), headers: key ? { authorization: `Bearer ${key}` } : {}, body,
});
const LINES = [
  { id: 'L1', reference: 'PAL-EUR', type: 'pallet', quantity: 6, length: 120, width: 80, height: 150, weight: 450, stop: 1, destination: 'Lyon' },
  { id: 'L2', reference: 'CARTON-A', quantity: 40, length: 60, width: 40, height: 40, weight: 12, stop: 2, destination: 'Mâcon' },
];

describe('API v1', () => {
  it('quota : 429 + Retry-After au-delà de la limite par minute ; compteur en panne = laisse passer', async () => {
    const { db } = memoryDb();
    let calls = RATE_LIMIT;
    db.recentCalls = async () => calls;
    const r = await handle(req('GET', '/shipments'), db);
    expect(r.status).toBe(429);
    expect(r.headers).toEqual({ 'Retry-After': '60' });
    calls = RATE_LIMIT - 1;
    expect((await handle(req('GET', '/shipments'), db)).status).toBe(200);
    db.recentCalls = async () => { throw new Error('panne'); };
    expect((await handle(req('GET', '/shipments'), db)).status).toBe(200);
  });

  it('erreur interne : message générique, sans le détail technique', async () => {
    const { db } = memoryDb();
    db.listShipments = async () => { throw new Error('relation "public.shipments" does not exist'); };
    const err = console.error; console.error = () => {};
    const r = await handle(req('GET', '/shipments'), db);
    console.error = err;
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body)).not.toContain('relation');
  });

  it('santé sans clé ; refus sans clé ou avec une clé révoquée', async () => {
    const { db, keys } = memoryDb();
    expect((await handle(req('GET', '/health', undefined, null), db)).status).toBe(200);
    expect((await handle(req('GET', '/shipments', undefined, null), db)).status).toBe(401);
    keys[0].revoked_at = 'x';
    expect((await handle(req('GET', '/shipments'), db)).status).toBe(401);
  });

  it('erreurs de saisie : toutes renvoyées d’un coup, avec le chemin du champ', async () => {
    const { db } = memoryDb();
    const r = await handle(req('POST', '/shipments', { lines: [{ reference: '', length: -1 }], vehicle: 'navette' }), db);
    expect(r.status).toBe(422);
    const paths = (r.body as any).error.details.map((d: any) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['reference', 'vehicle', 'lines[0].reference', 'lines[0].length', 'lines[0].width']));
  });

  it('brouillon : créé « Nouveau », sans plan ; même référence = mise à jour, pas de doublon', async () => {
    const { db, ships, usage } = memoryDb();
    const r = await handle(req('POST', '/shipments', { reference: 'EXP-1', label: 'Tournée', lines: LINES }), db);
    expect(r.status).toBe(201);
    expect((r.body as any)).toMatchObject({ code: 'PL-TEST1', reference: 'EXP-1', status: 'new', plan: null, links: { dock: null } });
    expect((ships[0].input as any).rows[0]).toMatchObject({ id: 'L1', length: 120, rotationMode: 'HORIZONTAL', floorOnly: true, stackable: true });
    const r2 = await handle(req('POST', '/shipments', { reference: 'EXP-1', lines: LINES.slice(0, 1) }), db);
    expect(r2.status).toBe(200);
    expect(ships).toHaveLength(1);
    expect(usage.at(-1)).toMatchObject({ endpoint: 'POST /v1/shipments', http_status: 200, items: 6 });
  });

  it('auto : plan calculé (même format que l’espace), positions par ligne, lien quai', async () => {
    const { db, ships } = memoryDb();
    const r = await handle(req('POST', '/shipments', { reference: 'EXP-2', mode: 'auto', vehicle: 'semi', lines: LINES }), db);
    const b = r.body as any;
    expect(r.status).toBe(201);
    expect(b.status).toBe('in_progress');
    expect(b.summary).toMatchObject({ vehicles: 1, units_loaded: 46, units_not_loaded: 0 });
    expect(b.links.dock).toBe('https://atelierlogistique.com/q/tok');
    const items = b.plan.vehicles[0].items;
    expect(items).toHaveLength(46);
    expect(items[0]).toMatchObject({ sequence: expect.any(Number), line_id: expect.stringMatching(/^L[12]$/), x: expect.any(Number) });
    expect((ships[0].result as any).plan.guide).toMatch(/^2F/);
    // Lecture par n° ou par référence WMS
    expect((await handle(req('GET', '/shipments/PL-TEST1'), db)).status).toBe(200);
    expect((await handle(req('GET', '/shipments/EXP-2'), db)).body).toMatchObject({ code: 'PL-TEST1' });
  });

  it('auto en flotte : véhicules, coût, lien quai par camion', async () => {
    const { db } = memoryDb();
    const lines = [{ reference: 'PAL', type: 'pallet', quantity: 14, length: 120, width: 80, height: 160, weight: 650, stacking: 'floor_no_top', stop: 1 }];
    const r = await handle(req('POST', '/shipments', { reference: 'EXP-3', mode: 'auto', fleet: [{ vehicle: 'fourgon20', cost: 250 }, { vehicle: 'porteur19', cost: 480 }], lines }), db);
    const b = r.body as any;
    expect(r.status).toBe(201);
    expect(b.plan.vehicles.length).toBeGreaterThan(0);
    expect(b.plan.vehicles.reduce((s: number, v: any) => s + v.units, 0)).toBe(14);
    expect(b.plan.vehicles[0].dock_url).toBe('https://atelierlogistique.com/q/tok?camion=1');
    expect(b.plan.vehicles[0].items.length).toBe(b.plan.vehicles[0].units);
  }, 20000);

  it('validé : renvoi refusé (409) ; liste filtrée ; annulation', async () => {
    const { db } = memoryDb();
    await handle(req('POST', '/shipments', { reference: 'EXP-4', mode: 'auto', validate: true, lines: LINES }), db);
    expect((await handle(req('POST', '/shipments', { reference: 'EXP-4', lines: LINES }), db)).status).toBe(409);
    const list = await handle(req('GET', '/shipments', undefined, KEY, 'status=validated'), db);
    expect((list.body as any).data.map((d: any) => d.reference)).toEqual(['EXP-4']);
    const c = await handle(req('POST', '/shipments/EXP-4/cancel'), db);
    expect((c.body as any)).toMatchObject({ status: 'cancelled', links: { dock: null } });
    expect((await handle(req('GET', '/shipments/inconnu'), db)).status).toBe(404);
  });

  it('véhicules des tables de référence de l’entreprise (codes, coûts, véhicule par défaut)', async () => {
    const { db, ships } = memoryDb();
    db.references = async () => [
      { kind: 'vehicle', code: 'VUL12', label: 'VUL 12 m³', data: { length: 3200, width: 1800, height: 1900, maxWeight: 1200, cost: 180, inFleet: true, axle: null }, active: true, sort: 10 },
      { kind: 'vehicle', code: 'SEMI-FRIGO', label: 'Semi frigo', data: { length: 13300, width: 2460, height: 2550, maxWeight: 22000, cost: 720, inFleet: true, axle: null }, active: true, sort: 20 },
      { kind: 'vehicle', code: 'old', label: 'Ancien', data: { length: 1000, width: 1000, height: 1000, maxWeight: 100, cost: 1 }, active: false, sort: 30 },
    ];
    const one = await handle(req('POST', '/shipments', { reference: 'R-VUL', vehicle: 'VUL12', mode: 'auto', lines: [LINES[1]] }), db);
    expect(one.status).toBe(201);
    expect((ships[0] as any).input.vehicle).toMatchObject({ id: 'VUL12', length: 3200 });
    expect((ships[0] as any).result.summary.vehicle).toBe('VUL 12 m³');
    const def = await handle(req('POST', '/shipments', { reference: 'R-DEF', lines: [LINES[1]] }), db);
    expect((ships[1] as any).input.containerId).toBe('VUL12'); // pas de « semi » : le premier véhicule actif
    expect(def.status).toBe(201);
    const bad = await handle(req('POST', '/shipments', { reference: 'R-BAD', vehicle: 'semi', lines: [LINES[1]] }), db);
    expect((bad.body as any).error.details[0].message).toMatch(/VUL12, SEMI-FRIGO/);
    expect((bad.body as any).error.details[0].message).not.toMatch(/old/);
    await handle(req('POST', '/shipments', { reference: 'R-FLEET', fleet: ['VUL12', 'SEMI-FRIGO'], lines: [LINES[1]] }), db);
    expect((ships[2] as any).input.fleetVehicles.map((v: any) => v.cost)).toEqual([180, 720]);
  });

  it('regroupé : renvoi refusé ; chargé : annulation refusée', async () => {
    const { db, ships } = memoryDb();
    await handle(req('POST', '/shipments', { reference: 'R-M', lines: [LINES[1]] }), db);
    Object.assign(ships[0], { status: 'cancelled', merged_into: 'PL-GROUP1' });
    const again = await handle(req('POST', '/shipments', { reference: 'R-M', lines: [LINES[1]] }), db);
    expect(again.status).toBe(409);
    expect((again.body as any).error.code).toBe('merged');
    expect((await handle(req('GET', '/shipments/R-M'), db)).body).toMatchObject({ status: 'cancelled', merged_into: 'PL-GROUP1' });
    await handle(req('POST', '/shipments', { reference: 'R-L', lines: [LINES[1]] }), db);
    ships[1].status = 'loaded';
    const cancel = await handle(req('POST', '/shipments/R-L/cancel'), db);
    expect(cancel.status).toBe(409);
    expect(ships[1].status).toBe('loaded');
  });

  it('dimensions en mm et véhicule sur mesure', async () => {
    const { db, ships } = memoryDb();
    const r = await handle(req('POST', '/shipments', { reference: 'EXP-5', units: 'mm', vehicle: { label: 'Caisse mobile', length: 7200, width: 2450, height: 2600, max_weight: 8000 }, lines: [{ reference: 'C', length: 600, width: 400, height: 400, weight: 10 }] }), db);
    expect(r.status).toBe(201);
    const input = ships[0].input as any;
    expect(input.rows[0]).toMatchObject({ length: 60, width: 40, height: 40 });
    expect(input).toMatchObject({ containerId: 'custom', custom: { label: 'Caisse mobile', length: 720, maxWeight: 8000 } });
  });
});

describe('API v1 : transporteur et coût théorique', () => {
  it('mode auto + transporteur : coût calculé avec la grille, MPL / palettes / véhicules dans le résumé', async () => {
    const { db, ships } = memoryDb();
    db.references = async () => [
      { kind: 'carrier', code: 'GEO', label: 'Geodis', active: true, sort: 1, data: { billing: 'pallet', rate: 40, fuelPct: 10 } },
    ] as any;
    const r = await handle(req('POST', '/shipments', { reference: 'EXP-T', mode: 'auto', carrier: 'GEO', lines: LINES }), db);
    expect(r.status).toBe(201);
    const s = ships[0] as any;
    expect(s.result.summary).toMatchObject({ pallets: 6, vehicles: [expect.objectContaining({ count: 1 })] });
    expect(s.result.summary.ldm).toBeGreaterThan(0);
    expect(s.carrier).toBe('GEO');
    expect(Number(s.carrier_cost)).toBe(264); // 6 palettes × 40 € + 10 % (les 40 cartons ne sont pas des palettes)
    expect((r.body as any).carrier_cost).toBe(264);
  });
  it('transporteur inconnu : coût vide et erreur explicite', async () => {
    const { db, ships } = memoryDb();
    db.references = async () => [];
    await handle(req('POST', '/shipments', { reference: 'EXP-U', mode: 'auto', carrier: 'XX', lines: LINES }), db);
    expect((ships[0] as any).carrier_cost).toBeNull();
    expect((ships[0] as any).carrier_quote.error).toMatch(/inconnu/);
  });
});
