// Barres collées en bas (pied d'une fenêtre, bouton d'action sur tablette…) : elles se déclarent avec
// `useBottomBar()`, et un élément qui veut rester visible juste au-dessus lit leur hauteur avec `useBottomInset()`.
// Seules comptent les barres de la même zone de défilement (la page, ou la fenêtre ouverte).

import { useCallback, useEffect, useRef, useState } from 'react';

const bars = new Set();
const readers = new Set();
const notify = () => readers.forEach((read) => read());
const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(notify);

/** Zone de défilement vertical qui contient l'élément ; null = la page. */
export function scrollRoot(el) {
  for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).position === 'fixed') return p;
    if (['auto', 'scroll', 'hidden'].includes(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}
const rootOfBar = (el) => (getComputedStyle(el).position === 'fixed' ? null : scrollRoot(el));

/** Ref à poser sur la barre collée en bas (l'élément peut apparaître et disparaître). */
export function useBottomBar() {
  const last = useRef(null);
  return useCallback((el) => {
    if (last.current) { bars.delete(last.current); sizes?.unobserve(last.current); }
    last.current = el;
    if (el) { bars.add(el); sizes?.observe(el); }
    notify();
  }, []);
}

/** Hauteur (px) occupée en bas de la zone de défilement de l'élément `ref`. */
export function useBottomInset(ref) {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const read = () => {
      if (!ref.current) return;
      const root = scrollRoot(ref.current);
      setInset([...bars].reduce((m, b) => (rootOfBar(b) === root ? Math.max(m, b.offsetHeight) : m), 0));
    };
    read();
    readers.add(read);
    return () => { readers.delete(read); };
  }, [ref]);
  return inset;
}
