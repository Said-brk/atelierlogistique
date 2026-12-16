// « Charger le camion » depuis une palettisation : nouveau chargement, ou ajout des palettes à un chargement
// existant encore modifiable (Nouveau / En cours). Les palettes s'ajoutent aux lignes déjà présentes ;
// renvoyer la même palettisation remplace ses propres palettes, sans toucher aux autres.
//
// Les chargements proposés suivent des critères à cocher (même jour / ±1 jour, même destination, ville,
// département ou tournée, même transporteur, seulement si tout rentre) : réglages par défaut dans
// Paramètres › Regroupement, puis choix retenu sur le navigateur. Pour chacun, une simulation réelle (moteur 3D,
// dans un worker) : palettes qui rentrent, remplissage avant → après, mètres plancher, poids, essieux, arrêts
// ajoutés, économie. Si tout ne rentre pas : ajout partiel (le reste dans un nouveau chargement).

import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Plus, Truck, Search, Loader2, ArrowRight, Lock, Check, CalendarDays, RotateCcw, AlertTriangle, Split } from 'lucide-react';
import { openShipments, OPEN_STATUSES, STATUS } from './data';
import { StatusBadge, fmtDate, pct } from './ui';
import { t as tr, numLocale } from '../shared/i18n/core';
import { fmtWeight, fmtMoney } from '../shared/units/units';
import { criteriaOf, rankCandidates, defaultCarrier, CRITERIA_KEYS } from './loadTruck/criteria';
import { getContainerPreset } from '../outils/optimiseur-chargement/constants/containers';

const STORE = 'al.loadTruck.criteria';
const MAX_SIM = 10;
const today = () => new Date().toISOString().slice(0, 10);
const readStored = () => { try { return JSON.parse(localStorage.getItem(STORE) ?? 'null'); } catch { return null; } };
const n1 = (v) => Number(v).toLocaleString(numLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const units = (rows) => rows.reduce((n, r) => n + (r.quantity ?? 0), 0);

const CHIPS = [
  { group: 'date', key: 'sameDay', label: 'Même jour' },
  { group: 'date', key: 'nearDay', label: '±1 jour' },
  { group: 'place', key: 'dest', label: 'Même destination' },
  { group: 'place', key: 'city', label: 'Même ville' },
  { group: 'place', key: 'dept', label: 'Même département' },
  { group: 'place', key: 'tour', label: 'Même tournée' },
  { group: 'other', key: 'carrier', label: 'Même transporteur' },
  { group: 'other', key: 'fitsOnly', label: 'Seulement si tout rentre' },
];
const HIT_LABEL = { sameDay: 'même jour', nearDay: '±1 jour', dest: 'même destination', city: 'même ville', dept: 'même département', tour: 'même tournée', carrier: 'même transporteur' };

/** Véhicule(s) d'un chargement : celui choisi (mode « un véhicule ») ou la flotte de l'entreprise. */
function vehiclesOf(s, tools) {
  const active = (tools?.vehicles ?? []).filter((v) => v.active);
  const fleet = active.map((v) => ({ container: v.container, cost: v.cost }));
  const input = s.input ?? {};
  if (input.vehicleMode === 'fleet' || input.containerId === 'custom') return { single: false, vehicles: fleet, fleet, axle: null };
  const id = input.containerId ?? (active.find((v) => v.container.id === 'semi') ?? active[0])?.container.id;
  const ref = active.find((v) => v.container.id === id);
  const container = ref?.container ?? (input.vehicle?.id === id ? input.vehicle : null) ?? getContainerPreset(id ?? 'semi');
  if (!container) return { single: false, vehicles: fleet, fleet, axle: null };
  return { single: true, vehicles: [{ container, cost: ref?.cost ?? 0 }], fleet, axle: ref?.axle ?? null };
}

function Chip({ on, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${on ? 'bg-blue-50 border-blue-300 text-blue-800' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}>
      <span className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center ${on ? 'bg-blue-600 border-blue-600' : 'border-slate-300'}`}>{on && <Check size={10} className="text-white" strokeWidth={3} />}</span>
      {children}
    </button>
  );
}

function Bar({ before, after, margin }) {
  const b = Math.min(1, before ?? 0); const a = Math.min(1, after ?? 0);
  const color = a * 100 > margin ? '#D97706' : '#2563EB';
  return (
    <div className="h-2 rounded-full bg-slate-100 overflow-hidden relative" aria-hidden>
      <div className="absolute inset-y-0 left-0 rounded-full opacity-35" style={{ width: `${a * 100}%`, background: color }} />
      <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${b * 100}%`, background: '#94A3B8' }} />
    </div>
  );
}

