// Flotte proposée : le véhicule affiché et le passage de l'un à l'autre.
//  - VehicleBanner : bandeau du véhicule affiché, au-dessus du plan 3D (nom, dimensions, remplissage, arrêts, coût) ;
//  - FleetStrip : barre collante avec tous les véhicules, visible dès que les cartes de la flotte sont passées au-dessus de l'écran.
// Chaque véhicule garde sa couleur partout (truckColors).

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowUp } from 'lucide-react';
import { t as tr, tText, numLocale } from '../../../shared/i18n/core';
import { fmtMoney, mToL, imperial, ldmToU, ldmUnit, kgToW } from '../../../shared/units/units';
import { wU, lU } from '../uiHelpers';
import { truckColor } from './truckColors';
import TruckGlyph from './TruckGlyph';

const fmt1 = (v) => v.toLocaleString(numLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (r) => `${Math.round((r ?? 0) * 100)} %`;

/** Part du plancher occupée (plan 3D calculé), sinon part du volume. */
export const truckFill = (t, floor) => (floor ? floor.occupiedLength / floor.containerLength : t.volumeUtilization);

/** Pastille ronde numérotée, à la couleur du véhicule. */
export function TruckBadge({ index, size = 24, inverted = false }) {
  const c = truckColor(index);
  return (
    <span className="shrink-0 inline-flex items-center justify-center rounded-full font-bricolage font-bold"
      style={{ width: size, height: size, fontSize: size * 0.5, background: inverted ? '#fff' : c.solid, color: inverted ? c.solid : '#fff' }}>{index}</span>
  );
}

export const stopsText = (t) => (!t.stops.length ? tr('Camion vide') : t.stops.length > 1 ? tr('Arrêts {v1} à {v2}', { v1: t.stops[0], v2: t.stops[t.stops.length - 1] }) : tr('Arrêt {v1}', { v1: t.stops[0] }));

/**
 * Vrai quand l'élément est passé au-dessus de l'écran (plus de la moitié cachée sous les barres fixes, offsetTop px) ;
 * faux s'il est à l'écran ou encore plus bas. Lu sur la position réelle, au défilement et à chaque changement de hauteur.
 */
export function useScrolledPast(ref, offsetTop, key) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const read = () => {
      const r = ref.current?.getBoundingClientRect();
      setPast(!!r && r.height > 0 && r.top + r.height / 2 < offsetTop);
    };
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read);
    ro?.observe(document.body);
    return () => { window.removeEventListener('scroll', read); window.removeEventListener('resize', read); ro?.disconnect(); };
  }, [ref, offsetTop, key]);
  return past;
}

/** Garde l'élément actif visible dans une liste qui défile horizontalement (sans bouger la page). */
export function useKeepInView(active) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current?.querySelector('[data-active="1"]');
    if (!el || box.current.scrollWidth <= box.current.clientWidth) return;
    box.current.scrollTo({ left: el.offsetLeft - (box.current.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }, [active]);
  return box;
}

const Fact = ({ label, children }) => (
  <div className="min-w-0"><div className="font-jetbrains text-[10px] text-slate-500 whitespace-nowrap">{label}</div>
    <div className="font-bricolage font-semibold text-sm text-slate-900 whitespace-nowrap">{children}</div></div>
);

