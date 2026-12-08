// Helpers d'interface : conversions, validation, couleurs, données d'exemple.
// L'UI travaille en cm / kg ; le moteur reçoit des mm / kg.

import { applyMapping, suggestMapping } from '../../shared/import';
import { COLIS_SCHEMA, recordsToColisRows } from './import/colisSchema';
import { t, numLocale, N_ } from '../../shared/i18n/core';
import { imperial, kgToW, m3ToV } from '../../shared/units/units';

let seq = 0;
export const newRowId = () => `row_${Date.now().toString(36)}_${(seq++).toString(36)}`;

export const cmToMm = (cm) => Math.round(Number(cm) * 10);

export const ROTATION_OPTIONS = [
  { value: 'FULL', label: N_('Libre') },
  { value: 'HORIZONTAL', label: N_('Horizontale') },
  { value: 'NONE', label: N_('Interdite') },
];

// Empilage : deux propriétés indépendantes réunies en 4 choix simples.
//  - stackable : le colis peut recevoir d'autres colis par-dessus
//  - floorOnly : le colis doit rester au sol (ne peut pas être posé sur un autre)
export const STACKING_OPTIONS = [
  { value: 'FREE',         label: N_('Libre'),              stackable: true,  floorOnly: false, hint: N_('Peut aller sur un autre colis et en recevoir dessus.') },
  { value: 'TOP_ONLY',     label: N_('Dessus uniquement'),  stackable: false, floorOnly: false, hint: N_('Rien par-dessus (fragile), mais peut être posé sur un autre colis.') },
  { value: 'FLOOR',        label: N_('Au sol'),             stackable: true,  floorOnly: true,  hint: N_('Reste au sol, peut recevoir des colis dessus.') },
  { value: 'FLOOR_NO_TOP', label: N_('Au sol, rien dessus'), stackable: false, floorOnly: true, hint: N_('Reste au sol et ne reçoit rien dessus.') },
];

export function stackingOf(row) {
  const st = row.stackable !== false;
  const fl = !!row.floorOnly;
  return (STACKING_OPTIONS.find((o) => o.stackable === st && o.floorOnly === fl) ?? STACKING_OPTIONS[0]).value;
}

export function stackingFields(value) {
  const o = STACKING_OPTIONS.find((x) => x.value === value) ?? STACKING_OPTIONS[0];
  return { stackable: o.stackable, floorOnly: o.floorOnly };
}

/** Lit un libellé d'empilage (4 choix) ; null si non reconnu. */
export function parseStacking(v) {
  const k = String(v ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!k) return null;
  if (k.includes('sol') && (k.includes('rien') || k.includes('non'))) return 'FLOOR_NO_TOP';
  if (k.includes('sol')) return 'FLOOR';
  if (k.includes('dessus') || k.includes('fragile')) return 'TOP_ONLY';
  if (k.includes('libre')) return 'FREE';
  return null;
}

export function emptyRow() {
  return {
    id: newRowId(),
    reference: '',
    quantity: 1,
    length: 0,
    width: 0,
    height: 0,
    weight: 0,
    rotationMode: 'FULL',
    stackable: true,
    floorOnly: false,
    stop: 1,
    destination: '',
  };
}

export const DELIVERY_MODES = [
  { value: 'STRICT', label: N_('Strict'), hint: N_('Chaque arrêt est accessible sans déplacer un colis d’un arrêt suivant. Ce qui ne respecte pas la règle reste à quai.') },
  { value: 'SOFT', label: N_('Souple'), hint: N_('Charge au maximum ; les colis qui devront être manipulés à la livraison sont signalés.') },
];

// Données d'exemple (cm / kg) — cf. cahier des charges §9.
// Unités US (pages anglaises) : palettes GMA 48×40 in et tournée dans le New Jersey, stockées en cm / kg.
const IN = (v) => v * 2.54;
const LB = (v) => v / 2.20462262;
const usRow = (reference, quantity, l, w, h, lb, stop, destination, pallet) => ({
  id: newRowId(), reference, quantity, length: IN(l), width: IN(w), height: IN(h), weight: LB(lb),
  rotationMode: pallet ? 'HORIZONTAL' : 'FULL', stackable: true, floorOnly: pallet, stop, destination,
});
export function exampleRowsUS() {
  return [
    usRow('PALLET-GMA-01', 2, 48, 40, 57, 1150, 1, 'NEWARK', true),
    usRow('CASE-A-01', 20, 24, 16, 16, 26, 1, 'NEWARK', false),
    usRow('PALLET-GMA-02', 3, 48, 40, 63, 1340, 2, 'ELIZABETH', true),
    usRow('CASE-B-02', 18, 32, 24, 20, 40, 2, 'ELIZABETH', false),
    usRow('PALLET-GMA-03', 2, 48, 40, 53, 950, 3, 'EDISON', true),
    usRow('CASE-C-03', 30, 20, 16, 14, 20, 3, 'EDISON', false),
    usRow('PALLET-GMA-04', 4, 48, 40, 59, 1230, 4, 'SECAUCUS', true),
    usRow('CASE-D-04', 12, 40, 20, 18, 48, 4, 'SECAUCUS', false),
    usRow('PALLET-GMA-05', 2, 48, 40, 67, 1500, 5, 'PATERSON', true),
    usRow('CASE-E-05', 10, 28, 20, 18, 33, 5, 'PATERSON', false),
  ];
}

