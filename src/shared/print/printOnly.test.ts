import { describe, it, expect } from 'vitest';
import { printCss } from './printOnly';

describe('impression d’une seule feuille', () => {
  it('la feuille demandée masque le reste ; les autres feuilles se masquent', () => {
    const css = printCss('sscc', 'sscc-print');
    expect(css).toContain('html[data-al-print="sscc"] body>*:not(.sscc-print){display:none!important}');
    expect(css).toContain('html[data-al-print]:not([data-al-print="sscc"]) .sscc-print{display:none!important}');
    expect(css).not.toContain(':not([data-al-print]) body');
  });
  it('fiche de page : imprimée aussi par le menu du navigateur', () => {
    expect(printCss('load', 'lo-print-root', true)).toContain('html:not([data-al-print]) body>*:not(.lo-print-root),');
  });
});
