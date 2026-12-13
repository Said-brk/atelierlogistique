// Bloc repliable des outils et de l'espace (marchandises, véhicules, supports, règles, palettes, SSCC…).
// Un clic sur le titre replie / déplie le bloc ; replié, l'en-tête prend une teinte bleue légère et affiche
// l'essentiel du bloc (`summary`), pour garder l'information sous les yeux sans le tableau.
// L'état est mémorisé dans ce navigateur, bloc par bloc (`id`). Les actions (`actions`) restent toujours visibles,
// comme le pied (`footer`, ex. bouton « Calculer »).

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { t as tr } from '../i18n/core';

const KEY = 'al.section.';
const read = (id, dflt) => { try { const v = localStorage.getItem(KEY + id); return v == null ? dflt : v === '1'; } catch { return dflt; } };
const write = (id, open) => { try { localStorage.setItem(KEY + id, open ? '1' : '0'); } catch { /* navigation privée */ } };

/** État ouvert / replié d'un bloc, mémorisé par `id`. */
export function useSectionOpen(id, defaultOpen = true) {
  const [open, setOpen] = useState(() => (id ? read(id, defaultOpen) : defaultOpen));
  const toggle = (next) => setOpen((o) => { const v = typeof next === 'boolean' ? next : !o; if (id) write(id, v); return v; });
  return [open, toggle];
}

/** Résumé du bloc replié : texte ou liste d'éléments, affichés en pastilles. */
function Summary({ items }) {
  const list = (Array.isArray(items) ? items : [items]).filter((x) => x != null && x !== false && x !== '');
  if (!list.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-1 min-w-0" data-testid="section-summary">
      {list.map((x, i) => (
        <span key={i} className="inline-flex items-center rounded-full bg-white/80 border border-blue-200 px-2 py-0.5 text-[11px] font-sans font-normal text-blue-900 whitespace-nowrap">{x}</span>
      ))}
    </span>
  );
}

/**
 * props : id (mémorisation), title, icon (composant lucide), summary (texte | tableau, affiché replié),
 * actions (boutons à droite), footer (toujours visible), bodyClassName, className, defaultOpen,
 * open / onToggle (contrôle externe facultatif), headerClassName, tour (data-tour).
 */
export default function Section({ id, title, icon: Icon, summary, actions, footer, children, className = '', bodyClassName = '', headerClassName = '', defaultOpen = true, open: openProp, onToggle, tour }) {
  const [openState, toggleState] = useSectionOpen(id, defaultOpen);
  const open = openProp ?? openState;
  const toggle = () => (onToggle ? onToggle(!open) : toggleState());
  return (
    <section className={`rounded-xl border overflow-hidden bg-white transition-colors ${open ? 'border-slate-200' : 'border-blue-200'} ${className}`} data-tour={tour} data-section={id} data-open={open ? '1' : '0'}>
      <div className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${open ? 'bg-slate-50 border-b border-slate-200' : 'bg-blue-50/70'} ${headerClassName}`}>
        <button type="button" onClick={toggle} aria-expanded={open}
          title={open ? tr('Réduire le bloc') : tr('Afficher le bloc')}
          className={`min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-left font-jetbrains text-xs ${open ? 'text-slate-600 hover:text-slate-900' : 'text-blue-800 hover:text-blue-950'}`}>
          <ChevronDown size={14} className={`shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
          {Icon && <Icon size={13} className="shrink-0" />}
          <span>{title}</span>
          {!open && <Summary items={summary} />}
        </button>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {open && <div className={bodyClassName}>{children}</div>}
      {footer}
    </section>
  );
}
