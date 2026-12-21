// Données de démonstration d'une nouvelle entreprise (choix « Avec données de démonstration » à la création).
// Ajoute aux tables standard (véhicules, palettes, arrimage, créées par la base) :
//   zones, tournées, agences (adresse, GLN), sites d’expédition, articles (GTIN), réglage SSCC, 2 transporteurs (messagerie avec grille zones × tranches, affrètement au forfait),
//   2 chargements calculés (tournée multi-arrêts, flotte), 2 palettisations calculées, et une expédition prête :
//   palettes de la 1re palettisation dans un chargement, étiquetées SSCC (liste de colisage et DESADV).
// Les plans sont calculés ici avec les mêmes moteurs que l'écran et l'API : ils s'ouvrent prêts à l'emploi.
// Chargé à la demande (import dynamique) : rien dans le paquet principal.

import { getSupabase } from '../../shared/account/supabase';
import { toToolReferences } from '../../shared/references/defaults';
import { parseShipment } from '../../api/v1/schema';
import { computePlan } from '../../api/v1/compute';
import { quote, factsOf, routeOf, vehicleSizesOf } from '../../shared/carriers/pricing';
import { palletizeMulti } from '../../outils/palettisation/engine/palletize';
import { rowsToDefinitions } from '../../outils/optimiseur-chargement/uiHelpers';
import { gs1CheckDigit, makeSscc } from '../../outils/etiquette-sscc/gs1';
import { palletsToLoadRecords } from '../../outils/palettisation/engine/toLoad';
import { palletSignature } from '../../outils/etiquette-sscc/pallets';

/** Préfixe GS1 de démonstration (exemple officiel GS1 France) : à remplacer par le vrai avant d'imprimer. */
export const DEMO_GS1_PREFIX = '3012345';
const withKey = (body) => body + gs1CheckDigit(body);
const demoGln = (n) => withKey(`${DEMO_GS1_PREFIX}${String(n).padStart(5, '0')}`);   // 13 chiffres
const demoGtin = (n) => withKey(`0${DEMO_GS1_PREFIX}${String(n).padStart(5, '0')}`); // 14 chiffres

const T = (lang, fr, en) => (lang === 'en' ? en : fr);
const fail = (error) => { if (error) throw new Error(error.message); };
const dayPlus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(7, 0, 0, 0); return d.toISOString(); };
const H = 3600 * 1000;
const at = (iso, hours) => new Date(new Date(iso).getTime() + hours * H).toISOString();

/**
 * Jalons d'un chargement d'exemple parti (départ à `departure`), comme un vrai cycle :
 * créé l'avant-veille, validé la veille, envoyé au quai avant le départ, chargé peu après, facturé une dizaine de jours plus tard.
 * Les dates restent dans le passé (facture au plus tard aujourd'hui).
 */
export function demoTimeline(departure, now = new Date()) {
  const loaded = at(departure, 0.8);
  const invoiced = new Date(Math.min(new Date(at(departure, 12 * 24)).getTime(), now.getTime()));
  return {
    created_at: at(departure, -45), validated_at: at(departure, -18), sent_at: at(departure, -1),
    loaded_at: loaded, updated_at: loaded, invoiced_on: invoiced.toISOString().slice(0, 10),
  };
}

