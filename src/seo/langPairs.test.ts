import { describe, it, expect } from 'vitest';
import { otherLangHref } from './langPairs.js';

describe('bouton FR / EN', () => {
  it('même page dans l’autre langue, accueil sinon', () => {
    expect(otherLangHref('/')).toBe('/en');
    expect(otherLangHref('/en')).toBe('/');
    expect(otherLangHref('/en/')).toBe('/');
    expect(otherLangHref('/chargement-palettisation')).toBe('/en/load-planning-palletizing');
    expect(otherLangHref('/en/load-planning-palletizing?x=1')).toBe('/chargement-palettisation');
    expect(otherLangHref('/outils')).toBe('/en/tools');
    expect(otherLangHref('/outils/ddmrp')).toBe('/en');
    expect(otherLangHref('/en/truck-load-planner')).toBe('/outils/optimiseur-chargement');
    expect(otherLangHref('/capacite/palettes-europe-semi-remorque')).toBe('/en/capacity');
    expect(otherLangHref('/ressources/ddmrp')).toBe('/en');
  });
});
