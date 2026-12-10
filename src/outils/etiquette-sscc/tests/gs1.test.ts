import { describe, it, expect } from 'vitest';
import { gs1CheckDigit, makeSscc, validKey, toGtin14, checkElement, splitBarcodes, encodeText, hriText, weightValue, yymmdd, maxSymbolChars, dataLength, formatSscc, maxSerial, symbolChars, sortElements } from '../gs1';

describe('GS1 : clés et SSCC', () => {
  it('clé de contrôle (exemples GS1)', () => {
    expect(gs1CheckDigit('37612345000001234')).toBe(7);
    expect(gs1CheckDigit('0301234567890')).toBe(2);
    expect(validKey('376123450000012347', 18)).toBe(true);
    expect(validKey('376123450000012345', 18)).toBe(false);
  });
  it('SSCC à partir du préfixe et de la série', () => {
    expect(makeSscc(3, '7612345', 1234)).toBe('376123450000012347');
    expect(makeSscc(0, '3012345', 1)).toHaveLength(18);
    expect(maxSerial('7612345')).toBe(999999999);
    expect(() => makeSscc(3, '7612345', 1e9)).toThrow();
    expect(formatSscc('376123450000012347')).toBe('3 7612345 000001234 7');
  });
  it('GTIN', () => {
    expect(toGtin14('3012345678902')).toBe('03012345678902');
    expect(toGtin14('3012345678903')).toBe(null);
  });
});

describe('GS1 : éléments et codes-barres', () => {
  it('contrôles', () => {
    expect(checkElement({ ai: '00', value: '376123450000012347' })).toBe(null);
    expect(checkElement({ ai: '00', value: '376123450000012345' })).toBe('check');
    expect(checkElement({ ai: '10', value: 'LOT A1' })).toBe('chars');
    expect(checkElement({ ai: '15', value: '261332' })).toBe('date');
    expect(checkElement({ ai: '37', value: '24' })).toBe(null);
    expect(weightValue(612.35)).toBe('006124');
    expect(yymmdd('2027-03-31')).toBe('270331');
  });
  it('SSCC seul en bas, contenu au-dessus, découpage par largeur', () => {
    const els = [
      { ai: '00', value: '376123450000012347' }, { ai: '37', value: '24' }, { ai: '02', value: '03012345678902' },
      { ai: '10', value: 'LOT2026A' }, { ai: '15', value: '270331' }, { ai: '3301', value: '006124' },
    ];
    const max = maxSymbolChars(95, 0.5);
    const bars = splitBarcodes(els, max);
    expect(bars.at(-1)).toEqual([{ ai: '00', value: '376123450000012347' }]);
    expect(bars.slice(0, -1).flat().map((e) => e.ai).sort()).toEqual(['02', '10', '15', '3301', '37']);
    expect(bars.length).toBeLessThanOrEqual(4); // rangement compact
    for (const b of bars) { expect(symbolChars(b)).toBeLessThanOrEqual(max); expect(b).toEqual(sortElements(b)); }
    for (const b of bars) expect(dataLength(b)).toBeLessThanOrEqual(48);
    expect(encodeText(bars[0])).toMatch(/^\(02\)03012345678902/);
    expect(hriText([{ ai: '37', value: '24' }])).toBe('(37) 24');
  });
});

import { buildLabels, DEFAULT_INPUT, toZpl } from '../label';
// @ts-ignore — build Node de bwip-js : contrôle réel de l'encodage GS1-128 (clés, longueurs, jeu de caractères)
import bwipjs from 'bwip-js';

describe('Étiquettes', () => {
  const input = { ...DEFAULT_INPUT, prefix: '7612345', extension: '3', serial: '1234', count: '3', gtin: '3012345678902', units: '24', batch: 'LOT2026A', date: '2027-03-31', weight: '612.4', order: 'PO-4471', shipToPost: '75008', from: 'Atelier Demo\nParis', to: 'Client SA\nLyon' };
  it('3 palettes, SSCC consécutifs, codes-barres valides pour un encodeur GS1', () => {
    const { labels, errors } = buildLabels(input);
    expect(errors).toEqual([]);
    expect(labels.map((l) => l.id)).toEqual(['376123450000012347', '376123450000012354', '376123450000012361']);
    for (const l of labels) for (const b of l.bars) expect(() => bwipjs.toSVG({ bcid: b.bcid, text: b.encode })).not.toThrow();
    expect(labels[0].bars.at(-1)?.encode).toBe('(00)376123450000012347');
  });
  it('erreurs de saisie bloquantes', () => {
    expect(buildLabels({ ...input, gtin: '3012345678903' }).errors).toContain('gtin');
    expect(buildLabels({ ...input, prefix: '12' }).errors).toContain('prefix');
    expect(buildLabels({ ...input, mode: 'existing', ssccList: '376123450000012345' }).errors).toContain('ssccCheck');
  });
  it('mode interne : Code 128 simple, pas de SSCC', () => {
    const { labels } = buildLabels({ ...input, mode: 'internal', internalPrefix: 'pal-', serial: '7', count: '1' });
    expect(labels[0].gs1).toBe(false);
    expect(labels[0].bars.at(-1)).toMatchObject({ bcid: 'code128', encode: 'PAL-000007' });
  });
  it('ZPL', () => {
    const z = toZpl(buildLabels(input).labels, input, 203);
    expect(z.match(/\^XA/g)).toHaveLength(3);
    expect(z).toContain('^BCN,256,N,N,N,D^FD(00)376123450000012347^FS');
    expect(z).toContain('^PQ2');
  });
});

describe('exemple préchargé', () => {
  it('FR et US produisent 3 étiquettes sans erreur', async () => {
    const { exampleInput, buildLabels } = await import('../label');
    for (const imp of [false, true]) {
      const b = buildLabels(exampleInput(imp));
      expect(b.errors).toEqual([]);
      expect(b.labels).toHaveLength(3);
    }
  });
});
