// Depuis un chargement : choisir une ou plusieurs palettisations déjà calculées et en reprendre les palettes.
// Une palettisation partie dans un chargement qui n'est plus modifiable ne peut pas être reprise (elle serait
// chargée deux fois) ; si elle est dans un autre chargement encore modifiable, ses palettes sont déplacées ici.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Search, Loader2, Layers, ArrowRight } from 'lucide-react';
import { pagePalletizations, OPEN_STATUSES } from './data';
import { palletMix } from './pages/PalletizationEditor';
import Pager from './Pager';
import { fmtDate } from './ui';
import { t as tr } from '../shared/i18n/core';
import { fmtWeight } from '../shared/units/units';

const PAGE = 20;

/** Peut-on reprendre cette palettisation dans ce chargement ? { ok, note } */
export function pickState(pz, shipment) {
  if (!pz.result?.summary?.pallets) return { ok: false, note: tr('pas encore calculée') };
  if (!pz.shipment_id) return { ok: true, note: null };
  if (pz.shipment_id === shipment.id) return { ok: true, note: tr('déjà dans ce chargement : ses palettes seront mises à jour') };
  const to = pz.shipments?.code ?? '';
  return OPEN_STATUSES.includes(pz.shipments?.status)
    ? { ok: true, note: tr('dans {code} : ses palettes seront déplacées ici', { code: to }) }
    : { ok: false, note: tr('déjà partie avec {code}', { code: to }) };
}

export default function PickPalletizationDialog({ orgId, shipment, onPick, onClose }) {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null); // { rows, total } de la page affichée
  const [picked, setPicked] = useState({}); // code → nombre de palettes
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { const id = setTimeout(() => { setTerm(q); setPage(0); }, 250); return () => clearTimeout(id); }, [q]);
  useEffect(() => {
    let live = true;
    pagePalletizations(orgId, { q: term, page, pageSize: PAGE })
      .then((d) => { if (live) setData(d); }).catch((e) => { if (live) { setError(e.message); setData({ rows: [], total: 0 }); } });
    return () => { live = false; };
  }, [orgId, term, page]);

  const codes = Object.keys(picked);
  const total = useMemo(() => Object.values(picked).reduce((n, x) => n + x, 0), [picked]);
  const toggle = (pz) => setPicked((p) => {
    const { [pz.code]: had, ...rest } = p;
    return had === undefined ? { ...p, [pz.code]: pz.result.summary.pallets } : rest;
  });
  const confirm = async () => {
    setBusy(true); setError('');
    try { await onPick(codes); } catch (e) { setError(e.message); setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={busy ? undefined : onClose}>
      <div role="dialog" aria-modal="true" aria-label={tr('Depuis la palettisation')} className="w-full sm:max-w-2xl max-h-[92vh] bg-white sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-200 flex items-start gap-3">
          <div className="min-w-0">
            <div className="font-bricolage font-semibold text-lg text-slate-900">{tr('Depuis la palettisation')}</div>
            <div className="text-xs text-slate-500">{tr('Cochez les palettisations à charger dans {code}. Leurs palettes s’ajoutent aux lignes déjà présentes.', { code: shipment.code })}</div>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label={tr('Fermer')} className="ml-auto p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><X size={18} /></button>
        </div>
        <div className="px-5 pt-4">
          <label className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
            <Search size={15} className="text-slate-400 shrink-0" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('N°, libellé ou réf. WMS')} aria-label={tr('Rechercher')} className="flex-1 min-w-0 outline-none text-base sm:text-sm" />
          </label>
        </div>
        <div className="p-5 space-y-2 overflow-y-auto flex-1">
          {data === null && <div className="py-8 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>}
          {data?.rows.length === 0 && !error && (
            <div className="py-6 text-center text-sm text-slate-500">
              {term ? tr('Aucune palettisation ne correspond.') : tr('Aucune palettisation pour l’instant.')}{' '}
              <Link to="/app/palettisations/nouveau" className="font-medium text-blue-700 hover:underline">{tr('Créer une palettisation')}</Link>
            </div>
          )}
          {data?.rows.map((pz) => {
            const { ok, note } = pickState(pz, shipment);
            const on = pz.code in picked;
            const s = pz.result?.summary;
            return (
              <label key={pz.code} data-testid="pick-pz" className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${on ? 'border-blue-300 bg-blue-50/50' : 'border-slate-200'} ${ok ? 'cursor-pointer hover:border-slate-300' : 'opacity-60'}`}>
                <input type="checkbox" checked={on} disabled={!ok || busy} onChange={() => toggle(pz)} className="mt-1 w-4 h-4 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2">
                    <span className="font-jetbrains text-xs font-semibold text-violet-700">{pz.code}</span>
                    <span className="font-medium text-sm text-slate-900 truncate">{pz.label ?? tr('Sans libellé')}</span>
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5">{[s?.pallets ? palletMix(s) : null, s?.weight ? fmtWeight(s.weight) : null, fmtDate(pz.updated_at)].filter(Boolean).join(' · ')}</span>
                  {note && <span className={`block text-[11px] mt-0.5 ${ok ? 'text-amber-700' : 'text-slate-500'}`}>{note}</span>}
                </span>
              </label>
            );
          })}
        </div>
        {data && <Pager page={page} pageSize={PAGE} total={data.total} onPage={setPage} />}
        <div className="px-5 py-4 border-t border-slate-200 space-y-2">
          {error && <div className="text-sm text-red-700">{error}</div>}
          <button type="button" onClick={confirm} disabled={!codes.length || busy} data-testid="pick-confirm"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: '#2563EB' }}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Layers size={15} />}
            {codes.length ? tr('Ajouter {n} palette(s)', { n: total }) : tr('Cochez une palettisation')} {!busy && codes.length > 0 && <ArrowRight size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
}