/** Tables de référence de démonstration (zones, tournées, agences, transporteurs). */
export function demoReferences(lang = 'fr') {
  const zones = [
    { code: 'Z1', label: T(lang, 'Zone 1 · Île-de-France', 'Zone 1 · Paris area'), description: T(lang, 'Moins de 100 km du dépôt', 'Under 100 km from the depot') },
    { code: 'Z2', label: T(lang, 'Zone 2 · Nord et Est', 'Zone 2 · North and East'), description: T(lang, '100 à 300 km', '100 to 300 km') },
    { code: 'Z3', label: T(lang, 'Zone 3 · Sud', 'Zone 3 · South'), description: T(lang, 'Plus de 300 km', 'Over 300 km') },
  ];
  const tours = [
    { code: 'NORD', label: T(lang, 'Tournée Nord', 'North route'), days: [1, 3, 5], carrier: 'DEMO-MESS' },
    { code: 'SUD', label: T(lang, 'Tournée Sud', 'South route'), days: [2, 4], carrier: 'DEMO-LOT' },
  ];
  // Adresse, code postal et GLN : imprimés sur les étiquettes SSCC. Préférences d'étiquette par client.
  const agencies = [
    { code: 'PAR', label: 'Paris Bercy', city: 'Paris', zone: 'Z1', tour: 'NORD', order: 1, address: T(lang, 'Quai 4, 48 quai de Bercy', 'Dock 4, 48 quai de Bercy'), postalCode: '75012', gln: demoGln(101), orderRequired: true },
    { code: 'LIL', label: 'Lille Lesquin', city: 'Lesquin', zone: 'Z2', tour: 'NORD', order: 2, address: T(lang, 'ZI de Lesquin, rue des Saules', 'Lesquin industrial park, rue des Saules'), postalCode: '59810', gln: demoGln(102) },
    { code: 'REI', label: 'Reims', city: 'Reims', zone: 'Z2', tour: 'NORD', order: 3, address: '12 rue de la Champagne', postalCode: '51100', gln: demoGln(103) },
    { code: 'LYO', label: 'Lyon Corbas', city: 'Corbas', zone: 'Z3', tour: 'SUD', order: 1, address: T(lang, 'Plateforme Corbas, allée des Frênes', 'Corbas hub, allée des Frênes'), postalCode: '69960', gln: demoGln(104), dateKind: '17' },
    { code: 'MRS', label: 'Marseille Vitrolles', city: 'Vitrolles', zone: 'Z3', tour: 'SUD', order: 2, address: T(lang, 'ZAC de l’Anjoly, bâtiment C', 'Anjoly business park, building C'), postalCode: '13127', gln: demoGln(105) },
  ];
  const sites = [
    { code: 'RUNGIS', label: T(lang, 'Entrepôt Démo Rungis', 'Demo warehouse Rungis'), address: T(lang, 'Bâtiment E5, 1 rue de la Tour', 'Building E5, 1 rue de la Tour'), postalCode: '94150', city: 'Rungis', country: 'FR', gln: demoGln(1), isDefault: true },
    { code: 'LILLE', label: T(lang, 'Entrepôt Démo Lille', 'Demo warehouse Lille'), address: T(lang, 'Parc d’activités, 5 rue Ampère', 'Business park, 5 rue Ampère'), postalCode: '59810', city: 'Lesquin', country: 'FR', gln: demoGln(2), isDefault: false },
  ];
  const articles = [
    { code: 'EAU-6X15', label: T(lang, 'Pack eau 6 × 1,5 L', 'Water 6 × 1.5 L'), gtin: demoGtin(11), length: 300, width: 200, height: 330, unitWeight: 9.5, dateKind: '15', batch: true },
    { code: 'CAFE-1KG', label: T(lang, 'Carton café 1 kg', 'Coffee case 1 kg'), gtin: demoGtin(12), length: 400, width: 300, height: 200, unitWeight: 6.2, dateKind: '15' },
    { code: 'LESS-3L', label: T(lang, 'Lessive 3 L', 'Detergent 3 L'), gtin: demoGtin(13), length: 400, width: 300, height: 300, unitWeight: 12, dateKind: null },
    { code: 'YAOURT-12', label: T(lang, 'Yaourts nature × 12', 'Plain yogurt × 12'), gtin: demoGtin(14), length: 300, width: 200, height: 100, unitWeight: 1.6, dateKind: '17', batch: true },
    { code: 'VERRES-12', label: T(lang, 'Verres × 12', 'Glasses × 12'), gtin: demoGtin(15), length: 350, width: 250, height: 300, unitWeight: 7.5, dateKind: null },
    { code: 'HUILE-6', label: T(lang, 'Carton huile 6 × 1 L', 'Oil case 6 × 1 L'), gtin: demoGtin(16), length: 300, width: 200, height: 300, unitWeight: 6.4, dateKind: '15' },
    { code: 'PATES-12', label: T(lang, 'Carton pâtes 12 × 500 g', 'Pasta case 12 × 500 g'), gtin: demoGtin(17), length: 400, width: 300, height: 200, unitWeight: 6.3, dateKind: '15' },
    { code: 'CONS-24', label: T(lang, 'Carton conserves 24', 'Canned food case 24'), gtin: demoGtin(18), length: 400, width: 300, height: 150, unitWeight: 10.2, dateKind: '15' },
  ];
  const carriers = [
    {
      code: 'DEMO-MESS', label: T(lang, 'Messagerie Démo', 'Demo LTL carrier'),
      data: {
        billing: 'weight', rate: null, kgPerM3: 250, kgPerLdm: 1750, minCharge: 35, fuelPct: 18, fuelByMonth: {}, zones: [], prices: {}, stopFee: null,
        tariff: {
          mode: 'per_dest',
          zones: [{ code: 'Z1', match: '' }, { code: 'Z2', match: '' }, { code: 'Z3', match: '' }],
          bands: [
            { upTo: 99, prices: [22, 28, 35] }, { upTo: 299, prices: [18, 23, 29] }, { upTo: 499, prices: [14, 18, 23] },
            { upTo: 999, prices: [10, 14, 18] }, { upTo: 1999, prices: [8, 11, 14] }, { upTo: 4999, prices: [7, 9, 12] },
            { upTo: null, prices: [6, 8, 10] },
          ],
          min: [35, 45, 55],
          // Plafond par zone (tous véhicules) puis par véhicule : jamais plus cher que le camion seul.
          max: [450, 750, 1100],
          vehicles: [
            { code: 'semi', prices: [480, 800, 1150] },
            { code: 'porteur19', prices: [350, 560, 820] },
            { code: 'fourgon20', prices: [180, 320, 480] },
          ],
        },
      },
    },
    {
      code: 'DEMO-LOT', label: T(lang, 'Affrètement Démo', 'Demo FTL carrier'),
      data: {
        billing: 'ftl', rate: null, prices: { semi: 980, porteur19: 690, fourgon20: 390 }, minCharge: null, fuelPct: 12, fuelByMonth: {}, zones: [], stopFee: 40,
        // Tarification simplifiée : forfait par type de camion et par zone (pas de tranches).
        tariff: {
          mode: 'whole',
          zones: [{ code: 'Z1', match: '' }, { code: 'Z2', match: '' }, { code: 'Z3', match: '' }],
          bands: [],
          vehicles: [
            { code: 'semi', prices: [520, 850, 1250] },
            { code: 'porteur19', prices: [380, 600, 880] },
            { code: 'fourgon20', prices: [220, 360, 520] },
          ],
        },
      },
    },
  ];
  return [
    ...zones.map((z, i) => ({ kind: 'zone', code: z.code, label: z.label, data: { description: z.description }, active: true, sort: 10 + i })),
    ...tours.map((t, i) => ({ kind: 'tour', code: t.code, label: t.label, data: { days: t.days, carrier: t.carrier }, active: true, sort: 10 + i })),
    ...agencies.map(({ code, label, ...data }, i) => ({ kind: 'agency', code, label, data: { country: 'FR', ...data }, active: true, sort: 10 + i })),
    ...sites.map(({ code, label, ...data }, i) => ({ kind: 'site', code, label, data, active: true, sort: 10 + i })),
    ...articles.map(({ code, label, ...data }, i) => ({ kind: 'article', code, label, data, active: true, sort: 10 + i })),
    { kind: 'setting', code: 'sscc', label: 'Étiquettes SSCC', data: { prefix: DEMO_GS1_PREFIX, extension: '0', internalPrefix: 'PAL-', format: 'A5', copies: 2, dateKind: '15', shipBarcodes: false }, active: true, sort: 30 },
    ...carriers.map((c, i) => ({ kind: 'carrier', code: c.code, label: c.label, data: c.data, active: true, sort: 10 + i })),
  ];
}

