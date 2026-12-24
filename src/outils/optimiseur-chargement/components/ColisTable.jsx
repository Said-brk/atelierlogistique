// Tableau de saisie des colis (desktop) / cartes (mobile).
// Partagé par l'optimiseur de chargement et la palettisation 3D : même modèle de ligne
// (uiHelpers : emptyRow, validateRow, stackingOf…), même ergonomie.

import { useState } from 'react';
import { Plus, Trash2, Copy, BookmarkPlus, Loader2, AlertTriangle } from 'lucide-react';
import LineInfoDialog, { LineInfoButton, lineInfoText } from './LineInfoDialog';
import { cmToDim, dimToCm, kgToW, wToKg, dimUnit, weightUnit } from '../../../shared/units/units';
import { validateRow, refColor, ROTATION_OPTIONS, STACKING_OPTIONS, stackingOf } from '../uiHelpers';
import { t, tText, N_ } from '../../../shared/i18n/core';
import ScrollX from '../../../shared/ui/ScrollX';

export function Th({ children, className = '', title }) {
  return <th title={title} className={`font-normal text-slate-400 px-1 py-2 text-[10px] tracking-wider ${className}`}>{children}</th>;
}

/**
 * Saisie dans les unités de l'entreprise (kind : 'dim' cm ↔ in, 'weight' kg ↔ lb) ; la ligne reste en cm / kg.
 * Le texte tapé est gardé tel quel pendant la saisie (« 12. ») et converti à chaque frappe ; hors saisie, la valeur
 * est affichée à 2 décimales (18 lb saisies puis vues en kg : 8,16 et non 8,16466…), sans modifier la ligne.
 */
function useUnitInput(value, onChange, kind) {
  const [text, setText] = useState(null);
  if (!kind) return { value, onChange, onBlur: undefined };
  const [toUi, fromUi] = kind === 'dim' ? [cmToDim, dimToCm] : [kgToW, wToKg];
  const shown = text ?? (value === '' || value == null ? '' : String(Math.round(toUi(Number(value)) * 100) / 100));
  return {
    value: shown,
    onChange: (v) => { setText(v); const n = parseFloat(String(v).replace(',', '.')); onChange(v === '' ? '' : Number.isFinite(n) ? fromUi(n) : v); },
    onBlur: () => setText(null),
  };
}

// Champ numérique libellé, version mobile (police 16 px : évite le zoom iOS).
export function MobileNum({ label, value: raw, onChange: change, error, step = '1', kind = null }) {
  const { value, onChange, onBlur } = useUnitInput(raw, change, kind);
  return (
    <label className="block min-w-0">
      <span className="block font-jetbrains text-[10px] text-slate-400 mb-0.5">{label}</span>
      <input type="number" inputMode="decimal" value={value} min="0" step={step}
        onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
        className="w-full px-2 py-2 bg-white border rounded-md outline-none font-jetbrains text-base text-center text-slate-800 focus:border-slate-400"
        style={{ borderColor: error ? '#FCA5A5' : '#E2E8F0' }} />
      {error && <span className="block text-[10px] text-red-500 mt-0.5 leading-tight">{error}</span>}
    </label>
  );
}

export function NumCell({ value: raw, onChange: change, error, width = 'w-14', step = '1', kind = null }) {
  const { value, onChange, onBlur } = useUnitInput(raw, change, kind);
  return (
    <div className={width}>
      <input
        type="number" value={value} min="0" step={step}
        onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
        className="w-full px-1 py-1.5 bg-white border rounded-md outline-none font-jetbrains text-xs text-center text-slate-800 focus:border-slate-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        style={{ borderColor: error ? '#FCA5A5' : '#E2E8F0' }}
      />
      {error && <div className="text-[9px] text-red-500 mt-0.5 leading-tight">{error}</div>}
    </div>
  );
}

/**
 * props : rows, updateRow(id, field, value), updateStacking(id, value), removeRow(id), addRow(),
 *         footerHint (texte à droite du bouton Ajouter)
 */
// extraSelect (facultatif) : colonne de choix propre à un outil,
//   { field, label, title, options: [{ value, label }] } — ex. « Support » en palettisation.
const AGENCY_LIST = 'al-agencies';
const norm = (v) => String(v ?? '').trim().toLowerCase();

