// Hauteur occupée en haut de l'écran par les barres fixes (en-tête du site, en-tête d'un document de l'espace…).
// Sert à placer une barre collante juste en dessous et à faire défiler vers un bloc sans qu'il passe dessous.
// Une barre se déclare avec l'attribut `data-sticky-top` ; seules celles réellement collantes à cette taille comptent.

import { useEffect, useState } from 'react';

const measure = () => [...document.querySelectorAll('[data-sticky-top]')]
  .reduce((m, el) => (getComputedStyle(el).position === 'sticky' ? Math.max(m, el.offsetHeight) : m), 0);

export default function useStickyTop() {
  const [top, setTop] = useState(0);
  useEffect(() => {
    const read = () => setTop(Math.round(measure()));
    read();
    window.addEventListener('resize', read);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read);
    document.querySelectorAll('[data-sticky-top]').forEach((el) => ro?.observe(el));
    return () => { window.removeEventListener('resize', read); ro?.disconnect(); };
  }, []);
  return top;
}