const L = (id, reference, quantity, length, width, height, weight, destination, stop, type = 'case', extra = {}) =>
  ({ id, reference, quantity, length, width, height, weight, destination, stop, type, ...extra });

/** Deux chargements (format de l'API, convertis comme une réception WMS / ERP). */
export function demoShipments(lang = 'fr') {
  return [
    {
      body: {
        reference: 'DEMO-1', mode: 'auto', vehicle: 'semi', departure_date: dayPlus(1).slice(0, 10),
        lines: [
          L('p1', 'PAL-PAR-BOISSONS', 6, 120, 80, 150, 620, 'PAR', 1, 'pallet'),
          L('p2', 'PAL-PAR-EPICERIE', 4, 120, 80, 120, 380, 'PAR', 1, 'pallet', { stacking: 'free' }),
          L('l1', 'PAL-LIL-FRAIS', 5, 120, 80, 160, 540, 'LIL', 2, 'pallet'),
          L('l2', 'CARTON-LIL-DPH', 24, 60, 40, 40, 14, 'LIL', 2),
          L('r1', 'PAL-REI-CHAMPAGNE', 6, 120, 100, 130, 720, 'REI', 3, 'pallet'),
          L('r2', 'CARTON-REI-VERRERIE', 18, 50, 40, 35, 11, 'REI', 3, 'case', { stacking: 'top_only' }),
        ],
      },
      label: T(lang, 'DÉMO · Tournée Nord : Paris, Lille, Reims', 'DEMO · North route: Paris, Lille, Reims'),
      tour: 'NORD', carrier: 'DEMO-MESS', status: 'validated',
    },
    {
      body: {
        reference: 'DEMO-2', mode: 'auto', fleet: ['semi', 'porteur19', 'fourgon20'], departure_date: dayPlus(2).slice(0, 10),
        lines: [
          L('y1', 'PAL-LYO-ELECTROMENAGER', 14, 120, 80, 180, 450, 'LYO', 1, 'pallet'),
          L('y2', 'PAL-LYO-PIECES', 8, 120, 100, 110, 820, 'LYO', 1, 'pallet', { stacking: 'free' }),
          L('m1', 'PAL-MRS-TEXTILE', 10, 120, 80, 170, 260, 'MRS', 2, 'pallet'),
          L('m2', 'CARTON-MRS-ACCESSOIRES', 30, 60, 40, 40, 9, 'MRS', 2),
        ],
      },
      label: T(lang, 'DÉMO · Tournée Sud en flotte : Lyon, Marseille', 'DEMO · South route as a fleet: Lyon, Marseille'),
      tour: 'SUD', carrier: 'DEMO-LOT', status: 'in_progress',
    },
  ];
}

