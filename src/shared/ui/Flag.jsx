// Drapeau discret du sélecteur de langue (voir flags.js).
import { FLAG_INNER } from './flags';

export default function Flag({ lang, className = '' }) {
  const f = FLAG_INNER[lang];
  return (
    <svg viewBox={f.viewBox} preserveAspectRatio="none" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: f.svg }}
      className={`inline-block w-[18px] h-3 rounded-[2px] ring-1 ring-slate-900/15 saturate-[.7] opacity-80 transition group-hover:opacity-100 group-hover:saturate-100 ${className}`} />
  );
}
