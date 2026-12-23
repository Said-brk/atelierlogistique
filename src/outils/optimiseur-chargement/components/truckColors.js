// Une couleur par véhicule de la flotte, la même partout (carte, barre de navigation, bandeau, contour du plan).
// Textes blancs lisibles sur `solid` ; pas de rouge ni d'ambre, réservés aux alertes.
export const TRUCK_COLORS = [
  { solid: '#2563EB', light: '#EFF6FF' }, // bleu
  { solid: '#7C3AED', light: '#F5F3FF' }, // violet
  { solid: '#0F766E', light: '#F0FDFA' }, // sarcelle
  { solid: '#BE185D', light: '#FDF2F8' }, // rose
  { solid: '#4D7C0F', light: '#F7FEE7' }, // vert olive
  { solid: '#0E7490', light: '#ECFEFF' }, // cyan
];

/** Couleur du véhicule n° index (1 = premier). */
export const truckColor = (index) => TRUCK_COLORS[(Math.max(1, index) - 1) % TRUCK_COLORS.length];