/** Deux palettisations (cartons → palettes). */
export function demoPalletizations(lang = 'fr') {
  const row = (id, reference, quantity, length, width, height, weight, destination = '', stop = 1, extra = {}) =>
    ({ id, reference, quantity, length, width, height, weight, rotationMode: 'HORIZONTAL', stackable: true, floorOnly: false, stop, destination, ...extra });
  // Traçabilité saisie par ligne (icône lot / date) : imprimée sur les étiquettes SSCC des palettes mono-article.
  const y = new Date().getFullYear() + 1;
  const lot = (batch, md, dateKind = '15') => ({ batch, bestBefore: `${y}-${md}`, dateKind });
  return [
    {
      label: T(lang, 'DÉMO · Préparation magasins : 5 articles pour 3 agences', 'DEMO · Store orders: 5 items for 3 branches'),
      externalId: 'CDE-DEMO-0417',
      rows: [
        row('a1', T(lang, 'Pack eau 6 × 1,5 L', 'Water 6 × 1.5 L'), 48, 30, 20, 33, 9.5, 'PAR', 1, lot('E1204', '09-30')),
        row('a2', T(lang, 'Carton café 1 kg', 'Coffee case 1 kg'), 60, 40, 30, 20, 6.2, 'PAR', 1, lot('K0921', '08-31')),
        row('a3', T(lang, 'Lessive 3 L', 'Detergent 3 L'), 36, 40, 30, 30, 12, 'LIL', 2),
        row('a4', T(lang, 'Carton 25', 'Case 25'), 90, 40, 30, 25, 4.1, 'LIL', 2),
        row('a5', T(lang, 'Verres × 12', 'Glasses × 12'), 40, 35, 25, 30, 7.5, 'REI', 3, { stackable: false }),
      ],
    },
    {
      label: T(lang, 'DÉMO · Export : 3 articles en grande quantité', 'DEMO · Export: 3 items in large quantities'),
      rows: [
        row('b1', T(lang, 'Carton huile 6 × 1 L', 'Oil case 6 × 1 L'), 220, 30, 20, 30, 6.4, '', 1, lot('H2611', '03-31')),
        row('b2', T(lang, 'Carton pâtes 12 × 500 g', 'Pasta case 12 × 500 g'), 300, 40, 30, 20, 6.3, '', 1, lot('P0417', '11-15')),
        row('b3', T(lang, 'Carton conserves 24', 'Canned food case 24'), 160, 40, 30, 15, 10.2, '', 1, lot('C2203', '12-31')),
      ],
    },
    {
      // « Charger le camion » : palettes pour Lyon, à ajouter à un chargement de la tournée Sud du jour.
      label: demoLoadTruckLabel(lang),
      rows: [
        row('c1', T(lang, 'Pack eau 6 × 1,5 L', 'Water 6 × 1.5 L'), 160, 30, 20, 33, 9.5, 'LYO', 1),
        row('c2', T(lang, 'Lessive 3 L', 'Detergent 3 L'), 96, 40, 30, 30, 12, 'LYO', 1),
      ],
    },
  ];
}

export const demoLoadTruckLabel = (lang = 'fr') => T(lang, 'DÉMO · Réassort Lyon : palettes à charger', 'DEMO · Lyon restock: pallets to load');

/** Coût du transporteur, même calcul que l'éditeur de chargement. */
function quoteFor(refs, carrierCode, result, rows, tour, departure) {
  const c = refs.carriers.find((x) => x.code === carrierCode);
  if (!c || !result?.summary) return {};
  const route = routeOf(rows, refs.agencies);
  const dests = route.dests.map((d) => ({ ...d, tour: d.tour || tour || null }));
  const facts = factsOf(result.summary, { ...route, dests, month: String(departure).slice(0, 7), vehicleSizes: vehicleSizesOf(refs.vehicles) });
  if (!facts) return {};
  const q = quote(facts, c.data);
  return { carrier_cost: 'error' in q ? null : q.amount, carrier_quote: q };
}

/**
 * Remplit l'entreprise orgId (administrateur, juste après sa création). Ne fait rien si elle a déjà des chargements.
 * Renvoie le nombre d'éléments créés.
 */