/** Code d'agence correspondant à un texte saisi (code, description ou « code · description »), sinon le texte. */
export function resolveAgency(text, agencies) {
  const s = norm(text);
  if (!s) return '';
  const hit = agencies.find((a) => norm(a.code) === s) ?? agencies.find((a) => norm(`${a.code} · ${a.label}`) === s) ?? agencies.find((a) => norm(a.label) === s);
  return hit ? hit.code : String(text).trim();
}

/**
 * Destination par rapport au paramétrage : 'unknown' (absente des tables de référence), 'off-tour' (connue, mais pas
 * dans la tournée choisie), null (rien à signaler). all : toutes les agences quand `agencies` est filtrée par tournée.
 */
export function destinationNotice(value, agencies, all = agencies) {
  const v = String(value ?? '').trim();
  if (!v || !agencies?.length || agencies.some((a) => a.code === v)) return null;
  return all?.some((a) => a.code === v) ? 'off-tour' : 'unknown';
}

const NOTICE = {
  unknown: [N_('Absente de la base'), N_('Cette destination n’est pas dans vos tables de référence (Paramètres). Ce n’est pas une erreur : le plan se calcule normalement. Seuls l’arrêt de la tournée et la zone tarifaire ne sont pas repris automatiquement.')],
  'off-tour': [N_('Hors tournée'), N_('Cette destination existe, mais ne fait pas partie de la tournée choisie. Le plan se calcule normalement.')],
};

/**
 * Destination d'une ligne. Espace (agences dans les tables de référence) : liste avec recherche par code ou
 * description, valeur = code de l'agence ; saisie libre acceptée, avec une mention discrète si elle est absente
 * des tables (jamais bloquant). Site public : saisie libre.
 */
function DestinationField({ value, onChange, agencies, allAgencies, className, placeholder, mobile = false }) {
  if (!agencies?.length) return <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={className} />;
  const known = agencies.find((a) => a.code === value);
  const notice = NOTICE[destinationNotice(value, agencies, allAgencies ?? agencies)];
  return (
    <>
      <input list={AGENCY_LIST} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={t('Agence…')}
        onBlur={(e) => { const r = resolveAgency(e.target.value, agencies); if (r !== (value ?? '')) onChange(r); }}
        title={known ? `${known.code} · ${known.label}` : notice ? tText(notice[1]) : t('Code ou description de l’agence')} className={className} />
      {mobile && known && <span className="block text-[10px] mt-0.5 text-slate-500">{known.label}</span>}
      {notice && (
        <span className={`flex items-center gap-1 mt-0.5 leading-tight text-amber-600 ${mobile ? 'text-[10px]' : 'text-[9px]'}`} title={tText(notice[1])} data-testid="destination-notice">
          <AlertTriangle size={mobile ? 10 : 9} className="shrink-0" />{tText(notice[0])}</span>
      )}
    </>
  );
}

const ARTICLE_LIST = 'al-articles';

/** Article correspondant à un texte : désignation (choix dans la liste), code, ou « code · désignation ». */
export function resolveArticle(text, articles, { byCode = true } = {}) {
  const s = norm(text);
  if (!s || !articles?.length) return null;
  return articles.find((a) => norm(a.label) === s) ?? (byCode ? articles.find((a) => norm(a.code) === s) ?? articles.find((a) => norm(`${a.code} · ${a.label}`) === s) : null) ?? null;
}

/** Champs d'une ligne remplis par un article : désignation, puis dimensions et poids s'ils sont renseignés. */
export function articlePatch(a) {
  const p = { reference: a.label };
  for (const k of ['length', 'width', 'height', 'weight']) if (a[k] != null && a[k] > 0) p[k] = a[k];
  return p;
}

/**
 * Article / colis d'une ligne. Espace (Paramètres › Articles) : autocomplétion par désignation ou code ; choisir un
 * article remplit dimensions et poids. Saisie libre toujours possible (colis hors catalogue).
 */
function ArticleField({ value, onChange, onPick, articles, className, style, placeholder, ariaLabel }) {
  if (!articles?.length) return <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel} className={className} style={style} />;
  const known = resolveArticle(value, articles, { byCode: false });
  return (
    <input list={ARTICLE_LIST} value={value ?? ''} placeholder={placeholder} aria-label={ariaLabel} className={className} style={style}
      title={known ? `${known.code}${known.gtin ? ` · GTIN ${known.gtin}` : ''}` : t('Article du catalogue (code ou désignation) ou saisie libre')}
      onChange={(e) => {
        const a = resolveArticle(e.target.value, articles, { byCode: false }); // choix dans la liste
        if (a && norm(a.label) !== norm(value)) onPick(a); else onChange(e.target.value);
      }}
      onBlur={(e) => { const a = resolveArticle(e.target.value, articles); if (a && a.label !== value) onPick(a); }} />
  );
}

