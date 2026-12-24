import { describe, it, expect } from 'vitest';
import { thumbOf, scrollAt } from './scrollGeometry';

describe('curseur horizontal des tableaux', () => {
  it('reste caché quand le tableau tient à l’écran ou n’est pas affiché', () => {
    expect(thumbOf({ x: 0, view: 800, full: 800, track: 800 }).needed).toBe(false);
    expect(thumbOf({ x: 0, view: 800, full: 801, track: 800 }).needed).toBe(false); // arrondi du navigateur
    expect(thumbOf({ x: 0, view: 0, full: 900, track: 0 }).needed).toBe(false);
  });
  it('va d’un bord à l’autre de la barre', () => {
    const m = { view: 500, full: 1000, track: 500 };
    expect(thumbOf({ x: 0, ...m })).toMatchObject({ needed: true, size: 250, left: 0 });
    expect(thumbOf({ x: 500, ...m })).toMatchObject({ left: 250, ratio: 1 });
    expect(thumbOf({ x: 9999, ...m }).left).toBe(250);
  });
  it('garde un curseur assez large pour un très grand tableau', () => {
    expect(thumbOf({ x: 0, view: 300, full: 9000, track: 300 }).size).toBe(48);
  });
  it('tirer le curseur puis relire sa position donne le même endroit', () => {
    const m = { view: 300, full: 9000, track: 300 };
    const { size } = thumbOf({ x: 0, ...m });
    const x = scrollAt(126, { ...m, size });
    expect(thumbOf({ x, ...m }).left).toBeCloseTo(126);
    expect(scrollAt(-50, { ...m, size })).toBe(0);
    expect(scrollAt(9999, { ...m, size })).toBe(8700);
  });
});