/** props : plan, truck (affiché), floor (FloorMeters), onView(truck), showCost */
export function VehicleBanner({ plan, truck, floor, onView, showCost = true }) {
  const n = plan.trucks.length;
  const c = truckColor(truck.index);
  const at = plan.trucks.findIndex((t) => t.index === truck.index);
  const d = imperial() ? 1 : 2;
  const { container } = truck;
  const dest = truck.destinations;
  const arrow = 'w-10 h-10 rounded-lg flex items-center justify-center bg-white border disabled:opacity-35';
  return (
    <section aria-label={tr('Véhicule affiché')} data-testid="vehicle-banner" className="rounded-xl border-2 px-3 sm:px-4 py-3" style={{ borderColor: c.solid, background: c.light }}>
      <div className="flex items-center gap-3">
        <TruckBadge index={truck.index} size={38} />
        <div className="min-w-0 flex-1">
          <div className="font-jetbrains text-[10px] font-semibold tracking-wider" style={{ color: c.solid }}>
            {n > 1 ? tr('VÉHICULE PROPOSÉ {i} SUR {n}', { i: at + 1, n }) : tr('VÉHICULE PROPOSÉ')}</div>
          <h3 className="font-bricolage font-bold text-lg sm:text-xl leading-tight text-slate-900">{tText(container.label)}</h3>
          <div className="font-jetbrains text-[10px] text-slate-500">
            {mToL(container.length / 1000).toFixed(d)}×{mToL(container.width / 1000).toFixed(d)}×{mToL(container.height / 1000).toFixed(d)} {lU()}
            {container.maxWeight ? ` · ${Math.round(kgToW(container.maxWeight)).toLocaleString(numLocale())} ${wU()}` : ''}</div>
        </div>
        <TruckGlyph container={container} maxLength={Math.max(...plan.trucks.map((t) => t.container.length))} fill={truckFill(truck, floor)} color={c.solid} className="hidden md:block w-52 shrink-0" />
        {n > 1 && (
          <div className="flex gap-1.5 shrink-0">
            <button type="button" onClick={() => onView(plan.trucks[at - 1])} disabled={at <= 0} aria-label={tr('Véhicule précédent')} title={tr('Véhicule précédent')} className={arrow} style={{ borderColor: c.solid, color: c.solid }}><ChevronLeft size={18} /></button>
            <button type="button" onClick={() => onView(plan.trucks[at + 1])} disabled={at >= n - 1} aria-label={tr('Véhicule suivant')} title={tr('Véhicule suivant')} className={arrow} style={{ borderColor: c.solid, color: c.solid }}><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
      <div className="mt-2.5 pt-2.5 border-t flex flex-wrap gap-x-6 gap-y-2" style={{ borderColor: `${c.solid}33` }}>
        <Fact label={tr('PLANCHER OCCUPÉ')}>{floor ? `${fmt1(mToL(floor.occupiedLength))} / ${fmt1(mToL(floor.containerLength))} ${lU()} · ${fmt1(ldmToU(floor.ldm))} ${imperial() ? ldmUnit() : tr('MPL')}` : '…'}</Fact>
        <Fact label={tr('UNITÉS')}>{truck.units}</Fact>
        <Fact label={tr('POIDS')}>{Math.round(kgToW(truck.weight)).toLocaleString(numLocale())} {wU()}{truck.weightUtilization != null ? ` · ${pct(truck.weightUtilization)}` : ''}</Fact>
        {showCost && <Fact label={tr('COÛT')}>{fmtMoney(Math.round(truck.cost), { max: 0 })}</Fact>}
        <div className="min-w-0 max-w-full">
          <div className="font-jetbrains text-[10px] text-slate-500">{stopsText(truck).toUpperCase()}</div>
          <div className="text-sm text-slate-900 truncate">{dest.length ? dest.join(', ') : '—'}</div>
        </div>
      </div>
    </section>
  );
}

/** Barre de tous les véhicules. props : plan, viewing (n°), floors, onView(truck), onBack (revenir à la flotte), visible, top (px) */
export function FleetStrip({ plan, viewing, floors, onView, onBack, visible, top }) {
  const box = useKeepInView(viewing);
  return (
    // Hauteur nulle : la barre se pose par-dessus la page, sans décaler le contenu quand elle apparaît.
    <div className="sticky h-0 z-[15] print:hidden" style={{ top }}>
      <nav aria-label={tr('Véhicules de la flotte')} data-testid="fleet-strip" inert={visible ? undefined : ''}
        className={`-mx-4 sm:mx-0 flex items-center gap-1.5 bg-white/95 backdrop-blur-sm border-b sm:border border-slate-200 sm:rounded-b-xl shadow-md px-2 py-1.5 transition duration-200 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'}`}>
        <button type="button" onClick={onBack} title={tr('Revenir à la flotte proposée')} aria-label={tr('Revenir à la flotte proposée')}
          className="shrink-0 h-9 px-2 rounded-lg inline-flex items-center gap-1 font-jetbrains text-[11px] text-slate-500 hover:bg-slate-100"><ArrowUp size={14} /><span className="hidden sm:inline">{tr('Flotte')}</span></button>
        <div ref={box} className="relative flex-1 min-w-0 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {plan.trucks.map((t) => {
            const c = truckColor(t.index);
            const on = viewing === t.index;
            return (
              <button key={t.index} type="button" onClick={() => onView(t)} aria-pressed={on} data-active={on ? '1' : '0'}
                className="shrink-0 h-9 pl-1.5 pr-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium border"
                style={on ? { background: c.solid, borderColor: c.solid, color: '#fff' } : { background: '#fff', borderColor: '#E2E8F0', color: '#334155' }}>
                <TruckBadge index={t.index} size={24} inverted={on} />
                <span className="truncate max-w-[9rem]">{tText(t.container.label)}</span>
                <span className="font-jetbrains text-[10px]" style={{ opacity: 0.8 }} title={floors?.[t.index] ? tr('Plancher occupé') : tr('Volume utilisé')}>{pct(truckFill(t, floors?.[t.index]))}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
