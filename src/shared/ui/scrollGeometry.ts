// Géométrie du curseur horizontal de ScrollX (calculs purs, testés à part).
// x : décalage actuel, view : largeur visible, full : largeur du contenu, track : longueur de la barre.

export type Geometry = { view: number; full: number; track: number };

const MIN_THUMB = 48; // assez large pour être attrapé à la souris comme au doigt

/** Taille et position du curseur ; `needed` = false quand tout tient à l'écran. */
export function thumbOf({ x, view, full, track }: Geometry & { x: number }) {
  const range = full - view;
  if (!(view > 0) || range <= 1) return { needed: false, size: track, left: 0, ratio: 0 };
  const size = Math.min(track, Math.max(MIN_THUMB, Math.round((view / full) * track)));
  const ratio = Math.min(1, Math.max(0, x / range));
  return { needed: true, size, left: ratio * (track - size), ratio };
}

/** Décalage du contenu quand le bord gauche du curseur est tiré à `left`. */
export function scrollAt(left: number, { view, full, track, size }: Geometry & { size: number }): number {
  const free = track - size;
  return free <= 0 ? 0 : Math.min(1, Math.max(0, left / free)) * (full - view);
}
