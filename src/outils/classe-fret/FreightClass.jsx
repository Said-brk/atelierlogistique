// Calculateur de classe de fret NMFC (densité, 13 tranches) et de pieds linéaires de remorque (LTL US).
// Saisie dans les unités choisies (in / lb ou cm / kg, bascule de la barre d'outil) ; calcul en in / lb.
import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, AlertTriangle, Info, Truck, Scale, Box, Ruler, Gauge } from 'lucide-react';
import SeoFold from '../../shared/ui/SeoFold';
import useLocalDraft from '../../shared/draft/useLocalDraft';
import { t, numLocale, getCurrentLang } from '../../shared/i18n/core';
import { imperial } from '../../shared/units/units';
import { toolHref } from '../../shared/i18n/paths';
import { toolSeo, FREIGHT_FAQ } from '../../seo/pages';
import { toolSeoEn, FREIGHT_FAQ_EN } from '../../seo/pages-en';
import { analyzeShipment, DENSITY_SCALE, CUBIC_RULE, LINEAR_FOOT_RULE_FT, TRAILER_53 } from './engine';

const BLUE = '#2563EB';
const IN_PER_CM = 1 / 2.54;
const LB_PER_KG = 2.20462262;
let seq = 0;
const rid = () => `fc${Date.now().toString(36)}${(seq++).toString(36)}`;