function SimView({ sim, total, margin }) {
  if (!sim) return <div className="text-xs text-slate-400 flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" /> {tr('Simulation du chargement…')}</div>;
  if (sim.error || !sim.ok) return <div className="text-xs text-amber-700">{tr('Simulation impossible ({e}).', { e: tr(sim.error ?? '—') })}</div>;
  const ok = sim.all;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className={`font-semibold ${ok ? 'text-emerald-700' : 'text-amber-700'}`}>
          {ok ? tr('{n}/{t} palettes rentrent', { n: sim.fit, t: total }) : sim.fit > 0 ? tr('{n}/{t} palettes rentrent', { n: sim.fit, t: total }) : tr('Aucune palette ne rentre')}
        </span>
        <span className="text-slate-600">{tr('Remplissage')} {pct(sim.before.fill)} → <b>{pct(sim.after.fill)}</b></span>
        {sim.after.trucks > 1 && <span className="text-slate-600">{tr('{a} → {b} véhicules', { a: sim.before.trucks, b: sim.after.trucks })}</span>}
      </div>
      <Bar before={sim.before.fill} after={sim.after.fill} margin={margin} />
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
        {sim.after.ldm > 0 && <span>{tr('Plancher')} {n1(sim.before.ldm)} → {n1(sim.after.ldm)} / {n1(sim.after.ldmCap)} {tr('MPL')}</span>}
        <span>{tr('Poids')} {fmtWeight(sim.before.weight)} → {fmtWeight(sim.after.weight)}{sim.after.maxWeight ? ` / ${fmtWeight(sim.after.maxWeight)}` : ''}</span>
        {sim.after.axles && <span className={sim.after.axles === 'over' ? 'text-red-700 font-medium' : sim.after.axles === 'warn' ? 'text-amber-700' : ''}>
          {tr('Essieux')} {sim.after.axles === 'ok' ? '✓' : sim.after.axles === 'warn' ? tr('limite') : tr('surcharge')}</span>}
        <span>{sim.stopsAdded.length ? tr('+{n} arrêt ({d})', { n: sim.stopsAdded.length, d: sim.stopsAdded.join(', ') }) : tr('aucun arrêt ajouté')}</span>
        {sim.saving > 0 && <span className="text-emerald-700 font-medium">{tr('≈ {v} économisés (camion à part évité)', { v: fmtMoney(sim.saving) })}</span>}
      </div>
      {sim.tight && <div className="text-[11px] text-amber-700 flex items-center gap-1"><AlertTriangle size={12} /> {tr('Camion juste : au-delà de la marge de sécurité ({m} %).', { m: margin })}</div>}
    </div>
  );
}