export async function seedDemoData(orgId, lang = 'fr') {
  const sb = await getSupabase();
  const { count } = await sb.from('shipments').select('id', { count: 'exact', head: true }).eq('org_id', orgId);
  if (count) return 0;

  // 1. Tables de référence (sans écraser une ligne existante de même code).
  const { data: existing, error: e0 } = await sb.from('reference_items').select('kind, code').eq('org_id', orgId);
  fail(e0);
  const have = new Set((existing ?? []).map((i) => `${i.kind}:${i.code}`));
  const refsToAdd = demoReferences(lang).filter((i) => !have.has(`${i.kind}:${i.code}`)).map((i) => ({ ...i, org_id: orgId }));
  if (refsToAdd.length) { const { error } = await sb.from('reference_items').insert(refsToAdd); fail(error); }
  const { data: items, error: e1 } = await sb.from('reference_items').select('*').eq('org_id', orgId);
  fail(e1);
  const refs = toToolReferences(items ?? []);
  const vehicles = refs.vehicles.filter((v) => v.active);
  const catalog = vehicles.length ? {
    vehicles: vehicles.map((v) => v.container),
    costs: Object.fromEntries(vehicles.map((v) => [v.container.id, v.cost])),
    defaultId: (vehicles.find((v) => v.container.id === 'semi') ?? vehicles[0]).container.id,
  } : null;

  // 2. Chargements calculés.
  let n = refsToAdd.length;
  for (const s of demoShipments(lang)) {
    const parsed = parseShipment(s.body, catalog);
    if (!parsed.ok) throw new Error(parsed.issues.map((i) => `${i.path} : ${i.message}`).join(' · '));
    const v = parsed.value;
    const result = await computePlan(v.input);
    const departure = v.departureAt ?? dayPlus(1);
    const row = {
      org_id: orgId, label: s.label, source: 'web', status: s.status, input: v.input, result, departure_at: departure,
      ...(s.status === 'validated' ? { validated_at: new Date().toISOString() } : {}),
      tour: s.tour, carrier: s.carrier, ...quoteFor(refs, s.carrier, result, v.input.rows, s.tour, departure),
    };
    const { error } = await sb.from('shipments').insert(row);
    fail(error);
    n += 1;
  }

  // 3. Palettisations calculées (supports de l'entreprise).
  const supports = refs.pallets.map((p) => ({ ...p }));
  const available = supports.filter((p) => p.available && p.length > 0 && p.width > 0);
  for (const p of demoPalletizations(lang)) {
    await insertDemoPalletization(sb, orgId, p, available, supports);
    n += 1;
  }
  n += await seedDemoDispatch(orgId, lang).catch(() => 0);
  n += await seedDemoHistory(orgId, lang).catch(() => 0);
  n += await seedDemoLoadTruck(orgId, lang).catch(() => 0);
  return n;
}

/** Palettisation d'exemple calculée avec les supports de l'entreprise. */
async function insertDemoPalletization(sb, orgId, p, available, supports) {
  const base = palletizeMulti(rowsToDefinitions(p.rows), available, {
    fullPalletsFirst: true, separateStops: true, oneFormatPerStop: true, oneFormatPerShipment: false, forcedByDefinition: {}, forcedByStop: {},
  });
  const ps = base.pallets;
  const summary = {
    pallets: ps.length, full: ps.filter((x) => x.kind === 'FULL').length, mixed: ps.filter((x) => x.kind !== 'FULL').length,
    weight: ps.reduce((s, x) => s + x.totalWeight, 0), stops: new Set(ps.map((x) => x.stop)).size,
    unplaced: base.unplaced.reduce((s, u) => s + u.quantity, 0),
    bySupport: Object.entries(ps.reduce((m, x) => { const l = (base.specs.find((sp) => sp.id === x.specId)?.label ?? x.specId).split(' ')[0]; m[l] = (m[l] ?? 0) + 1; return m; }, {})),
    fill: ps.length ? ps.reduce((s, x) => s + x.volumeFill, 0) / ps.length : 0,
  };
  const input = { rows: p.rows, supports, fullFirst: true, separateStops: true, formatMode: 'stop', forcedStops: {}, stacking: 'AUTO' };
  const { error } = await sb.from('palletizations').insert({ org_id: orgId, label: p.label, external_id: p.externalId ?? null, source: 'web', input, result: { summary, plan: { base } } });
  fail(error);
}

/** Chargements d'exemple pour « Charger le camion » (tournée Sud, départ aujourd'hui) : l'un a la place, l'autre presque plein. */
export const demoLoadTruckShipments = (lang = 'fr') => {
  const pal = (id, ref, n, h, kg, dest, stop) => ({ id, reference: ref, quantity: n, length: 120, width: 80, height: h, weight: kg, stop, destination: dest, rotationMode: 'HORIZONTAL', stackable: false });
  return [
    { label: T(lang, 'DÉMO · Tournée Sud du jour : camion à compléter', 'DEMO · Today’s South route: truck to fill up'), status: 'new',
      rows: [pal('s1', 'PAL-LYO-PIECES', 8, 140, 520, 'LYO', 1), pal('s2', 'PAL-MRS-TEXTILE', 8, 170, 260, 'MRS', 2)] },
    { label: T(lang, 'DÉMO · Lyon express : semi presque pleine', 'DEMO · Lyon express: semi almost full'), status: 'in_progress',
      rows: [pal('x1', 'PAL-LYO-ELECTROMENAGER', 30, 170, 420, 'LYO', 1)] },
  ];
};

/** Palettisation « Réassort Lyon » et ses deux chargements candidats (départ aujourd'hui, tournée Sud). Idempotent. */
export async function seedDemoLoadTruck(orgId, lang = 'fr') {
  const sb = await getSupabase();
  const labels = [...demoLoadTruckShipments('fr'), ...demoLoadTruckShipments('en')].map((x) => x.label);
  const { data: done } = await sb.from('shipments').select('id').eq('org_id', orgId).in('label', labels).limit(1);
  if (done?.length) return 0;
  let n = 0;
  const { data: pz } = await sb.from('palletizations').select('id').eq('org_id', orgId).in('label', [demoLoadTruckLabel('fr'), demoLoadTruckLabel('en')]).limit(1);
  if (!pz?.length) {
    const { data: items } = await sb.from('reference_items').select('*').eq('org_id', orgId);
    const refs = toToolReferences(items ?? []);
    const supports = refs.pallets.map((p) => ({ ...p }));
    await insertDemoPalletization(sb, orgId, demoPalletizations(lang).find((p) => p.label === demoLoadTruckLabel(lang)), supports.filter((p) => p.available && p.length > 0 && p.width > 0), supports);
    n += 1;
  }
  for (const s of demoLoadTruckShipments(lang)) {
    const { error } = await sb.from('shipments').insert({
      org_id: orgId, label: s.label, source: 'web', status: s.status, departure_at: dayPlus(0), tour: 'SUD', carrier: 'DEMO-LOT',
      input: { rows: s.rows, containerId: 'semi', vehicleMode: 'single', deliveryMode: 'STRICT' },
    });
    fail(error);
    n += 1;
  }
  return n;
}