/** Ajoute au catalogue (Paramètres › Articles) le colis saisi librement sur la ligne. */
function CreateArticleButton({ onCreate }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <button type="button" disabled={busy} title={err || t('Ajouter ce colis aux articles (Paramètres)')} aria-label={t('Créer l’article')} data-testid="create-article"
      onClick={async () => { setBusy(true); setErr(''); try { await onCreate(); } catch (e) { setErr(e.message); } finally { setBusy(false); } }}
      className={`shrink-0 p-1 rounded hover:bg-slate-100 ${err ? 'text-red-500' : 'text-slate-300 hover:text-blue-600'}`}>{busy ? <Loader2 size={14} className="animate-spin" /> : <BookmarkPlus size={14} />}</button>
  );
}

/** Arrêt donné par le paramétrage : rang de l'agence dans sa tournée (null si agence inconnue ou hors tournée). */
export function agencyStop(code, agencies) {
  const a = agencies?.find((x) => x.code === code);
  return a?.tour && a.order > 0 ? Math.round(a.order) : null;
}

// Palettisation : on décrit des articles / colis déjà conditionnés posés sur une palette (pas un camion).
// Même modèle de ligne, libellés adaptés ; l'arrêt n'est pas saisi (il suit la destination).
const PALLET_ROTATION = { FULL: N_('Couchable'), HORIZONTAL: N_('Debout (sens haut)'), NONE: N_('Fixe') };
const PALLET_STACKING = {
  FREE: [N_('Gerbable'), N_('Supporte d’autres colis par-dessus.')],
  TOP_ONLY: [N_('Fragile (rien dessus)'), N_('Toujours sur le dessus de la palette.')],
  FLOOR: [N_('En bas de palette'), N_('Toujours en première couche, peut recevoir des colis.')],
  FLOOR_NO_TOP: [N_('En bas, rien dessus'), N_('Première couche et rien par-dessus.')],
};

// Mots du tableau selon ce qu'on saisit : 'load' = palettes prêtes à charger, 'mixed' = palettes ou cartons en vrac
// (conteneur), 'pallet' = articles / colis à palettiser.
const WORDS = {
  load: { ref: N_('Palette'), ph: N_('Ex. Palette 01'), add: N_('Ajouter une palette'), empty: N_('Aucune palette — ajoutez une palette ou chargez l’exemple.') },
  mixed: { ref: N_('Référence'), ph: N_('Réf.'), add: N_('Ajouter une référence'), empty: N_('Aucune marchandise — ajoutez une référence ou chargez l\'exemple.') },
  pallet: { ref: N_('Article / colis'), ph: N_('Ex. Carton 25'), add: N_('Ajouter un article'), empty: N_('Aucun article — ajoutez un article ou un colis, ou chargez l’exemple.') },
};

/** Bouton « copier la ligne ». */
function CopyRowButton({ onClick, className, size }) {
  return <button type="button" onClick={onClick} title={t('Copier la ligne')} aria-label={t('Copier la ligne')} data-testid="copy-row" className={className}><Copy size={size} /></button>;
}

/** agencies (facultatif, espace) : [{ code, label, city, tour, order }] — liste des destinations.
 *  allAgencies (facultatif) : toutes les agences, quand agencies est limitée à une tournée.
 *  articles (facultatif, espace) : [{ code, label, gtin, length, width, height, weight, dateKind, batch }] — autocomplétion des colis.
 *  lineInfo : icône lot / DLC-DDM par ligne (updateInfo(id, patch) : sans recalcul du plan).
 *  onCreateArticle(row) : « + » pour ajouter au catalogue un colis saisi librement.
 *  onCopyRow(id) (facultatif) : bouton « copier la ligne ».
 *  variant : 'load' (palettes, référence en texte libre), 'mixed' (conteneur : palettes ou vrac),
 *  'pallet' (palettisation : articles / colis conditionnés, pas de colonne Arrêt). */
