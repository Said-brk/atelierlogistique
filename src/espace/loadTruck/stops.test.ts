import { describe, it, expect } from 'vitest';
import { alignStops } from './stops';

const r = (destination: string, stop: number) => ({ destination, stop });
describe('arrêts des palettes ajoutées à un chargement', () => {
  it('chargement vide : arrêts de la palettisation gardés', () => {
    const rows = [r('LYO', 1), r('PAR', 2)];
    expect(alignStops([], rows)).toBe(rows);
  });
  it('même destination = même arrêt ; nouvelle destination = numéro libre, dans l’ordre', () => {
    expect(alignStops([r('NANTERRE', 1)], [r('LYO', 1), r('nanterre ', 2), r('PAR', 3)]).map((x) => x.stop)).toEqual([2, 1, 3]);
    expect(alignStops([r('A', 1), r('B', 2)], [r('D', 2), r('C', 1)]).map((x) => x.stop)).toEqual([4, 3]);
  });
  it('sans destination : arrêt inchangé', () => {
    expect(alignStops([r('A', 1)], [r('', 1), r('', 2)]).map((x) => x.stop)).toEqual([1, 2]);
  });
});
