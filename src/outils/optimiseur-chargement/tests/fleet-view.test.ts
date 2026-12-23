// Flotte proposée : couleur et remplissage affichés pour chaque véhicule.
import { describe, it, expect } from 'vitest';
// @ts-ignore — module JS sans types
import { truckColor, TRUCK_COLORS } from '../components/truckColors';
// @ts-ignore — composant JSX sans types
import { truckFill } from '../components/FleetViewer';

describe('véhicule affiché', () => {
  it('une couleur par véhicule, différente pour les voisins, qui boucle ensuite', () => {
    expect(new Set(TRUCK_COLORS.map((c: { solid: string }) => c.solid)).size).toBe(TRUCK_COLORS.length);
    expect(truckColor(1)).toBe(TRUCK_COLORS[0]);
    expect(truckColor(TRUCK_COLORS.length + 1)).toBe(TRUCK_COLORS[0]);
  });
  it('remplissage : plancher occupé si le plan est calculé, sinon volume', () => {
    expect(truckFill({ volumeUtilization: 0.4 }, { occupiedLength: 6, containerLength: 7.5 })).toBeCloseTo(0.8);
    expect(truckFill({ volumeUtilization: 0.4 }, undefined)).toBe(0.4);
  });
});
