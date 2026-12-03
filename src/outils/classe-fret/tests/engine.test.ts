import { describe, it, expect } from 'vitest';
import { classForDensity, analyzeShipment, DENSITY_SCALE } from '../engine';

describe('Classe de fret NMFC (13 tranches)', () => {
  it('bornes de l’échelle', () => {
    expect(DENSITY_SCALE).toHaveLength(13);
    expect(classForDensity(0.5).cls).toBe(400);
    expect(classForDensity(1).cls).toBe(300);
    expect(classForDensity(5.99).cls).toBe(175);
    expect(classForDensity(6).cls).toBe(125);
    expect(classForDensity(11).cls).toBe(92.5);
    expect(classForDensity(15).cls).toBe(70);
    expect(classForDensity(34.9).cls).toBe(60);
    expect(classForDensity(35).cls).toBe(55);
    expect(classForDensity(80).cls).toBe(50);
  });
  it('palette 48×40×48 de 500 lb : 53,3 ft³, 9,4 lb/ft³ → classe 100', () => {
    const r = analyzeShipment([{ qty: 1, length: 48, width: 40, height: 48, weight: 500, stackable: false }]);
    expect(r.cube).toBeCloseTo(53.33, 2);
    expect(r.density).toBeCloseTo(9.375, 3);
    expect(r.cls).toBe(100);
  });
  it('26 palettes GMA non gerbables remplissent une semi 53 ft (2 de front, 4 ft par rangée)', () => {
    const r = analyzeShipment([{ qty: 26, length: 48, width: 40, height: 60, weight: 900, stackable: false }]);
    expect(r.linearFeet).toBeCloseTo(52, 5);
    expect(r.trailers).toBe(1);
    expect(r.volumeQuote).toBe(true);
  });
  it('palettes tournées si autorisé : 30 dans une semi 53 ft', () => {
    const r = analyzeShipment([{ qty: 30, length: 48, width: 40, height: 60, weight: 900, stackable: false }], { allowTurn: true });
    expect(r.linearFeet).toBeCloseTo(50, 5);
  });
  it('gerbage : 8 palettes de 50 in gerbables = 2 niveaux, 2 rangées de 4 ft', () => {
    const r = analyzeShipment([{ qty: 8, length: 48, width: 40, height: 50, weight: 400, stackable: true }]);
    expect(r.lines[0].tiers).toBe(2);
    expect(r.linearFeet).toBeCloseTo(8, 5);
  });
  it('capacité cubique : 750 ft³ et densité < 6', () => {
    const r = analyzeShipment([{ qty: 12, length: 48, width: 48, height: 48, weight: 300, stackable: false }]);
    expect(r.cube).toBeGreaterThanOrEqual(750);
    expect(r.density).toBeLessThan(6);
    expect(r.cubicCapacity).toBe(true);
  });
  it('non gerbable compté sur toute la hauteur si demandé', () => {
    const u = [{ qty: 1, length: 48, width: 40, height: 40, weight: 400, stackable: false }];
    expect(analyzeShipment(u, { nonStackFullHeight: true, height: 96 }).cube).toBeCloseTo((48 * 40 * 96) / 1728, 5);
  });
});
