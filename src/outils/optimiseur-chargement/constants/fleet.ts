import type { ContainerDefinition } from '../engine/types';
import { CONTAINER_PRESETS, US_PRESETS } from './containers';
import { N_ } from '../../../shared/i18n/core';

// Véhicules proposés au mode « Flotte automatique ». Dimensions intérieures et charges
// utiles indicatives (mm, kg), coûts par voyage indicatifs (€) : tout est modifiable
// dans l'outil et mémorisé dans le navigateur. Le mode standard n'utilise pas cette liste.
export interface FleetVehicleOption {
  container: ContainerDefinition;
  cost: number;          // € par voyage
  enabled: boolean;      // proposé par défaut
}

const ROAD: ContainerDefinition[] = [
  { id: 'fourgon20', label: N_('Fourgon 20 m³'), length: 4300, width: 2050, height: 2250, maxWeight: 1100 },
  { id: 'porteur12', label: N_('Porteur 12 t'), length: 6200, width: 2450, height: 2400, maxWeight: 5500 },
  { id: 'porteur19', label: N_('Porteur 19 t'), length: 7300, width: 2450, height: 2500, maxWeight: 9500 },
];

const preset = (id: string) => CONTAINER_PRESETS.find((c) => c.id === id)!;

export const DEFAULT_FLEET: FleetVehicleOption[] = [
  { container: ROAD[0], cost: 250, enabled: true },
  { container: ROAD[1], cost: 380, enabled: false },
  { container: ROAD[2], cost: 480, enabled: true },
  { container: preset('semi'), cost: 650, enabled: true },
  { container: preset('20ft'), cost: 900, enabled: false },
  { container: preset('40ft'), cost: 1300, enabled: false },
  { container: preset('40hc'), cost: 1400, enabled: false },
];

const us = (id: string) => US_PRESETS.find((c) => c.id === id)!;

/** Flotte proposée en unités US : fourgon, porteur 26 ft, semis 48 / 53 ft et conteneurs (coûts indicatifs en $). */
export const US_FLEET: FleetVehicleOption[] = [
  { container: us('cargovan'), cost: 350, enabled: true },
  { container: us('box26'), cost: 650, enabled: true },
  { container: us('van48'), cost: 1500, enabled: false },
  { container: us('van53'), cost: 1800, enabled: true },
  { container: preset('20ft'), cost: 1100, enabled: false },
  { container: preset('40ft'), cost: 1500, enabled: false },
  { container: preset('40hc'), cost: 1600, enabled: false },
];

export const defaultFleet = (usUnits: boolean) => (usUnits ? US_FLEET : DEFAULT_FLEET);
