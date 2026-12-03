// Bouton « i » discret : ouvre le résumé « En bref » d'une page (réponse directe, date de mise à jour).
// Le texte est toujours présent dans la page (HTML lisible par Google et les assistants IA), seulement replié.

import { useEffect, useRef, useState } from 'react';
import { Info, X } from 'lucide-react';

const fmtDate = (iso, lang) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(lang === 'en' ? 'en-US' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

export default function InfoNote({ summary, updated, lang = 'fr' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  if (!summary) return null;
  const en = lang === 'en';
  return (
    <span ref={ref} className="relative inline-flex shrink-0 print:hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="al-info-note"
        title={en ? 'In short' : 'En bref'} aria-label={en ? 'In short' : 'En bref'}
        className="w-5 h-5 rounded-full flex items-center justify-center text-slate-300 hover:text-slate-500">
        <Info size={13} />
      </button>
      <aside id="al-info-note" hidden={!open}
        className="fixed left-4 right-4 top-14 sm:absolute sm:left-0 sm:right-auto sm:top-7 z-40 sm:w-[22rem] rounded-lg border border-slate-200 bg-white shadow-lg p-3 text-left">
        <div className="flex items-center justify-between mb-1">
          <span className="font-jetbrains text-[10px] tracking-wider text-slate-400">{en ? 'IN SHORT' : 'EN BREF'}</span>
          <button type="button" onClick={() => setOpen(false)} aria-label={en ? 'Close' : 'Fermer'} className="text-slate-300 hover:text-slate-600"><X size={13} /></button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed font-normal" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>{summary}</p>
        {updated && <p className="font-jetbrains text-[10px] text-slate-400 mt-2">{en ? 'Updated' : 'Mis à jour le'} <time dateTime={updated}>{fmtDate(updated, lang)}</time></p>}
      </aside>
    </span>
  );
}