export default function ColisTable({ rows, updateRow, updateStacking, removeRow, addRow, footerHint = t('dimensions en {d} · poids en {w} · arrêt 1 = livré en premier', { d: dimUnit(), w: weightUnit() }), extraSelect = null, agencies = null, allAgencies = null, articles = null, variant = 'load', onCopyRow = null, lineInfo = false, updateInfo = null, onCreateArticle = null }) {
  const pal = variant === 'pallet';
  const ROT = pal ? ROTATION_OPTIONS.map((o) => ({ ...o, label: PALLET_ROTATION[o.value] ?? o.label })) : ROTATION_OPTIONS;
  const STK = pal ? STACKING_OPTIONS.map((o) => ({ ...o, label: PALLET_STACKING[o.value]?.[0] ?? o.label, hint: PALLET_STACKING[o.value]?.[1] ?? o.hint })) : STACKING_OPTIONS;
  const words = WORDS[variant] ?? WORDS.load;
  const refLabel = tText(words.ref);
  // Destination = agence d'une tournée : l'arrêt suit son rang dans la tournée (Paramètres › Tables de référence).
  const setDestination = (r, v) => {
    updateRow(r.id, 'destination', v);
    const stop = agencyStop(v, agencies);
    if (stop && stop !== (r.stop ?? 1)) updateRow(r.id, 'stop', stop);
  };
  const pickArticle = (r, a) => { for (const [k, v] of Object.entries(articlePatch(a))) updateRow(r.id, k, v); };
  const [infoOf, setInfoOf] = useState(null); // id de la ligne dont on saisit lot / date
  const infoRow = infoOf ? rows.find((r) => r.id === infoOf) : null;
  const articleOf = (r) => resolveArticle(r.reference, articles, { byCode: false });
  const saveInfo = (id, patch) => (updateInfo ? updateInfo(id, patch) : Object.entries(patch).forEach(([k, v]) => updateRow(id, k, v)));
  // Icônes de fin de champ article : lot / date, et ajout au catalogue d'un colis inconnu.
  const lineTools = (r) => (
    <>
      {lineInfo && <LineInfoButton row={r} article={articleOf(r)} onClick={() => setInfoOf(r.id)} />}
      {onCreateArticle && articles && String(r.reference ?? '').trim() && !articleOf(r) && <CreateArticleButton onCreate={() => onCreateArticle(r)} />}
    </>
  );
  return (
    <>
      {agencies?.length > 0 && (
        <datalist id={AGENCY_LIST}>
          {agencies.map((a) => <option key={a.code} value={a.code}>{`${a.label}${a.city ? ` · ${a.city}` : ''}`}</option>)}
        </datalist>
      )}
      {infoRow && <LineInfoDialog row={infoRow} article={articleOf(infoRow)} onSave={(patch) => saveInfo(infoRow.id, patch)} onClose={() => setInfoOf(null)} />}
      {articles?.length > 0 && (
        <datalist id={ARTICLE_LIST}>
          {articles.map((a) => <option key={a.code} value={a.label}>{[a.code, a.length ? `${a.length}×${a.width}×${a.height} cm` : ''].filter(Boolean).join(' · ')}</option>)}
        </datalist>
      )}
      {/* Mobile : une carte par référence */}
      <div className="md:hidden divide-y divide-slate-100">
        {rows.map((r, i) => {
          const err = validateRow(r);
          return (
            <div key={r.id} className="px-4 py-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: refColor(i).solid }} />
                <ArticleField value={r.reference} onChange={(v) => updateRow(r.id, 'reference', v)} onPick={(a) => pickArticle(r, a)} articles={articles}
                  placeholder={articles?.length ? t('Article (code ou désignation)…') : tText(words.ph)} ariaLabel={refLabel}
                  className="flex-1 min-w-0 px-2.5 py-2 bg-white border rounded-md outline-none font-jetbrains text-base text-slate-800 focus:border-slate-400"
                  style={{ borderColor: err.reference ? '#FCA5A5' : '#E2E8F0' }} />
                {lineTools(r)}
                {onCopyRow && <CopyRowButton onClick={() => onCopyRow(r.id)} size={15} className="w-10 h-10 shrink-0 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 bg-slate-50" />}
                <button onClick={() => removeRow(r.id)} aria-label={t('Supprimer la référence')}
                  className="w-10 h-10 shrink-0 rounded-md flex items-center justify-center text-slate-400 hover:text-red-500 bg-slate-50"><Trash2 size={15} /></button>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                <MobileNum label={t('Qté')} value={r.quantity} onChange={(v) => updateRow(r.id, 'quantity', v)} error={err.quantity} />
                <MobileNum label={`L ${dimUnit()}`} kind="dim" value={r.length} onChange={(v) => updateRow(r.id, 'length', v)} error={err.length} />
                <MobileNum label={`${t('l')} ${dimUnit()}`} kind="dim" value={r.width} onChange={(v) => updateRow(r.id, 'width', v)} error={err.width} />
                <MobileNum label={`H ${dimUnit()}`} kind="dim" value={r.height} onChange={(v) => updateRow(r.id, 'height', v)} error={err.height} />
                <MobileNum label={weightUnit()} kind="weight" value={r.weight} onChange={(v) => updateRow(r.id, 'weight', v)} error={err.weight} step="0.1" />
              </div>
              <div className="grid grid-cols-2 gap-1.5 items-end">
                <label className="block min-w-0">
                  <span className="block font-jetbrains text-[10px] text-slate-400 mb-0.5">{pal ? t('Sens') : t('Rotation')}</span>
                  <select value={r.rotationMode} onChange={(e) => updateRow(r.id, 'rotationMode', e.target.value)}
                    className="w-full px-2 py-2 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-base text-slate-700">
                    {ROT.map((o) => <option key={o.value} value={o.value}>{tText(o.label)}</option>)}
                  </select>
                </label>
                <label className="block min-w-0">
                  <span className="block font-jetbrains text-[10px] text-slate-400 mb-0.5">{t('Empilage')}</span>
                  <select value={stackingOf(r)} onChange={(e) => updateStacking(r.id, e.target.value)}
                    className="w-full px-2 py-2 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-base text-slate-700">
                    {STK.map((o) => <option key={o.value} value={o.value}>{tText(o.label)}</option>)}
                  </select>
                </label>
              </div>
              <div className={`grid ${pal ? 'grid-cols-1' : 'grid-cols-[4.5rem_1fr]'} gap-1.5 items-start`}>
                {!pal && <MobileNum label={t('Arrêt')} value={r.stop ?? 1} onChange={(v) => updateRow(r.id, 'stop', v)} error={err.stop} />}
                <label className="block min-w-0">
                  <span className="block font-jetbrains text-[10px] text-slate-400 mb-0.5">{t('Destination (facultatif)')}</span>
                  <DestinationField value={r.destination} onChange={(v) => setDestination(r, v)} agencies={agencies} allAgencies={allAgencies} mobile
                    placeholder={t('Client, ville…')}
                    className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-base text-slate-800 focus:border-slate-400" />
                </label>
              </div>
              {extraSelect && (
                <label className="block min-w-0">
                  <span className="block font-jetbrains text-[10px] text-slate-400 mb-0.5">{extraSelect.label}</span>
                  <select value={r[extraSelect.field] ?? ''} onChange={(e) => updateRow(r.id, extraSelect.field, e.target.value)}
                    className="w-full px-2 py-2 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-base text-slate-700">
                    {extraSelect.options.map((o) => <option key={o.value} value={o.value}>{tText(o.label)}</option>)}
                  </select>
                </label>
              )}
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="text-center text-slate-400 py-6 text-sm px-4">{tText(words.empty)}</div>
        )}
      </div>

      <ScrollX className="hidden md:block">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <Th className="text-left">{refLabel}</Th>
              <Th>{t('Qté')}</Th><Th title={dimUnit()}>L</Th><Th title={dimUnit()}>{t('l')}</Th><Th title={dimUnit()}>H</Th><Th title={weightUnit()}>{t('Poids')}</Th>
              <Th>{pal ? t('Sens') : t('Rotation')}</Th><Th title={STK.map((o) => tText(o.label)).join(' · ')}>{t('Empilage')}</Th>
              {!pal && <Th title={t('1 = livré en premier')}>{t('Arrêt')}</Th>}<Th className="text-left">{t('Destination')}</Th>{extraSelect && <Th title={extraSelect.title}>{extraSelect.label}</Th>}<Th></Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const err = validateRow(r);
              return (
                <tr key={r.id} className="border-b border-slate-50 align-top">
                  <td className="pl-2 pr-0.5 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0 mt-1" style={{ background: refColor(i).solid }} />
                      <div className="flex-1 min-w-[64px]">
                        <ArticleField value={r.reference} onChange={(v) => updateRow(r.id, 'reference', v)} onPick={(a) => pickArticle(r, a)} articles={articles}
                          placeholder={articles?.length ? t('Article…') : tText(words.ph)} ariaLabel={refLabel}
                          className="w-full px-2 py-1.5 bg-white border rounded-md outline-none font-jetbrains text-xs text-slate-800 focus:border-slate-400"
                          style={{ borderColor: err.reference ? '#FCA5A5' : '#E2E8F0' }} />
                        {err.reference && <div className="text-[9px] text-red-500 mt-0.5">{err.reference}</div>}
                        {lineInfo && lineInfoText(r) && <div className="text-[9px] text-slate-500 mt-0.5 font-jetbrains truncate">{lineInfoText(r)}</div>}
                      </div>
                      {lineTools(r)}
                    </div>
                  </td>
                  <td className="px-0.5 py-1.5"><NumCell value={r.quantity} onChange={(v) => updateRow(r.id, 'quantity', v)} error={err.quantity} width="w-12" /></td>
                  <td className="px-0.5 py-1.5"><NumCell kind="dim" value={r.length} onChange={(v) => updateRow(r.id, 'length', v)} error={err.length} width="w-12" /></td>
                  <td className="px-0.5 py-1.5"><NumCell kind="dim" value={r.width} onChange={(v) => updateRow(r.id, 'width', v)} error={err.width} width="w-12" /></td>
                  <td className="px-0.5 py-1.5"><NumCell kind="dim" value={r.height} onChange={(v) => updateRow(r.id, 'height', v)} error={err.height} width="w-12" /></td>
                  <td className="px-0.5 py-1.5"><NumCell kind="weight" value={r.weight} onChange={(v) => updateRow(r.id, 'weight', v)} error={err.weight} step="0.1" width="w-12" /></td>
                  <td className="px-0.5 py-1.5">
                    <select value={r.rotationMode} onChange={(e) => updateRow(r.id, 'rotationMode', e.target.value)}
                      className="px-1.5 py-1.5 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-[11px] text-slate-700">
                      {ROT.map((o) => <option key={o.value} value={o.value}>{tText(o.label)}</option>)}
                    </select>
                  </td>
                  <td className="px-0.5 py-1.5">
                    <select value={stackingOf(r)} onChange={(e) => updateStacking(r.id, e.target.value)}
                      title={tText(STK.find((o) => o.value === stackingOf(r))?.hint ?? '')}
                      className="w-[7.5rem] px-1 py-1.5 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-[11px] text-slate-700">
                      {STK.map((o) => <option key={o.value} value={o.value}>{tText(o.label)}</option>)}
                    </select>
                  </td>
                  {!pal && <td className="px-0.5 py-1.5"><NumCell value={r.stop ?? 1} onChange={(v) => updateRow(r.id, 'stop', v)} error={err.stop} width="w-10" /></td>}
                  <td className="px-0.5 py-1.5">
                    <DestinationField value={r.destination} onChange={(v) => setDestination(r, v)} agencies={agencies} allAgencies={allAgencies}
                      placeholder={t('Client…')}
                      className="w-16 lg:w-32 px-2 py-1.5 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-xs text-slate-800 focus:border-slate-400" />
                  </td>
                  {extraSelect && (
                    <td className="px-0.5 py-1.5">
                      <select value={r[extraSelect.field] ?? ''} onChange={(e) => updateRow(r.id, extraSelect.field, e.target.value)}
                        className="w-24 px-1 py-1.5 bg-white border border-slate-200 rounded-md outline-none font-jetbrains text-[11px] text-slate-700">
                        {extraSelect.options.map((o) => <option key={o.value} value={o.value}>{tText(o.label)}</option>)}
                      </select>
                    </td>
                  )}
                  <td className="px-0.5 py-1.5 text-center whitespace-nowrap">
                    {onCopyRow && <CopyRowButton onClick={() => onCopyRow(r.id)} size={13} className="p-1 text-slate-300 hover:text-blue-600" />}
                    <button onClick={() => removeRow(r.id)} title={t('Supprimer la référence')} aria-label={t('Supprimer la référence')} className="p-1 text-slate-300 hover:text-red-500"><Trash2 size={13} /></button>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={(extraSelect ? 12 : 11) - (pal ? 1 : 0)} className="text-center text-slate-400 py-6 text-sm">{tText(words.empty)}</td></tr>
            )}
          </tbody>
        </table>
      </ScrollX>
      <div className="px-4 py-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <button onClick={addRow} className="flex items-center justify-center gap-1.5 font-jetbrains text-xs px-3 py-2.5 sm:py-2 rounded-md" style={{ background: '#F1F5F9', color: '#475569' }}>
          <Plus size={13} />{' '}{tText(words.add)}</button>
        <span className="font-jetbrains text-[10px] text-slate-400 text-center sm:text-right">{footerHint}</span>
      </div>
    </>
  );
}
