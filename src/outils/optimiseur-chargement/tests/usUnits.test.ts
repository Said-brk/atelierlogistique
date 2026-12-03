import { describe, it, expect, afterEach } from 'vitest';
import { publicPresets, defaultPresetId, getContainerPreset } from '../constants/containers';
import { defaultFleet } from '../constants/fleet';
import { defaultAxleProfile } from '../engine/balance';
// @ts-ignore — module JS sans types
import { exampleRows } from '../uiHelpers';
import { setUnits } from '../../../shared/units/units';

afterEach(() => setUnits({ units: 'metric', currency: 'EUR' }));

describe('Unités US (pages anglaises)', () => {
  it('propose les semis US et les conteneurs, semi 53 ft par défaut', () => {
    const ids = publicPresets(true).map((c) => c.id);
    expect(ids).toEqual(['van53', 'van48', 'box26', '20ft', '40ft', '40hc']);
    expect(defaultPresetId(true)).toBe('van53');
    expect(publicPresets(false).map((c) => c.id)[0]).toBe('semi');
    expect(getContainerPreset('van53')?.length).toBe(16000);
  });
  it('flotte US et profil d’essieux des semis US', () => {
    expect(defaultFleet(true).filter((v) => v.enabled).map((v) => v.container.id)).toEqual(['cargovan', 'box26', 'van53']);
    const p = defaultAxleProfile(getContainerPreset('van53')!);
    expect(p.kind).toBe('TWO_SUPPORTS');
    expect(p.frontMax + p.rearMax).toBeGreaterThanOrEqual(20400);
  });
  it('exemple en palettes GMA 48×40 in quand les unités sont US', () => {
    setUnits({ units: 'imperial', currency: 'USD' });
    const rows = exampleRows();
    expect(rows[0].reference).toBe('PALLET-GMA-01');
    expect(rows[0].length).toBeCloseTo(121.9, 1);
    expect(rows[0].destination).toBe('NEWARK');
    setUnits({ units: 'metric', currency: 'EUR' });
    expect(exampleRows()[0].reference).toBe('PALETTE-EUR-01');
  });
});
