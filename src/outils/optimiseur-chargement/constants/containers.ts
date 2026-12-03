import type { ContainerDefinition } from '../engine/types';
import { N_ } from '../../../shared/i18n/core';

// Dimensions intérieures approximatives, en millimètres ; poids utile en kg.
// Valeurs centralisées et facilement modifiables (cf. cahier des charges §12).
export const CONTAINER_PRESETS: ContainerDefinition[] = [
  { id: 'semi', label: N_('Semi-remorque standard'),        length: 13600, width: 2450, height: 2700, maxWeight: 24000 },
  { id: '20ft', label: N_('Conteneur 20 pieds'),            length: 5900,  width: 2350, height: 2390, maxWeight: 28000 },
  { id: '40ft', label: N_('Conteneur 40 pieds'),            length: 12030, width: 2350, height: 2390, maxWeight: 26500 },
  { id: '40hc', label: N_('Conteneur 40 pieds High Cube'),  length: 12030, width: 2350, height: 2690, maxWeight: 26500 },
];

// Matériel nord-américain (dimensions intérieures usuelles ; poids utile : 45 000 lb pour les semis (limite fédérale 80 000 lb
// moins les tares), 10 000 lb pour le porteur 26 ft). Proposé par défaut en unités US (pages anglaises, entreprise en US).
export const US_PRESETS: ContainerDefinition[] = [
  { id: 'van53', label: N_('Semi US 53 pieds (dry van)'), length: 16000, width: 2500, height: 2740, maxWeight: 20412 },
  { id: 'van48', label: N_('Semi US 48 pieds (dry van)'), length: 14480, width: 2500, height: 2740, maxWeight: 20412 },
  { id: 'box26', label: N_('Camion porteur US 26 pieds'), length: 7920, width: 2440, height: 2440, maxWeight: 4536 },
  { id: 'cargovan', label: N_('Fourgon US (cargo van)'), length: 4270, width: 1780, height: 1900, maxWeight: 1588 },
];

/** Tous les gabarits connus (Europe, conteneurs, US) : recherche par identifiant. */
export const ALL_PRESETS: ContainerDefinition[] = [...CONTAINER_PRESETS, ...US_PRESETS];

/** Gabarits proposés hors Espace : semi-remorques US + conteneurs en unités US, sinon gabarits européens. */
export const publicPresets = (us: boolean): ContainerDefinition[] =>
  (us ? [...US_PRESETS.filter((c) => c.id !== 'cargovan'), ...CONTAINER_PRESETS.filter((c) => c.id !== 'semi')] : CONTAINER_PRESETS);

/** Véhicule proposé par défaut : semi 53 ft (US) ou semi 13,6 m. */
export const defaultPresetId = (us: boolean) => (us ? 'van53' : 'semi');

export function getContainerPreset(id: string): ContainerDefinition | undefined {
  return ALL_PRESETS.find((c) => c.id === id);
}