/** Préfixe des chargements d'historique d'exemple (tableau de bord). */
export const demoHistoryTag = (lang = 'fr') => T(lang, 'DÉMO · Historique', 'DEMO · History');

/**
 * Historique d'exemple pour le tableau de bord : 5 mois passés de chargements partis (copies des chargements
 * d'exemple, coûts et remplissages variés, la plupart facturés, quelques surfacturations) et un regroupement
 * le mois dernier (2 chargements d'origine regroupés, économie visible). Ne fait rien s'il existe déjà.
 */
export async function seedDemoHistory(orgId, lang = 'fr') {
  const sb = await getSupabase();
  const tags = [demoHistoryTag('fr'), demoHistoryTag('en')];
  const { data: done } = await sb.from('shipments').select('id').eq('org_id', orgId).or(tags.map((x) => `label.like.${x}*`).join(',')).limit(1);
  if (done?.length) return 0;
  const labels = demoShipments('fr').concat(demoShipments('en')).map((x) => x.label);
  const { data: src } = await sb.from('shipments').select('input, result, carrier, carrier_cost, carrier_quote, tour').eq('org_id', orgId).in('label', labels).not('result', 'is', null).limit(2);
  if (!src?.length) return 0;
  const now = new Date();
  const dayOf = (monthsAgo, d) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, d, 6)).toISOString();
  const tag = demoHistoryTag(lang);
  const rows = [];
  [3, 2, 4, 3, 2].forEach((perMonth, i) => {
    const k = i + 1;
    for (let j = 0; j < perMonth; j++) {
      const b = src[j % src.length];
      const factor = 0.85 + ((k * 7 + j * 3) % 10) / 30;
      const cost = b.carrier_cost != null ? Math.round(Number(b.carrier_cost) * factor * 100) / 100 : null;
      const fill = Math.min(0.97, (b.result.summary?.fill ?? 0.6) * (0.88 + ((k + j) % 5) / 20));
      const over = (k + j) % 4 === 0 ? 1.07 : 1 + ((k + j) % 3) / 100;
      const departure = dayOf(k, 3 + j * 6);
      const { invoiced_on: invoicedOn, ...steps } = demoTimeline(departure, now);
      rows.push({
        org_id: orgId, label: `${tag} ${String(k)}.${j + 1}`, source: 'web', status: 'loaded', input: b.input,
        result: { ...b.result, summary: { ...b.result.summary, fill } }, departure_at: departure, ...steps,
        tour: b.tour, carrier: b.carrier, carrier_cost: cost, carrier_quote: b.carrier_quote,
        ...(cost != null && !(k === 1 && j === perMonth - 1) ? { invoiced_amount: Math.round(cost * over * 100) / 100, invoice_ref: `FAC-DEMO-${k}${j + 1}`, invoiced_on: invoicedOn } : {}),
      });
    }
  });
  const { error } = await sb.from('shipments').insert(rows);
  fail(error);
  // Regroupement du mois dernier : 2 chargements d'origine → 1 (au mieux : colonne merged_into requise).
  try {
    const b = src[0];
    const cost = b.carrier_cost != null ? Number(b.carrier_cost) : null;
    const departure = dayOf(1, 20);
    const { invoiced_on: _invoicedOn, ...steps } = demoTimeline(departure, now);
    const { data: target, error: e1 } = await sb.from('shipments').insert({
      org_id: orgId, label: `${tag} · ${T(lang, 'regroupement', 'consolidation')}`, source: 'web', status: 'loaded', input: b.input, result: b.result,
      departure_at: departure, ...steps, tour: b.tour, carrier: b.carrier, carrier_cost: cost, carrier_quote: b.carrier_quote,
    }).select('code').single();
    fail(e1);
    const part = (x, f) => ({
      org_id: orgId, label: `${tag} · ${T(lang, 'regroupé', 'consolidated')} ${x}`, source: 'web', status: 'cancelled', input: b.input,
      // Créés avant le regroupement, annulés au moment où ils sont regroupés.
      result: { ...b.result, summary: { ...b.result.summary, fill: (b.result.summary?.fill ?? 0.6) * f } }, departure_at: departure, created_at: at(departure, -72), updated_at: at(departure, -45),
      tour: b.tour, carrier: b.carrier, carrier_cost: cost != null ? Math.round(cost * (0.55 + f / 4) * 100) / 100 : null, merged_into: target.code,
    });
    const { error: e2 } = await sb.from('shipments').insert([part('A', 0.5), part('B', 0.45)]);
    fail(e2);
  } catch { /* regroupement indisponible sur cette base */ }
  return rows.length;
}

