import { describe, it, expect } from 'vitest';
import { monthStats, lastMonths, delta, type DashShipment } from './stats';

const S = (o: Partial<DashShipment>): DashShipment => ({
  id: o.code ?? 'x', code: 'x', status: 'validated', departure_at: null, created_at: '2026-12-01T10:00:00Z',
  carrier_cost: null, invoiced_amount: null, merged_into: null, summary: null, ...o,
});

describe('tableau de bord', () => {
  it('mois glissants, passage d’année', () => {
    expect(lastMonths('2027-02', 4)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
  });

  const shipments = [
    S({ code: 'A', status: 'loaded', departure_at: '2026-12-03T06:00:00Z', carrier_cost: 600, invoiced_amount: 660, summary: { fill: 0.8, ldm: 10, pallets: 20, weight: 9000 } }),
    S({ code: 'B', departure_at: '2026-12-05T06:00:00Z', carrier_cost: 400, invoiced_amount: 404, summary: { fill: 0.6, ldm: 6, pallets: 12, weight: 5000, fleet: 2 } }),
    S({ code: 'C', departure_at: '2026-12-08T06:00:00Z', summary: { fill: 0.4, ldm: 4, packed: 8, weight: 1000 } }),
    S({ code: 'X', status: 'cancelled', departure_at: '2026-12-09T06:00:00Z', carrier_cost: 999, summary: { fill: 1 } }),
    // Regroupement : R (500) remplace S1 (350) + S2 (300) → 150 économisés
    S({ code: 'R', departure_at: '2026-12-10T06:00:00Z', carrier_cost: 500, summary: { fill: 0.9, ldm: 8, pallets: 16, weight: 6000 } }),
    S({ code: 'S1', status: 'cancelled', merged_into: 'R', departure_at: '2026-12-10T06:00:00Z', carrier_cost: 350, summary: { fill: 0.5 } }),
    S({ code: 'S2', status: 'cancelled', merged_into: 'R', departure_at: '2026-12-10T06:00:00Z', carrier_cost: 300, summary: { fill: 0.4 } }),
    S({ code: 'N', created_at: '2026-11-20T10:00:00Z', carrier_cost: 300, summary: { fill: 0.5, ldm: 5, pallets: 10, weight: 3000 } }),
  ];
  const [nov, dec] = monthStats({
    shipments, months: ['2026-11', '2026-12'],
    palletizations: [{ created_at: '2026-12-02T08:00:00Z', summary: { pallets: 9 } }, { created_at: '2026-11-02T08:00:00Z', summary: { pallets: 4 } }],
    labels: [{ created_at: '2026-12-02T09:00:00Z', status: 'active' }, { created_at: '2026-12-02T09:00:00Z', status: 'cancelled' }],
  });

  it('volumes : annulés et regroupés exclus, flotte comptée en véhicules', () => {
    expect(dec).toMatchObject({ loads: 4, loaded: 1, trucks: 5, ldm: 28, pallets: 56, weight: 21000, palletized: 9, sscc: 2 });
    expect(dec.fill).toBeCloseTo((0.8 + 0.6 + 0.4 + 0.9) / 4);
    expect(nov).toMatchObject({ loads: 1, pallets: 10, palletized: 4, sscc: 0 });
  });

  it('coûts : total, par palette et par mètre plancher sur les chargements chiffrés', () => {
    expect(dec.cost).toBe(1500);
    expect(dec.costPerPallet).toBe(31.25); // 1500 / 48 palettes chiffrées
    expect(dec.costPerLdm).toBe(62.5);     // 1500 / 24 m
  });

  it('factures : écart et surfacturations au-delà de la tolérance', () => {
    expect(dec).toMatchObject({ invoiced: 2, gap: 64, overbilled: 1 });
    expect(dec.gapPct).toBeCloseTo(6.4);
  });

  it('regroupement : chargements d’origine et économie', () => {
    expect(dec).toMatchObject({ merged: 2, savings: 150 });
    expect(nov.savings).toBeNull();
  });

  it('évolution en %', () => {
    expect(delta(150, 100)).toBe(50);
    expect(delta(5, 0)).toBeNull();
    expect(delta(null, 3)).toBeNull();
  });
});
