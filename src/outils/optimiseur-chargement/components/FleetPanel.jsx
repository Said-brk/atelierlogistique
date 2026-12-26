// Mode « Flotte automatique » : choix des véhicules disponibles (avant calcul) et résultat (après).
// Composants autonomes : le mode standard (un véhicule choisi) ne les utilise pas.

import { Truck, Eye, AlertCircle, Check, Camera, Lock, Pencil } from 'lucide-react';
import { t as tr, tText, numLocale } from '../../../shared/i18n/core';
import { fmtMoney, currencySymbol, mToL, imperial, ldmToU, ldmUnit, kgToW } from '../../../shared/units/units';
import { wU, lU } from '../uiHelpers';
import { truckColor } from './truckColors';
import TruckGlyph from './TruckGlyph';
import { TruckBadge, truckFill, stopsText, useKeepInView } from './FleetViewer';

const BLUE = '#2563EB';
const fmtEur = (n) => fmtMoney(Math.round(n), { max: 0 });
const num1 = (v) => v.toLocaleString(numLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtPct = (r) => `${Math.round((r ?? 0) * 100)} %`;
const dims = (c) => { const d = imperial() ? 1 : 2; return `${mToL(c.length / 1000).toFixed(1)}×${mToL(c.width / 1000).toFixed(d)}×${mToL(c.height / 1000).toFixed(d)} ${lU()}`; };

/** Véhicules proposés : case à cocher + coût par voyage. props : vehicles, onChange */
export function FleetVehicles({ vehicles, onChange, note = null, costSource = null }) {
  const set = (id, patch) => onChange(vehicles.map((v) => (v.container.id === id ? { ...v, ...patch } : v)));
  return (
    <div className="p-4 space-y-2">
      <p className="text-[11px] text-slate-500">{tr('Cochez les véhicules dont vous disposez et leur coût par voyage : l’outil choisit la combinaison la moins chère qui charge tout, en gardant les arrêts de la tournée dans l’ordre.')}</p>
      {costSource && <p className="text-[11px] font-medium text-blue-700">{tr('Coûts : tarifs {carrier} (forfait par véhicule).', { carrier: costSource })}</p>}
      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {vehicles.map((v) => (
          <label key={v.container.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer" style={{ opacity: v.enabled ? 1 : 0.55 }}>
            <input type="checkbox" checked={v.enabled} onChange={(e) => set(v.container.id, { enabled: e.target.checked })} />
            <span className="flex-1 min-w-0">
              <span className="block text-xs font-medium text-slate-800">{tText(v.container.label)}</span>
              <span className="block font-jetbrains text-[10px] text-slate-500">{dims(v.container)} · {Math.round(kgToW(v.container.maxWeight ?? 0)).toLocaleString(numLocale())} {wU()}</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <input type="number" min="0" step="10" value={v.cost} onChange={(e) => set(v.container.id, { cost: Math.max(0, Number(e.target.value) || 0) })}
                onClick={(e) => e.preventDefault()}
                className="w-20 px-2 py-1.5 border border-slate-200 rounded-md text-right font-jetbrains text-base sm:text-xs" aria-label={tr('Coût {label}', { label: v.container.label })} />
              <span className="font-jetbrains text-[10px] text-slate-400">{currencySymbol()}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="font-jetbrains text-[10px] text-slate-400">{note ?? tr('Dimensions, charges utiles et coûts indicatifs : ajustez-les à vos tarifs. Mémorisé dans ce navigateur.')}</p>
    </div>
  );
}

/** Carte d'un véhicule : toute la surface affiche son plan. « Preuve » reste un bouton à part, au-dessus. */
function TruckCard({ truck: t, on, many, onView, floor, floorPending, maxLength, showCost, loaded, phase }) {
  const c = truckColor(t.index);
  const label = tText(t.container.label);
  const pill = 'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium';
  return (
    <div data-testid="truck-card" data-active={on ? '1' : '0'}
      className={`group relative rounded-xl border-2 px-3 py-3 transition-shadow hover:shadow-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-1 ${many ? 'snap-start shrink-0 w-[84%] sm:w-auto' : ''}`}
      style={{ borderColor: on ? c.solid : '#E2E8F0', background: on ? c.light : '#fff', '--tw-ring-color': c.solid }}>
      <button type="button" onClick={() => onView(t)} aria-pressed={on} className="absolute inset-0 rounded-xl outline-none"
        aria-label={tr('Afficher le véhicule {n} : {label}', { n: t.index, label })} />
      <div className="flex items-center gap-2">
        <TruckBadge index={t.index} />
        <span className="font-bricolage font-semibold text-sm text-slate-900 flex-1 min-w-0 truncate">{label}</span>
        {showCost && <span className="font-jetbrains text-xs font-semibold text-slate-700 shrink-0">{fmtEur(t.cost)}</span>}
      </div>
      <TruckGlyph container={t.container} maxLength={maxLength} fill={truckFill(t, floor)} color={c.solid} className="w-full max-w-[16rem] h-12 mt-2" />
      <div className="font-jetbrains text-[10px] text-slate-600 mt-1.5">
        {floor ? tr('Plancher occupé {v1} / {v2} {lu} · {v3} {mu}', { mu: imperial() ? ldmUnit() : tr('MPL'), lu: lU(), v1: num1(mToL(floor.occupiedLength)), v2: num1(mToL(floor.containerLength)), v3: num1(ldmToU(floor.ldm)) })
          : floorPending ? <span className="text-slate-400">{tr('Plancher : calcul…')}</span> : null}</div>
      <div className="font-jetbrains text-[10px] text-slate-500">{tr('{units} unité(s) · {v1} {wu} · volume {v2}{v3}', { units: t.units, wu: wU(), v1: Math.round(kgToW(t.weight)).toLocaleString(numLocale()), v2: fmtPct(t.volumeUtilization), v3: t.weightUtilization != null ? tr(' · poids {v1}', { v1: fmtPct(t.weightUtilization) }) : '' })}</div>
      <div className="font-jetbrains text-[10px] text-slate-500 truncate">{stopsText(t)}{t.destinations.length ? ` · ${t.destinations.join(', ')}` : ''}{t.split ? tr(' · arrêt partagé') : ''}</div>
      <div className="mt-2 flex items-center flex-wrap gap-2 min-h-[1.5rem]">
        <span className="inline-flex items-center gap-1 font-jetbrains text-[11px] font-semibold" style={{ color: on ? c.solid : '#475569' }}>
          {on ? <><Check size={12} />{' '}{tr('Affiché ci-dessous')}</> : <><Eye size={12} />{' '}{tr('Voir le plan 3D')}</>}</span>
        {t.edit && <span className={pill} style={{ background: '#FEF3C7', color: '#92400E' }} data-testid="truck-edited"><Pencil size={10} />{tr('Modifié à la main')}</span>}
        {loaded ? <span className={pill} style={{ background: '#F5F3FF', color: '#6D28D9' }}>
          <Check size={10} />{' '}{tr('Chargé')}{' '}{new Date(loaded.loadedAt).toLocaleTimeString(numLocale(), { hour: '2-digit', minute: '2-digit' })}</span>
          : phase === 'todo' ? <span className={pill} style={{ background: '#FFFBEB', color: '#B45309' }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#F59E0B' }} />{' '}{tr('À charger')}</span>
            : phase === 'plan' ? <span className={pill} style={{ background: '#F1F5F9', color: '#64748B' }}>{tr('En préparation')}</span> : null}
        {loaded?.onProof && (
          <button type="button" onClick={loaded.onProof} title={tr('Preuve de chargement')} className="relative ml-auto inline-flex items-center gap-1 font-jetbrains text-[11px] px-2 py-1 rounded-md text-slate-500 hover:text-violet-700 hover:bg-white">
            <Camera size={12} />{' '}{tr('Preuve')}{loaded.photos > 1 ? ` (${loaded.photos})` : ''}</button>
        )}
      </div>
    </div>
  );
}

/** Colis non chargés : rouge = aucun véhicule ne peut les prendre ; jaune = retirés à la main. */
function NotLoaded({ list, color, background, border }) {
  if (!list.length) return null;
  return (
    <div className="flex items-start gap-2 text-[11px] px-3 py-2 rounded-md" style={{ background, color, border: `1px solid ${border}` }} data-testid="fleet-not-loaded">
      <AlertCircle size={13} className="mt-0.5 shrink-0" />
      <div>{list.map((u) => <div key={u.definitionId}>{u.reference} ×{u.quantity} : {tText(u.reason)}</div>)}</div>
    </div>
  );
}

/**
 * Résultat : véhicules retenus, coût, comparaisons. props : plan, viewing (index), onView(truck)
 * trucks (espace) : { [index]: { loadedAt, by, photos, onProof } } — camions confirmés chargés par le cariste.
 * locked : flotte figée (chargement envoyé au quai / chargé).
 * truckPhase : statut des camions non confirmés — 'todo' (au quai : À charger) ou 'plan' (En préparation) ; absent = pas de statut.
 */
/** floors (facultatif) : { [n° camion]: FloorMeters } — plancher occupé et mètres plancher de chaque véhicule. */
/** cardsRef (facultatif) : ref des cartes (pour savoir si elles sont à l'écran). */
/** carrierQuote (espace) : { label, amount, perVehicle } — devis du transporteur choisi, affiché comme coût de référence. */
export function FleetResult({ plan, viewing, onView, trucks = null, locked = false, truckPhase = null, floors = null, carrierQuote = null, cardsRef = null }) {
  const allFloors = floors && plan.trucks.every((tk) => floors[tk.index]);
  const totalLdm = allFloors ? plan.trucks.reduce((s, tk) => s + floors[tk.index].ldm, 0) : null;
  // Transporteur non facturé au véhicule (messagerie, MPL…) : les variantes « au lieu de » en coûts véhicule n'ont plus de sens.
  const alt = carrierQuote && !carrierQuote.perVehicle ? [] : plan.alternatives.filter((a) => a.cost > plan.totalCost + 0.5).slice(0, 3);
  const showTruckCost = !carrierQuote || carrierQuote.perVehicle;
  const many = plan.trucks.length > 1;
  const maxLength = Math.max(...plan.trucks.map((t) => t.container.length));
  const inner = useKeepInView(viewing);
  const setCards = (el) => { inner.current = el; if (cardsRef) cardsRef.current = el; };
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <span className="font-jetbrains text-xs text-slate-600 flex items-center gap-2"><Truck size={13} />{' '}{tr('FLOTTE PROPOSÉE')}
          {locked && <span className="inline-flex items-center gap-1 text-[10px] text-violet-700"><Lock size={11} />{' '}{tr('figée')}</span>}</span>
        <span className="font-jetbrains text-[10px] text-slate-500">{tr('calcul {v1} s', { v1: Math.max(1, Math.round(plan.computationTimeMs / 100) / 10) })}</span>
      </div>
      <div className="p-4 space-y-3">
        {plan.trucks.length > 0 && (
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('VÉHICULES')}</div><div className="font-bricolage font-bold text-3xl text-slate-900">{plan.trucks.length}</div></div>
            {carrierQuote
              ? <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('COÛT {carrier}', { carrier: carrierQuote.label.toUpperCase() })}</div>
                  <div className="font-bricolage font-bold text-3xl" style={{ color: BLUE }}>{fmtMoney(carrierQuote.amount, { min: Number.isInteger(carrierQuote.amount) ? 0 : 2 })}</div>
                  <div className="font-jetbrains text-[10px] text-slate-400">{tr('grille du transporteur, gazole inclus')}</div></div>
              : <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('COÛT TOTAL')}</div><div className="font-bricolage font-bold text-3xl" style={{ color: BLUE }}>{fmtEur(plan.totalCost)}</div></div>}
            {totalLdm != null && <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('MÈTRES PLANCHER')}</div><div className="font-bricolage font-bold text-3xl text-slate-900">{num1(totalLdm)}</div></div>}
            {alt.length > 0 && (
              <div className="text-[11px] text-slate-600 space-y-0.5">
                {alt.map((a) => (
                  <div key={a.vehicleId}>{tr('au lieu de')}{' '}<b>{a.count} × {tText(a.label)}</b> : {fmtEur(a.cost)} <span className="text-green-700 font-semibold">(−{fmtEur(a.cost - plan.totalCost)})</span></div>
                ))}
              </div>
            )}
          </div>
        )}
        {many && <p className="text-[11px] text-slate-500">{tr('Choisissez un véhicule pour afficher son plan de chargement.')}</p>}
        {/* Téléphone : cartes à faire glisser, la suivante dépasse toujours un peu. Écran large : grille. */}
        <div ref={setCards} className={`relative ${many ? 'flex overflow-x-auto snap-x snap-mandatory -mx-4 px-4 scroll-px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:pb-0' : 'grid'} gap-2.5 sm:grid sm:[grid-template-columns:repeat(auto-fit,minmax(250px,400px))] ${plan.trucks.length > 9 ? 'sm:max-h-[32rem] sm:overflow-y-auto' : 'sm:overflow-visible'}`}>
          {plan.trucks.map((t) => <TruckCard key={t.index} truck={t} on={viewing === t.index} many={many} onView={onView} floor={floors?.[t.index]} floorPending={!!floors && !floors[t.index]}
            maxLength={maxLength} showCost={showTruckCost} loaded={trucks?.[t.index]} phase={truckPhase} />)}
        </div>
        <NotLoaded list={plan.unplaced.filter((u) => !u.byHand)} color="#B91C1C" background="#FEF2F2" border="#FECACA" />
        <NotLoaded list={plan.unplaced.filter((u) => u.byHand)} color="#92400E" background="#FFFBEB" border="#FDE68A" />
      </div>
    </div>
  );
}
