import { describe, it, expect } from 'vitest';
import { demoReferences, demoShipments, demoPalletizations } from './demoData';
import { parseShipment } from '../../api/v1/schema';
import { computePlan } from '../../api/v1/compute';
import { toToolReferences, defaultReferences } from '../../shared/references/defaults';
import { quote, factsOf, routeOf } from '../../shared/carriers/pricing';
import { palletizeMulti } from '../../outils/palettisation/engine/palletize';
import { rowsToDefinitions } from '../../outils/optimiseur-chargement/uiHelpers';

const refsOf = (lang: 'fr' | 'en') => toToolReferences([...defaultReferences(), ...demoReferences(lang)].map((i, k) => ({ id: String(k), org_id: 'o', ...i })) as never);

describe('données de démonstration', () => {
  it('références cohérentes : agences → zones et tournées existantes, tarifs par zone', () => {
    const r = refsOf('fr');
    expect(r.zones.map((z) => z.code)).toEqual(['Z1', 'Z2', 'Z3']);
    for (const a of r.agencies) { expect(r.zones.some((z) => z.code === a.zone)).toBe(true); expect(a.tour).not.toBeNull(); }
    expect(r.carriers.map((c) => c.code)).toEqual(['DEMO-MESS', 'DEMO-LOT']);
    expect(demoReferences('en').find((i) => i.code === 'NORD')?.label).toBe('North route');
    const lot = r.carriers.find((c) => c.code === 'DEMO-LOT')!.data as any;
    const mess = r.carriers.find((c) => c.code === 'DEMO-MESS')!.data as any;
    expect(lot.tariff.vehicles.length).toBe(3); expect(lot.tariff.bands).toEqual([]); // tarification simplifiée
    expect(mess.tariff.max).toHaveLength(3); expect(mess.tariff.vehicles.length).toBe(3); // plafonds zone et véhicule
    for (const v of [...lot.tariff.vehicles, ...mess.tariff.vehicles]) expect(r.vehicles.some((x) => x.container.id === v.code)).toBe(true);
  });
  it('chargements : conformes à l’API, plans calculés, coût transporteur calculable', async () => {
    const refs = refsOf('fr');
    const vehicles = refs.vehicles.filter((v) => v.active);
    const catalog = { vehicles: vehicles.map((v) => v.container), costs: Object.fromEntries(vehicles.map((v) => [v.container.id, v.cost])), defaultId: 'semi' };
    for (const s of demoShipments('fr')) {
      const p = parseShipment(s.body, catalog);
      expect(p.ok).toBe(true);
      if (!p.ok) continue;
      const res = await computePlan(p.value.input);
      expect((res.summary as { unpacked: number }).unpacked).toBe(0);
      const c = refs.carriers.find((x) => x.code === s.carrier)!;
      const route = routeOf(p.value.input.rows, refs.agencies);
      const q = quote(factsOf(res.summary as never, { ...route, month: '2026-12' })!, c.data);
      expect('error' in q ? q.error : q.amount).toBeGreaterThan(0);
    }
  }, 60000);
  it('palettisations : tout est palettisé', () => {
    const supports = refsOf('fr').pallets.filter((p) => p.available);
    for (const p of demoPalletizations('fr')) {
      const r = palletizeMulti(rowsToDefinitions(p.rows), supports, { fullPalletsFirst: true, separateStops: true, oneFormatPerStop: true, oneFormatPerShipment: false, forcedByDefinition: {}, forcedByStop: {} });
      expect(r.pallets.length).toBeGreaterThan(0);
      expect(r.unplaced.reduce((s, u) => s + u.quantity, 0)).toBe(0);
    }
  });
});