/** Exemple « conteneur export » (page Plan de chargement conteneur) : un seul destinataire, palettes + cartons. */
export function exampleRowsContainer() {
  const r = (reference, quantity, length, width, height, weight, pallet, destination) => ({
    id: newRowId(), reference, quantity, length, width, height, weight,
    rotationMode: pallet ? 'HORIZONTAL' : 'FULL', stackable: !pallet, floorOnly: pallet, stop: 1, destination,
  });
  if (imperial()) {
    return [
      r('PALLET-GMA', 8, IN(48), IN(40), IN(55), LB(1300), true, 'ROTTERDAM'),
      r('CASE-24x16x16', 160, IN(24), IN(16), IN(16), LB(26), false, 'ROTTERDAM'),
      r('CASE-32x24x20', 50, IN(32), IN(24), IN(20), LB(40), false, 'ROTTERDAM'),
    ];
  }
  return [
    r('PALETTE-ISO-120x100', 8, 120, 100, 140, 600, true, 'MONTREAL'),
    r('CARTON-60x40x40', 180, 60, 40, 40, 12, false, 'MONTREAL'),
    r('CARTON-80x60x50', 60, 80, 60, 50, 18, false, 'MONTREAL'),
  ];
}

export function exampleRows() {
  if (imperial()) return exampleRowsUS();
  // Tournée de démonstration : 5 arrêts en Île-de-France (arrêt 1 = livré en premier).
  return [
    { id: newRowId(), reference: 'PALETTE-EUR-01', quantity: 2, length: 120, width: 80, height: 145, weight: 520, rotationMode: 'HORIZONTAL', stackable: true, floorOnly: true, stop: 1, destination: 'NANTERRE' },
    { id: newRowId(), reference: 'COLIS-A-01', quantity: 20, length: 60, width: 40, height: 40, weight: 12, rotationMode: 'FULL', stackable: true, floorOnly: false, stop: 1, destination: 'NANTERRE' },
    { id: newRowId(), reference: 'PALETTE-EUR-02', quantity: 3, length: 120, width: 80, height: 160, weight: 610, rotationMode: 'HORIZONTAL', stackable: true, floorOnly: true, stop: 2, destination: 'SAINT-DENIS' },
    { id: newRowId(), reference: 'COLIS-B-02', quantity: 18, length: 80, width: 60, height: 50, weight: 18, rotationMode: 'FULL', stackable: true, floorOnly: false, stop: 2, destination: 'SAINT-DENIS' },
    { id: newRowId(), reference: 'PALETTE-EUR-03', quantity: 2, length: 120, width: 80, height: 135, weight: 430, rotationMode: 'HORIZONTAL', stackable: true, floorOnly: true, stop: 3, destination: 'BOBIGNY' },
    { id: newRowId(), reference: 'COLIS-C-03', quantity: 30, length: 50, width: 40, height: 35, weight: 9, rotationMode: 'FULL', stackable: true, floorOnly: false, stop: 3, destination: 'BOBIGNY' },
    { id: newRowId(), reference: 'PALETTE-EUR-04', quantity: 4, length: 120, width: 80, height: 150, weight: 560, rotationMode: 'HORIZONTAL', stackable: true, floorOnly: true, stop: 4, destination: 'CRETEIL' },
    { id: newRowId(), reference: 'COLIS-D-04', quantity: 12, length: 100, width: 50, height: 45, weight: 22, rotationMode: 'FULL', stackable: true, floorOnly: false, stop: 4, destination: 'CRETEIL' },
    { id: newRowId(), reference: 'PALETTE-EUR-05', quantity: 2, length: 120, width: 80, height: 170, weight: 680, rotationMode: 'HORIZONTAL', stackable: true, floorOnly: true, stop: 5, destination: 'MASSY' },
    { id: newRowId(), reference: 'COLIS-E-05', quantity: 10, length: 70, width: 50, height: 45, weight: 15, rotationMode: 'FULL', stackable: true, floorOnly: false, stop: 5, destination: 'MASSY' },
  ];
}

const NUMERIC_FIELDS = ['quantity', 'length', 'width', 'height', 'weight', 'stop'];