const n = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString(numLocale(), { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
const num = (s) => { const v = Number(String(s ?? '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };

/** Exemple : 4 palettes GMA, 2 caisses non gerbables (valeurs dans le système d'unités affiché). */
function exampleRows(us) {
  const r = (label, qty, l, w, h, wt, stackable) => ({ id: rid(), label, qty: String(qty), l: String(l), w: String(w), h: String(h), wt: String(wt), stackable });
  return us
    ? [r(t('Palettes GMA'), 4, 48, 40, 52, 650, true), r(t('Caisse bois'), 2, 60, 40, 45, 380, false)]
    : [r(t('Palettes GMA'), 4, 122, 102, 132, 295, true), r(t('Caisse bois'), 2, 152, 102, 114, 172, false)];
}
const emptyRow = () => ({ id: rid(), label: '', qty: '1', l: '', w: '', h: '', wt: '', stackable: false });

function Stat({ icon: Icon, label, value, unit, sub, strong }) {
  return (
    <div className={`rounded-xl border p-4 ${strong ? 'border-blue-200 bg-blue-50' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-center gap-1.5 font-jetbrains text-[11px] uppercase tracking-wide text-slate-500"><Icon size={13} />{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className={`font-bricolage font-bold ${strong ? 'text-4xl' : 'text-2xl'}`} style={{ color: strong ? BLUE : '#0F172A' }}>{value}</span>
        {unit && <span className="font-jetbrains text-xs text-slate-500">{unit}</span>}
      </div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  );
}

export default function FreightClass({ onBack }) {
  const us = imperial();
  const en = getCurrentLang() === 'en';
  const draft = useLocalDraft(`al.draft.classe-fret.${us ? 'us' : 'metric'}`);
  const init = draft?.initial ?? {};
  const [rows, setRows] = useState(() => (Array.isArray(init.rows) && init.rows.length ? init.rows : exampleRows(us)));
  const [trailerW, setTrailerW] = useState(init.trailerW ?? String(us ? TRAILER_53.width : Math.round(TRAILER_53.width * 2.54)));
  const [fullHeight, setFullHeight] = useState(!!init.fullHeight);
  const [allowTurn, setAllowTurn] = useState(!!init.allowTurn);
  useEffect(() => { draft?.onChange({ initial: { rows, trailerW, fullHeight, allowTurn } }); }, [rows, trailerW, fullHeight, allowTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const seo = en ? toolSeoEn('classe-fret') : toolSeo('classe-fret');
    if (!seo) return undefined;
    const prev = document.title; document.title = seo.title;
    return () => { document.title = prev; };
  }, [en]);

  const dimU = us ? 'in' : 'cm';
  const wU = us ? 'lb' : 'kg';
  const toIn = (v) => (us ? v : v * IN_PER_CM);
  const toLb = (v) => (us ? v : v * LB_PER_KG);

  const res = useMemo(() => analyzeShipment(rows.map((r) => ({
    qty: Math.round(num(r.qty)), length: toIn(num(r.l)), width: toIn(num(r.w)), height: toIn(num(r.h)), weight: toLb(num(r.wt)), stackable: !!r.stackable,
  })), { width: toIn(num(trailerW)) || TRAILER_53.width, nonStackFullHeight: fullHeight, allowTurn }), [rows, trailerW, fullHeight, allowTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lignes valides ↔ résultats (même ordre que le filtre du moteur).
  const lineOf = useMemo(() => {
    const m = new Map(); let i = 0;
    for (const r of rows) {
      const ok = Math.round(num(r.qty)) > 0 && num(r.l) > 0 && num(r.w) > 0 && num(r.h) > 0 && num(r.wt) >= 0;
      if (ok) m.set(r.id, res.lines[i++]);
    }
    return m;
  }, [rows, res]);

  const set = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const has = res.units > 0;
  const weightShown = us ? res.weight : res.weight / LB_PER_KG;
  const cubeShown = us ? res.cube : res.cube / 35.3146667;
  const inputCls = 'w-full px-2 py-1.5 bg-white border border-slate-200 rounded-md font-jetbrains text-base sm:text-xs text-center outline-none focus:border-slate-400';

  const alerts = [];
  if (has && res.cubicCapacity) alerts.push({ k: 'cube', warn: true, text: t('Capacité cubique : {c} ft³ pour {d} lb/ft³. La plupart des transporteurs LTL appliquent leur règle « {r} ft³ et moins de {p} lb/ft³ » : prix au volume ou poids minimum. Demandez une cotation volume.', { c: n(res.cube), d: n(res.density, 1), r: CUBIC_RULE.cube, p: CUBIC_RULE.density }) });
  if (has && res.linearFootRule) alerts.push({ k: 'lf', warn: res.linearFeet >= 12, text: t('{f} pieds linéaires : au-delà de {r} à 20 ft selon le transporteur, une règle du pied linéaire peut remplacer le prix à la classe (poids minimum par pied).', { f: n(res.linearFeet, 1), r: LINEAR_FOOT_RULE_FT }) });
  if (has && res.volumeQuote) alerts.push({ k: 'vol', warn: false, text: t('6 unités, 5 000 lb ou 12 pieds linéaires et plus : une cotation « volume LTL » ou un camion partiel est souvent moins cher que le tarif à la classe.') });
  if (has && res.trailers > 1) alerts.push({ k: 'ftl', warn: true, text: t('L’envoi dépasse une semi de 53 ft : {n} remorques complètes (FTL).', { n: res.trailers }) });
  if (has && res.overWidth) alerts.push({ k: 'w', warn: true, text: t('Une unité dépasse la largeur intérieure de la remorque : vérifiez les dimensions.') });

  return (
    <div className="min-h-screen text-slate-900" style={{ background: '#F8FAFC', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <nav className="tool-nav border-b border-slate-200 bg-white px-4 py-3 print:hidden"><button onClick={onBack} className="font-jetbrains text-xs text-slate-500">{t('RETOUR')}</button></nav>
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-2">
        <h1 className="font-bricolage font-bold text-2xl md:text-3xl text-slate-900">{t('Classe de fret (NMFC) et pieds linéaires')}</h1>
        <p className="text-slate-600 mt-1 text-sm sm:text-base">{t('Densité, classe de fret et longueur de remorque de votre envoi LTL, selon l’échelle NMFC à 13 tranches en vigueur depuis juillet 2025.')}</p>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
              <span className="font-jetbrains text-xs tracking-wide text-slate-600">{t('1 · UNITÉS DE MANUTENTION')}</span>
              <button onClick={() => setRows(exampleRows(us))} className="font-jetbrains text-[11px] px-2.5 py-1.5 rounded-md" style={{ background: '#EFF6FF', color: BLUE }}>{t('Exemple')}</button>
            </div>
            <div className="divide-y divide-slate-100">
              {rows.map((r) => {
                const line = lineOf.get(r.id);
                return (
                  <div key={r.id} className="px-3 sm:px-4 py-3 grid grid-cols-6 sm:grid-cols-12 gap-2 items-end" data-testid="fc-row">
                    <label className="col-span-6 sm:col-span-2 text-[11px] text-slate-500">{t('Description')}
                      <input value={r.label} onChange={(e) => set(r.id, { label: e.target.value })} placeholder={t('Palette, caisse…')} className={inputCls.replace('text-center', 'text-left')} /></label>
                    <label className="col-span-2 sm:col-span-1 text-[11px] text-slate-500">{t('Qté')}
                      <input inputMode="numeric" value={r.qty} onChange={(e) => set(r.id, { qty: e.target.value })} className={inputCls} /></label>
                    {[['l', 'L'], ['w', 'l'], ['h', 'H']].map(([k, lab]) => (
                      <label key={k} className="col-span-2 sm:col-span-1 text-[11px] text-slate-500">{t(lab)} <span className="text-slate-400">{dimU}</span>
                        <input inputMode="decimal" value={r[k]} onChange={(e) => set(r.id, { [k]: e.target.value })} className={inputCls} /></label>
                    ))}
                    <label className="col-span-2 sm:col-span-2 text-[11px] text-slate-500">{t('Poids / unité')} <span className="text-slate-400">{wU}</span>
                      <input inputMode="decimal" value={r.wt} onChange={(e) => set(r.id, { wt: e.target.value })} className={inputCls} /></label>
                    <label className="col-span-2 sm:col-span-1 flex flex-col items-center text-[11px] text-slate-500">{t('Gerbable')}
                      <input type="checkbox" checked={!!r.stackable} onChange={(e) => set(r.id, { stackable: e.target.checked })} className="mt-2 w-4 h-4 accent-blue-600" /></label>
                    <div className="col-span-5 sm:col-span-2 text-[11px] text-slate-500 leading-tight">
                      {line ? <><span className="font-jetbrains text-slate-700">{n(line.density, 1)} lb/ft³</span><span className="block font-bricolage font-semibold text-sm" style={{ color: BLUE }}>{t('Classe {c}', { c: line.cls })}</span></> : <span className="text-slate-400">—</span>}
                    </div>
                    <button onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className="col-span-1 justify-self-end p-1.5 text-slate-400 hover:text-red-600" aria-label={t('Retirer')}><Trash2 size={15} /></button>
                  </div>
                );
              })}
            </div>
            <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <button onClick={() => setRows((rs) => [...rs, emptyRow()])} className="flex items-center gap-1.5 font-jetbrains text-xs px-3 py-2 rounded-md bg-slate-100 text-slate-600"><Plus size={14} />{t('Ajouter une ligne')}</button>
              <span className="font-jetbrains text-[11px] text-slate-400">{t('Dimensions hors tout, palette comprise · poids unitaire')}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="font-jetbrains text-xs tracking-wide text-slate-600">{t('2 · REMORQUE ET RÈGLES')}</div>
            <label className="flex items-center justify-between gap-3 text-sm text-slate-700">{t('Largeur intérieure de la remorque')}
              <span className="flex items-center gap-1.5"><input inputMode="decimal" value={trailerW} onChange={(e) => setTrailerW(e.target.value)} className={`${inputCls} w-20`} /><span className="font-jetbrains text-xs text-slate-400">{dimU}</span></span></label>
            <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={allowTurn} onChange={(e) => setAllowTurn(e.target.checked)} className="mt-0.5 w-4 h-4 accent-blue-600" />
              <span>{t('Autoriser les unités tournées (côté long en travers)')}<span className="block text-xs text-slate-500">{t('Les transporteurs comptent en général les palettes chargées droites : ils ne s’engagent pas à les tourner.')}</span></span></label>
            <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={fullHeight} onChange={(e) => setFullHeight(e.target.checked)} className="mt-0.5 w-4 h-4 accent-blue-600" />
              <span>{t('Compter les unités non gerbables sur toute la hauteur de la remorque')}<span className="block text-xs text-slate-500">{t('Certains transporteurs calculent ainsi le volume du fret non gerbable (règle de capacité cubique).')}</span></span></label>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Stat icon={Gauge} label={t('Classe de fret')} value={has ? n(res.cls, res.cls % 1 ? 1 : 0) : '—'} unit={has ? t('tranche {s} / 13', { s: res.sub }) : ''} sub={has ? t('Densité {d} lb/ft³', { d: n(res.density, 2) }) : t('Saisissez au moins une unité')} strong /></div>
            <Stat icon={Ruler} label={t('Pieds linéaires')} value={has ? n(res.linearFeet, 1) : '—'} unit="ft" sub={has ? t('{p} % d’une semi 53 ft', { p: n(Math.min(res.trailerShare, 9.99) * 100) }) : null} />
            <Stat icon={Box} label={t('Volume')} value={has ? n(cubeShown, us ? 0 : 1) : '—'} unit={us ? 'ft³' : 'm³'} sub={has && !us ? `${n(res.cube)} ft³` : null} />
            <Stat icon={Scale} label={t('Poids total')} value={has ? n(weightShown) : '—'} unit={wU} sub={has && !us ? `${n(res.weight)} lb` : null} />
            <Stat icon={Truck} label={t('Unités')} value={has ? n(res.units) : '—'} sub={has ? t('{p} place(s) au sol', { p: n(res.lines.reduce((s, l) => s + l.floorPositions, 0)) }) : null} />
          </div>

          {alerts.length > 0 && (
            <div className="space-y-2" data-testid="fc-alerts">
              {alerts.map((a) => (
                <div key={a.k} className={`flex gap-2 rounded-lg border px-3 py-2.5 text-sm ${a.warn ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-slate-200 bg-white text-slate-700'}`}>
                  {a.warn ? <AlertTriangle size={16} className="shrink-0 mt-0.5" /> : <Info size={16} className="shrink-0 mt-0.5 text-slate-400" />}<span>{a.text}</span>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 font-jetbrains text-xs tracking-wide text-slate-600">{t('ÉCHELLE DE DENSITÉ NMFC (13 TRANCHES)')}</div>
            <table className="w-full text-xs">
              <thead><tr className="text-slate-500 bg-slate-50"><th className="px-3 py-1.5 text-left font-medium">{t('Tranche')}</th><th className="px-3 py-1.5 text-left font-medium">{t('Densité (lb/ft³)')}</th><th className="px-3 py-1.5 text-right font-medium">{t('Classe')}</th></tr></thead>
              <tbody>
                {DENSITY_SCALE.map((s) => {
                  const on = has && s.sub === res.sub;
                  return (
                    <tr key={s.sub} className={on ? 'font-semibold' : ''} style={on ? { background: '#EFF6FF', color: BLUE } : undefined}>
                      <td className="px-3 py-1 font-jetbrains">{s.sub}</td>
                      <td className="px-3 py-1 font-jetbrains">{s.max === Infinity ? t('{a} et plus', { a: n(s.min, s.min % 1 ? 1 : 0) }) : s.min === 0 ? t('moins de {b}', { b: n(s.max) }) : `${n(s.min, s.min % 1 ? 1 : 0)} – ${n(s.max, s.max % 1 ? 1 : 0)}`}</td>
                      <td className="px-3 py-1 text-right font-jetbrains">{n(s.cls, s.cls % 1 ? 1 : 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="px-4 py-3 text-[11px] text-slate-500 border-t border-slate-100">{t('Classe calculée sur la densité de l’envoi. Certains produits ont leur propre classe NMFC (manutention, arrimage, valeur) : vérifiez le numéro NMFC de votre marchandise auprès de votre transporteur ou dans ClassIT+.')}</p>
          </div>

          <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">{t('Pour placer réellement les palettes dans la remorque, avec le gerbage et les charges par essieu :')}{' '}
            <a href={toolHref('optimiseur-chargement', getCurrentLang())} className="font-medium underline underline-offset-2" style={{ color: BLUE }}>{t('plan de chargement 3D')}</a>.</p>
        </div>
      </div>

      <SeoFold>
        <section>
          <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-2">{t('Comment calculer la classe de fret ?')}</h2>
          <p className="text-slate-600 leading-relaxed">{t('Mesurez chaque unité hors tout (palette comprise), en pouces. Volume en ft³ = longueur × largeur × hauteur ÷ 1 728, multiplié par la quantité. Densité = poids total (lb) ÷ volume total (ft³). La classe découle de la tranche de densité : par exemple 9,4 lb/ft³ donne la classe 100.')}</p>
        </section>
        <section>
          <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-2">{t('Comment calculer les pieds linéaires ?')}</h2>
          <p className="text-slate-600 leading-relaxed">{t('Les palettes 48 × 40 se chargent par deux de front dans une remorque de 98 à 100 pouces de large intérieure : chaque rangée occupe 4 pieds. 26 palettes droites remplissent une semi de 53 ft. Les unités gerbables se superposent si la hauteur le permet, ce qui divise la longueur occupée.')}</p>
        </section>
        <section>
          <h2 className="font-bricolage font-bold text-xl text-slate-900 mb-3">{t('Questions fréquentes')}</h2>
          <div className="space-y-3">
            {(en ? FREIGHT_FAQ_EN : FREIGHT_FAQ).map((f) => (
              <details key={f.q} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                <summary className="font-jetbrains text-sm text-slate-800 cursor-pointer">{f.q}</summary>
                <p className="text-slate-600 text-sm mt-2 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </SeoFold>
    </div>
  );
}