export default function LoadTruckDialog({ orgId, pz, rows = [], tools = null, onNew, onExisting, onSplit, onClose }) {
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const linked = pz.shipments ?? null; // { code, label, status? }
  const settings = useMemo(() => criteriaOf(tools?.consolidation?.raw), [tools]);
  const [crit, setCrit] = useState(() => ({ ...settings, ...(readStored() ?? {}), margin: settings.margin }));
  const dests = useMemo(() => [...new Set(rows.map((r) => String(r.destination ?? '').trim()).filter(Boolean))], [rows]);
  const [departure, setDeparture] = useState(today);
  const carriers = tools?.carriers ?? [];
  const [carrier, setCarrier] = useState(() => defaultCarrier(dests, tools?.agencies ?? [], tools?.tours ?? []) ?? '');
  const total = units(rows);

  useEffect(() => { openShipments(orgId, 50, { withInput: true }).then(setList).catch((e) => { setError(e.message); setList([]); }); }, [orgId]);
  const toggle = (k) => setCrit((c) => {
    const next = { ...c, [k]: !c[k] };
    try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(CRITERIA_KEYS.map((x) => [x, next[x]])))); } catch { /* navigation privée */ }
    return next;
  });
  const reset = () => { try { localStorage.removeItem(STORE); } catch { /* */ } setCrit(settings); };
  const custom = CRITERIA_KEYS.some((k) => crit[k] !== settings[k]);

  const linkedOpen = linked && (list ?? []).some((s) => s.code === linked.code);
  const ctx = useMemo(() => ({ departure: departure || null, carrier: carrier || null, dests, agencies: tools?.agencies ?? [] }), [departure, carrier, dests, tools]);
  const others = useMemo(() => (list ?? []).filter((s) => s.code !== linked?.code), [list, linked]);
  const ranked = useMemo(() => rankCandidates(others, ctx, showAll ? { ...crit, sameDay: false, nearDay: false, dest: false, city: false, dept: false, tour: false, carrier: false } : crit), [others, ctx, crit, showAll]);
  const hidden = others.length - ranked.length;

  // Simulations : un worker, un résultat par chargement (les premiers candidats seulement).
  const [sims, setSims] = useState({});
  const asked = useRef(new Set());
  const worker = useRef(null);
  useEffect(() => () => worker.current?.terminate(), []);
  const targets = useMemo(() => [...(linkedOpen ? [list.find((s) => s.code === linked.code)] : []), ...ranked.slice(0, MAX_SIM).map((x) => x.shipment)], [ranked, linkedOpen, list, linked]);
  useEffect(() => {
    if (!tools || !rows.length) return;
    const jobs = targets.filter((s) => !asked.current.has(s.code)).map((s) => {
      asked.current.add(s.code);
      const v = vehiclesOf(s, tools);
      return {
        code: s.code, existing: (s.input?.rows ?? []).filter((r) => r.origin !== pz.code), incoming: rows,
        vehicles: v.vehicles, single: v.single, fleet: v.fleet, axle: v.axle, margin: crit.margin,
        agencies: (tools.agencies ?? []).map((a) => ({ code: a.code, tour: a.tour, order: a.order })),
      };
    });
    if (!jobs.length) return;
    if (!worker.current) {
      worker.current = new Worker(new URL('./loadTruck/simulate.worker.ts', import.meta.url), { type: 'module' });
      worker.current.onmessage = (e) => { if (e.data.code) setSims((m) => ({ ...m, [e.data.code]: e.data.sim ?? { ok: false, error: e.data.error } })); };
    }
    worker.current.postMessage({ jobs });
  }, [targets, tools, rows, pz.code, crit.margin]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return ranked.filter(({ shipment: s }) => (!k || [s.code, s.label, s.external_id].some((v) => v?.toLowerCase().includes(k)))
      && !(crit.fitsOnly && sims[s.code] && !sims[s.code].all));
  }, [ranked, q, crit.fitsOnly, sims]);
  const order = (a, b) => {
    const x = sims[a.shipment.code]; const y = sims[b.shipment.code];
    if (!x || !y) return 0;
    return Number(y.all) - Number(x.all) || (y.saving ?? 0) - (x.saving ?? 0) || x.stopsAdded.length - y.stopsAdded.length;
  };
  const sorted = useMemo(() => [...shown].sort(order), [shown, sims]); // eslint-disable-line react-hooks/exhaustive-deps

  const extra = departure ? { departure_at: `${departure}T08:00:00Z`, ...(carrier ? { carrier } : {}) } : (carrier ? { carrier } : {});
  const pick = async (fn, key) => { setBusy(key); setError(''); try { await fn(); } catch (e) { setError(e.message); setBusy(null); } };

  const Card = ({ s, match, accent = false }) => {
    const sim = sims[s.code];
    const partial = sim?.ok && !sim.all && sim.fit > 0 && sim.restRows?.length > 0;
    return (
      <div className={`rounded-xl border px-4 py-3 space-y-2 ${accent ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200'}`}>
        <div className="flex items-start gap-3">
          <Truck size={18} className="text-slate-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-jetbrains text-xs font-semibold text-blue-700">{s.code}</span>
              <span className="font-medium text-slate-900 truncate">{s.label ?? tr('Sans libellé')}</span>
              <StatusBadge status={s.status} />
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {s.departure_at ? tr('départ {d}', { d: fmtDate(s.departure_at) }) : tr('sans date de départ')}
              {s.tour && <> · {tr('tournée {t}', { t: s.tour })}</>}
              {s.carrier && <> · {s.carrier}</>}
              {s.palletizations?.length > 0 && <> · {tr('palettes de {codes}', { codes: s.palletizations.map((p) => p.code).join(', ') })}</>}
            </div>
            {match?.hits?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">{match.hits.map((h) => <span key={h} className="rounded-full bg-emerald-50 text-emerald-800 text-[10px] px-1.5 py-0.5">{tr(HIT_LABEL[h])}</span>)}</div>
            )}
          </div>
        </div>
        <SimView sim={sim} total={total} margin={crit.margin} />
        <div className="flex flex-wrap gap-2 pt-0.5">
          {partial ? (
            <>
              <button type="button" disabled={!!busy} onClick={() => pick(() => onSplit(s, sim.fitRows, sim.restRows, extra), `split:${s.code}`)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60" style={{ background: '#2563EB' }}>
                {busy === `split:${s.code}` ? <Loader2 size={13} className="animate-spin" /> : <Split size={13} />}
                {tr('{n} ici + {r} dans un nouveau chargement', { n: sim.fit, r: total - sim.fit })}
              </button>
              <button type="button" disabled={!!busy} onClick={() => pick(() => onExisting(s), s.code)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                {busy === s.code ? <Loader2 size={13} className="animate-spin" /> : <ArrowRight size={13} />} {tr('Tout ajouter quand même')}
              </button>
            </>
          ) : (
            <button type="button" disabled={!!busy} onClick={() => pick(() => onExisting(s), s.code)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${sim?.all ? 'text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'}`}
              style={sim?.all ? { background: '#2563EB' } : undefined}>
              {busy === s.code ? <Loader2 size={13} className="animate-spin" /> : <ArrowRight size={13} />}
              {accent ? tr('Mettre à jour ses palettes') : tr('Ajouter les {n} palettes', { n: total })}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={onClose}>
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-white sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center">
          <div className="min-w-0">
            <div className="font-bricolage font-semibold text-lg text-slate-900">{tr('Charger le camion')}</div>
            <div className="text-xs text-slate-500">
              {tr('{n} palettes de {code}', { n: total, code: pz.code })}{dests.length > 0 && <> · {dests.join(', ')}</>}
            </div>
          </div>
          <button onClick={onClose} aria-label={tr('Fermer')} className="ml-auto p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-jetbrains text-slate-400 flex items-center gap-1"><CalendarDays size={12} /> {tr('DÉPART PRÉVU')}</span>
              <input type="date" value={departure} onChange={(e) => setDeparture(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" />
            </label>
            <label className="block">
              <span className="text-[11px] font-jetbrains text-slate-400 flex items-center gap-1"><Truck size={12} /> {tr('TRANSPORTEUR')}</span>
              <select value={carrier} onChange={(e) => setCarrier(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-200">
                <option value="">{tr('Non choisi')}</option>
                {carriers.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </label>
          </div>

          <button type="button" disabled={!!busy} onClick={() => pick(() => onNew(extra), 'new')}
            className="w-full rounded-xl px-4 py-3 flex items-center gap-3 text-white font-semibold disabled:opacity-60" style={{ background: '#2563EB' }}>
            {busy === 'new' ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />} {tr('Nouveau chargement')}
            {departure && <span className="ml-auto text-xs font-normal opacity-80 hidden sm:inline">{tr('départ {d}', { d: fmtDate(`${departure}T12:00:00Z`) })}</span>}
          </button>

          {linked && (linkedOpen
            ? <div><div className="text-xs font-jetbrains text-slate-400 mb-1.5">{tr('DÉJÀ RELIÉ — METTRE À JOUR SES PALETTES')}</div><Card s={list.find((s) => s.code === linked.code)} accent /></div>
            : list && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800 flex gap-2">
                <Lock size={15} className="shrink-0 mt-0.5" />
                <span>{tr('{code} est déjà validé, envoyé au quai ou annulé : il ne sera pas modifié. Choisissez un nouveau chargement ou un chargement en cours.', { code: linked.code })}</span>
              </div>
            ))}

          <div>
            <div className="text-xs font-jetbrains text-slate-400 mb-1.5">{tr('AJOUTER À UN CHARGEMENT EN COURS')} ({OPEN_STATUSES.map((s) => STATUS[s].label.toLowerCase()).join(` ${tr('ou')} `)})</div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 mb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 w-full sm:w-auto sm:mr-1">{tr('Date')}</span>
                {CHIPS.filter((c) => c.group === 'date').map((c) => <Chip key={c.key} on={crit[c.key]} onClick={() => toggle(c.key)}>{tr(c.label)}</Chip>)}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 w-full sm:w-auto sm:mr-1">{tr('Lieu (un suffit)')}</span>
                {CHIPS.filter((c) => c.group === 'place').map((c) => <Chip key={c.key} on={crit[c.key]} onClick={() => toggle(c.key)}>{tr(c.label)}</Chip>)}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {CHIPS.filter((c) => c.group === 'other').map((c) => <Chip key={c.key} on={crit[c.key]} onClick={() => toggle(c.key)}>{tr(c.label)}</Chip>)}
                {custom && <button type="button" onClick={reset} className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-blue-700"><RotateCcw size={11} /> {tr('Réglages de l’entreprise')}</button>}
              </div>
              {crit.carrier && !carrier && <div className="text-[11px] text-amber-700">{tr('Choisissez un transporteur pour appliquer « Même transporteur ».')}</div>}
              {(crit.dest || crit.city || crit.dept || crit.tour) && !dests.length && <div className="text-[11px] text-amber-700">{tr('Les palettes n’ont pas de destination : les critères de lieu ne trouvent rien.')}</div>}
            </div>
            <label className="relative block mb-2">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('N°, libellé ou réf. WMS…')}
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" />
            </label>
            {list === null ? <div className="py-6 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
              : sorted.length === 0 ? <div className="py-4 text-sm text-slate-500 text-center">{q ? tr('Aucun chargement en cours ne correspond.') : others.length ? tr('Aucun chargement en cours ne répond aux critères.') : tr('Aucun autre chargement en cours.')}</div>
                : <div className="space-y-2">{sorted.map(({ shipment: s, match }) => <Card key={s.code} s={s} match={match} />)}</div>}
            {hidden > 0 && !showAll && (
              <button type="button" onClick={() => setShowAll(true)} className="mt-2 text-xs text-blue-700 hover:underline">
                {tr('{n} autre(s) chargement(s) en cours hors critères — tout afficher', { n: hidden })}
              </button>
            )}
            {showAll && <button type="button" onClick={() => setShowAll(false)} className="mt-2 text-xs text-blue-700 hover:underline">{tr('Revenir aux critères')}</button>}
            {ranked.length > MAX_SIM && <p className="mt-2 text-[11px] text-slate-400">{tr('Simulation des {n} premiers chargements (les plus proches du départ).', { n: MAX_SIM })}</p>}
          </div>
          <p className="text-[11px] text-slate-400">{tr('Le plan du chargement choisi est recalculé à l’ouverture.')}{linked && linkedOpen && <> {tr('Si vous choisissez un autre chargement, les palettes de {pz} sont retirées de {code}.', { pz: pz.code, code: linked.code })}</>}</p>
          {error && <div className="text-sm text-red-700">{error}</div>}
        </div>
      </div>
    </div>
  );
}
