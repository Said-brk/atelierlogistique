// Zone qui défile de gauche à droite (tableaux larges), avec un curseur toujours visible : tant que le bas du
// tableau est hors de l'écran, le curseur reste collé en bas de l'écran (ou de la fenêtre ouverte) ; ensuite il se
// range sous la dernière ligne. Une ombre sur le bord indique qu'il reste des colonnes cachées de ce côté.
//
// Le curseur est dessiné ici, car celui du navigateur ne peut pas quitter le bas du tableau et reste invisible
// sur Mac, iPhone et Android tant qu'on ne défile pas.
//
// Autour d'un ScrollX, arrondir un cadre avec `overflow-clip` et non `overflow-hidden` : ce dernier bloque le collage.

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { t as tr } from '../i18n/core';
import { thumbOf, scrollAt } from './scrollGeometry';
import { scrollRoot, useBottomInset } from './bottomBars';

const NONE = { x: 0, view: 0, full: 0 };

export default function ScrollX({ children, className = '' }) {
  const id = useId();
  const outer = useRef(null), box = useRef(null), bar = useRef(null);
  const grab = useRef(null); // écart entre le pointeur et le bord gauche du curseur pendant le glissement
  const [m, setM] = useState(NONE);
  const [dragging, setDragging] = useState(false);
  const bottom = useBottomInset(outer);
  const geo = { ...m, track: m.view };
  const thumb = thumbOf(geo);

  // Dernière mesure gardée à part : comparer dans setM(o => …) bouclait sans fin quand un tableau caché réapparaissait
  // (mise à jour du ResizeObserver encore en attente pendant que l'effet ci-dessous relance un rendu).
  const last = useRef(NONE);
  const read = () => {
    const b = box.current, o = last.current;
    if (!b || (o.x === b.scrollLeft && o.view === b.clientWidth && o.full === b.scrollWidth)) return;
    last.current = { x: b.scrollLeft, view: b.clientWidth, full: b.scrollWidth };
    setM(last.current);
  };
  useLayoutEffect(read); // le contenu a pu changer (lignes, colonnes)
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(read);
    ro.observe(box.current);
    [...box.current.children].forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!import.meta.env.DEV || !thumb.needed) return;
    const root = scrollRoot(outer.current);
    if (root && getComputedStyle(root).overflowY === 'hidden') console.warn('ScrollX : un parent en overflow-hidden empêche le curseur de rester visible (utiliser overflow-clip).', root);
  }, [thumb.needed]);

  const pull = (e) => { box.current.scrollLeft = scrollAt(e.clientX - bar.current.getBoundingClientRect().left - grab.current, { ...geo, size: thumb.size }); };
  const down = (e) => {
    if (e.button) return;
    e.preventDefault();
    const at = e.clientX - bar.current.getBoundingClientRect().left;
    const onThumb = at >= thumb.left && at <= thumb.left + thumb.size;
    grab.current = onThumb ? at - thumb.left : thumb.size / 2; // clic à côté : le curseur vient sous le pointeur
    bar.current.setPointerCapture(e.pointerId);
    setDragging(true);
    pull(e);
  };
  const up = () => { grab.current = null; setDragging(false); };
  const key = (e) => {
    const to = { ArrowLeft: m.x - 80, ArrowRight: m.x + 80, Home: 0, End: m.full }[e.key];
    if (to == null) return;
    e.preventDefault();
    box.current.scrollLeft = to;
  };

  return (
    <div ref={outer} className={`relative overflow-clip ${className}`} data-scrollx={thumb.needed ? '1' : '0'}>
      <div ref={box} id={id} onScroll={read} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
      {thumb.needed && (
        <>
          {m.x > 1 && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-slate-900/10 to-transparent print:hidden" />}
          {m.x < m.full - m.view - 1 && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-slate-900/10 to-transparent print:hidden" />}
          <div ref={bar} role="scrollbar" aria-controls={id} aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(thumb.ratio * 100)}
            aria-label={tr('Faire défiler le tableau de gauche à droite')} title={tr('Glisser pour voir les autres colonnes')} tabIndex={0}
            onPointerDown={down} onPointerMove={(e) => { if (grab.current != null) pull(e); }} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
            style={{ bottom }}
            className="group sticky z-10 h-4 border-t border-slate-200 bg-slate-100 cursor-pointer touch-none select-none print:hidden focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500">
            <span aria-hidden className={`absolute top-[3px] h-[9px] rounded-full transition-colors ${dragging ? 'bg-blue-600' : 'bg-slate-400 group-hover:bg-blue-500'}`}
              style={{ left: thumb.left + 2, width: thumb.size - 4 }} />
          </div>
        </>
      )}
    </div>
  );
}
