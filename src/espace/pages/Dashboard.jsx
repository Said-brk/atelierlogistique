// Tableau de bord : ce qui est à traiter, les indicateurs du mois (volumes, remplissage, coûts, factures,
// regroupements, palettes et SSCC) comparés au mois précédent, et leur évolution sur 6 mois.
// Calculs : dashboard/stats.ts (pur, testé). Données : dashboardData (data.js).

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Boxes, Truck, ArrowRight, Loader2, Inbox, Combine, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useEspace } from '../useEspace';
import { pageShipments, statusCounts, dashboardData } from '../data';
import { PageHeader, StatusBadge, Btn, fmtDateTime, pct } from '../ui';
import { t as tr, getCurrentLang } from '../../shared/i18n/core';
import { fmtMoney, fmtWeight, ldmToU, ldmUnit, imperial } from '../../shared/units/units';
import { monthStats, lastMonths, delta } from '../dashboard/stats';
import { tolerance } from '../transport/control';

const MONTHS = 6;
const thisMonth = () => new Date().toISOString().slice(0, 7);
const shiftMonth = (m, k) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + k, 1)).toISOString().slice(0, 7);
const locale = () => (getCurrentLang() === 'en' ? 'en-US' : 'fr-FR');
const monthName = (m, style = 'long') => new Date(`${m}-15T00:00:00Z`).toLocaleDateString(locale(), { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' });
const int = (v) => (v == null ? '—' : Math.round(v).toLocaleString(locale()));

/** Tuile d'indicateur : valeur du mois, évolution vs mois précédent (verte si dans le bon sens). */
function Kpi({ label, value, sub, change, better = 'up', unit = '%', to, testid }) {
  const good = !better || change == null || Math.abs(change) < 0.5 ? null : (change > 0) === (better === 'up');
  const Icon = change == null || Math.abs(change) < 0.5 ? Minus : change > 0 ? TrendingUp : TrendingDown;
  const body = (
    <>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="font-bricolage font-bold text-2xl sm:text-[26px] text-slate-900 mt-1 leading-tight">{value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
        {change != null && (
          <span className={`inline-flex items-center gap-0.5 font-medium ${good == null ? 'text-slate-400' : good ? 'text-emerald-700' : 'text-red-700'}`}>
            <Icon size={13} />{`${change > 0 ? '+' : ''}${Math.round(change)} ${unit}`}</span>
        )}
        {sub && <span className="text-slate-500">{sub}</span>}
      </div>
    </>
  );
  const cls = 'rounded-xl bg-white border border-slate-200 p-4 block';
  return to ? <Link to={to} className={`${cls} hover:shadow-md transition`} data-testid={testid}>{body}</Link> : <div className={cls} data-testid={testid}>{body}</div>;
}

/** Évolution sur 6 mois : chargements (barres) et remplissage moyen (courbe). */
function Trend({ stats, selected, onSelect }) {
  // Dessin à la largeur réelle (textes lisibles sur mobile comme sur grand écran).
  const box = useRef(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 500 ? 170 : 200; const top = 24; const bottom = 28; const left = 4; const right = 4;
  const max = Math.max(1, ...stats.map((s) => s.loads));
  const step = (W - left - right) / stats.length;
  const y = (v) => top + (H - top - bottom) * (1 - v);
  const fills = stats.map((s, i) => (s.fill == null ? null : [left + step * i + step / 2, y(s.fill)]));
  const path = fills.filter(Boolean).map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
  return (
    <div ref={box} className="w-full">
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={tr('Chargements et remplissage moyen sur 6 mois')}>
      {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={left} x2={W - right} y1={y(g)} y2={y(g)} stroke="#E2E8F0" strokeDasharray="3 4" />)}
      {stats.map((s, i) => {
        const h = ((H - top - bottom) * s.loads) / max;
        const x = left + step * i + step * 0.22;
        const on = s.month === selected;
        return (
          <g key={s.month} onClick={() => onSelect(s.month)} className="cursor-pointer">
            <rect x={left + step * i} y={top} width={step} height={H - top - bottom} fill="transparent" />
            <rect x={x} y={H - bottom - h} width={step * 0.56} height={Math.max(h, s.loads ? 2 : 0)} rx="4" fill={on ? '#2563EB' : '#BFDBFE'} />
            {s.loads > 0 && <text x={x + step * 0.28} y={H - bottom - h - 5} textAnchor="middle" fontSize="11" fill="#475569">{s.loads}</text>}
            <text x={left + step * i + step / 2} y={H - 9} textAnchor="middle" fontSize="11" fill={on ? '#0F172A' : '#64748B'} fontWeight={on ? 600 : 400}>{monthName(s.month, 'short')}</text>
          </g>
        );
      })}
      {path && <path d={path} fill="none" stroke="#F59E0B" strokeWidth="2.5" />}
      {fills.map((p, i) => p && <circle key={stats[i].month} cx={p[0]} cy={p[1]} r="3.5" fill="#F59E0B" />)}
    </svg>
    </div>
  );
}

export default function Dashboard() {
  const { org, user } = useEspace();
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);       // derniers chargements
  const [counts, setCounts] = useState(null);   // à traiter, par statut
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [month, setMonth] = useState(thisMonth);
  useEffect(() => { document.title = `${tr('Tableau de bord')} | Atelier Logistique`; }, []);
  useEffect(() => {
    pageShipments(org.id, { pageSize: 6 }).then((r) => setRows(r.rows)).catch((e) => { setError(e.message); setRows([]); });
    statusCounts('shipments', org.id, ['new', 'in_progress', 'validated', 'sent']).then(setCounts).catch(() => setCounts({}));
  }, [org.id]);
  useEffect(() => {
    dashboardData(org.id, lastMonths(thisMonth(), MONTHS + 6)[0]).then(setData).catch((e) => { setError(e.message); setData({ shipments: [], palletizations: [], labels: [] }); });
  }, [org.id]);

  const months = useMemo(() => lastMonths(month, MONTHS), [month]);
  const stats = useMemo(() => (data ? monthStats({ ...data, months: [shiftMonth(months[0], -1), ...months], tolerancePct: tolerance() }) : null), [data, months]);
  const cur = stats?.at(-1);
  const prev = stats?.at(-2);
  const trend = stats?.slice(1);
  const canNext = month < thisMonth();
  const oldest = lastMonths(thisMonth(), MONTHS + 6)[0];

  const count = (st) => counts?.[st] ?? 0;
  const firstName = user?.email?.split('@')[0]?.split('.')[0] ?? '';
  const todo = [
    { st: 'new', hint: tr('arrivés, à traiter') },
    { st: 'in_progress', hint: tr('en préparation') },
    { st: 'validated', hint: tr('prêts pour le quai') },
    { st: 'sent', hint: tr('envoyés au quai') },
  ];
  const v = (x) => (cur ? x : '·');

  return (
    <>
      <PageHeader title={tr('Bonjour {name} 👋', { name: firstName.charAt(0).toUpperCase() + firstName.slice(1) })} subtitle={org.name}
        actions={<><Btn variant="ghost" onClick={() => navigate('/app/palettisations/nouveau')}><Boxes size={15} /> {tr('Nouvelle palettisation')}</Btn>
          <Btn onClick={() => navigate('/app/chargements/nouveau')}><Plus size={15} /> {tr('Nouveau chargement')}</Btn></>} />
      <div className="px-5 sm:px-8 py-6 space-y-6">
        {/* À traiter */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {todo.map((k) => (
            <Link key={k.st} to={`/app/chargements?statut=${k.st}`} className="rounded-xl bg-white border border-slate-200 px-4 py-3 flex items-center justify-between gap-3 hover:shadow-md transition">
              <div className="min-w-0"><StatusBadge status={k.st} /><div className="text-xs text-slate-500 mt-1 truncate">{k.hint}</div></div>
              <div className="font-bricolage font-bold text-2xl text-slate-900">{counts ? count(k.st) : '·'}</div>
            </Link>
          ))}
        </div>

        {/* Indicateurs du mois */}
        <section className="space-y-3" data-testid="dashboard-kpis">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bricolage font-bold text-lg text-slate-900">{tr('Indicateurs')}</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} disabled={month <= oldest} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label={tr('Mois précédent')}><ChevronLeft size={18} /></button>
              <span className="min-w-[130px] text-center text-sm font-medium text-slate-800 capitalize" data-testid="dashboard-month">{monthName(month)}</span>
              <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} disabled={!canNext} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label={tr('Mois suivant')}><ChevronRight size={18} /></button>
            </div>
          </div>
          {!stats ? <div className="py-10 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div> : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi testid="kpi-loads" label={tr('Chargements')} value={v(int(cur.loads))} change={delta(cur.loads, prev.loads)} better={null}
                  sub={cur.loads ? tr('{t} véhicule(s) · {l} chargé(s) au quai', { t: cur.trucks, l: cur.loaded }) : tr('aucun ce mois-ci')} to="/app/chargements" />
                <Kpi testid="kpi-fill" label={tr('Remplissage moyen')} value={v(pct(cur.fill))} change={cur.fill != null && prev.fill != null ? (cur.fill - prev.fill) * 100 : null} unit={tr('pts')}
                  sub={cur.ldm ? `${int(ldmToU(cur.ldm))} ${ldmUnit()} · ${fmtWeight(cur.weight)}` : ''} />
                <Kpi testid="kpi-cost" label={tr('Coût transport calculé')} value={v(fmtMoney(cur.cost))} change={delta(cur.cost, prev.cost)} better="down"
                  sub={cur.costPerPallet != null ? tr('{c} / palette', { c: fmtMoney(cur.costPerPallet, { min: 2 }) }) : tr('grilles transporteurs')} to="/app/transport" />
                <Kpi testid="kpi-cpp" label={imperial() ? tr('Coût par pied linéaire') : tr('Coût par mètre plancher')} value={v(cur.costPerLdm != null ? fmtMoney(cur.costPerLdm / ldmToU(1), { min: 2 }) : '—')} change={delta(cur.costPerLdm, prev.costPerLdm)} better="down"
                  sub={tr('{p} palettes chargées', { p: int(cur.pallets) })} />
                <Kpi testid="kpi-gap" label={tr('Écart facturé / calculé')} value={v(cur.gap != null ? `${cur.gap > 0 ? '+' : ''}${fmtMoney(cur.gap)}` : '—')} change={null}
                  sub={cur.invoiced ? `${cur.gapPct != null ? `${cur.gapPct > 0 ? '+' : ''}${cur.gapPct.toFixed(1).replace('.', getCurrentLang() === 'en' ? '.' : ',')} % · ` : ''}${tr('{n} surfacturé(s) sur {t} facture(s)', { n: cur.overbilled, t: cur.invoiced })}` : tr('aucune facture saisie')} to="/app/transport" />
                <Kpi testid="kpi-savings" label={tr('Économies de regroupement')} value={v(cur.savings != null ? fmtMoney(cur.savings) : '—')} change={delta(cur.savings, prev.savings)}
                  sub={cur.merged ? tr('{n} chargement(s) regroupé(s)', { n: cur.merged }) : tr('aucun regroupement')} to="/app/regrouper" />
                <Kpi testid="kpi-pallets" label={tr('Palettes préparées')} value={v(int(cur.palletized))} change={delta(cur.palletized, prev.palletized)}
                  sub={tr('palettisations du mois')} to="/app/palettisations" />
                <Kpi testid="kpi-sscc" label={tr('Étiquettes SSCC')} value={v(int(cur.sscc))} change={delta(cur.sscc, prev.sscc)}
                  sub={tr('palettes identifiées')} to="/app/sscc" />
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="font-semibold text-slate-900">{tr('Sur 6 mois')}</div>
                  <div className="flex items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-blue-300" />{tr('Chargements')}</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-0.5 bg-amber-500" />{tr('Remplissage moyen')}</span>
                  </div>
                </div>
                <Trend stats={trend} selected={month} onSelect={setMonth} />
                <p className="text-[11px] text-slate-400 mt-1">{tr('Mois de départ des chargements (sinon de création). Annulés exclus ; un regroupement compte pour un chargement.')}</p>
              </div>
            </>
          )}
        </section>

        <div className="rounded-xl bg-white border border-slate-200">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="font-semibold text-slate-900">{tr('Derniers chargements')}</div>
            <Link to="/app/chargements" className="text-sm text-blue-700 inline-flex items-center gap-1">{tr('Tout voir')} <ArrowRight size={14} /></Link>
          </div>
          {rows === null ? <div className="p-8 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
            : rows.length === 0 ? (
              <div className="p-10 text-center">
                <Inbox className="mx-auto text-slate-300" size={36} />
                <div className="font-semibold text-slate-800 mt-3">{tr('Aucun chargement pour l’instant')}</div>
                <p className="text-sm text-slate-500 mt-1 mb-5">{tr('Créez votre premier chargement, ou palettisez des colis puis chargez-les.')}</p>
                <Btn onClick={() => navigate('/app/chargements/nouveau')}><Plus size={15} /> {tr('Nouveau chargement')}</Btn>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {rows.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <Link to={`/app/chargements/${r.code}`} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50">
                      <Truck size={16} className="text-slate-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 truncate">{r.label || r.code}</div>
                        <div className="text-xs text-slate-500 font-jetbrains">{r.code}{r.external_id ? ` · ${r.external_id}` : ''} · {fmtDateTime(r.updated_at)}</div>
                      </div>
                      <div className="hidden sm:block text-xs text-slate-500 text-right w-28">{r.result?.summary ? `${r.result.summary.vehicle} · ${pct(r.result.summary.fill)}` : ''}</div>
                      <StatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          {error && <div className="px-5 py-3 text-sm text-red-700">{error}</div>}
        </div>

        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {[[Boxes, tr('Palettiser des colis'), tr('Colis → palettes complètes et mixtes, puis « Charger le camion ».'), '/app/palettisations/nouveau'],
            [Truck, tr('Préparer un camion'), tr('Plan 3D, tournée, essieux, sangles, fiche et QR cariste.'), '/app/chargements/nouveau'],
            [Combine, tr('Regrouper des chargements'), tr('Ceux du même jour qui coûtent moins cher dans les mêmes véhicules.'), '/app/regrouper']].map(([Icon, t, d, to]) => (
            <Link key={t} to={to} className="rounded-xl border border-slate-200 bg-white p-5 flex gap-4 hover:shadow-md transition">
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0"><Icon size={20} /></div>
              <div><div className="font-semibold text-slate-900">{t}</div><div className="text-sm text-slate-500">{d}</div></div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
