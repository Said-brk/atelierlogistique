import { useState, useMemo, useEffect, useCallback, useRef, lazy, Suspense, Component } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import { printOnly, printCss } from '../../shared/print/printOnly';
import Section, { useSectionOpen } from '../../shared/ui/Section.jsx';
import {
  ArrowLeft, Truck, Box, Loader2, AlertCircle,
  RotateCcw, Check, ArrowRight, Boxes, Upload, Download,
  MapPin, Undo2, Printer, Scale, ChevronDown,
  QrCode as QrCodeIcon, Pencil,
  Lock, Ruler, Sparkles, Layers,
} from 'lucide-react';

const LoadView3D = lazy(() => import('./LoadView3D.jsx'));
const ImportWizard = lazy(() => import('../../shared/import/ImportWizard.jsx'));

// Error boundary : si Three.js échoue, on retombe sur le schéma 2D (CDC §53).
class ThreeErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { if (import.meta.env?.DEV) console.error('Vue 3D indisponible :', err); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
import { publicPresets, defaultPresetId, getContainerPreset } from './constants/containers';
import { LOADING_DEFAULTS } from './constants/engine-config';
import { analyzeBalance, defaultAxleProfile, DEFAULT_LASHING, shiftPlaced, suggestShift } from './engine/balance';
import { useOptimizer } from './useOptimizer';
import {
  emptyRow, exampleRows, exampleRowsContainer, rowsAreValid, coerceField,
  rowsToDefinitions, cmToMm, refColor,
  formatM3, formatKg, formatPct, mm3ToM3,
  newRowId, emptyPallet, copyRowIn,
  DELIVERY_MODES, distinctStops, stopLabel, stopColor,
  stackingFields,
} from './uiHelpers';
import { track } from './analytics';
import { OPTIMIZER_FAQ, toolSeo } from '../../seo/pages';
import { LOAD_FAQ_EN, toolSeoEn } from '../../seo/pages-en';
import ColisTable, { NumCell } from './components/ColisTable';
import SeoFold from '../../shared/ui/SeoFold';
import FloorMetersCard from './components/FloorMetersCard';
import { DEFAULT_TAXABLE, floorMeters, goodsFacts, vehiclesOf } from './engine/floorMeters';
import { FleetVehicles, FleetResult } from './components/FleetPanel';
import { VehicleBanner, FleetStrip, useScrolledPast } from './components/FleetViewer';
import { truckColor } from './components/truckColors';
import useStickyTop from '../../shared/ui/useStickyTop';
import { useFleetPlanner } from './useFleetPlanner';
import { encodePlan, guideUrl, qrTextOf } from './guide/planLink';
import QrCode, { qrModules, QR_MAX_MODULES } from './guide/QrCode';
import GuideQrModal from './guide/GuideQrModal';
import { fleetGuides, fleetFloors, guidesWithEdits } from './guide/fleetGuides';
import { defaultFleet } from './constants/fleet';

// Mode « Flotte automatique » : véhicules proposés, mémorisés (coûts, cases cochées).
const FLEET_KEY = 'al_fleet_v1';
function loadFleet() {
  try {
    const saved = JSON.parse(localStorage.getItem(FLEET_KEY) || '{}');
    return defaultFleet(imperial()).map((v) => ({ ...v, ...(saved[v.container.id] ?? {}) }));
  } catch { return defaultFleet(imperial()); }
}
import { createLocalProfileStore, toCsv, downloadText } from '../../shared/import';
import { consumeHandoff } from '../../shared/handoff';
import useLocalDraft from '../../shared/draft/useLocalDraft';
import { COLIS_SCHEMA, STANDARD_HEADERS, STANDARD_SAMPLE, PALLET_SAMPLE, recordsToColisRows } from './import/colisSchema';
import { SEQUENCE_HEADERS, sequenceRows } from './import/exportSequence';
import { t as tr, tText, numLocale, getCurrentLang, N_ } from '../../shared/i18n/core';
import { toolHref } from '../../shared/i18n/paths';
import useManualEdit from './manual/useManualEdit';
import { applyManualPlan } from './manual/editPlan';
import { useFleetEdits } from './manual/useFleetEdits';
import EditPanel from './manual/EditPanel';
import WallSteps from './print/WallSteps';
import { homeHref } from '../../shared/i18n/paths';
import GuidedTour from '../../shared/tour/GuidedTour';
import { mToL, cmToDim, dimToCm, kgToW, wToKg, m3ToV, imperial, ldmToU, ldmUnit, lengthUnit, fmtWeight } from '../../shared/units/units';
import { wU, lU, dU, vU } from './uiHelpers';
import { SignupNudge } from '../../shared/account/SignupPrompt';
import { useBottomBar } from '../../shared/ui/bottomBars';

const importProfiles = createLocalProfileStore();
const IMPORT_EXTRA_OPTIONS = [
  { id: 'stopsFromDestination', label: N_('Un arrêt par destination'), help: N_('sans colonne Arrêt, chaque client devient un arrêt, dans l’ordre du fichier.') },
];

// FAQ : source unique dans src/seo/pages.js et pages-en.js (aussi pré-rendue en HTML et en données structurées).
const faqOf = (lang) => (lang === 'en' ? LOAD_FAQ_EN : OPTIMIZER_FAQ);

const BLUE = '#2563EB';
const BLUE_LIGHT = '#EFF6FF';

function useDocumentMeta(title, description) {
  useEffect(() => {
    if (!title) return undefined; // outil intégré à l'espace connecté : la page gère son titre
    const prevTitle = document.title;
    document.title = title;
    const meta = document.querySelector('meta[name="description"]');
    const prevDesc = meta?.getAttribute('content');
    if (meta && description) meta.setAttribute('content', description);
    return () => {
      document.title = prevTitle;
      if (meta && prevDesc != null) meta.setAttribute('content', prevDesc);
    };
  }, [title, description]);
}

// ---- Petits composants d'interface ----

/**
 * Page « Calcul du mètre plancher » : le résultat mis en avant au-dessus de l'outil.
 * Avant calcul : estimation sans gerbage (surface au sol ÷ 2,4 m) ; après : mètres plancher du plan 3D.
 */
function LdmHeadline({ floor, fmt1, computed, running, onCompute, canCompute }) {
  // Référence : semi 13,6 m (Europe) ou semi US 53 ft (16 m de plancher utile).
  const SEMI_LDM = imperial() ? 16 : 13.6;
  const real = floor.ldm != null;
  const v = real ? floor.ldm : floor.maxLdm;
  const pct = Math.round((v / SEMI_LDM) * 100);
  const trucks = Math.max(1, Math.ceil(v / SEMI_LDM - 1e-9));
  const unit = imperial() ? ldmUnit() : tr('mètres plancher');
  return (
    <div className="mt-4 rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3" style={{ borderColor: '#BFDBFE', background: BLUE_LIGHT }}>
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="font-bricolage font-bold text-3xl sm:text-4xl" style={{ color: BLUE }} data-testid="ldm-value">{fmt1(ldmToU(v))}</span>
        <span className="font-jetbrains text-xs text-slate-600">{unit}</span>
      </div>
      <div className="flex-1 text-sm text-slate-600 leading-snug">
        <div>{real ? tr('Calcul 3D réel, gerbage compris.') : tr('Estimation sans gerbage (surface au sol ÷ 2,40 m).')}</div>
        <div className="font-jetbrains text-[11px] text-slate-500 mt-0.5">{imperial() ? tr('{p} % d’une semi US de 53 pieds · {n} camion(s)', { p: pct, n: trucks }) : tr('{p} % d’une semi-remorque de 13,6 m · {n} camion(s)', { p: pct, n: trucks })}</div>
      </div>
      {!real && (
        <button onClick={onCompute} disabled={!canCompute || running}
          className="shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-bricolage font-semibold text-white text-sm disabled:opacity-50" style={{ background: BLUE }}>
          {running ? <Loader2 size={15} className="animate-spin" /> : null}{computed ? tr('Recalculer') : tr('Calculer avec le gerbage')}
        </button>
      )}
    </div>
  );
}
/** Pages dédiées de l'outil (hors Espace) : texte, exemple et réglages propres. */
const LANDINGS = ['metre-plancher', 'plan-chargement-conteneur'];
const CONTAINER_IDS = ['20ft', '40ft', '40hc'];
const CONTAINER_CHIPS = [['20ft', N_('20 pieds')], ['40ft', N_('40 pieds')], ['40hc', N_('40 pieds HC')]];

/**
 * Page « Plan de chargement conteneur » : choix 20' / 40' / 40' HC et résultat mis en avant
 * (colis chargés, volume et poids utilisés) au-dessus de l'outil.
 */
function ContainerHeadline({ containerId, container, result, onPick, running, onCompute, canCompute }) {
  const pct = (v) => `${Math.round((v ?? 0) * 100)} %`;
  return (
    <div className="mt-4 rounded-xl border px-4 py-3 flex flex-col lg:flex-row lg:items-center gap-3" style={{ borderColor: '#BFDBFE', background: BLUE_LIGHT }} data-testid="container-headline">
      <div className="flex gap-1.5 flex-wrap">
        {CONTAINER_CHIPS.map(([id, label]) => (
          <button key={id} onClick={() => id !== containerId && onPick(id)}
            className="px-3 py-2 rounded-lg font-jetbrains text-xs font-semibold border transition"
            style={id === containerId ? { background: BLUE, color: '#fff', borderColor: BLUE } : { background: '#fff', color: '#334155', borderColor: '#CBD5E1' }}>
            {tr(label)}
          </button>
        ))}
      </div>
      <div className="flex-1 text-sm text-slate-600 leading-snug">
        {result ? (
          <div className="flex items-baseline gap-x-4 gap-y-1 flex-wrap">
            <span><span className="font-bricolage font-bold text-2xl" style={{ color: BLUE }} data-testid="container-packed">{result.packedItems}</span> / {result.totalItems} {tr('colis chargés')}</span>
            <span className="font-jetbrains text-xs">{tr('Volume')} <b>{pct(result.volumeUtilization)}</b></span>
            {result.weightUtilization != null && <span className="font-jetbrains text-xs">{tr('Poids')} <b>{pct(result.weightUtilization)}</b></span>}
            {result.unpackedCount > 0 && <span className="text-xs" style={{ color: '#B45309' }}>{tr('{n} colis ne rentrent pas : essayez un conteneur plus grand.', { n: result.unpackedCount })}</span>}
          </div>
        ) : (
          <div>{tr('Intérieur {d} · charge utile {w}', { d: `${fmtM(container.length)} × ${fmtM(container.width)} × ${fmtM(container.height)} ${lengthUnit()}`, w: container.maxWeight ? fmtWeight(container.maxWeight) : '—' })}</div>
        )}
      </div>
      {!result && (
        <button onClick={onCompute} disabled={!canCompute || running}
          className="shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-bricolage font-semibold text-white text-sm disabled:opacity-50" style={{ background: BLUE }}>
          {running ? <Loader2 size={15} className="animate-spin" /> : null}{tr('Calculer le plan du conteneur')}
        </button>
      )}
    </div>
  );
}

const BAL_COLORS = { ok: '#15803D', warn: '#B45309', over: '#B91C1C' };
const BAL_BG = { ok: '#F0FDF4', warn: '#FFFBEB', over: '#FEF2F2' };
const BAL_LABEL = { ok: N_('Conforme'), warn: N_('À surveiller'), over: N_('Hors limites') };
const fmtM = (mm) => mToL(mm / 1000).toLocaleString(numLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function BalanceField({ label, unit, value, onChange, step = '1' }) {
  return (
    <label className="block min-w-0">
      <span className="block font-jetbrains text-[10px] text-slate-500 mb-0.5">{label}</span>
      <span className="flex items-center gap-1.5">
        <input type="number" inputMode="decimal" min="0" step={step} value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-24 px-2 py-1.5 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-base sm:text-xs text-slate-800 focus:border-slate-400" />
        <span className="font-jetbrains text-[10px] text-slate-400">{unit}</span>
      </span>
    </label>
  );
}

function LoadBar({ label, value, max }) {
  const pct = max > 0 ? value / max : 0;
  const st = pct > 1 ? 'over' : pct > 0.9 ? 'warn' : 'ok';
  return (
    <div>
      <div className="flex items-center justify-between font-jetbrains text-[11px] mb-1">
        <span className="text-slate-600">{label}</span>
        <span style={{ color: BAL_COLORS[st] }}>{formatKg(Math.max(0, value))} / {formatKg(max)} {wU()} · {Math.round(pct * 100)} %</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pct * 100))}%`, background: BAL_COLORS[st] }} />
      </div>
    </div>
  );
}

function Schematic2D({ container, placed, colorOf, isDimmed, blockedIds }) {
  const target = 520;
  const scale = target / container.length;
  const topH = container.width * scale;
  const sideH = container.height * scale;
  const W = container.length * scale;

  const rects = (project) => placed.map((p, i) => {
    const r = project(p);
    const c = colorOf(p);
    const dim = isDimmed(p);
    const blocked = blockedIds?.has(p.id);
    return (
      <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h}
        fill={c.light} stroke={blocked ? '#DC2626' : (c.edge ?? c.dark)} strokeWidth={blocked ? 1.6 : c.combined ? 1.6 : 0.7}
        opacity={dim ? 0.18 : 0.92} />
    );
  });
  const doors = (h) => <line x1={W} y1={0} x2={W} y2={h} stroke="#F59E0B" strokeWidth="3" />;

  return (
    <div className="space-y-4">
      <div>
        <div className="font-jetbrains text-[10px] text-slate-400 mb-1 tracking-wider">{tr('VUE DE DESSUS — X × Y ·')}{' '}<span className="text-amber-600">{tr('portes à droite')}</span></div>
        <svg viewBox={`-2 -2 ${W + 4} ${topH + 4}`} className="w-full h-auto" style={{ maxHeight: 220 }}>
          <rect x="0" y="0" width={W} height={topH} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {rects((p) => ({ x: p.x * scale, y: p.y * scale, w: p.length * scale, h: p.width * scale }))}
          {doors(topH)}
        </svg>
      </div>
      <div>
        <div className="font-jetbrains text-[10px] text-slate-400 mb-1 tracking-wider">{tr('VUE DE CÔTÉ — X × Z')}</div>
        <svg viewBox={`-2 -2 ${W + 4} ${sideH + 4}`} className="w-full h-auto" style={{ maxHeight: 220 }}>
          <rect x="0" y="0" width={W} height={sideH} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {rects((p) => ({ x: p.x * scale, y: (container.height - (p.z + p.height)) * scale, w: p.length * scale, h: p.height * scale }))}
          {doors(sideH)}
        </svg>
      </div>
    </div>
  );
}

// ---- Fiche de chargement imprimable (bon de quai, arrêt par arrêt) ----
const PRINT_CSS = `
${printCss('load', 'lo-print-root', true)}
.lo-print-sheet { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  html, body { background: #fff !important; height: auto !important; min-height: 0 !important; }
  /* On retire réellement la page du flux (display:none) : avec visibility:hidden,
     sa hauteur restait imprimée et produisait des pages blanches. */
  .lo-print-root { display: block !important; }
  .lo-print-sheet {
    display: block !important;
    position: static; width: 100%;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .lo-stop { break-inside: avoid; page-break-inside: avoid; }
  .lo-sheet-head { break-after: avoid; }
}
`;

function groupByReference(items) {
  const m = new Map();
  for (const p of items) {
    const g = m.get(p.definitionId) || {
      definitionId: p.definitionId, reference: p.reference, count: 0,
      l: Math.round(cmToDim(p.originalLength / 10)), w: Math.round(cmToDim(p.originalWidth / 10)), h: Math.round(cmToDim(p.originalHeight / 10)),
      total: 0,
    };
    g.count += 1; g.total += p.weight;
    m.set(p.definitionId, g);
  }
  return [...m.values()];
}

// Vue de dessus compacte : ce arrêt en couleur, le reste du chargement en gris (repère de zone).
function StopMiniPlan({ container, placed, stop, color, colorOf = null }) {
  const scale = 460 / container.length;
  const W = container.length * scale;
  const H = container.width * scale;
  return (
    <svg viewBox={`-2 -2 ${W + 4} ${H + 4}`} style={{ width: '100%', maxWidth: 460, height: 'auto' }}>
      <rect x="0" y="0" width={W} height={H} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
      {placed.map((p, i) => {
        const here = (p.stop ?? 1) === stop;
        const c = colorOf ? colorOf(p) : color; // un seul arrêt : couleur de la référence (comme la légende)
        return (
          <rect key={i} x={p.x * scale} y={p.y * scale} width={p.length * scale} height={p.width * scale}
            fill={here ? c.light : '#F1F5F9'} stroke={here ? c.dark : '#E2E8F0'} strokeWidth={here ? 0.9 : 0.5}
            opacity={here ? 1 : 0.45} />
        );
      })}
      <line x1={W} y1="0" x2={W} y2={H} stroke="#F59E0B" strokeWidth="2.5" />
    </svg>
  );
}

function PrintSheet({ container, result, rows, colorIndex, multiStopResult, leftovers, balance, shiftMm = 0, guideLink = null }) {
  const guideQrOk = !!guideLink && (qrModules(qrTextOf(guideLink)) ?? 999) <= QR_MAX_MODULES;
  const refColorOf = (defId) => refColor(colorIndex[defId] ?? 0);
  const blocked = new Set(result.blockedItemIds ?? []);
  const canDrawPlan = result.placedItems.length <= 400;
  // Ordre de chargement = inverse de l'ordre de livraison (dernier arrêt chargé au fond).
  const ordered = multiStopResult ? [...result.stops].sort((a, b) => b.stop - a.stop) : result.stops;
  const n = ordered.filter((s) => s.packedItems > 0).length;
  const today = new Date().toLocaleDateString(numLocale(), { day: '2-digit', month: 'long', year: 'numeric' });
  const td = { padding: '4px 8px', borderBottom: '1px solid #E2E8F0', fontSize: 11 };
  const th = { padding: '5px 8px', textAlign: 'left', fontSize: 9, letterSpacing: '0.05em', color: '#64748B', borderBottom: '2px solid #CBD5E1', textTransform: 'uppercase' };
  const m = (x) => mToL(x / 1000).toLocaleString(numLocale(), { maximumFractionDigits: 2 });

  return (
    <div className="lo-print-sheet" style={{ fontFamily: "'DM Sans', system-ui, sans-serif", color: '#0F172A', padding: 4 }}>
      <style>{PRINT_CSS}</style>

      <div className="lo-sheet-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0F172A', paddingBottom: 10, marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{tr('Fiche de chargement')}</div>
          <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
            {tText(container.label)} · {m(container.length)}×{m(container.width)}×{m(container.height)} m
            {result.loadingMode === 'WALLS' ? tr(' · chargement par murs') : ''}
            {multiStopResult && result.deliveryMode ? tr(' · tournée {v1}', { v1: result.deliveryMode === 'SOFT' ? tr('souple') : tr('stricte') }) : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ textAlign: 'right', fontSize: 11, color: '#475569' }}>
            <div>{today}</div>
            <div style={{ marginTop: 2 }}>{tr('atelierlogistique.com')}</div>
            {guideQrOk && <div style={{ marginTop: 6, fontSize: 9, maxWidth: 110 }}>{tr('Scannez : plan pas à pas sur téléphone')}</div>}
          </div>
          {guideQrOk && <QrCode text={qrTextOf(guideLink)} size={190} />}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 18, marginBottom: 14, fontSize: 11, flexWrap: 'wrap' }}>
        <div><strong style={{ fontSize: 15 }}>{result.packedItems}/{result.totalItems}</strong>{' '}{tr('colis chargés')}</div>
        <div><strong style={{ fontSize: 15 }}>{formatKg(result.usedWeight)}</strong> {wU()}</div>
        <div><strong style={{ fontSize: 15 }}>{formatM3(result.usedVolume)}</strong> {vU()}</div>
        <div><strong style={{ fontSize: 15 }}>{formatPct(result.volumeUtilization)} %</strong>{' '}{tr('de remplissage')}</div>
      </div>

      {multiStopResult && (
        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', color: '#B45309', borderRadius: 6, padding: '8px 10px', fontSize: 11, marginBottom: 16 }}>
          <strong>{tr('Ordre de chargement :')}</strong>{' '}{tr('chargez du fond vers les portes — commencez par l\'arrêt {v1} (livré en dernier), terminez par l\'arrêt 1 (livré en premier, côté portes, repère ▮).', { v1: ordered.find((s) => s.packedItems > 0)?.stop })}</div>
      )}

      {balance && balance.cog && (
        <div className="lo-stop" style={{ marginBottom: 14, padding: '8px 10px', border: `1px solid ${BAL_COLORS[balance.status]}`, borderRadius: 6, background: BAL_BG[balance.status] }}>
          <strong style={{ fontSize: 12 }}>{tr('Répartition des charges : {v1}', { v1: tr(BAL_LABEL[balance.status]).toLowerCase() })}</strong>
          <div style={{ fontSize: 11, marginTop: 3 }}>{tr('Centre de gravité à {v1} {lu} de la face avant, {v2} {lu} de haut. {v3}  Arrimage : {total} sangle(s) par-dessus (STF {stfDaN} daN, µ {v4}).', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: fmtM(balance.cog.x), v2: fmtM(balance.cog.z), v3: balance.supports
              ? ` ${tText(balance.profile.frontLabel)} : ${formatKg(Math.max(0, balance.supports.front))} / ${formatKg(balance.profile.frontMax)} ${wU()} · ${tText(balance.profile.rearLabel)} : ${formatKg(Math.max(0, balance.supports.rear))} / ${formatKg(balance.profile.rearMax)} kg.`
              : tr(' Excentricité {v1}{v2} % (tolérance ±5 %).', { v1: balance.longitudinalPct >= 0 ? '+' : '', v2: formatPct(balance.longitudinalPct) }), total: balance.lashing.total, stfDaN: balance.lashing.params.stfDaN, v4: Number(balance.lashing.params.mu).toLocaleString(numLocale()) })}</div>
          {shiftMm > 0 && (
            <div style={{ fontSize: 11, marginTop: 4, fontWeight: 700 }}>{tr('⚠ Chargement décalé : laisser {v1} {lu} libres contre la face avant et poser une barre de calage avant le premier mur.', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: fmtM(shiftMm) })}</div>
          )}
          <div style={{ fontSize: 9, color: '#64748B', marginTop: 2 }}>{tr('Estimation indicative (EN 12195-1, CTU Code) : ne remplace pas le plan d\'arrimage ni les données du constructeur.')}</div>
        </div>
      )}

      {result.loadingMode === 'WALLS' && result.walls?.length > 0 && (
        <div className="lo-stop" style={{ marginBottom: 18 }}>
          <strong style={{ fontSize: 14 }}>{tr('Séquence de chargement par murs')}</strong>
          <div style={{ fontSize: 10, color: '#64748B', margin: '2px 0 6px' }}>{tr('Remplir chaque mur sur toute la largeur et la hauteur avant de passer au suivant. Mur 1 = côté cabine.')}</div>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead><tr>
              <th style={th}>{tr('Mur')}</th>
              <th style={th}>{tr('Depuis la cabine')}</th>
              <th style={th}>{tr('Contenu')}</th>
              <th style={{ ...th, textAlign: 'right' }}>{tr('Colis')}</th>
              <th style={{ ...th, textAlign: 'right' }}>{tr('Poids')}</th>
              {balance && <th style={{ ...th, textAlign: 'right' }}>{tr('Sangles')}</th>}
            </tr></thead>
            <tbody>
              {result.walls.map((w) => {
                const content = groupByReference(result.placedItems.filter((p) => p.wall === w.wall))
                  .map((g) => `${g.reference || tr('réf.')} ×${g.count}`).join(', ');
                return (
                  <tr key={w.wall} style={{ breakInside: 'avoid' }}>
                    <td style={{ ...td, fontWeight: 700 }}>{w.wall}</td>
                    <td style={td}>{m(w.xStart)} → {m(w.xEnd)} {lU()}</td>
                    <td style={td}>{content}</td>
                    <td style={{ ...td, textAlign: 'right' }}>{w.items}</td>
                    <td style={{ ...td, textAlign: 'right' }}>{formatKg(w.weight)} {wU()}</td>
                    {balance && <td style={{ ...td, textAlign: 'right', fontWeight: 700 }}>{balance.lashing.walls.find((x) => x.wall === w.wall)?.straps ?? 1}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pas à pas, mur par mur : vue de face numérotée (ordre de chargement), repère dans le camion. */}
      {result.loadingMode === 'WALLS' && canDrawPlan && result.walls?.length > 0 && (
        <div style={{ marginBottom: 18, breakBefore: 'page', pageBreakBefore: 'always' }}>
          <WallSteps container={container} placed={result.placedItems} walls={result.walls}
            colorOf={(p) => (multiStopResult ? stopColor(p.stop ?? 1) : refColorOf(p.definitionId))} />
        </div>
      )}

      {ordered.filter((s) => s.packedItems > 0).map((s, idx) => {
        const items = result.placedItems.filter((p) => (p.stop ?? 1) === s.stop);
        const groups = groupByReference(items);
        const color = stopColor(s.stop);
        const blockedHere = items.filter((p) => blocked.has(p.id)).length;
        return (
          <div key={s.stop} className="lo-stop" style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              {multiStopResult && (
                <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', background: '#0F172A', borderRadius: 4, padding: '2px 7px' }}>{tr('CHARGEMENT {v1}/{n}', { v1: idx + 1, n: n })}</span>
              )}
              {multiStopResult && <span style={{ width: 13, height: 13, borderRadius: 3, background: color.solid, display: 'inline-block' }} />}
              <strong style={{ fontSize: 14 }}>{multiStopResult ? stopLabel(s.stop, rows) : tr('Colis à charger')}</strong>
              {multiStopResult && <span style={{ fontSize: 11, color: '#64748B' }}>{tr('· livré en position {stop}', { stop: s.stop })}</span>}
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <table style={{ borderCollapse: 'collapse', flex: 1 }}>
                <thead><tr>
                  <th style={th}>{tr('Référence')}</th>
                  <th style={{ ...th, textAlign: 'right' }}>{tr('Qté')}</th>
                  <th style={{ ...th, textAlign: 'right' }}>{tr('Dim. (L×l×h {du})', { wu: wU(), lu: lU(), du: dU(), vu: vU() })}</th>
                  <th style={{ ...th, textAlign: 'right' }}>{tr('Poids tot.')}</th>
                </tr></thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.definitionId}>
                      <td style={td}>
                        <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: refColorOf(g.definitionId).solid, marginRight: 6, verticalAlign: 'middle' }} />
                        {g.reference || tr('réf.')}
                      </td>
                      <td style={{ ...td, textAlign: 'right' }}>{g.count}</td>
                      <td style={{ ...td, textAlign: 'right' }}>{g.l}×{g.w}×{g.h}</td>
                      <td style={{ ...td, textAlign: 'right' }}>{formatKg(g.total)} {wU()}</td>
                    </tr>
                  ))}
                  <tr>
                    <td style={{ ...td, fontWeight: 700, borderBottom: 'none' }}>{tr('Total')}</td>
                    <td style={{ ...td, textAlign: 'right', fontWeight: 700, borderBottom: 'none' }}>{s.packedItems}</td>
                    <td style={{ ...td, borderBottom: 'none' }} />
                    <td style={{ ...td, textAlign: 'right', fontWeight: 700, borderBottom: 'none' }}>{formatKg(s.packedWeight)} {wU()}</td>
                  </tr>
                </tbody>
              </table>
              {canDrawPlan && (
                <div style={{ width: 220 }}>
                  <div style={{ fontSize: 8, letterSpacing: '0.05em', color: '#94A3B8', marginBottom: 2, textTransform: 'uppercase' }}>{tr('Vue de dessus · portes ▮ à droite')}</div>
                  <StopMiniPlan container={container} placed={result.placedItems} stop={s.stop} color={color} colorOf={multiStopResult ? null : (p) => refColorOf(p.definitionId)} />
                </div>
              )}
            </div>
            {blockedHere > 0 && (
              <div style={{ fontSize: 10, color: '#B91C1C', marginTop: 4 }}>{tr('⚠ {blockedHere} colis à déplacer pour accéder à cet arrêt.', { blockedHere: blockedHere })}</div>
            )}
          </div>
        );
      })}

      {leftovers && leftovers.length > 0 && (
        <div className="lo-stop" style={{ marginTop: 10, marginBottom: 14 }}>
          <strong style={{ fontSize: 13, color: '#B45309' }}>{tr('À reporter sur un autre véhicule')}</strong>
          <table style={{ borderCollapse: 'collapse', width: '100%', marginTop: 6 }}>
            <thead><tr>
              <th style={th}>{tr('Arrêt')}</th><th style={th}>{tr('Destination')}</th><th style={th}>{tr('Référence')}</th>
              <th style={{ ...th, textAlign: 'right' }}>{tr('Qté')}</th><th style={th}>{tr('Motif')}</th>
            </tr></thead>
            <tbody>
              {leftovers.map((l, i) => (
                <tr key={i}>
                  <td style={td}>{l.stop}</td><td style={td}>{l.destination}</td><td style={td}>{l.reference || tr('réf.')}</td>
                  <td style={{ ...td, textAlign: 'right' }}>{l.quantity}</td><td style={td}>{tText(l.reason)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ marginTop: 18, paddingTop: 8, borderTop: '1px solid #E2E8F0', fontSize: 9, color: '#94A3B8' }}>{tr('Généré sur atelierlogistique.com — l\'optimiseur de chargement fonctionne dans le navigateur, sans envoi de données.')}</div>
    </div>
  );
}

function Bar({ label, value, max, unit, format }) {
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  const pct = ratio * 100;
  const level = pct >= 95 ? 'fort' : pct >= 80 ? 'leger' : 'ok';
  const color = level === 'fort' ? '#DC2626' : level === 'leger' ? '#D97706' : BLUE;
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="font-jetbrains text-[11px] text-slate-600">{label}</span>
        <span className="font-jetbrains text-[11px] text-slate-800">
          {format(value)} / {format(max)} {unit} · <span style={{ color }}>{formatPct(ratio)} %</span>
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
      {level !== 'ok' && (
        <div className="text-[10px] mt-1" style={{ color }}>
          {level === 'fort' ? tr('Limite quasi atteinte.') : tr('Remplissage élevé.')}
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 bg-white">
      <div className="font-jetbrains text-[10px] text-slate-500 tracking-wider mb-2">{label}</div>
      <div className="font-bricolage font-bold text-2xl text-slate-900">{value}</div>
      {sub && <div className="font-jetbrains text-[10px] text-slate-500 mt-1">{sub}</div>}
    </div>
  );
}

/** Reprendre les palettes de la palettisation : choix dans l'espace (onClick), sinon lien vers l'outil public. */
function FromPalletization({ onClick }) {
  const look = {
    className: 'col-span-4 flex items-center justify-center gap-1 font-jetbrains text-[11px] px-2.5 py-2 sm:py-1.5 rounded-md',
    style: { background: '#F5F3FF', color: '#6D28D9' }, title: tr('Reprendre les palettes préparées dans la palettisation 3D'), 'data-testid': 'from-palletization',
  };
  const label = <><Layers size={11} />{' '}{tr('Depuis la palettisation')}</>;
  return onClick ? <button type="button" onClick={onClick} {...look}>{label}</button> : <a href={toolHref('pallet', getCurrentLang())} {...look}>{label}</a>;
}

/**
 * workspace (facultatif) : outil intégré à l'espace connecté (/app).
 *   initial  : { rows, containerId, custom, vehicleMode, deliveryMode, excludedStops, plan } — état de départ
 *              (chargement enregistré). plan = { base, manual } : plan 3D calculé + retouches, réaffiché sans recalcul ;
 *              en flotte : plan = { fleet, guides } (flotte calculée + plan pas à pas de chaque véhicule).
 *   onChange : appelé à chaque changement avec l'état, le résumé et le plan, pour l'enregistrement par la page
 *   shareUrl : lien permanent du plan enregistré (/q/…), utilisé pour le QR code et la fiche à la place
 *              du lien qui contient le plan ; à ne fournir que si le plan affiché est celui enregistré.
 *   references : tables de référence de l'entreprise (véhicules, essieux, arrimage) — voir shared/references.
 *   agencies : destinations proposées (par défaut references.agencies) — ex. les agences de la tournée choisie.
 *   onPickPallets : ouvre le choix d'une palettisation à reprendre (absent : chargement plus modifiable).
 *   origin   : n° du document qui envoie des palettes (ex. PZ-…) : ses lignes remplacent ses envois précédents
 *              et s'ajoutent aux autres lignes au lieu de tout remplacer.
 * Sans workspace : page publique (barre d'outil, en-tête SEO, FAQ).
 */
/**
 * page : 'optimiseur-chargement' (défaut), 'metre-plancher' (même outil, présenté pour le calcul du mètre plancher)
 * ou 'plan-chargement-conteneur' (même outil, ouvert sur un conteneur 40' HC, exemple export).
 */
export default function LoadOptimizer({ onBack, workspace = null, page = 'optimiseur-chargement' }) {
  const landing = !workspace && LANDINGS.includes(page) ? page : null;
  const ldmPage = landing === 'metre-plancher';
  const ctrPage = landing === 'plan-chargement-conteneur';
  const embedded = !!workspace;
  // Espace : chargement envoyé au quai / chargé → saisie, flotte et plan figés (message affiché), rouvrir pour modifier.
  const locked = workspace?.locked ?? null;
  // Sans compte : brouillon dans ce navigateur (saisie + dernier plan), retrouvé en revenant sur la page.
  const draft = useLocalDraft('al.draft.chargement', !workspace);
  const init = (workspace ?? draft)?.initial ?? {};
  const lang = getCurrentLang();
  const seo = (lang === 'en' ? toolSeoEn(landing ?? 'optimiseur-chargement') : toolSeo(landing ?? 'optimiseur-chargement'))
    ?? toolSeo('optimiseur-chargement');
  useDocumentMeta(embedded ? null : seo.title, seo.description);

  const firstExample = () => (ctrPage ? exampleRowsContainer() : exampleRows());
  const [rows, setRows] = useState(() => (Array.isArray(init.rows) ? init.rows : firstExample()));
  // Espace : véhicules, supports d'essieux et arrimage de l'entreprise (Paramètres › Tables de référence).
  const refs = workspace?.references ?? null;
  const vehicleList = useMemo(() => (refs ? refs.vehicles.filter((v) => v.active).map((v) => v.container) : publicPresets(imperial())), [refs]);
  const [containerId, setContainerId] = useState(ctrPage ? (CONTAINER_IDS.includes(init.containerId) ? init.containerId : '40hc') : init.containerId
    ?? (refs ? ((vehicleList.find((c) => c.id === 'semi') ?? vehicleList[0])?.id ?? 'custom') : defaultPresetId(imperial())));
  // Véhicule choisi dans les tables de référence : copie enregistrée avec le chargement (plan figé au quai
  // = dimensions du moment, même si la table change ensuite).
  const [pickedVehicle, setPickedVehicle] = useState(!!init.vehicle);
  const [custom, setCustom] = useState(init.custom ?? { label: tr('Mon contenant'), length: 600, width: 240, height: 240, maxWeight: '' });
  const [highlight, setHighlight] = useState(null);
  const [view3d, setView3d] = useState(true);
  const [hovered, setHovered] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importMsg, setImportMsg] = useState(null);
  const resultRef = useRef(null);
  const fleetRef = useRef(null);
  const [fleetFlash, setFleetFlash] = useState(false);
  const [goodsOpen, setGoodsOpen] = useSectionOpen(); // tableau des marchandises replié / déplié
  const ctaRef = useRef(null);
  const [ctaVisible, setCtaVisible] = useState(true);
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setCtaVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const { run, reset, restore, result: rawResult, status } = useOptimizer();

  // Mode véhicule : 'single' = standard (l'utilisateur choisit) ; 'fleet' = l'outil propose la flotte.
  const [vehicleMode, setVehicleMode] = useState(ctrPage ? 'single' : init.vehicleMode ?? 'single');
  // Flotte reçue avec le chargement (API) : prioritaire sur les véhicules mémorisés dans ce navigateur.
  const [fleetVehicles, setFleetVehicles] = useState(() => (Array.isArray(init.fleetVehicles) ? init.fleetVehicles
    : refs ? refs.vehicles.filter((v) => v.active).map((v) => ({ container: v.container, cost: v.cost, enabled: v.inFleet }))
      : loadFleet()));
  const [fleetTouched, setFleetTouched] = useState(Array.isArray(init.fleetVehicles));
  // Espace : transporteur au forfait par véhicule → ses prix remplacent les coûts génériques de la flotte.
  const vehicleCosts = workspace?.vehicleCosts ?? null;
  const costKey = vehicleCosts ? JSON.stringify(vehicleCosts.prices) : '';
  useEffect(() => {
    if (!vehicleCosts || locked) return;
    setFleetVehicles((list) => {
      let changed = false;
      const next = list.map((v) => {
        const p = Number(vehicleCosts.prices?.[v.container.id]);
        if (!Number.isFinite(p) || p <= 0 || p === v.cost) return v;
        changed = true; return { ...v, cost: p };
      });
      return changed ? next : list;
    });
  }, [costKey, locked]); // eslint-disable-line react-hooks/exhaustive-deps
  const [containerOverride, setContainerOverride] = useState(null); // véhicule de la flotte affiché
  const baseContainer = useMemo(() => {
    if (containerId === 'custom') {
      return {
        id: 'custom', label: custom.label || tr('Mon contenant'),
        length: cmToMm(custom.length), width: cmToMm(custom.width), height: cmToMm(custom.height),
        maxWeight: custom.maxWeight === '' ? null : Math.max(0, Number(custom.maxWeight) || 0),
      };
    }
    const fromRefs = refs?.vehicles.find((v) => v.container.id === containerId)?.container;
    const snap = init.vehicle?.id === containerId ? init.vehicle : null;
    return (locked && snap) || fromRefs || snap || getContainerPreset(containerId) || vehicleList[0] || publicPresets(false)[0];
  }, [containerId, custom, refs, locked, vehicleList]); // eslint-disable-line react-hooks/exhaustive-deps
  const container = containerOverride ?? baseContainer;

  // Mode « modifier à la main » : le plan modifié remplace le plan calculé partout (stats, fiche, QR, exports).
  const [editMode, setEditMode] = useState(false);
  const rulesOf = useCallback((item) => {
    const r = rows.find((x) => x.id === item.definitionId);
    return { canRotate: (r?.rotationMode ?? 'FULL') !== 'NONE', floorOnly: !!r?.floorOnly };
  }, [rows]);
  const [viewingTruck, setViewingTruck] = useState(null); // n° du véhicule de la flotte affiché
  const { runFleet, resetFleet, restoreFleet, plan: fleetPlan, status: fleetStatus } = useFleetPlanner();
  // Flotte : retouches gardées camion par camion ; fleet = ce qui est réellement chargé (fleetPlan = ce qui a été calculé).
  const shownPlanTruck = vehicleMode === 'fleet' && status === 'done' ? viewingTruck : null; // camion du plan 3D affiché
  const { edits: fleetEdits, edited: fleetEdited, fleet, keepEdit, loadFleet: loadSavedFleet } = useFleetEdits(fleetPlan);
  const manual = useManualEdit(container, rawResult?.placedItems, rulesOf, shownPlanTruck ? fleetEdits[shownPlanTruck] : null);
  useEffect(() => { if (shownPlanTruck) keepEdit(shownPlanTruck, manual.snapshot); }, [shownPlanTruck, manual.snapshot, keepEdit]);
  const result = useMemo(
    () => (rawResult && manual.edited ? applyManualPlan(rawResult, manual.placed, manual.staged, manual.touched) : rawResult),
    [rawResult, manual.edited, manual.placed, manual.staged, manual.touched],
  );
  useEffect(() => { if (!rawResult) setEditMode(false); }, [rawResult]);
  const startEdit = () => {
    if (locked) return;
    setEditMode(true); setView3d(true); setShiftMm(0); setLoadedUpToWall(null); setUnloadedUpTo(0); setHighlight(null);
    track('load_optimizer_manual_edit');
  };
  const [truckChosen, setTruckChosen] = useState(false); // l'utilisateur a choisi un véhicule (le 1er s'affiche tout seul)
  const stickyTop = useStickyTop();
  const ctaBar = useBottomBar();
  const fleetCardsRef = useRef(null);
  // Mètres plancher par véhicule de la flotte ({ [n° camion]: FloorMeters }), calculés en arrière-plan ; refaits pour les camions retouchés.
  const [computedFloors, setFleetFloorMap] = useState(null);
  const fleetFloorMap = useMemo(() => (computedFloors && fleetEdited
    ? { ...computedFloors, ...Object.fromEntries(fleet.trucks.filter((t) => t.edit).map((t) => [t.index, floorMeters(t.edit.placed, t.container)])) }
    : computedFloors), [computedFloors, fleetEdited, fleet]);
  const changeFleetVehicles = (next) => {
    setFleetVehicles(next); setFleetTouched(true);
    resetFleet(); setContainerOverride(null); setViewingTruck(null);
    if (!refs) try { localStorage.setItem(FLEET_KEY, JSON.stringify(Object.fromEntries(next.map((v) => [v.container.id, { cost: v.cost, enabled: v.enabled }])))); } catch { /* stockage indisponible */ }
  };
  /** Saisie modifiée : le plan affiché et la flotte proposée ne correspondent plus. */
  const invalidate = () => {
    if (status !== 'idle') reset();
    if (fleetStatus !== 'idle') { resetFleet(); setContainerOverride(null); setViewingTruck(null); }
  };
  const switchVehicleMode = (m) => {
    if (m === vehicleMode) return;
    setVehicleMode(m); setContainerOverride(null); setViewingTruck(null); resetFleet(); reset();
  };

  // Chargement physique : toujours par murs, de la cabine vers les portes
  // (aucun colis posé en passant par-dessus un autre). Pas de réglage exposé.
  const [loadedUpToWall, setLoadedUpToWall] = useState(null); // null = chargement complet

  // Tournée multi-arrêts
  const [deliveryMode, setDeliveryMode] = useState(init.deliveryMode ?? 'STRICT');
  const [colorBy, setColorBy] = useState('auto'); // 'auto' | 'ref' | 'stop' | 'both'
  const [unloadedUpTo, setUnloadedUpTo] = useState(0); // 0 = chargement complet
  const [excludedStops, setExcludedStops] = useState(() => (Array.isArray(init.excludedStops) ? init.excludedStops : [])); // arrêts retirés du camion
  const [deferredExcess, setDeferredExcess] = useState([]); // arrêts dont l'excédent est reporté

  const stops = useMemo(() => distinctStops(rows), [rows]);
  const multiStop = stops.length > 1;
  useEffect(() => { setExcludedStops((ex) => ex.filter((s) => stops.includes(s))); }, [stops]);

  const resultStops = result?.stops ?? [];
  const multiStopResult = resultStops.length > 1;
  const effColorBy = colorBy === 'auto' ? (multiStopResult ? 'both' : 'ref') : colorBy;

  // Index couleur stable par référence (ordre des lignes)
  const colorIndex = useMemo(() => {
    const map = {};
    rows.forEach((r, i) => { map[r.id] = i; });
    return map;
  }, [rows]);
  const colorOf = useCallback(
    (item) => {
      const ref = refColor(colorIndex[item.definitionId] ?? 0);
      const stp = stopColor(item.stop ?? 1);
      if (effColorBy === 'stop') return stp;
      // Mode combiné : remplissage = référence (colis), contour = arrêt (destination).
      if (effColorBy === 'both') return { solid: ref.solid, light: ref.light, dark: stp.dark, edge: stp.solid, combined: true };
      return ref;
    },
    [colorIndex, effColorBy],
  );
  const isDimmed = useCallback((item) => {
    if (!highlight) return false;
    if (highlight.startsWith('stop:')) return `stop:${item.stop}` !== highlight;
    return item.definitionId !== highlight;
  }, [highlight]);
  const blockedIds = useMemo(() => new Set(result?.blockedItemIds ?? []), [result]);
  // Décalage du chargement vers les portes (translation de tout le bloc : positions relatives inchangées).
  const [shiftMm, setShiftMm] = useState(0);
  const planResult = useMemo(() => (result && shiftMm > 0
    ? {
      ...result,
      placedItems: shiftPlaced(result.placedItems, shiftMm),
      walls: (result.walls ?? []).map((w) => ({ ...w, xStart: w.xStart + shiftMm, xEnd: w.xEnd + shiftMm })),
    }
    : result), [result, shiftMm]);
  // Guide cariste : lien (plan dans l'URL) recalculé à chaque nouveau plan.
  const [encodedGuideLink, setGuideLink] = useState(null);
  // Lien permanent (espace) : en flotte, celui du véhicule affiché (?camion=N).
  const shareUrl = workspace?.shareUrl ?? null;
  const guideLink = shareUrl
    ? (vehicleMode === 'fleet' ? (viewingTruck ? `${shareUrl}?camion=${viewingTruck}` : null) : shareUrl)
    : encodedGuideLink;
  const [guideOpen, setGuideOpen] = useState(false);
  const [tourKey, setTourKey] = useState(0); // relance de la visite guidée
  useEffect(() => {
    let alive = true;
    setGuideLink(null);
    if (!planResult || planResult.placedItems.length === 0) return undefined;
    const unitIds = Object.fromEntries(rows.filter((r) => r.unitIds?.length).map((r) => [r.id, r.unitIds]));
    const unitIdOf = (p) => { const k = Number(/#(\d+)$/.exec(p.id)?.[1] ?? -1); return unitIds[p.definitionId]?.[k] ?? null; };
    encodePlan({ ...container, label: tText(container.label) }, planResult.placedItems, unitIdOf, lang)
      .then((payload) => { if (alive) setGuideLink(guideUrl(window.location.origin, payload, lang)); })
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planResult]);
  const visiblePlaced = useMemo(
    () => (planResult
      ? planResult.placedItems.filter((p) => (p.stop ?? 1) > unloadedUpTo && (loadedUpToWall === null || p.wall <= loadedUpToWall))
      : []),
    [planResult, unloadedUpTo, loadedUpToWall],
  );

  // Répartition des charges & arrimage : réglages pré-remplis par véhicule, mémorisés.
  const BAL_KEY = 'al_balance_v1';
  const TAX_KEY = 'al.load.taxable';
  const [balanceCfg, setBalanceCfg] = useState(() => {
    if (refs) return {}; // espace : réglages de l'entreprise, retouches limitées à cet écran
    try { return JSON.parse(localStorage.getItem(BAL_KEY) || '{}'); } catch { return {}; }
  });
  useEffect(() => { if (!refs) try { localStorage.setItem(BAL_KEY, JSON.stringify(balanceCfg)); } catch { /* stockage indisponible */ } }, [balanceCfg, refs]);
  const [balanceOpen, setBalanceOpen] = useSectionOpen(false); // sous-bloc « Essieux et arrimage » : réduit par défaut (réglage pré-rempli, rarement touché)


  const axleProfile = useMemo(() => {
    const ref = refs?.vehicles.find((v) => v.container.id === container.id);
    // Table de référence : essieux renseignés, ou aucun = conteneur (contrôle du centre de gravité).
    const base = ref ? (ref.axle ?? defaultAxleProfile({ ...container, id: '' })) : defaultAxleProfile(container);
    return { ...base, ...(balanceCfg.axles?.[container.id] ?? {}) };
  }, [container, balanceCfg, refs]);
  // Poids taxable : facteurs du transporteur (kg/m³, kg/MPL), mémorisés dans ce navigateur.
  const [taxFactors, setTaxFactors] = useState(() => {
    try { return { ...DEFAULT_TAXABLE, ...JSON.parse(localStorage.getItem(TAX_KEY) || '{}') }; } catch { return { ...DEFAULT_TAXABLE }; }
  });
  useEffect(() => { try { localStorage.setItem(TAX_KEY, JSON.stringify(taxFactors)); } catch { /* stockage indisponible */ } }, [taxFactors]);
  const lashingParams = useMemo(() => ({ ...DEFAULT_LASHING, ...(refs?.lashing ?? {}), ...(balanceCfg.lashing ?? {}) }), [balanceCfg, refs]);
  const setAxle = (key, value) => setBalanceCfg((c) => ({
    ...c, axles: { ...(c.axles ?? {}), [container.id]: { ...(c.axles?.[container.id] ?? {}), [key]: value } },
  }));
  const setLashing = (key, value) => setBalanceCfg((c) => ({ ...c, lashing: { ...(c.lashing ?? {}), [key]: value } }));
  const resetBalance = () => setBalanceCfg((c) => {
    const axles = { ...(c.axles ?? {}) }; delete axles[container.id];
    return { ...c, axles, lashing: {} };
  });
  const balance = useMemo(
    () => (planResult && planResult.placedItems.length > 0 ? analyzeBalance(container, planResult.placedItems, axleProfile, lashingParams) : null),
    [planResult, container, axleProfile, lashingParams],
  );
  const shiftSuggestion = useMemo(
    () => (planResult && shiftMm === 0 && planResult.placedItems.length > 0 ? suggestShift(container, planResult.placedItems, axleProfile) : null),
    [planResult, shiftMm, container, axleProfile],
  );


  const valid = rowsAreValid(rows);

  const activeRows = useMemo(() => rows.filter((r) => !excludedStops.includes(r.stop ?? 1)), [rows, excludedStops]);
  const destCount = useMemo(() => new Set(activeRows.map((r) => r.destination || `#${r.stop ?? 1}`)).size, [activeRows]);

  const totals = useMemo(() => {
    const units = activeRows.reduce((s, r) => s + (r.quantity || 0), 0);
    const volume = activeRows.reduce((s, r) => s + (r.quantity || 0) * cmToMm(r.length) * cmToMm(r.width) * cmToMm(r.height), 0);
    const weight = activeRows.reduce((s, r) => s + (r.quantity || 0) * (r.weight || 0), 0);
    return { units, volume, weight };
  }, [activeRows]);

  const containerVolume = container.length * container.width * container.height;
  // En-tête « Plancher occupé » : valeurs réelles après calcul (véhicule ou flotte), sinon le maximum de
  // mètres plancher si rien n'était gerbé (surface au sol de toutes les unités ÷ 2,4 m).
  const fmt1 = (v) => v.toLocaleString(numLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const headerFloor = (() => {
    const maxLdm = activeRows.reduce((sum, r) => sum + (r.quantity || 0) * (r.length || 0) * (r.width || 0), 0) / 1e4 / 2.4;
    if (vehicleMode === 'fleet') {
      const trucks = fleetStatus === 'done' ? fleetPlan?.trucks ?? [] : [];
      const all = trucks.length > 0 && fleetFloorMap && trucks.every((tk) => fleetFloorMap[tk.index]);
      if (!all) return { maxLdm, occupied: null, length: null, ldm: null };
      const fl = trucks.map((tk) => fleetFloorMap[tk.index]);
      return { maxLdm, occupied: fl.reduce((a, x) => a + x.occupiedLength, 0), length: fl.reduce((a, x) => a + x.containerLength, 0), ldm: fl.reduce((a, x) => a + x.ldm, 0) };
    }
    if (!result || containerOverride) return { maxLdm, occupied: null, length: container.length / 1000, ldm: null };
    const fm = floorMeters(result.placedItems, container);
    return { maxLdm, occupied: fm.occupiedLength, length: fm.containerLength, ldm: fm.ldm };
  })();
  const floorLdm = headerFloor.ldm == null ? null : Math.round(headerFloor.ldm * 100) / 100;
  const overweight = container.maxWeight != null && totals.weight > container.maxWeight;

  // Analytics anonyme (uniquement si un système existe sur le site)
  useEffect(() => { track('load_optimizer_view'); }, []);
  useEffect(() => {
    if (status === 'done' && result) {
      track('load_optimizer_calculation_success');
      track(page === 'metre-plancher' ? 'ldm_calculated' : page === 'plan-chargement-conteneur' ? 'container_plan_calculated' : 'load_plan_calculated');
      track('load_optimizer_result', {
        references: rows.length,
        units: totals.units,
        container: containerId,
        fill_rate: Math.round(result.volumeUtilization * 100),
      });
    } else if (status === 'error') {
      track('load_optimizer_calculation_failed');
    }
  }, [status, result, rows.length, totals.units, containerId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Données structurées FAQ / logiciel : injectées dans le HTML pré-rendu au build (scripts/prerender.mjs).

  // Flotte proposée : on la fait défiler dans la vue et on la met en évidence un instant,
  // sinon l'utilisateur ne voit pas que le calcul est fini (elle s'affiche plus bas).
  useEffect(() => {
    if (fleetStatus !== 'done') return undefined;
    const t1 = setTimeout(() => fleetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    if (fleetPlan?.trucks.length) viewTruck(fleetPlan.trucks[0], { scroll: false, auto: true }); // un plan est toujours affiché sous la flotte
    setFleetFlash(true);
    const t2 = setTimeout(() => setFleetFlash(false), 2200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [fleetStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // À la fin du calcul, on amène le résultat (camion + KPI) dans la vue (flotte : voir viewTruck).
  useEffect(() => {
    if (status === 'done' && resultRef.current && vehicleMode !== 'fleet') {
      resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [status]);

  const updateRow = (id, field, value) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [field]: coerceField(field, value) } : r)));
    invalidate();
  };
  const updateStacking = (id, value) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...stackingFields(value) } : r)));
    invalidate();
  };
  const removeRow = (id) => { setRows((rs) => rs.filter((r) => r.id !== id)); invalidate(); };
  // On charge des palettes ; seule la page conteneur garde aussi les cartons en vrac.
  const addRow = () => setRows((rs) => [...rs, ctrPage ? emptyRow() : emptyPallet(refs?.pallets?.find((p) => p.available))]);
  const copyRow = (id) => { setRows((rs) => copyRowIn(rs, id)); invalidate(); };
  const fromPallets = !ctrPage && (!workspace || !!workspace.onPickPallets);
  const templateSample = ctrPage ? STANDARD_SAMPLE : PALLET_SAMPLE;
  const loadExample = () => { setGoodsOpen(true); setRows(firstExample()); setExcludedStops([]); invalidate(); track('load_optimizer_example_clicked'); };

  const flashImport = (type, text, ms = 6000) => { setImportMsg({ type, text }); setTimeout(() => setImportMsg(null), ms); };

  const savedPlan = useRef(init.plan ?? null);
  const handoffReceived = useRef(false);
  const pendingManual = useRef(false); // retouches enregistrées en cours de rechargement
  // Données envoyées par un autre outil (ex. palettes de la palettisation 3D).
  useEffect(() => {
    // Espace : les palettes arrivent déjà écrites dans le chargement (base) ; on ne lit jamais un envoi
    // resté dans le navigateur (il pourrait venir d'une autre palettisation ou du site public).
    if (workspace) return;
    const env = consumeHandoff('optimiseur-chargement', COLIS_SCHEMA.id);
    if (!env) return;
    const origin = typeof env.extra?.origin === 'string' ? env.extra.origin : null;
    const received = recordsToColisRows(env.records).map((r) => ({ id: newRowId(), ...r, ...(origin ? { origin } : {}) }));
    if (received.length === 0) return;
    handoffReceived.current = true;
    // Avec une origine (espace) : on remplace les lignes déjà reçues de ce document et on garde les autres.
    setRows((rs) => (origin ? [...rs.filter((r) => r.origin !== origin && (r.reference || r.length)), ...received] : received));
    setExcludedStops([]);
    const units = received.reduce((s, r) => s + r.quantity, 0);
    const unitLabel = typeof env.extra?.unitLabel === 'string' ? env.extra.unitLabel : tr('unité(s)');
    flashImport('success', tr('{units} {unitLabel} reçue(s) de « {label} ». Choisissez le véhicule puis lancez l’optimisation.', { units: units, unitLabel: unitLabel, label: env.source.label }), 12000);
    track('load_optimizer_handoff_received', { from: env.source.tool, units });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Plan enregistré (espace) : réaffiché tel quel, retouches comprises, sauf si de nouvelles lignes viennent d'arriver.
  useEffect(() => {
    const p = savedPlan.current;
    if (!handoffReceived.current && vehicleMode === 'fleet' && p?.fleet) { savedPlan.current = null; restoreFleet(loadSavedFleet(p.fleet)); return; }
    if (!p?.base || handoffReceived.current || vehicleMode !== 'single') { savedPlan.current = null; return; }
    restore(p.base);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const p = savedPlan.current;
    if (!p || !rawResult || rawResult !== p.base) return;
    savedPlan.current = null;
    if (p.manual) { pendingManual.current = true; manual.load(p.manual); }
  }, [rawResult, manual]);

  /** Import via l'assistant (module partagé src/shared/import). */
  const onImported = ({ records, options, mode, source }) => {
    setGoodsOpen(true);
    const mapped = recordsToColisRows(records, { stopsFromDestination: !!options.stopsFromDestination })
      .map((r) => ({ id: newRowId(), ...r }));
    if (mapped.length === 0) return;
    setRows((rs) => (mode === 'append' ? [...rs.filter((r) => r.reference || r.length), ...mapped] : mapped));
    setExcludedStops([]);
    invalidate();
    setImportOpen(false);
    track('load_optimizer_import', { mode, lines: mapped.length });
    flashImport('success', tr('{length} ligne(s) importée(s){v1}.', { length: mapped.length, v1: source ? tr(' depuis « {source} »', { source: source }) : '' }));
  };

  const downloadStandardCsv = () => {
    downloadText(tr('atelier-logistique-colis-format-standard.csv'), toCsv(STANDARD_HEADERS.map((h) => tr(h)), templateSample.map((r) => r.map((v) => (typeof v === 'string' ? tText(v) : v)))));
    track('load_optimizer_standard_csv');
  };

  const exportSequence = () => {
    if (!planResult) return;
    const stamp = new Date().toISOString().slice(0, 10);
    const unitIds = Object.fromEntries(rows.filter((r) => r.unitIds?.length).map((r) => [r.id, r.unitIds]));
    downloadText(tr('sequence-chargement-{stamp}.csv', { stamp: stamp }), toCsv(SEQUENCE_HEADERS.map((h) => tr(h)), sequenceRows(planResult, unitIds)));
    track('load_optimizer_export_sequence');
  };

  const downloadTemplate = () => {
    // En-têtes et valeurs du format standard, dans la langue de l'interface (reconnus à l'import).
    const sample = templateSample.map((r) => Object.fromEntries(STANDARD_HEADERS.map((h, i) => [tr(h), typeof r[i] === 'string' ? tText(r[i]) : r[i]])));
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, tr('Marchandises'));
    XLSX.writeFile(wb, tr('atelier-chargement-modele.xlsx'));
  };

  const runWith = (excluded, mode = deliveryMode) => {
    const defs = rowsToDefinitions(rows.filter((r) => !excluded.includes(r.stop ?? 1)));
    setHighlight(null);
    setUnloadedUpTo(0);
    setLoadedUpToWall(null);
    setShiftMm(0);
    setDeferredExcess([]);
    if (defs.length === 0) { reset(); return; }
    run(container, defs, { deliveryMode: mode, loading: { mode: LOADING_DEFAULTS.mode } });
  };

  const optimize = () => {
    if (!valid || locked) return;
    if (vehicleMode === 'fleet') { optimizeFleet(); return; }
    track('load_optimizer_calculation_started', { references: rows.length, units: totals.units, container: containerId, stops: stops.length });
    runWith(excludedStops);
  };

  // Flotte automatique : calcul de la combinaison de véhicules, puis plan 3D de chaque véhicule à la demande.
  const optimizeFleet = () => {
    const vehicles = fleetVehicles.filter((v) => v.enabled).map((v) => ({ container: v.container, cost: v.cost }));
    if (vehicles.length === 0) return;
    const defs = rowsToDefinitions(rows.filter((r) => !excludedStops.includes(r.stop ?? 1)));
    reset(); setContainerOverride(null); setViewingTruck(null);
    track('load_optimizer_fleet_started', { references: rows.length, units: totals.units, vehicles: vehicles.length, stops: stops.length });
    runFleet(defs, vehicles, { deliveryMode, loading: { mode: LOADING_DEFAULTS.mode } });
  };
  // Plans déjà calculés de la flotte courante : passer d'un véhicule à l'autre est immédiat (retouches : useFleetEdits).
  const seen = useRef({ plan: null, results: {} });
  const seenOf = (plan) => { if (seen.current.plan !== plan) seen.current = { plan, results: {} }; return seen.current; };
  /** Affiche un véhicule de la flotte. scroll : amène son bandeau en haut (depuis les cartes), sinon la page ne bouge pas. */
  const viewTruck = ({ index }, { scroll = true, auto = false } = {}) => {
    const t = fleetPlan.trucks.find((x) => x.index === index); // camion tel que calculé : le plan 3D part toujours de là
    if (!t) return;
    setTruckChosen(!auto);
    if (viewingTruck !== t.index || status === 'idle') {
      const memo = seenOf(fleetPlan);
      setContainerOverride(t.container); setViewingTruck(t.index); setEditMode(false);
      setHighlight(null); setUnloadedUpTo(0); setLoadedUpToWall(null); setShiftMm(0); setDeferredExcess([]);
      if (memo.results[t.index]) restore(memo.results[t.index]);
      else run(t.container, t.definitions, { deliveryMode, loading: { mode: LOADING_DEFAULTS.mode } });
    }
    if (scroll) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  useEffect(() => {
    if (!viewingTruck || !rawResult || !fleetPlan) return;
    seenOf(fleetPlan).results[viewingTruck] = rawResult;
  }, [rawResult]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownTruck = vehicleMode === 'fleet' && fleetStatus === 'done' ? fleet?.trucks.find((t) => t.index === viewingTruck) ?? null : null;
  const severalTrucks = !!shownTruck && fleetPlan.trucks.length > 1;
  const cardsPast = useScrolledPast(fleetCardsRef, stickyTop, fleetPlan);
  const fleetReady = fleetVehicles.some((v) => v.enabled);

  const changeDeliveryMode = (mode) => { setDeliveryMode(mode); invalidate(); };
  const trySoft = () => { setDeliveryMode('SOFT'); runWith(excludedStops, 'SOFT'); };

  // Dépassement : retirer un arrêt entier (re-calcul) ou reporter seulement l'excédent.
  const excludeStop = (stop) => {
    const next = [...new Set([...excludedStops, stop])];
    setExcludedStops(next);
    track('load_optimizer_stop_removed');
    runWith(next);
  };
  const restoreStop = (stop) => {
    const next = excludedStops.filter((s) => s !== stop);
    setExcludedStops(next);
    runWith(next);
  };
  const deferExcess = (stop) => { setDeferredExcess((d) => [...new Set([...d, stop])]); track('load_optimizer_excess_deferred'); };
  const undoDefer = (stop) => setDeferredExcess((d) => d.filter((s) => s !== stop));

  /** Lignes à reporter sur un autre véhicule : arrêts retirés + excédents acceptés. */
  const leftovers = useMemo(() => {
    const out = [];
    for (const stop of excludedStops) {
      for (const r of rows.filter((x) => (x.stop ?? 1) === stop)) {
        out.push({ stop, destination: r.destination || '', reference: r.reference, quantity: r.quantity, reason: tr('Arrêt retiré') });
      }
    }
    if (result) {
      for (const stop of deferredExcess) {
        const byRef = {};
        for (const u of result.unpackedItems.filter((x) => x.stop === stop)) {
          byRef[u.reference] = byRef[u.reference] || { stop, destination: u.destination || '', reference: u.reference, quantity: 0, reason: tr('Colis en excès') };
          byRef[u.reference].quantity++;
        }
        out.push(...Object.values(byRef));
      }
    }
    return out.sort((a, b) => a.stop - b.stop);
  }, [excludedStops, deferredExcess, rows, result]);

  // Onglets d'analyse : statut par onglet ; le premier onglet en alerte s'ouvre à chaque nouveau calcul.
  const tabsRef = useRef(null);
  const [activeTab, setActiveTab] = useState('synth');
  const analysisTabs = useMemo(() => {
    if (!result) return [];
    const t = [{ id: 'synth', label: tr('Synthèse'), status: result.loadingViolationIds.length > 0 ? 'over' : 'ok' }];
    if (balance && balance.cog) t.push({ id: 'charges', label: tr('Charges'), status: shiftMm > 0 && balance.status !== 'over' ? balance.status : balance.status });
    if (multiStopResult) t.push({ id: 'tour', label: tr('Tournée'), status: result.blockedItemIds.length > 0 ? 'warn' : 'ok' });
    const leftQty = leftovers.reduce((n, l) => n + (Number(l.quantity) || 0), 0);
    if (result.unpackedCount > 0 || leftovers.length > 0) {
      t.push({ id: 'reliquats', label: tr('Reliquats'), status: result.unpackedCount > 0 && deferredExcess.length === 0 ? 'over' : 'warn', count: Math.max(result.unpackedCount, leftQty) });
    }
    return t;
  }, [result, balance, multiStopResult, leftovers, deferredExcess, shiftMm]);
  const currentTab = analysisTabs.some((t) => t.id === activeTab) ? activeTab : 'synth';
  useEffect(() => {
    if (!result) return;
    const tabs = analysisTabs;
    const pick = tabs.find((t) => t.status === 'over') ?? tabs.find((t) => t.status === 'warn') ?? tabs[0];
    if (pick) setActiveTab(pick.id);
    // uniquement à chaque nouveau résultat
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  const openTab = (id) => {
    setActiveTab(id);
    tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const exportLeftovers = () => {
    const ws = XLSX.utils.json_to_sheet(leftovers.map((l) => ({
      [tr('Arrêt')]: l.stop, [tr('Destination')]: l.destination, [tr('Référence')]: l.reference, [tr('Quantité')]: l.quantity, [tr('Motif')]: tText(l.reason),
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, tr('A reporter'));
    XLSX.writeFile(wb, tr('atelier-chargement-reliquats.xlsx'));
  };

  const printSheet = () => { track('load_optimizer_print_sheet'); track('pdf_exported'); printOnly('load'); };

  // Flotte (espace) : plan pas à pas de chaque véhicule, pour le lien quai permanent (un QR, choix du camion).
  const [computedGuides, setFleetGuideList] = useState(null);
  // Camions retouchés : leur guide est refait sur le plan réel (null le temps de le refaire, jamais l'ancien).
  const [redone, setRedone] = useState(null); // { from, edits, list }
  useEffect(() => {
    if (!computedGuides || !fleetEdited) return undefined;
    let alive = true;
    guidesWithEdits(computedGuides, fleetPlan.trucks, fleetEdits, (i) => seenOf(fleetPlan).results[i], lang)
      .then((list) => { if (alive) setRedone({ from: computedGuides, edits: fleetEdits, list }); }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computedGuides, fleetEdits]);
  const fleetGuideList = !fleetEdited ? computedGuides : redone?.from === computedGuides && redone.edits === fleetEdits ? redone.list : null;
  const fleetFloorsShown = fleetFloorMap ?? Object.fromEntries((fleetGuideList ?? []).filter((g) => g.floor).map((g) => [g.index, g.floor]));
  useEffect(() => {
    setFleetGuideList(null);
    setFleetFloorMap(null);
    if (fleetStatus !== 'done' || !fleetPlan?.trucks.length) return undefined;
    let alive = true;
    const opts = { deliveryMode, loading: { mode: LOADING_DEFAULTS.mode } };
    const keep = (index, r) => { if (alive) seenOf(fleetPlan).results[index] ??= r; };
    // Espace : guides du quai (ils portent aussi les mètres plancher) ; site public : mètres plancher seuls.
    if (embedded) {
      fleetGuides(fleetPlan, opts, (c) => tText(c.label), lang, keep)
        .then((g) => { if (alive) { setFleetGuideList(g); setFleetFloorMap(Object.fromEntries(g.map((x) => [x.index, x.floor]))); } }).catch(() => {});
    } else {
      fleetFloors(fleetPlan, opts, keep).then((m) => { if (alive) setFleetFloorMap(m); }).catch(() => {});
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fleetPlan, fleetStatus]);

  // Espace connecté : la page reçoit l'état courant (saisie + résumé du plan) pour l'enregistrer.
  const onWorkspaceChange = (workspace ?? draft)?.onChange;
  useEffect(() => {
    const done = result && status === 'done';
    if (pendingManual.current && manual.snapshot) pendingManual.current = false;
    const restoring = !!savedPlan.current || pendingManual.current;
    const fleetDone = vehicleMode === 'fleet' && fleetStatus === 'done' && fleetPlan?.trucks.length > 0;
    const byVehicle = fleetDone ? Object.entries(fleetPlan.trucks.reduce((m, t) => { const l = tText(t.container.label); m[l] = (m[l] ?? 0) + 1; return m; }, {})) : [];
    // Véhicules par code (coût transporteur au forfait) ; mètres plancher et volume (coût au MPL / aux 100 kg).
    // Faits de tarification transporteur : MPL, volume et palettes chargés, véhicules par code.
    const vehicles = fleetDone
      ? vehiclesOf(fleetPlan.trucks.map((t) => ({ id: t.container.id ?? t.vehicleId, label: tText(t.container.label) })))
      : [{ code: container.id ?? containerId, label: tText(container.label), count: 1 }];
    const goods = fleetDone ? goodsFacts(fleet.trucks.flatMap((t) => t.definitions)) : done ? goodsFacts(result.placedItems) : { volume: 0, pallets: 0 };
    const facts = { ldm: floorLdm, ...goods, vehicles };
    onWorkspaceChange?.({
      rows, containerId, custom, vehicleMode, deliveryMode, excludedStops,
      ...(fleetTouched ? { fleetVehicles } : {}),
      ...(refs && pickedVehicle && containerId !== 'custom' ? { vehicle: baseContainer } : {}),
      summary: fleetDone ? {
        vehicle: byVehicle.map(([l, n]) => `${n} × ${l}`).join(' + '), fleet: fleetPlan.trucks.length,
        packed: fleet.trucks.reduce((s, t) => s + t.units, 0), unpacked: fleet.unplaced.reduce((s, u) => s + u.quantity, 0),
        fill: fleet.trucks.reduce((s, t) => s + t.volumeUtilization, 0) / fleet.trucks.length,
        weight: fleet.trucks.reduce((s, t) => s + t.weight, 0), edited: fleetEdited, ...facts,
      } : done ? {
        vehicle: tText(container.label), packed: result.packedItems, unpacked: result.unpackedCount,
        fill: result.volumeUtilization, weight: result.usedWeight, edited: manual.edited, ...facts,
      } : null,
      // Plan 3D (un véhicule) : calcul + retouches, pour le rouvrir à l'identique.
      // (rien tant que le plan enregistré est en cours de réaffichage, pour ne pas le voir comme une modification)
      // guide = plan pas à pas du cariste (format compact), servi par le lien permanent /q/…
      // flotte : la flotte chargée, retouches comprises + le guide de chaque véhicule (guides = null tant qu'ils se calculent).
      plan: fleetDone && !restoring ? { fleet, guides: fleetGuideList }
        : done && vehicleMode === 'single' && !containerOverride && !restoring
          ? { base: rawResult, manual: manual.snapshot, guide: encodedGuideLink?.split('#')[1] ?? null } : null,
    });
  }, [rows, containerId, custom, vehicleMode, deliveryMode, excludedStops, result, rawResult, status, container, containerOverride, manual.edited, manual.snapshot, encodedGuideLink, fleetPlan, fleet, fleetEdited, fleetStatus, fleetGuideList, fleetVehicles, fleetTouched, pickedVehicle, baseContainer, onWorkspaceChange, floorLdm]);

  // Visite guidée : les points qui font l'effet « waouh », sans encombrer l'écran.
  const tourSteps = [
    { target: '[data-tour="example"]', title: tr('Commencez par un exemple'),
      body: tr('Un clic et un vrai chargement à plusieurs arrêts se remplit : références, poids, gerbage, ordre de livraison.'),
      action: workspace ? undefined : { label: tr('Charger l’exemple'), run: loadExample } },
    { target: '[data-tour="import"]', title: tr('Ou vos propres données'),
      body: tr('Collez depuis Excel ou importez l’export de votre ERP / WMS. Vos colonnes sont reconnues puis mémorisées.') },
    { target: '[data-tour="vehicle-mode"]', title: tr('Un camion… ou toute une flotte'),
      body: tr('En « Flotte automatique », l’outil choisit la combinaison de véhicules la moins chère pour tout faire partir.'),
      action: { label: tr('Essayer la flotte'), run: () => switchVehicleMode('fleet'), disabled: vehicleMode === 'fleet' } },
    { target: '[data-tour="optimize"]', title: tr('Lancez le calcul'),
      body: tr('Plan 3D colis par colis en quelques secondes, calculé dans votre navigateur.'),
      action: { label: vehicleMode === 'fleet' ? tr('Proposer la flotte') : tr('Optimiser'), run: optimize, disabled: !valid || (vehicleMode === 'fleet' && !fleetReady) } },
    { target: '[data-tour="fleet"]', title: tr('Votre flotte proposée'),
      body: tr('Véhicules retenus, remplissage et coût de chaque camion, comparés aux autres options.'),
      action: fleetPlan?.trucks?.[0] ? { label: tr('Voir le plan 3D'), run: () => viewTruck(fleetPlan.trucks[0]) } : undefined },
    { target: '[data-tour="plan"]', title: tr('Votre plan de chargement 3D'),
      body: tr('Tournez, zoomez, déchargez arrêt par arrêt. Mètres plancher et contrôles (poids, équilibre, accès) juste à côté.') },
    { target: '[data-tour="qr"]', title: tr('Direction le quai'),
      body: tr('Le cariste scanne ce QR code : le plan pas à pas s’ouvre sur son téléphone. Fini les plans papier.') },
  ];

  return (
    <div className={`${embedded ? '' : 'min-h-screen'} text-slate-900`} style={{ background: '#F8FAFC', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      {!embedded && (<>
      <nav data-sticky-top className="tool-nav border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2.5 sm:py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <button onClick={onBack} className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors font-jetbrains text-xs">
              <ArrowLeft size={14} />{' '}{tr('RETOUR')}</button>
            <div className="w-px h-5 bg-slate-200 hidden sm:block" />
            <div className="hidden sm:block">
              <div className="font-bricolage font-semibold text-sm leading-tight text-slate-900">{tr('Optimiseur de chargement 3D')}</div>
              <div className="font-jetbrains text-[10px] text-slate-500">{tr('ATELIER / CHARGEMENT')}</div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 font-jetbrains text-[10px] text-slate-500 tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#10B981' }} />{' '}{tr('CALCUL DANS LE NAVIGATEUR')}</div>
          </div>
        </div>
      </nav>

      {/* En-tête SEO */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-1 sm:pb-2">
        <h1 className="font-bricolage font-bold text-2xl md:text-3xl text-slate-900">{landing ? seo.h1 : tr('Optimiseur de chargement 3D')}</h1>
        <p className="text-slate-600 mt-1 text-sm sm:text-base">{landing ? seo.intro : tr('Optimisez le remplissage de vos camions et conteneurs en quelques secondes.')}</p>
        {ldmPage && <LdmHeadline floor={headerFloor} fmt1={fmt1} computed={!!(result || fleetPlan)} running={status === 'running' || fleetStatus === 'running'} onCompute={optimize} canCompute={valid} />}
        {ctrPage && <ContainerHeadline containerId={containerId} container={container} result={status === 'done' ? result : null}
          onPick={(id) => { setContainerId(id); setPickedVehicle(true); reset(); }} running={status === 'running'} onCompute={optimize} canCompute={valid} />}
      </div>
      </>)}

      <div className={`max-w-[1600px] mx-auto px-4 sm:px-6 py-4 ${status !== 'done' ? 'pb-24 xl:pb-4' : ''}`}>
        {!locked && (
          <div className="flex justify-end -mt-1 mb-2">
            <button onClick={() => setTourKey((k) => k + 1)} className="flex items-center gap-1.5 font-jetbrains text-[11px] text-slate-500 hover:text-slate-900">
              <Sparkles size={13} style={{ color: '#F59E0B' }} />{' '}{tr('Visite guidée')}</button>
          </div>
        )}
        {!embedded && <SignupNudge id="chargement" show={status === 'done' && !!result && (vehicleMode !== 'fleet' || truckChosen)} />}
        <GuidedTour id={workspace ? 'chargement-espace' : 'chargement'} enabled={!locked} restartKey={tourKey}
          onEvent={(n) => track(`load_optimizer_${n}`)} steps={tourSteps}
          labels={{
            introTitle: tr('Première fois ici ?'),
            introBody: tr('40 secondes pour voir l’outil charger un camion à votre place : exemple, flotte proposée, plan 3D et QR code pour le quai.'),
            start: tr('Suivre le guide'), later: tr('Me le rappeler dans 24 h'), never: tr('Ne plus afficher'),
            next: tr('Suivant'), finish: tr('Terminer'), of: tr('sur'), waiting: tr('Calcul en cours…'),
          }} />
        <div className="space-y-4 sm:space-y-5">

          {locked && (
            <div className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900 flex items-start gap-2">
              <Lock size={16} className="mt-0.5 shrink-0" /><span>{locked}</span>
            </div>
          )}
          {/* 1. Marchandises : pleine largeur (figées une fois le chargement envoyé au quai) */}
          <fieldset disabled={!!locked} className="min-w-0 disabled:opacity-70">
          <Section id="lo-goods" icon={Boxes} title={ctrPage ? tr('1 · QUE SOUHAITEZ-VOUS CHARGER ? (PALETTES OU CARTONS EN VRAC)') : tr('1 · QUE SOUHAITEZ-VOUS CHARGER ? (VOS PALETTES)')} open={goodsOpen} onToggle={setGoodsOpen}
            summary={[tr('{n} réf.', { n: activeRows.length }), tr('{u} unités', { u: totals.units.toLocaleString(numLocale()) }), `${Math.round(totals.weight).toLocaleString(numLocale())} ${wU()}`, destCount > 1 ? tr('{n} destinations', { n: destCount }) : null]}
            actions={(
                <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5">
                  {fromPallets && <FromPalletization onClick={workspace?.onPickPallets} />}
                  <button data-tour="import" onClick={() => setImportOpen(true)} className="col-span-2 flex items-center justify-center gap-1 font-jetbrains text-[11px] px-2.5 py-2 sm:py-1.5 rounded-md" style={{ background: BLUE, color: '#fff' }} title={tr('Fichier Excel / CSV (ERP, WMS) ou copier-coller')}><Upload size={11} />{' '}{tr('Importer / coller')}</button>
                  <button onClick={downloadTemplate} className="flex items-center justify-center gap-1 font-jetbrains text-[11px] px-2.5 py-2 sm:py-1.5 rounded-md" style={{ background: '#F1F5F9', color: '#475569' }}><Download size={11} />{' '}{tr('Modèle')}</button>
                  <button data-tour="example" onClick={loadExample} className="flex items-center justify-center font-jetbrains text-[11px] px-2.5 py-2 sm:py-1.5 rounded-md" style={{ background: BLUE_LIGHT, color: BLUE }}>{tr('Exemple')}</button>
                </div>
            )}>
            {!ctrPage && (
              <div className="px-4 pt-3 text-[11px] text-slate-500" data-testid="pallets-hint">
                {tr('Une ligne = une palette prête à partir et sa quantité : dimensions et poids palette comprise.')}{' '}
                {fromPallets && tr('Articles pas encore sur palettes : passez d’abord par la palettisation.')}
              </div>
            )}
            {importMsg && (
              <div className="mx-4 mt-3 text-[11px] font-jetbrains px-3 py-2 rounded-md" style={importMsg.type === 'error'
                ? { background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }
                : { background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' }}>
                {importMsg.text}
              </div>
            )}
            <ColisTable rows={rows} updateRow={updateRow} updateStacking={updateStacking} removeRow={removeRow} addRow={addRow} agencies={workspace?.agencies ?? refs?.agencies} allAgencies={refs?.agencies}
              variant={ctrPage ? 'mixed' : 'load'} onCopyRow={copyRow} />
          </Section>
          {importOpen && (
              <Suspense fallback={null}>
                <ImportWizard schema={COLIS_SCHEMA} store={importProfiles} onImport={onImported} onClose={() => setImportOpen(false)}
                  extraOptions={IMPORT_EXTRA_OPTIONS}
                  footerLinks={[{ label: tr('Format standard (CSV)'), onClick: downloadStandardCsv }, { label: tr('Modèle Excel'), onClick: downloadTemplate }]} />
              </Suspense>
            )}

          </fieldset>


          {/* 2. Véhicule + récapitulatif / action */}
          <fieldset disabled={!!locked} className="min-w-0 disabled:opacity-70">
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 sm:gap-5 items-start">
            <div className="xl:col-span-3">
              <Section id="lo-vehicles" icon={Truck} title={`2 · ${vehicleMode === 'fleet' ? tr('VÉHICULES DISPONIBLES') : tr('CHOISISSEZ VOTRE VÉHICULE OU CONTENANT')}`}
                summary={vehicleMode === 'fleet'
                  ? [tr('Flotte automatique'), tr('{n} véhicule(s) proposé(s)', { n: fleetVehicles.filter((v) => v.enabled).length })]
                  : [tText(container.label ?? ''), container.maxWeight ? `${tr('charge utile')} ${fmtWeight(container.maxWeight)}` : null]}
                actions={(
                  <div data-tour="vehicle-mode" className="flex items-center gap-0.5 p-0.5 rounded-md bg-white border border-slate-200">
                    {[['single', tr('Un véhicule')], ['fleet', tr('Flotte automatique')]].map(([m, l]) => (
                      <button key={m} onClick={() => switchVehicleMode(m)} className="px-2.5 py-1 rounded text-[11px] font-jetbrains"
                        style={vehicleMode === m ? { background: BLUE, color: '#fff', fontWeight: 600 } : { color: '#64748B' }}>{l}</button>
                    ))}
                  </div>
                )}>
                {vehicleMode === 'fleet' && <FleetVehicles vehicles={fleetVehicles} onChange={changeFleetVehicles} costSource={vehicleCosts?.label ?? null}
                  note={refs ? tr('Véhicules, dimensions et coûts proposés : Paramètres › Tables de référence. Les changements faits ici ne valent que pour ce chargement.') : null} />}
                {vehicleMode === 'single' && (<>
                <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-2">
                  {vehicleList.map((c) => (
                    <button key={c.id} onClick={() => { setContainerId(c.id); setPickedVehicle(true); reset(); }}
                      className="text-left px-3 py-2.5 rounded-lg font-jetbrains transition-all"
                      style={containerId === c.id ? { background: BLUE, color: '#fff' } : { background: '#F8FAFC', color: '#475569', border: '1px solid #E2E8F0' }}>
                      <div className="text-[11px] font-semibold leading-tight">{tText(c.label)}</div>
                      <div className="text-[10px] opacity-80 mt-1">{mToL(c.length / 1000).toFixed(imperial() ? 1 : 2)}×{mToL(c.width / 1000).toFixed(imperial() ? 1 : 2)}×{mToL(c.height / 1000).toFixed(imperial() ? 1 : 2)} {lU()}</div>
                      <div className="text-[9px] opacity-80">{formatKg(c.maxWeight)} {wU()}</div>
                    </button>
                  ))}
                  <button onClick={() => { setContainerId('custom'); reset(); }}
                    className="text-left px-3 py-2.5 rounded-lg font-jetbrains transition-all"
                    style={containerId === 'custom' ? { background: BLUE, color: '#fff' } : { background: '#F8FAFC', color: '#475569', border: '1px solid #E2E8F0' }}>
                    <div className="text-[11px] font-semibold leading-tight">{tr('Dimensions personnalisées')}</div>
                    <div className="text-[9px] opacity-80 mt-1">{tr('sur mesure ({du})', { wu: wU(), lu: lU(), du: dU(), vu: vU() })}</div>
                  </button>
                </div>
                {containerId === 'custom' && (
                  <div className="px-4 pb-4 grid grid-cols-2 md:grid-cols-5 gap-2">
                    <div className="col-span-2 md:col-span-1">
                      <label className="font-jetbrains text-[10px] text-slate-500 block mb-1">{tr('Nom')}</label>
                      <input value={custom.label} onChange={(e) => setCustom((c) => ({ ...c, label: e.target.value }))} className="w-full px-2 py-1.5 border border-slate-200 rounded-md outline-none font-jetbrains text-xs" />
                    </div>
                    {[['length', tr('Long. ({du})', { wu: wU(), lu: lU(), du: dU(), vu: vU() }), 'dim'], ['width', tr('Larg. ({du})', { wu: wU(), lu: lU(), du: dU(), vu: vU() }), 'dim'], ['height', tr('Haut. ({du})', { wu: wU(), lu: lU(), du: dU(), vu: vU() }), 'dim'], ['maxWeight', tr('Poids max ({wu})', { wu: wU(), lu: lU(), du: dU(), vu: vU() }), 'weight']].map(([k, lbl, kind]) => (
                      <div key={k}>
                        <label className="font-jetbrains text-[10px] text-slate-500 block mb-1">{lbl}</label>
                        {/* Saisie dans les unités de l'entreprise ; le contenant reste en cm / kg. */}
                        <NumCell kind={kind} width="w-full" value={custom[k]} onChange={(v) => { setCustom((c) => ({ ...c, [k]: v })); reset(); }} />
                      </div>
                    ))}
                  </div>
                )}
                </>)}
                <div className="border-t border-slate-100">
                  <button type="button" onClick={() => setBalanceOpen()} aria-expanded={balanceOpen} className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left font-jetbrains text-[11px] text-slate-600 hover:text-slate-900">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Scale size={12} className="shrink-0" />
                      <span className="truncate">{tr('Essieux et arrimage · {v1} · µ {v2} · {stfDaN} daN', { v1: axleProfile.kind === 'TWO_SUPPORTS'
                          ? tr('sellette ≤ {v1} {wu} · essieux ≤ {v2} {wu}', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: formatKg(axleProfile.frontMax), v2: formatKg(axleProfile.rearMax) })
                          : tr('centre de gravité ±5 %'), v2: Number(lashingParams.mu).toLocaleString(numLocale()), stfDaN: lashingParams.stfDaN })}</span>
                    </span>
                    <ChevronDown size={12} className={`shrink-0 transition-transform ${balanceOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {balanceOpen && (
                    <div className="px-4 pb-4 space-y-3">
                      {axleProfile.kind === 'TWO_SUPPORTS' ? (
                        <>
                          <div className="grid grid-cols-2 gap-2.5">
                            <BalanceField label={tr('Position sellette (depuis l\'avant)')} unit={lU()} step="0.1" value={Math.round(mToL(axleProfile.frontPos / 1000) * 100) / 100} onChange={(v) => setAxle('frontPos', Math.round((Number(v) / mToL(1)) * 1000))} />
                            <BalanceField label={tr('Position essieux (centre du groupe)')} unit={lU()} step="0.1" value={Math.round(mToL(axleProfile.rearPos / 1000) * 100) / 100} onChange={(v) => setAxle('rearPos', Math.round((Number(v) / mToL(1)) * 1000))} />
                            <BalanceField label={tr('Charge utile max sellette')} unit={wU()} value={Math.round(kgToW(axleProfile.frontMax))} onChange={(v) => setAxle('frontMax', Math.round(wToKg(Number(v))))} />
                            <BalanceField label={tr('Charge utile max essieux')} unit={wU()} value={Math.round(kgToW(axleProfile.rearMax))} onChange={(v) => setAxle('rearMax', Math.round(wToKg(Number(v))))} />
                          </div>
                          <div className="text-[10px] text-slate-400">{tr('Valeurs indicatives : reportez celles du plan de répartition de charge ou de la notice de votre véhicule.')}</div>
                        </>
                      ) : (
                        <div className="text-[10px] text-slate-500">{tr('Conteneur : contrôle du centre de gravité, tolérance de ±5 % de la longueur (CTU Code).')}</div>
                      )}
                      <div className="grid grid-cols-2 gap-2.5 items-end">
                        <label className="block min-w-0">
                          <span className="block font-jetbrains text-[10px] text-slate-500 mb-0.5">{tr('Plancher / frottement µ')}</span>
                          <select value={[0.3, 0.6].includes(Number(lashingParams.mu)) ? String(lashingParams.mu) : 'other'}
                            onChange={(e) => e.target.value !== 'other' && setLashing('mu', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-base sm:text-xs text-slate-700">
                            <option value="0.3">{tr('Bois / contreplaqué (0,30)')}</option>
                            <option value="0.6">{tr('Tapis antiglisse (0,60)')}</option>
                            <option value="other">{tr('Autre valeur…')}</option>
                          </select>
                        </label>
                        <BalanceField label={tr('Tension des sangles (STF)')} unit="daN" value={lashingParams.stfDaN} onChange={(v) => setLashing('stfDaN', Number(v))} />
                        {![0.3, 0.6].includes(Number(lashingParams.mu)) && (
                          <BalanceField label={tr('µ (autre)')} unit="" step="0.05" value={lashingParams.mu} onChange={(v) => setLashing('mu', Number(v))} />
                        )}
                      </div>
                      <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={lashingParams.forwardBlocked} onChange={(e) => setLashing('forwardBlocked', e.target.checked)} />{tr('Chargement bloqué vers l\'avant (contre la face avant)')}</label>
                      <button onClick={resetBalance} className="font-jetbrains text-[10px] text-slate-400 hover:text-slate-700 underline underline-offset-2">{tr('Revenir aux valeurs par défaut')}</button>
                    </div>
                  )}
                </div>
              </Section>

            </div>
            <div className="xl:col-span-2">
              <div className="rounded-xl border p-4 bg-white" style={{ borderColor: BLUE, background: BLUE_LIGHT }}>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('Unités')}</div><div className="font-bricolage font-bold text-xl" style={{ color: BLUE }}>{totals.units}</div></div>
                  <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('Volume march.')}</div><div className="font-bricolage font-bold text-xl text-slate-800">{formatM3(totals.volume)} {vU()}</div></div>
                  <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('Poids total')}</div><div className="font-bricolage font-bold text-xl text-slate-800">{formatKg(totals.weight)} {wU()}</div></div>
                  <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('Plancher occupé')}</div>
                    <div className="font-bricolage font-bold text-xl text-slate-800">{headerFloor.occupied != null ? fmt1(mToL(headerFloor.occupied)) : '—'}{headerFloor.length != null && <span className="text-sm font-semibold text-slate-500"> / {fmt1(mToL(headerFloor.length))} {lU()}</span>}</div>
                    <div className="font-jetbrains text-[10px] text-slate-500 mt-0.5">{headerFloor.ldm != null
                      ? (imperial() ? `${fmt1(ldmToU(headerFloor.ldm))} ${ldmUnit()}` : tr('{v1} mètres plancher', { v1: fmt1(headerFloor.ldm) }))
                      : tr('≤ {v1} MPL sans gerbage', { v1: fmt1(ldmToU(headerFloor.maxLdm)) }).replace(/MPL|LDM/, imperial() ? ldmUnit() : '$&')}</div>
                  </div>
                </div>
                {multiStop && (
                  <div className="mb-3 px-3 py-2.5 rounded-md bg-white border border-slate-200">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="font-jetbrains text-[11px] text-slate-700 flex items-center gap-1.5">
                        <MapPin size={12} style={{ color: BLUE }} />{' '}{tr('Tournée : {length} arrêts · arrêt 1 chargé côté portes', { length: stops.length })}</div>
                      <div className="flex items-center gap-0.5 p-0.5 rounded-md" style={{ background: '#F1F5F9' }}>
                        {DELIVERY_MODES.map((m) => (
                          <button key={m.value} onClick={() => changeDeliveryMode(m.value)} className="px-2 py-1 rounded text-[10px] font-jetbrains"
                            style={deliveryMode === m.value ? { background: '#fff', color: BLUE, fontWeight: 600 } : { color: '#64748B' }}>{tText(m.label)}</button>
                        ))}
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">{tText(DELIVERY_MODES.find((m) => m.value === deliveryMode)?.hint ?? '')}</div>
                    {excludedStops.length > 0 && (
                      <div className="text-[10px] mt-1" style={{ color: '#B45309' }}>{tr('Retiré(s) du camion : {v1}', { v1: excludedStops.map((s) => stopLabel(s, rows)).join(', ') })}</div>
                    )}
                  </div>
                )}
                {overweight && vehicleMode === 'single' && (
                  <div className="flex items-start gap-2 text-[11px] mb-3 px-3 py-2 rounded-md" style={{ background: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A' }}>
                    <AlertCircle size={13} className="mt-0.5 shrink-0" />{tr('Le poids total ({v1} {wu}) dépasse le poids utile du contenant ({v2} {wu}). Le moteur chargera ce qui est admissible.', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: formatKg(totals.weight), v2: formatKg(container.maxWeight) })}</div>
                )}
                <button data-tour="optimize" ref={ctaRef} onClick={optimize} disabled={!valid || status === 'running' || fleetStatus === 'running' || (vehicleMode === 'fleet' && !fleetReady)}
                  className="w-full flex items-center justify-center gap-2 py-3.5 sm:py-3 rounded-lg font-bricolage font-semibold text-white transition-all disabled:opacity-50"
                  style={{ background: BLUE }}>
                  {fleetStatus === 'running' ? <><Loader2 size={16} className="animate-spin" />{' '}{tr('Recherche de la meilleure flotte…')}</>
                    : status === 'running' ? <><Loader2 size={16} className="animate-spin" />{' '}{tr('Optimisation du chargement…')}</>
                      : vehicleMode === 'fleet' ? <>{tr('Proposer la flotte')}{' '}<ArrowRight size={16} /></> : <>{tr('Optimiser le chargement')}{' '}<ArrowRight size={16} /></>}
                </button>
                {vehicleMode === 'fleet' && !fleetReady && <div className="text-[11px] text-slate-500 mt-2 text-center">{tr('Cochez au moins un véhicule.')}</div>}
                {!valid && <div className="text-[11px] text-slate-500 mt-2 text-center">{tr('Complétez les références (dimensions et quantités valides) pour lancer le calcul.')}</div>}
              </div>

            </div>
          </div>
          </fieldset>

          {/* Flotte proposée + véhicule affiché : même conteneur, pour que la barre des véhicules reste collée en haut. */}
          <div>
          {severalTrucks && (
            <FleetStrip plan={fleet} viewing={viewingTruck} floors={fleetFloorsShown} top={stickyTop} visible={cardsPast}
              onView={(t) => viewTruck(t, { scroll: false })} onBack={() => fleetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
          )}
          <div className="space-y-4 sm:space-y-5">
          {/* Flotte proposée (mode Flotte automatique) */}
          {vehicleMode === 'fleet' && fleetStatus === 'done' && fleetPlan && (
            <div data-tour="fleet" ref={fleetRef} className="rounded-xl transition-shadow duration-700"
              style={{ scrollMarginTop: stickyTop + 12, ...(fleetFlash ? { boxShadow: '0 0 0 3px #F59E0B, 0 10px 30px -10px rgba(245,158,11,0.6)' } : {}) }}>
              <FleetResult plan={fleet} viewing={viewingTruck} onView={viewTruck} trucks={workspace?.trucks} locked={!!locked} truckPhase={workspace?.truckPhase ?? null}
                carrierQuote={workspace?.carrierQuote ?? null} cardsRef={fleetCardsRef} floors={fleetFloorsShown} />
            </div>
          )}

          {/* 3. Résultat : véhicule affiché (flotte), plan 3D + analyse */}
          <div ref={resultRef} style={{ scrollMarginTop: stickyTop + (severalTrucks ? 60 : 12) }}>
          {shownTruck && (
            <div className="mb-3 sm:mb-4">
              <VehicleBanner plan={fleet} truck={shownTruck} floor={fleetFloorsShown?.[shownTruck.index]} onView={(t) => viewTruck(t, { scroll: false })}
                showCost={!workspace?.carrierQuote || workspace.carrierQuote.perVehicle} />
            </div>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 sm:gap-5 items-start">
            {status === 'done' && result ? (
              <>
                <div className="xl:col-span-3">
                  <div data-tour="plan" className="rounded-xl border border-slate-200 overflow-hidden bg-white" style={{ scrollMarginTop: stickyTop + 60, ...(shownTruck ? { borderColor: truckColor(shownTruck.index).solid } : {}) }}>
                    <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-200 bg-slate-50 font-jetbrains text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 shrink-0"><Box size={13} />{' '}{tr('PLAN')}<span className="hidden sm:inline">{' '}{tr('DE CHARGEMENT')}</span></span>
                      {/* Téléphone : actions sous le titre, alignées à gauche ; écran large : à droite du titre. */}
                      <div className="w-full sm:w-auto flex flex-wrap items-center gap-1.5 sm:gap-2 sm:justify-end">
                        {!locked && <button onClick={() => (editMode ? setEditMode(false) : startEdit())}
                          className="flex items-center gap-1 font-jetbrains text-[10px] px-2 py-1 rounded-md"
                          style={editMode ? { background: '#F59E0B', color: '#0F172A', fontWeight: 600 } : { background: '#FEF3C7', color: '#92400E' }}
                          title={tr('Déplacer, pivoter ou retirer des colis à la main')}>
                          <Pencil size={11} />{' '}{editMode ? tr('Terminer') : manual.edited ? tr('Modifié · reprendre') : tr('Modifier')}</button>}
                        <button onClick={printSheet} className="flex items-center gap-1 font-jetbrains text-[10px] px-2 py-1 rounded-md" style={{ background: BLUE_LIGHT, color: BLUE }} title={tr('Imprimer ou enregistrer en PDF la fiche de chargement (ordre de chargement, arrêt par arrêt)')}><Printer size={11} />{' '}{tr('Fiche')}</button>
                        {multiStopResult && (
                          <div className="flex items-center gap-0.5 p-0.5 rounded-md" style={{ background: '#F1F5F9' }} title={tr('Couleur des colis — Réf. : par produit · Arrêt : par destination · Les 2 : remplissage = produit, contour = destination')}>
                            <button onClick={() => { setColorBy('ref'); setHighlight(null); }} className="px-2 py-1.5 sm:py-1 rounded text-[10px]" style={effColorBy === 'ref' ? { background: '#fff', color: BLUE, fontWeight: 600 } : { color: '#64748B' }}>{tr('Réf.')}</button>
                            <button onClick={() => { setColorBy('stop'); setHighlight(null); }} className="px-2 py-1.5 sm:py-1 rounded text-[10px]" style={effColorBy === 'stop' ? { background: '#fff', color: BLUE, fontWeight: 600 } : { color: '#64748B' }}>{tr('Arrêt')}</button>
                            <button onClick={() => { setColorBy('both'); setHighlight(null); }} className="px-2 py-1.5 sm:py-1 rounded text-[10px]" style={effColorBy === 'both' ? { background: '#fff', color: BLUE, fontWeight: 600 } : { color: '#64748B' }}>{tr('Les 2')}</button>
                          </div>
                        )}
                        <div className="flex items-center gap-0.5 p-0.5 rounded-md" style={{ background: '#F1F5F9' }}>
                          <button onClick={() => setView3d(true)} className="px-2 py-1.5 sm:py-1 rounded text-[10px]" style={view3d ? { background: '#fff', color: BLUE, fontWeight: 600 } : { color: '#64748B' }}>3D</button>
                          <button onClick={() => setView3d(false)} className="px-2 py-1.5 sm:py-1 rounded text-[10px]" style={!view3d ? { background: '#fff', color: BLUE, fontWeight: 600 } : { color: '#64748B' }}>{tr('Schéma')}</button>
                        </div>
                        <span className="hidden xl:inline text-[10px] text-slate-400">{result.computationTimeMs} ms</span>
                      </div>
                    </div>
                    <div className="p-2 sm:p-4 relative">
                      {editMode ? (
                        <ThreeErrorBoundary fallback={<Schematic2D container={container} placed={manual.placed} colorOf={colorOf} isDimmed={() => false} blockedIds={manual.issues.all} />}>
                          <Suspense fallback={<div className="flex items-center justify-center text-slate-400 font-jetbrains text-xs h-[280px] sm:h-[420px] lg:h-[460px]"><Loader2 size={18} className="animate-spin mr-2" />{' '}{tr('Chargement de la vue 3D…')}</div>}>
                            <LoadView3D container={container} placed={manual.placed} colorOf={colorOf} isDimmed={() => false} blockedIds={null} onHover={setHovered}
                              edit={{ selectedId: manual.selectedId, onSelect: manual.select, invalidIds: manual.issues.all, onDragEnd: manual.dropAt }} />
                          </Suspense>
                        </ThreeErrorBoundary>
                      ) : view3d ? (
                        <ThreeErrorBoundary fallback={<Schematic2D container={container} placed={visiblePlaced} colorOf={colorOf} isDimmed={isDimmed} blockedIds={blockedIds} />}>
                          <Suspense fallback={<div className="flex items-center justify-center text-slate-400 font-jetbrains text-xs h-[280px] sm:h-[420px] lg:h-[460px]"><Loader2 size={18} className="animate-spin mr-2" />{' '}{tr('Chargement de la vue 3D…')}</div>}>
                            <LoadView3D container={container} placed={visiblePlaced} colorOf={colorOf} isDimmed={isDimmed} blockedIds={blockedIds} onHover={setHovered} cog={loadedUpToWall === null && unloadedUpTo === 0 ? balance?.cog : null} />
                          </Suspense>
                        </ThreeErrorBoundary>
                      ) : (
                        <Schematic2D container={container} placed={visiblePlaced} colorOf={colorOf} isDimmed={isDimmed} blockedIds={blockedIds} />
                      )}
                      {(() => {
                        // Plancher de ce qui est affiché : suit le curseur de chargement et les arrêts déchargés.
                        const fm = floorMeters(editMode ? manual.placed : visiblePlaced, container);
                        return (
                          <div title={tr('Plancher occupé · mètres plancher (surface au sol ÷ 2,4 m)')}
                            className={`absolute ${!view3d && !editMode ? 'top-0.5 right-3 sm:top-1.5 sm:right-5' : 'top-3 left-3 sm:top-5 sm:left-5'} z-10 pointer-events-none inline-flex items-center gap-1.5 rounded-md bg-white/90 border border-slate-200 px-2 py-0.5 font-jetbrains text-[10px] text-slate-600 shadow-sm`}>
                            <Ruler size={11} className="text-slate-400" />
                            <span><b className="text-slate-800">{fmt1(mToL(fm.occupiedLength))}</b> / {fmt1(mToL(fm.containerLength))} {lU()}</span>
                            <span className="text-slate-300">·</span>
                            <span><b className="text-slate-800">{fmt1(ldmToU(fm.ldm))}</b> {imperial() ? ldmUnit() : tr('MPL')}</span>
                          </div>
                        );
                      })()}
                      {hovered && (
                        <div className="absolute bottom-3 left-3 bg-white/95 border border-slate-200 rounded-lg px-3 py-2 font-jetbrains text-[11px] shadow-sm pointer-events-none">
                          <div className="font-semibold text-slate-800">{hovered.reference}</div>
                          <div className="text-slate-500">{Math.round(cmToDim(hovered.originalLength / 10))} × {Math.round(cmToDim(hovered.originalWidth / 10))} × {Math.round(cmToDim(hovered.originalHeight / 10))} {dU()} · {formatKg(hovered.weight)} {wU()}</div>
                          {multiStopResult && <div className="text-slate-500">{stopLabel(hovered.stop ?? 1, rows)}</div>}
                          {blockedIds.has(hovered.id) && <div style={{ color: '#DC2626' }}>{tr('À déplacer pour livrer cet arrêt')}</div>}
                        </div>
                      )}
                    </div>
                    {editMode && <EditPanel edit={manual} rulesOf={rulesOf} onClose={() => setEditMode(false)} />}
                    {/* Légende */}
                    {!editMode && result.loadingMode === 'WALLS' && result.walls?.length > 1 && (
                      <div className="px-4 py-2.5 border-t border-slate-100 flex items-center gap-2 flex-wrap">
                        <span className="font-jetbrains text-[10px] text-slate-500">{tr('CHARGEMENT')}</span>
                        <input type="range" min={1} max={result.walls.length + 1} step={1}
                          value={loadedUpToWall === null ? result.walls.length + 1 : loadedUpToWall}
                          onChange={(e) => { const v = Number(e.target.value); setLoadedUpToWall(v > result.walls.length ? null : v); }}
                          className="flex-1 min-w-[140px] accent-blue-600" aria-label={tr('Progression du chargement par mur')} />
                        <span className="font-jetbrains text-[10px] text-slate-700 w-24 text-right">
                          {loadedUpToWall === null ? tr('{length} murs', { length: result.walls.length }) : tr('Mur {n} / {total}', { n: loadedUpToWall, total: result.walls.length })}
                        </span>
                      </div>
                    )}
                    {multiStopResult && (
                      <div className="px-4 py-2.5 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
                        <span className="font-jetbrains text-[10px] text-slate-500 mr-1">{tr('DÉCHARGEMENT')}</span>
                        <button onClick={() => setUnloadedUpTo(0)} className="px-2 py-1 rounded text-[10px] font-jetbrains"
                          style={unloadedUpTo === 0 ? { background: BLUE, color: '#fff' } : { background: '#F1F5F9', color: '#475569' }}>{tr('Complet')}</button>
                        {resultStops.slice(0, -1).map((s) => (
                          <button key={s.stop} onClick={() => setUnloadedUpTo(s.stop)} className="px-2 py-1 rounded text-[10px] font-jetbrains"
                            style={unloadedUpTo === s.stop ? { background: BLUE, color: '#fff' } : { background: '#F1F5F9', color: '#475569' }}>{tr('Après arrêt {stop}', { stop: s.stop })}</button>
                        ))}
                      </div>
                    )}
                    {(effColorBy === 'stop' || effColorBy === 'both') && (
                      <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        {effColorBy === 'both' && (
                          <span className="font-jetbrains text-[9px] tracking-wider text-slate-400 mr-1 w-full sm:w-auto">{tr('CONTOUR · ARRÊT')}</span>
                        )}
                        {resultStops.filter((s) => s.packedItems > 0).map((s) => {
                          const key = `stop:${s.stop}`;
                          const swatch = effColorBy === 'both'
                            ? { background: '#fff', border: `2px solid ${stopColor(s.stop).solid}` }
                            : { background: stopColor(s.stop).solid };
                          return (
                            <button key={key} onClick={() => setHighlight((h) => (h === key ? null : key))}
                              className="flex items-center gap-1.5 text-[11px] font-jetbrains"
                              style={{ opacity: (highlight && highlight !== key) || s.stop <= unloadedUpTo ? 0.4 : 1 }}>
                              <span className="w-3 h-3 rounded-sm" style={swatch} />
                              {stopLabel(s.stop, rows)} <span className="text-slate-400">· {s.packedItems}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {(effColorBy === 'ref' || effColorBy === 'both') && (
                      <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        {effColorBy === 'both' && (
                          <span className="font-jetbrains text-[9px] tracking-wider text-slate-400 mr-1 w-full sm:w-auto">{tr('REMPLISSAGE · RÉFÉRENCE')}</span>
                        )}
                        {rows.map((r, i) => {
                          const count = result.placedItems.filter((p) => p.definitionId === r.id).length;
                          if (count === 0) return null;
                          return (
                            <button key={r.id} onClick={() => setHighlight((h) => (h === r.id ? null : r.id))}
                              className="flex items-center gap-1.5 text-[11px] font-jetbrains"
                              style={{ opacity: highlight && highlight !== r.id ? 0.4 : 1 }}>
                              <span className="w-3 h-3 rounded-sm" style={{ background: refColor(i).solid }} />
                              {r.reference || tr('réf.')} <span className="text-slate-400">· {count}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
                <div className="xl:col-span-2 flex flex-col gap-4">
                  {/* Résultat express : l'essentiel du calcul et les actions */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="font-jetbrains text-[10px] tracking-wider text-slate-500 mb-3">{tr('RÉSULTAT')}</div>
                      <div className="grid grid-cols-3 gap-3 mb-3">
                        <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('Unités chargées')}</div><div className="font-bricolage font-bold text-xl" style={{ color: result.unpackedCount > 0 ? '#B91C1C' : BLUE }}>{result.packedItems} / {result.totalItems}</div></div>
                        <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('Remplissage')}</div><div className="font-bricolage font-bold text-xl text-slate-800">{formatPct(result.volumeUtilization)} %</div></div>
                        <div><div className="font-jetbrains text-[10px] text-slate-500">{tr('Poids')}</div><div className="font-bricolage font-bold text-xl text-slate-800">{formatKg(result.usedWeight)} {wU()}</div></div>
                      </div>
                      {(() => {
                        const fm = floorMeters(result.placedItems, container);
                        return (
                          <div className="mb-3 font-jetbrains text-[11px] text-slate-600 flex flex-wrap gap-x-3">
                            <span>{tr('Plancher occupé')} <b className="text-slate-800">{fmt1(mToL(fm.occupiedLength))} / {fmt1(mToL(fm.containerLength))} {lU()}</b></span>
                            <span>{fmt1(ldmToU(fm.ldm))} {imperial() ? ldmUnit() : tr('MPL')}</span>
                          </div>
                        );
                      })()}
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {analysisTabs.map((t) => (
                          <button key={t.id} onClick={() => openTab(t.id)} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-jetbrains text-[11px]"
                            style={{ background: BAL_BG[t.status], color: BAL_COLORS[t.status] }}>
                            {t.status === 'ok' ? <Check size={12} /> : <AlertCircle size={12} />}
                            {t.id === 'synth' ? tr('Accès') : t.label}{t.count ? ` · ${t.count}` : ''}
                          </button>
                        ))}
                      </div>
                      <button data-tour="qr" onClick={() => { setGuideOpen(true); track('load_optimizer_guide_qr'); }} disabled={!guideLink} title={tr('QR code cariste : plan pas à pas sur téléphone')}
                        className="w-full mb-2 flex items-center justify-center gap-2 py-2.5 rounded-lg font-jetbrains text-xs font-semibold disabled:opacity-50"
                        style={{ background: '#F59E0B', color: '#0F172A' }}>
                        <QrCodeIcon size={14} className="shrink-0" />{' '}{tr('QR code cariste')}</button>
                      {guideOpen && guideLink && <GuideQrModal url={guideLink} onClose={() => setGuideOpen(false)}
                        note={workspace?.shareUrl ? tr('Lien permanent : il affiche toujours la dernière version enregistrée du chargement.') : null} />}
                      <div className="grid grid-cols-3 gap-2">
                        <button onClick={exportSequence} title={tr('Séquence de chargement colis par colis, à réimporter dans votre WMS / ERP')} className="flex items-center justify-center gap-1.5 py-2 rounded-lg font-jetbrains text-xs" style={{ background: BLUE_LIGHT, color: BLUE }}>
                          <Download size={13} /> CSV
                        </button>
                        <button onClick={printSheet} className="flex items-center justify-center gap-1.5 py-2 rounded-lg font-jetbrains text-xs" style={{ background: BLUE_LIGHT, color: BLUE }}>
                          <Printer size={13} />{' '}{tr('Fiche PDF')}</button>
                        <button onClick={optimize} disabled={!!locked} className="flex items-center justify-center gap-1.5 py-2 rounded-lg font-jetbrains text-xs text-slate-600 border border-slate-200 bg-white hover:text-slate-900 disabled:opacity-40">
                          <RotateCcw size={13} />{' '}{tr('Relancer')}</button>
                      </div>
                    </div>
                  {/* Analyse : onglets (le premier onglet en alerte s'ouvre automatiquement) */}
                  <div ref={tabsRef} className="rounded-xl border border-slate-200 bg-white overflow-hidden scroll-mt-20">
                    <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50" role="tablist">
                      {analysisTabs.map((t) => (
                        <button key={t.id} role="tab" aria-selected={currentTab === t.id} onClick={() => setActiveTab(t.id)}
                          className="flex items-center gap-1.5 px-4 py-2.5 font-jetbrains text-[11px] whitespace-nowrap border-b-2 -mb-px"
                          style={currentTab === t.id ? { borderColor: BLUE, color: BLUE, background: '#fff', fontWeight: 600 } : { borderColor: 'transparent', color: '#64748B' }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: BAL_COLORS[t.status] }} />
                          {t.label}{t.count ? <span className="text-[10px] px-1.5 rounded-full" style={{ background: BAL_BG[t.status], color: BAL_COLORS[t.status] }}>{t.count}</span> : null}
                        </button>
                      ))}
                    </div>
                    <div className="p-3 sm:p-4 flex flex-col gap-4 bg-slate-50/50">
                      {currentTab === 'synth' && (
                        <>
                          <div className="grid grid-cols-2 gap-3">
                            <Kpi label={tr('Taux de remplissage')} value={`${formatPct(result.volumeUtilization)} %`} sub={tr('volume placé / contenant')} />
                            <Kpi label={tr('Unités chargées')} value={`${result.packedItems} / ${result.totalItems}`} sub={result.unpackedCount > 0 ? tr('{unpackedCount} non chargé(s)', { unpackedCount: result.unpackedCount }) : tr('tout rentre')} />
                          </div>

                          <div className="rounded-xl border border-slate-200 p-4 bg-white space-y-4">
                            <Bar label={tr('Poids utilisé')} value={result.usedWeight} max={result.maxWeight ?? result.usedWeight} unit={wU()} format={formatKg} />
                            <Bar label={tr('Volume utilisé')} value={m3ToV(mm3ToM3(result.usedVolume))} max={m3ToV(mm3ToM3(result.containerVolume))} unit={vU()} format={(v) => v.toLocaleString(numLocale(), { maximumFractionDigits: 1 })} />
                          </div>

                          <FloorMetersCard placed={result.placedItems} container={container} weightKg={result.usedWeight}
                            volumeM3={mm3ToM3(result.usedVolume)} factors={taxFactors} onFactorsChange={setTaxFactors} />

                          {result.loadingViolationIds.length === 0 ? (
                            <div className="rounded-xl border px-4 py-3 text-[11px] flex items-start gap-1.5" style={{ color: '#15803D', background: '#F0FDF4', borderColor: '#BBF7D0' }}>
                              <Check size={13} className="mt-0.5 shrink-0" />{tr('Chargement par murs, de la cabine vers les portes : chaque colis est accessible sans monter sur la marchandise.')}</div>
                          ) : (
                            <div className="rounded-xl border px-4 py-3 text-[11px] flex items-start gap-1.5" style={{ color: '#B91C1C', background: '#FEF2F2', borderColor: '#FECACA' }}>
                              <AlertCircle size={13} className="mt-0.5 shrink-0" />{tr('{length} colis devront être posés en passant par-dessus d\'autres colis.', { length: result.loadingViolationIds.length })}</div>
                          )}

                        </>
                      )}
                      {currentTab === 'charges' && (
                        <>
                          {balance && balance.cog && (
                            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                              <div className="px-4 py-2.5 border-b border-slate-100 font-jetbrains text-[10px] tracking-wider text-slate-500 flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5"><Scale size={12} />{' '}{tr('RÉPARTITION DES CHARGES')}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ color: BAL_COLORS[balance.status], background: BAL_BG[balance.status] }}>{tr(BAL_LABEL[balance.status])}</span>
                              </div>
                              <div className="px-4 py-3 space-y-3">
                                <div className="text-[11px] text-slate-600">{tr('Centre de gravité :')}{' '}<strong className="text-slate-900">{fmtM(balance.cog.x)} {lU()}</strong>{' '}{tr('de la face avant  · {v1}  · {v2} {lu} de haut', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: Math.abs(balance.lateralPct) < 0.005 ? tr('centré en largeur') : tr('{v1} {du} à {v2} de l\'axe', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: Math.round(cmToDim(Math.abs(balance.cog.y - container.width / 2) / 10)), v2: balance.cog.y > container.width / 2 ? tr('droite') : tr('gauche') }), v2: fmtM(balance.cog.z) })}</div>
                                {balance.supports ? (
                                  <>
                                    <LoadBar label={tText(axleProfile.frontLabel)} value={balance.supports.front} max={axleProfile.frontMax} />
                                    <LoadBar label={tText(axleProfile.rearLabel)} value={balance.supports.rear} max={axleProfile.rearMax} />
                                    <div className="text-[10px] text-slate-500">
                                      {balance.supports.zone
                                        ? <>{tr('Zone conseillée du centre de gravité pour {v1} {wu} :', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: formatKg(balance.weight) })}{' '}<strong>{fmtM(Math.max(0, balance.supports.zone.from))} – {fmtM(Math.min(container.length, balance.supports.zone.to))} {lU()}</strong>{' '}{tr('de la face avant.')}</>
                                        : tr('Charge trop lourde pour respecter les deux appuis, quelle que soit la position.')}
                                      {balance.supports.status === 'over' && (balance.supports.frontPct > 1
                                        ? tr(' Trop de poids vers l’avant : reculez les colis lourds vers le milieu de la remorque.')
                                        : tr(' Trop de poids vers l’arrière : avancez les colis lourds vers le milieu de la remorque.'))}
                                    </div>
                                  </>
                                ) : (
                                  <div className="text-[11px]" style={{ color: BAL_COLORS[balance.status] }}>{tr('Excentricité longitudinale : {v1}{v2} % (tolérance ±5 %).', { v1: balance.longitudinalPct >= 0 ? '+' : '', v2: formatPct(balance.longitudinalPct) })}</div>
                                )}
                                {Math.abs(balance.lateralPct) > 0.05 && (
                                  <div className="text-[10px]" style={{ color: BAL_COLORS.warn }}>{tr('Charge décentrée en largeur : équilibrez les colis lourds entre les deux côtés.')}</div>
                                )}
                                {balance.afterStops.length > 0 && (
                                  <div className="pt-2 border-t border-slate-100">
                                    <div className="font-jetbrains text-[10px] text-slate-500 mb-1">{tr('PENDANT LA TOURNÉE')}</div>
                                    <div className="space-y-0.5">
                                      {balance.afterStops.map((a) => (
                                        <div key={a.stop} className="flex items-center justify-between gap-2 font-jetbrains text-[10px] text-slate-600">
                                          <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: BAL_COLORS[a.status] }} />{tr('Après l\'arrêt {stop}', { stop: a.stop })}</span>
                                          <span style={{ color: BAL_COLORS[a.status] }}>
                                            {a.supports ? `${formatKg(Math.max(0, a.supports.front))} / ${formatKg(Math.max(0, a.supports.rear))} ${wU()}` : `${a.longitudinalPct >= 0 ? '+' : ''}${formatPct(a.longitudinalPct)} %`} · {tr(BAL_LABEL[a.status])}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {shiftMm > 0 ? (
                                  <div className="rounded-lg px-3 py-2.5 text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2" style={{ background: BLUE_LIGHT, color: BLUE }}>
                                    <span>
                                      <Check size={12} className="inline -mt-0.5 mr-1" />{tr('Chargement décalé de')}{' '}<strong>{fmtM(shiftMm)} {lU()}</strong>{' '}{tr('vers l\'arrière. Laissez cet espace libre contre la face avant et posez une')}{' '}<strong>{tr('barre de calage')}</strong>.
                                    </span>
                                    <button onClick={() => setShiftMm(0)} className="shrink-0 flex items-center gap-1 font-jetbrains text-[10px] text-slate-500 hover:text-slate-800"><Undo2 size={11} />{' '}{tr('Annuler')}</button>
                                  </div>
                                ) : shiftSuggestion && (
                                  <div className="rounded-lg px-3 py-2.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2" style={{ borderColor: '#FDE68A', background: '#FFFBEB' }}>
                                    <span className="text-[11px] text-slate-700">{tr('Correction possible sans toucher au plan :')}{shiftSuggestion.after.supports
                                        ? <>{tr('{v1} à', { v1: tText(axleProfile.frontLabel).toLowerCase() })}{' '}<strong style={{ color: BAL_COLORS[shiftSuggestion.after.status] }}>{Math.round(shiftSuggestion.after.supports.frontPct * 100)} %</strong></>
                                        : <>{tr('excentricité à')}{' '}<strong style={{ color: BAL_COLORS[shiftSuggestion.after.status] }}>{shiftSuggestion.after.longitudinalPct >= 0 ? '+' : ''}{formatPct(shiftSuggestion.after.longitudinalPct)} %</strong></>}
                                      {shiftSuggestion.partial ? tr(' (amélioration partielle, faute de place côté portes).') : '.'}
                                    </span>
                                    <button onClick={() => { setShiftMm(shiftSuggestion.shift); track('load_optimizer_shift_applied'); }}
                                      className="shrink-0 px-3 py-2 rounded-md font-jetbrains text-[10px] font-semibold text-white" style={{ background: BLUE }}>{tr('Décaler de {v1} {lu} vers l\'arrière', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: fmtM(shiftSuggestion.shift) })}</button>
                                  </div>
                                )}
                                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600">{tr('Arrimage :')}{' '}<strong className="text-slate-900">{tr('{total} sangle{v1}', { total: balance.lashing.total, v1: balance.lashing.total > 1 ? 's' : '' })}</strong>{' '}{tr('par-dessus ({length} mur{v1}, STF {stfDaN} daN, µ {v2}) {v3}', { length: balance.lashing.walls.length, v1: balance.lashing.walls.length > 1 ? 's' : '', stfDaN: lashingParams.stfDaN, v2: Number(lashingParams.mu).toLocaleString(numLocale()), v3: balance.lashing.perStrapKg === null ? tr(' : le frottement suffit, 1 sangle par mur minimum.') : tr(', soit {v1} {wu} retenus par sangle.', { wu: wU(), lu: lU(), du: dU(), vu: vU(),  v1: formatKg(Math.floor(balance.lashing.perStrapKg)) }) })}<span className="text-slate-400">{' '}{tr('Détail par mur sur la fiche.')}</span>
                                </div>
                                <div className="text-[9px] text-slate-400 leading-snug">{tr('Estimation indicative (bras de levier, arrimage par friction EN 12195-1, CTU Code). Ne remplace pas le plan d\'arrimage ni les données du constructeur.')}</div>
                              </div>
                            </div>
                          )}

                        </>
                      )}
                      {currentTab === 'tour' && (
                        <>
                          {multiStopResult && (
                            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                              <div className="px-4 py-2.5 border-b border-slate-100 font-jetbrains text-[10px] tracking-wider text-slate-500 flex items-center gap-1.5">
                                <MapPin size={12} />{' '}{tr('TOURNÉE · {v1}', { v1: result.deliveryMode === 'SOFT' ? tr('MODE SOUPLE') : tr('MODE STRICT') })}</div>
                              <div className="divide-y divide-slate-50">
                                {resultStops.map((s) => (
                                  <div key={s.stop} className="px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-[11px] font-jetbrains">
                                    <span className="flex items-center gap-1.5 text-slate-800 min-w-0">
                                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: stopColor(s.stop).solid }} />{stopLabel(s.stop, rows)}
                                    </span>
                                    <span className="text-slate-500 pl-4 sm:pl-0 whitespace-nowrap">
                                      <span style={{ color: s.unpackedItems > 0 ? '#B91C1C' : undefined }}>{s.packedItems}/{s.totalItems}</span> · {formatKg(s.packedWeight)} {wU()} · {formatM3(s.packedVolume)} {vU()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {result.blockedItemIds.length > 0 ? (
                                <div className="px-4 py-2.5 border-t border-slate-100 text-[11px] flex items-start gap-1.5" style={{ color: '#B91C1C', background: '#FEF2F2' }}>
                                  <AlertCircle size={13} className="mt-0.5 shrink-0" />{tr('{length} colis devront être déplacés pour accéder à leur arrêt (bordure rouge sur le plan).', { length: result.blockedItemIds.length })}</div>
                              ) : (
                                <div className="px-4 py-2.5 border-t border-slate-100 text-[11px] flex items-center gap-1.5" style={{ color: '#15803D', background: '#F0FDF4' }}>
                                  <Check size={13} />{' '}{tr('Chaque arrêt est accessible sans déplacer de colis.')}</div>
                              )}
                            </div>
                          )}

                        </>
                      )}
                      {currentTab === 'reliquats' && (
                        <>
                          {result.unpackedCount > 0 && multiStopResult && (
                            <div className="rounded-xl border p-4 bg-white space-y-3" style={{ borderColor: '#FECACA' }}>
                              <div className="font-jetbrains text-[10px] tracking-wider flex items-center gap-1.5" style={{ color: '#B91C1C' }}>
                                <AlertCircle size={12} />{' '}{tr('TOUT NE RENTRE PAS — QUE FAIRE ?')}</div>
                              {resultStops.filter((s) => s.unpackedItems > 0).map((s) => {
                                const refs = Object.entries(result.unpackedItems.filter((u) => u.stop === s.stop)
                                  .reduce((acc, u) => { acc[u.reference] = (acc[u.reference] || 0) + 1; return acc; }, {}));
                                const deferred = deferredExcess.includes(s.stop);
                                return (
                                  <div key={s.stop} className="rounded-lg border border-slate-200 p-3">
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                      <span className="font-jetbrains text-xs font-medium text-slate-800 flex items-center gap-1.5">
                                        <span className="w-2.5 h-2.5 rounded-sm" style={{ background: stopColor(s.stop).solid }} />{stopLabel(s.stop, rows)}
                                      </span>
                                      <span className="font-jetbrains text-[11px]" style={{ color: '#B91C1C' }}>{tr('{unpackedItems} colis en excès sur {totalItems}', { unpackedItems: s.unpackedItems, totalItems: s.totalItems })}</span>
                                    </div>
                                    <div className="font-jetbrains text-[11px] text-slate-500 mt-1">{refs.map(([ref, q]) => `${ref} ×${q}`).join(' · ')}</div>
                                    {deferred ? (
                                      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-jetbrains" style={{ color: '#15803D' }}>
                                        <span className="flex items-center gap-1"><Check size={12} />{' '}{tr('Excédent reporté, le reste de l\'arrêt est chargé.')}</span>
                                        <button onClick={() => undoDefer(s.stop)} className="text-slate-400 hover:text-slate-700 flex items-center gap-1"><Undo2 size={11} />{' '}{tr('Annuler')}</button>
                                      </div>
                                    ) : (
                                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                        <button onClick={() => deferExcess(s.stop)} className="px-2.5 py-2 rounded-md text-[11px] font-jetbrains text-left" style={{ background: BLUE_LIGHT, color: BLUE }}>{tr('Reporter seulement les {unpackedItems} colis en excès', { unpackedItems: s.unpackedItems })}</button>
                                        <button onClick={() => excludeStop(s.stop)} className="px-2.5 py-2 rounded-md text-[11px] font-jetbrains text-left" style={{ background: '#FEF2F2', color: '#B91C1C' }}>{tr('Retirer tout l\'arrêt ({totalItems} colis) et recalculer', { totalItems: s.totalItems })}</button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                              {result.deliveryMode === 'STRICT' && (
                                <button onClick={trySoft} className="w-full text-[11px] font-jetbrains text-slate-500 hover:text-slate-800 underline underline-offset-2">{tr('Ou essayer le mode souple (charge plus, avec des colis à déplacer en livraison)')}</button>
                              )}
                            </div>
                          )}

                          {leftovers.length > 0 && (
                            <div className="rounded-xl border p-4 bg-white" style={{ borderColor: '#FDE68A' }}>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <div className="font-jetbrains text-[10px] tracking-wider" style={{ color: '#B45309' }}>{tr('À REPORTER SUR UN AUTRE VÉHICULE')}</div>
                                <button onClick={exportLeftovers} className="flex items-center gap-1 font-jetbrains text-[10px] px-2 py-1 rounded-md" style={{ background: '#FFFBEB', color: '#B45309' }}>
                                  <Download size={11} />{' '}{tr('Excel')}</button>
                              </div>
                              <div className="space-y-1">
                                {leftovers.map((l, i) => (
                                  <div key={i} className="flex items-center gap-2 text-[11px] font-jetbrains text-slate-600">
                                    <span className="text-slate-800">{stopLabel(l.stop, rows)}</span>
                                    <span>{l.reference} ×{l.quantity}</span>
                                    <span className="text-slate-400">· {tText(l.reason)}</span>
                                  </div>
                                ))}
                              </div>
                              {excludedStops.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {excludedStops.map((s) => (
                                    <button key={s} onClick={() => restoreStop(s)} className="flex items-center gap-1 font-jetbrains text-[10px] px-2 py-1 rounded-md" style={{ background: '#F1F5F9', color: '#475569' }}>
                                      <Undo2 size={11} />{' '}{tr('Réintégrer l\'arrêt {s}', { s: s })}</button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {result.unpackedCount > 0 && !multiStopResult && (
                            <div className="rounded-xl border p-4 bg-white" style={{ borderColor: '#FECACA' }}>
                              <div className="font-jetbrains text-[10px] tracking-wider mb-2 flex items-center gap-1.5" style={{ color: '#B91C1C' }}>
                                <AlertCircle size={12} />{' '}{tr('MARCHANDISES NON CHARGÉES')}</div>
                              <div className="space-y-1">
                                {Object.entries(result.unpackedItems.reduce((acc, u) => { acc[u.reference] = (acc[u.reference] || 0) + 1; return acc; }, {})).map(([ref, qty]) => (
                                  <div key={ref} className="flex items-center gap-2 text-xs font-jetbrains text-slate-600">
                                    <span className="font-medium text-slate-800">{ref}</span>
                                    <span className="text-slate-500">{qty} u.</span>
                                    <span className="text-slate-300">·</span>
                                    <span style={{ color: '#B91C1C' }}>{tr('Aucun emplacement compatible trouvé.')}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        </>
                      )}
                    </div>
                  </div>

                </div>
              </>
            ) : (
              // Flotte : hauteur gardée pendant le calcul d'un véhicule, pour que la page ne saute pas.
              <div className={`rounded-xl border border-slate-200 bg-white p-8 flex-col items-center justify-center text-center xl:col-span-5 ${shownTruck ? 'min-h-[28rem]' : ''} ${status === 'running' ? 'flex' : 'hidden'}`}>
                {status === 'running' ? (
                  <><Loader2 size={28} className="animate-spin text-slate-400 mb-3" /><div className="font-jetbrains text-sm text-slate-500">{tr('Optimisation du chargement…')}</div></>
                ) : (
                  <><div className="w-12 h-12 rounded-full flex items-center justify-center mb-3" style={{ background: BLUE_LIGHT }}><Truck size={22} style={{ color: BLUE }} /></div>
                    <div className="font-bricolage text-lg text-slate-800 mb-1">{tr('Votre plan de chargement')}</div>
                    <div className="text-sm text-slate-500 max-w-xs">{tr('Renseignez vos marchandises, choisissez un contenant, puis lancez l\'optimisation.')}</div></>
                )}
              </div>
            )}
          </div>
          </div>
          </div>
          </div>
        </div>
      </div>

      {/* Mobile / tablette : action principale toujours accessible tant que le plan n'est pas calculé */}
      {status !== 'done' && !ctaVisible && rows.length > 0 && (
        <div ref={ctaBar} className="xl:hidden fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-sm px-4 py-3 print:hidden"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          <div className="max-w-xl mx-auto flex items-center gap-3">
            <div className="font-jetbrains text-[10px] text-slate-500 leading-tight shrink-0">
              <div><span className="text-slate-900 font-medium">{totals.units}</span>{' '}{tr('unités')}</div>
              <div>{formatM3(totals.volume)} {vU()} · {formatKg(totals.weight)} {wU()}</div>
            </div>
            <button onClick={optimize} disabled={!valid || status === 'running'}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-bricolage font-semibold text-white disabled:opacity-50"
              style={{ background: BLUE }}>
              {status === 'running' || fleetStatus === 'running' ? <><Loader2 size={16} className="animate-spin" />{' '}{tr('Calcul…')}</> : <>{vehicleMode === 'fleet' ? tr('Proposer la flotte') : tr('Optimiser')} <ArrowRight size={16} /></>}
            </button>
          </div>
        </div>
      )}

      {/* Contenu SEO, replié par défaut */}
      {!embedded && <SeoFold>
        {landing && (seo.sections ?? []).map((x) => (
          <section key={x.h}>
            <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-2">{x.h}</h2>
            <p className="text-slate-600 leading-relaxed">{x.p}</p>
          </section>
        ))}
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">{tr('Guide complet :')}{' '}<a href="/ressources/plan-de-chargement-camion" className="font-medium underline underline-offset-2" style={{ color: BLUE }}>{tr('comment faire un plan de chargement de camion ou de conteneur')}</a>{' '}{tr('(dimensions utiles, palettes, tournées multi-arrêts) et')}{' '}<a href="/ressources/arrimage-des-charges" className="font-medium underline underline-offset-2" style={{ color: BLUE }}>{tr('combien de sangles poser pour l\'arrimage')}</a>.
        </p>
        <section>
          <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-2">{tr('Comment fonctionne l\'optimiseur de chargement ?')}</h2>
          <p className="text-slate-600 leading-relaxed">{tr('Vous saisissez vos marchandises (dimensions, poids, quantité, rotation et empilabilité), vous choisissez un camion ou un conteneur, puis l\'outil calcule un plan de chargement en 3D. Un moteur de')}{' '}<em>{tr('bin packing')}</em>{' '}{tr('place les unités une à une en respectant les parois du contenant, le poids maximal, les orientations autorisées, l\'empilabilité et la stabilité de chaque colis. Le calcul s\'exécute dans votre navigateur, en quelques instants.')}</p>
        </section>
        <section>
          <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-2">{tr('Pourquoi optimiser le chargement d\'un camion ou conteneur ?')}</h2>
          <p className="text-slate-600 leading-relaxed">{tr('Mieux remplir un véhicule, c\'est moins de trajets, un meilleur taux de remplissage et des coûts de transport réduits. C\'est aussi moins d\'émissions de CO₂ par unité transportée et un gain de productivité à la préparation : un plan clair évite les reprises et les palettes mal réparties.')}</p>
        </section>
        <section>
          <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-2">{tr('Quels types de chargements sont pris en charge ?')}</h2>
          <p className="text-slate-600 leading-relaxed">{tr('Cartons, colis et palettes de forme rectangulaire, dans une semi-remorque ou des conteneurs maritimes 20\', 40\' et 40\' High Cube, ou un contenant aux dimensions personnalisées.')}</p>
        </section>
        <section>
          <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-3">{tr('Questions fréquentes')}</h2>
          <div className="space-y-3">
            {(landing ? seo.faq : faqOf(lang)).map((f) => (
              <details key={f.q} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                <summary className="font-jetbrains text-sm text-slate-800 cursor-pointer">{f.q}</summary>
                <p className="text-slate-600 text-sm mt-2 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA vers les autres outils */}
        <section className="rounded-xl border border-slate-200 p-6 text-center" style={{ background: BLUE_LIGHT, borderColor: '#BFDBFE' }}>
          <h2 className="font-bricolage font-bold text-lg text-slate-900 mb-1">{tr('Vous souhaitez aller plus loin dans l\'optimisation de vos flux logistiques ?')}</h2>
          <p className="text-slate-600 text-sm mb-4 max-w-xl mx-auto">{tr('Atelier Logistique vous propose également des outils pour analyser vos stocks, vos approvisionnements et votre performance Supply Chain.')}</p>
          <a href={lang === 'en' ? homeHref('en') : '/outils'} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-jetbrains text-sm font-medium text-white" style={{ background: BLUE }}>{tr('Découvrir les autres outils')}{' '}<ArrowRight size={15} />
          </a>
        </section>
      </SeoFold>}

      {result && status === 'done' && (
        createPortal(
          <div className="lo-print-root">
            <PrintSheet container={container} result={planResult} shiftMm={shiftMm} rows={rows} colorIndex={colorIndex} multiStopResult={multiStopResult} leftovers={leftovers} balance={balance} guideLink={guideLink} />
          </div>,
          document.body,
        )
      )}
    </div>
  );
}
