// Chargement : comparaison de tous les transporteurs (grilles de Paramètres › Transporteurs) sur le plan calculé.
// Classés du moins cher au plus cher ; ceux qui ne peuvent pas être calculés restent visibles, avec la raison.

import { useState } from 'react';
import { Receipt, ChevronDown, Check, AlertTriangle } from 'lucide-react';
import { t as tr, numLocale } from '../shared/i18n/core';
import { fmtMoney } from '../shared/units/units';

const eur = (n) => fmtMoney(n, { min: Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2 });

/** Détail court d'un devis : par destination (grille zones × tranches), par véhicule (forfait) ou quantité × tarif. */
function detailLines(q, zones) {
  const zl = (c) => zones.find((z) => z.code === c)?.label ?? c;
  if (q.byDest) return q.byDest.map((d) => `${d.agency || '—'} · ${zl(d.zone)} · ${d.qty.toLocaleString(numLocale())} ${tr(d.unit)} → ${eur(d.price)}${d.minApplied ? ` (${tr('minimum')})` : ''}${d.capApplied ? ` (${tr('plafond')})` : ''}`);
  if (q.lines) return q.lines.map((l) => tr('{n} × {label} à {price}', { n: l.count, label: l.label, price: eur(l.price) }));
  return [`${q.qty.toLocaleString(numLocale())} ${tr(q.unit)}${q.rate != null ? ` × ${eur(q.rate)}` : ''}${q.minApplied ? ` (${tr('minimum')})` : ''}`];
}

export default function CarrierCompare({ ranking, current, onChoose, zones = [], locked = false }) {
  const [open, setOpen] = useState(true);
  const [detail, setDetail] = useState(null);
  if (!ranking.length) return null;
  const ok = ranking.filter((r) => !('error' in r.q));
  const cur = ranking.find((r) => r.code === current);
  const curAmount = cur && !('error' in cur.q) ? cur.q.amount : null;
  const best = ok[0];
  return (
    <section className="mx-5 sm:mx-8 mt-4 rounded-xl border border-slate-200 bg-white overflow-hidden" data-carrier-compare>
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full px-4 py-2.5 flex items-center gap-2 bg-slate-50 border-b border-slate-200 text-left">
        <Receipt size={14} className="text-slate-500" />
        <span className="font-jetbrains text-xs text-slate-600 flex-1">{tr('COÛT TRANSPORT')} · {tr('{n} transporteur(s) comparé(s)', { n: ranking.length })}</span>
        {best && <span className="text-xs text-slate-600 hidden sm:inline">{tr('Moins cher : {label} {amount}', { label: best.label, amount: eur(best.q.amount) })}</span>}
        <ChevronDown size={15} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="divide-y divide-slate-100">
          {ranking.map((r, i) => {
            const err = 'error' in r.q;
            const chosen = r.code === current;
            const gap = !err && curAmount != null && !chosen ? Math.round((r.q.amount - curAmount) * 100) / 100 : null;
            return (
              <div key={r.code} className={`px-4 py-2.5 ${chosen ? 'bg-blue-50/60' : ''}`}>
                <div className="flex items-center gap-3">
                  <span className={`font-jetbrains text-[11px] w-5 text-center ${err ? 'text-slate-300' : i === 0 ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>{err ? '—' : i + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className={`text-sm font-medium ${err ? 'text-slate-400' : 'text-slate-900'}`}>{r.label}</span>
                    {chosen && <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-blue-700"><Check size={11} /> {tr('choisi')}</span>}
                    {!err && i === 0 && ok.length > 1 && <span className="ml-2 text-[11px] text-emerald-700 font-medium">{tr('le moins cher')}</span>}
                    {err
                      ? <span className="block text-xs text-amber-700"><AlertTriangle size={11} className="inline -mt-0.5 mr-1" />{tr(r.q.error)}</span>
                      : <button type="button" onClick={() => setDetail(detail === r.code ? null : r.code)} className="block text-[11px] text-slate-500 hover:text-blue-700">
                          {detail === r.code ? tr('Masquer le détail') : tr('Voir le détail')}{r.q.fuel > 0 ? ` · ${tr('gazole {pct} % inclus', { pct: r.q.fuelPct })}` : ''}</button>}
                  </span>
                  {!err && (
                    <span className="text-right shrink-0">
                      <span className="block font-jetbrains text-sm font-semibold text-slate-900">{eur(r.q.amount)}</span>
                      {gap != null && <span className={`block font-jetbrains text-[11px] ${gap < 0 ? 'text-emerald-700' : 'text-slate-400'}`}>{gap > 0 ? '+' : ''}{eur(gap)}</span>}
                    </span>
                  )}
                  {!err && !chosen && !locked && (
                    <button type="button" onClick={() => onChoose(r.code)} className="shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700">{tr('Choisir')}</button>
                  )}
                </div>
                {detail === r.code && !err && (
                  <div className="ml-8 mt-1.5 font-jetbrains text-[11px] text-slate-600 space-y-0.5">
                    {detailLines(r.q, zones).map((l) => <div key={l}>{l}</div>)}
                    {r.q.stopsFee > 0 && <div>{tr('Arrêts supplémentaires')} → {eur(r.q.stopsFee)}</div>}
                    {r.q.fuel > 0 && <div>{tr('Surcharge gazole')} ({r.q.fuelPct} %) → {eur(r.q.fuel)}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