/** Erreurs de validation d'une ligne (clé champ → message). Vide = valide. */
export function validateRow(row) {
  const errors = {};
  if (!String(row.reference).trim()) errors.reference = t('Référence obligatoire');
  if (!Number.isInteger(row.quantity) || row.quantity <= 0) errors.quantity = t('Quantité entière > 0');
  if (!(row.length > 0)) errors.length = t('Longueur > 0');
  if (!(row.width > 0)) errors.width = t('Largeur > 0');
  if (!(row.height > 0)) errors.height = t('Hauteur > 0');
  if (!(row.weight >= 0)) errors.weight = t('Poids ≥ 0');
  if (!Number.isInteger(row.stop ?? 1) || (row.stop ?? 1) < 1) errors.stop = t('Arrêt ≥ 1');
  return errors;
}

export function rowsAreValid(rows) {
  return rows.length > 0 && rows.every((r) => Object.keys(validateRow(r)).length === 0);
}

export function coerceField(field, value) {
  if (!NUMERIC_FIELDS.includes(field)) return value;
  if (field === 'quantity') return Math.max(0, Math.round(Number(value) || 0));
  if (field === 'stop') return Math.max(1, Math.round(Number(value) || 1));
  return Math.max(0, Number(value) || 0);
}

/** Convertit les lignes UI (cm) en définitions moteur (mm). */
export function rowsToDefinitions(rows) {
  return rows.map((r) => ({
    id: r.id,
    reference: r.reference.trim(),
    quantity: r.quantity,
    length: cmToMm(r.length),
    width: cmToMm(r.width),
    height: cmToMm(r.height),
    weight: r.weight,
    rotationMode: r.rotationMode,
    stackable: r.stackable !== false,
    floorOnly: !!r.floorOnly,
    stop: r.stop ?? 1,
    destination: (r.destination ?? '').trim(),
  }));
}

/** Arrêts distincts présents dans les lignes, triés. */
export function distinctStops(rows) {
  return [...new Set(rows.map((r) => r.stop ?? 1))].sort((a, b) => a - b);
}

/** Libellé d'un arrêt : « Arrêt 2 · Client B » (destination = 1re renseignée). */
export function stopLabel(stop, rows) {
  const dest = rows.find((r) => (r.stop ?? 1) === stop && String(r.destination ?? '').trim())?.destination;
  return dest ? t('Arrêt {stop} · {v1}', { stop: stop, v1: String(dest).trim() }) : t('Arrêt {stop}', { stop: stop });
}

// Palette distincte par arrêt (contrastée, lisible en 3D).
const STOP_HUES = [217, 142, 32, 280, 350, 190, 60, 10, 250, 100];
export function stopColor(stop) {
  const hue = STOP_HUES[(Math.max(1, stop) - 1) % STOP_HUES.length];
  return {
    solid: `hsl(${hue}, 65%, 52%)`,
    light: `hsl(${hue}, 65%, 86%)`,
    dark: `hsl(${hue}, 65%, 30%)`,
  };
}

// Couleur stable par référence (même réf → même couleur).
export function refColor(index) {
  const hue = (index * 47) % 360;
  return {
    solid: `hsl(${hue}, 55%, 55%)`,
    light: `hsl(${hue}, 55%, 88%)`,
    dark: `hsl(${hue}, 55%, 32%)`,
  };
}

// ---- Import en masse : voir src/shared/import (assistant + schéma ./import/colisSchema.ts) ----
/**
 * Mappe des lignes d'objets (collage ou Excel) vers des lignes de l'outil (cm).
 * Compatibilité : délègue au module d'import partagé (src/shared/import) et au
 * schéma colis, pour qu'il n'existe qu'une seule logique de reconnaissance.
 */
export function bulkToRows(json) {
  if (!json || json.length === 0) return [];
  const headers = Object.keys(json[0]);
  const table = {
    headers,
    rows: json.map((r) => headers.map((h) => String(r[h] ?? '').trim())),
    meta: { source: 'objets', format: 'paste', headerRow: 0 },
  };
  const { records } = applyMapping(COLIS_SCHEMA, table, suggestMapping(COLIS_SCHEMA, headers));
  return recordsToColisRows(records)
    .map((r) => ({ id: newRowId(), ...r }))
    .filter((r) => r.reference || r.length || r.width || r.height);
}

export const mm3ToM3 = (mm3) => mm3 / 1e9;
// Valeurs dans les unités de l'entreprise (m³ ou ft³, kg ou lb) ; l'unité s'affiche avec vU() / wU().
export const formatM3 = (mm3) => m3ToV(mm3ToM3(mm3)).toLocaleString(numLocale(), { minimumFractionDigits: imperial() ? 0 : 2, maximumFractionDigits: imperial() ? 0 : 2 });
export const formatKg = (kg) => Math.round(kgToW(kg)).toLocaleString(numLocale());
export { weightUnit as wU, volumeUnit as vU, lengthUnit as lU, dimUnit as dU } from '../../shared/units/units';
export const formatPct = (ratio) => (ratio * 100).toLocaleString(numLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