/** Libellé du chargement d'exemple « expédition » (liste de colisage, DESADV). */
export const demoDispatchLabel = (lang = 'fr') => T(lang, 'DÉMO · Livraison magasins : palettes SSCC, liste de colisage', 'DEMO · Store delivery: SSCC pallets, packing list');

/**
 * Expédition d'exemple : les palettes de la palettisation « Préparation magasins » sont mises dans un chargement
 * et reçoivent leurs SSCC (préfixe de démonstration). Ne fait rien si elle existe déjà ou si les tables SSCC
 * manquent (le chargement est alors créé sans SSCC). Renvoie le nombre d'éléments créés.
 */
export async function seedDemoDispatch(orgId, lang = 'fr') {
  const sb = await getSupabase();
  const label = demoDispatchLabel(lang);
  const { data: done } = await sb.from('shipments').select('id').eq('org_id', orgId).in('label', [demoDispatchLabel('fr'), demoDispatchLabel('en')]).limit(1);
  if (done?.length) return 0;
  const src = demoPalletizations(lang).find((x) => x.externalId);
  const { data: pz } = await sb.from('palletizations').select('id, code, shipment_id, result').eq('org_id', orgId).eq('label', src.label).maybeSingle();
  const base = pz?.result?.plan?.base;
  if (!pz || pz.shipment_id || !base?.pallets?.length) return 0;
  const { palletRows } = await import('../data');
  const rows = palletRows(pz.code, palletsToLoadRecords(base.pallets, base.specs, 'AUTO'));
  const { data: ship, error } = await sb.from('shipments')
    .insert({ org_id: orgId, label, source: 'web', status: 'new', input: { rows }, departure_at: dayPlus(1), tour: 'NORD', carrier: 'DEMO-MESS' })
    .select('id').single();
  fail(error);
  const { error: e1 } = await sb.from('palletizations').update({ shipment_id: ship.id }).eq('id', pz.id);
  fail(e1);
  // SSCC des palettes (compteur partagé, préfixe de démonstration) : au mieux.
  try {
    const { data: first, error: e2 } = await sb.rpc('reserve_sscc_serials', { p_org: orgId, p_prefix: DEMO_GS1_PREFIX, p_count: base.pallets.length, p_min: 1 });
    fail(e2);
    const labels = base.pallets.map((p, i) => ({
      org_id: orgId, status: 'active', print_count: 0, sscc: makeSscc(0, DEMO_GS1_PREFIX, Number(first) + i),
      palletization_id: pz.id, palletization_code: pz.code, pallet_ref: p.id, signature: palletSignature(p), destination: p.destination ?? null,
      contents: p.contents.map((c) => ({ reference: c.reference, quantity: c.quantity })), gross_weight: Math.round(p.totalWeight * 10) / 10,
    }));
    const { error: e3 } = await sb.from('pallet_labels').insert(labels);
    fail(e3);
  } catch { /* tables SSCC absentes : expédition sans SSCC */ }
  return 1;
}

const DEMO_LABEL = /^(DÉMO|DEMO) · /;

/** L'entreprise a-t-elle des données de démonstration ? Et des chargements (seule une entreprise vide peut en recevoir) ? */
export async function demoStatus(orgId) {
  const sb = await getSupabase();
  const [{ data: sh }, { count }, { data: refs }] = await Promise.all([
    sb.from('shipments').select('label').eq('org_id', orgId).or('label.like.DÉMO ·*,label.like.DEMO ·*').limit(1),
    sb.from('shipments').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
    sb.from('reference_items').select('code').eq('org_id', orgId).in('code', ['DEMO-MESS', 'DEMO-LOT']),
  ]);
  const present = (sh?.length ?? 0) > 0 || (refs?.length ?? 0) > 0;
  let ssccMissing = false;
  if (present) {
    // Exemples SSCC absents ou incomplets (le dernier article d'exemple ajouté sert de repère).
    const { data: s } = await sb.from('reference_items').select('code, data').eq('org_id', orgId).eq('kind', 'article').eq('code', 'HUILE-6').limit(1);
    ssccMissing = !(s?.length) || s[0].data?.length == null;
    // Expédition d'exemple (liste de colisage, DESADV) absente : seulement si la palettisation source existe encore.
    if (!ssccMissing) {
      const [{ data: d }, { data: src }] = await Promise.all([
        sb.from('shipments').select('id').eq('org_id', orgId).in('label', [demoDispatchLabel('fr'), demoDispatchLabel('en')]).limit(1),
        sb.from('palletizations').select('id').eq('org_id', orgId).is('shipment_id', null).in('label', demoPalletizations('fr').concat(demoPalletizations('en')).filter((x) => x.externalId).map((x) => x.label)).limit(1),
      ]);
      ssccMissing = !(d?.length) && !!src?.length;
    }
    // Historique du tableau de bord absent.
    if (!ssccMissing) {
      const { data: h } = await sb.from('shipments').select('id').eq('org_id', orgId)
        .or([demoHistoryTag('fr'), demoHistoryTag('en')].map((x) => `label.like.${x}*`).join(',')).limit(1);
      ssccMissing = !(h?.length);
    }
    // Exemple « Charger le camion » absent.
    if (!ssccMissing) {
      const { data: lt } = await sb.from('shipments').select('id').eq('org_id', orgId)
        .in('label', [...demoLoadTruckShipments('fr'), ...demoLoadTruckShipments('en')].map((x) => x.label)).limit(1);
      ssccMissing = !(lt?.length);
    }
  }
  return { present, empty: !count, ssccMissing };
}

