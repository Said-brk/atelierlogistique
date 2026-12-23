// Saisie du chargement : palettes (nouvelle ligne, copie, exemple) et destinations hors paramétrage.
import { describe, it, expect } from 'vitest';
// @ts-ignore — module JS sans types
import { emptyPallet, copyRowIn, exampleRows, exampleRowsUS, rowsToDefinitions, rowsAreValid } from '../uiHelpers';
// @ts-ignore — composant JSX sans types
import { destinationNotice } from '../components/ColisTable';
import { getContainerPreset } from '../constants/containers';
import { LOADING_DEFAULTS } from '../constants/engine-config';
import { optimize } from '../engine/optimizer';
import { COLIS_SCHEMA, PALLET_SAMPLE, STANDARD_HEADERS, recordsToColisRows } from '../import/colisSchema';
import { applyMapping, suggestMapping } from '../../../shared/import';

describe('lignes de palettes', () => {
  it('nouvelle palette : format au sol rempli, jamais couchée', () => {
    expect(emptyPallet()).toMatchObject({ reference: '', length: 120, width: 80, height: 0, rotationMode: 'HORIZONTAL' });
    expect(emptyPallet({ length: 1200, width: 1000 })).toMatchObject({ length: 120, width: 100 });
  });

  it('copie : juste en dessous, nouvel id, sans n° d’unité ni lien vers la palettisation', () => {
    const rows = [{ ...emptyPallet(), id: 'a', reference: 'P1', unitIds: ['PAL-001'], origin: 'PZ-1' }, { ...emptyPallet(), id: 'b', reference: 'P2' }];
    const out = copyRowIn(rows, 'a');
    expect(out.map((r: { reference: string }) => r.reference)).toEqual(['P1', 'P1', 'P2']);
    expect(out[0]).toEqual(rows[0]);
    expect(out[1].id).not.toBe('a');
    expect(out[1]).not.toHaveProperty('unitIds');
    expect(out[1]).not.toHaveProperty('origin');
    expect(copyRowIn(rows, 'x')).toBe(rows);
  });

  it('exemples FR et US : que des palettes, et tout rentre dans la semi', () => {
    for (const [rows, id] of [[exampleRows(), 'semi'], [exampleRowsUS(), 'van53']] as const) {
      expect(rowsAreValid(rows)).toBe(true);
      expect(rows.every((r: { reference: string; rotationMode: string; length: number }) => /^PAL/.test(r.reference) && r.rotationMode === 'HORIZONTAL' && r.length > 100)).toBe(true);
      for (const opts of [{ deliveryMode: 'STRICT' }, { deliveryMode: 'STRICT', loading: { mode: LOADING_DEFAULTS.mode } }]) {
        expect(optimize(getContainerPreset(id)!, rowsToDefinitions(rows), opts as never).unpackedItems.length).toBe(0);
      }
    }
  });

  it('modèle à télécharger : relu tel quel à l’import', () => {
    const table = { headers: STANDARD_HEADERS, rows: PALLET_SAMPLE.map((r) => r.map(String)), meta: { source: 'test', format: 'paste', headerRow: 0 } };
    const { records } = applyMapping(COLIS_SCHEMA, table as never, suggestMapping(COLIS_SCHEMA, STANDARD_HEADERS));
    expect(recordsToColisRows(records)[0]).toMatchObject({ reference: 'PALETTE-01', quantity: 6, length: 120, width: 80, rotationMode: 'HORIZONTAL', stackable: false });
  });
});

describe('destination hors paramétrage', () => {
  const all = [{ code: 'LYO' }, { code: 'PAR' }] as never[];
  it('rien à signaler, absente, ou hors tournée', () => {
    expect(destinationNotice('LYO', all)).toBeNull();
    expect(destinationNotice('', all)).toBeNull();
    expect(destinationNotice('NANTERRE', null as never)).toBeNull(); // site public : saisie libre
    expect(destinationNotice('NANTERRE', all)).toBe('unknown');
    expect(destinationNotice('PAR', all.slice(0, 1), all)).toBe('off-tour');
  });
});
