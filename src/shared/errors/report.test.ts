import { describe, it, expect } from 'vitest';
import { isNoise, isChunkError } from './report';

describe('suivi des erreurs', () => {
  it('ignore le bruit des navigateurs et des extensions', () => {
    expect(isNoise('ResizeObserver loop completed with undelivered notifications.')).toBe(true);
    expect(isNoise('Script error.')).toBe(true);
    expect(isNoise('TypeError: x is undefined', 'at f (chrome-extension://abc/x.js:1:1)')).toBe(true);
    expect(isNoise('TypeError: x is undefined', 'at f (https://atelierlogistique.com/assets/a.js:1:1)')).toBe(false);
  });
  it('reconnaît un fichier JS disparu après un déploiement', () => {
    expect(isChunkError('TypeError: Failed to fetch dynamically imported module: https://x/assets/a.js')).toBe(true);
    expect(isChunkError('TypeError: Importing a module script failed.')).toBe(true);
    expect(isChunkError('TypeError: x is undefined')).toBe(false);
  });
});