/**
 * Démonstration créée avant les étiquettes SSCC : ajoute sites, articles et réglage SSCC d'exemple,
 * et complète les agences de démonstration (adresse, code postal, GLN) sans toucher aux champs déjà saisis.
 */
export async function completeDemoSscc(orgId, lang = 'fr') {
  const sb = await getSupabase();
  const { data: existing, error } = await sb.from('reference_items').select('id, kind, code, label, data').eq('org_id', orgId);
  fail(error);
  const byKey = new Map((existing ?? []).map((i) => [`${i.kind}:${i.code}`, i]));
  const demo = demoReferences(lang);
  const add = demo.filter((i) => ['site', 'article', 'setting'].includes(i.kind) && !byKey.has(`${i.kind}:${i.code}`)).map((i) => ({ ...i, org_id: orgId }));
  if (add.length) { const { error: e } = await sb.from('reference_items').insert(add); fail(e); }
  let n = add.length;
  // Articles d'exemple encore intacts (même GTIN de démonstration) : désignation alignée sur les palettisations,
  // champs manquants complétés (dimensions du colis…) sans toucher aux valeurs saisies.
  for (const a of demo.filter((i) => i.kind === 'article')) {
    const cur = byKey.get(`article:${a.code}`);
    if (!cur || cur.data?.gtin !== a.data.gtin) continue;
    const data = { ...a.data, ...Object.fromEntries(Object.entries(cur.data ?? {}).filter(([, v]) => v !== '' && v != null)) };
    if (cur.label === a.label && JSON.stringify(data) === JSON.stringify(cur.data)) continue;
    const { error: e } = await sb.from('reference_items').update({ label: a.label, data }).eq('id', cur.id);
    fail(e); n += 1;
  }
  // Palettisation d'exemple sans n° de commande (exigé par l'agence de Paris sur l'étiquette).
  for (const p of demoPalletizations(lang).filter((x) => x.externalId)) {
    const { error: e } = await sb.from('palletizations').update({ external_id: p.externalId }).eq('org_id', orgId).eq('label', p.label).is('external_id', null);
    fail(e);
  }
  for (const a of demo.filter((i) => i.kind === 'agency')) {
    const cur = byKey.get(`agency:${a.code}`);
    if (!cur) continue;
    const data = { ...a.data, ...Object.fromEntries(Object.entries(cur.data ?? {}).filter(([, v]) => v !== '' && v != null)) };
    if (JSON.stringify(data) === JSON.stringify(cur.data)) continue;
    const { error: e } = await sb.from('reference_items').update({ data }).eq('id', cur.id);
    fail(e); n += 1;
  }
  n += await seedDemoDispatch(orgId, lang).catch(() => 0);
  n += await seedDemoHistory(orgId, lang).catch(() => 0);
  n += await seedDemoLoadTruck(orgId, lang).catch(() => 0);
  return n;
}

/**
 * Retire les données de démonstration : chargements et palettisations « DÉMO · … », puis les lignes de référence
 * de démonstration restées identiques (même code et même nom, dans les deux langues). Le reste n'est pas touché.
 */
export async function removeDemoData(orgId) {
  const sb = await getSupabase();
  const { deleteShipment, deletePalletization } = await import('../data');
  const { data: pz } = await sb.from('palletizations').select('id, label').eq('org_id', orgId);
  for (const p of (pz ?? []).filter((x) => DEMO_LABEL.test(x.label ?? ''))) await deletePalletization(p.id);
  const { data: sh } = await sb.from('shipments').select('id, label').eq('org_id', orgId);
  for (const s of (sh ?? []).filter((x) => DEMO_LABEL.test(x.label ?? ''))) await deleteShipment(s.id);
  const demo = [...demoReferences('fr'), ...demoReferences('en')];
  const keys = new Set(demo.map((i) => `${i.kind}:${i.code}:${i.label}`));
  const { data: items } = await sb.from('reference_items').select('id, kind, code, label, data').eq('org_id', orgId);
  // Réglage SSCC : retiré seulement s'il porte encore le préfixe de démonstration.
  const ids = (items ?? []).filter((i) => keys.has(`${i.kind}:${i.code}:${i.label}`) && (i.kind !== 'setting' || i.data?.prefix === DEMO_GS1_PREFIX)).map((i) => i.id);
  if (ids.length) { const { error } = await sb.from('reference_items').delete().in('id', ids); fail(error); }
}
