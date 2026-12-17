// Éditeur d'une palettisation : en-tête commun + palettisation 3D intégrée, pré-remplie.
// « Charger le camion » : choix d'un nouveau chargement ou d'un chargement en cours (Nouveau / En cours),
// puis ouverture avec les palettes ; le chargement affiche en retour « Palettes issues de PZ-… ».

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Loader2, Copy, Trash2, Tag } from 'lucide-react';
import Palletizer from '../../outils/palettisation/Palletizer.jsx';
import { useEspace } from '../useEspace';
import { getPalletization, createPalletization, updatePalletization, createShipmentForPalletization, linkPalletization, splitPalletization, getShipment, palletRows, deletePalletization, duplicatePalletization, SOURCE, saveReference } from '../data';
import { tourWarning } from '../tourCheck';
import LoadTruckDialog from '../LoadTruckDialog';
import PalletLabelsDialog from '../sscc/PalletLabelsDialog';
import { EditorHeader, DocChip, ConflictBanner, ReferencesError, DocMenu } from '../ui';
import useDocEditor, { initialOf } from '../useDocEditor';
import useReferences from '../useReferences';
import { t as tr, numLocale } from '../../shared/i18n/core';
import { fmtWeight } from '../../shared/units/units';

export function NewPalletization() {
  const { org } = useEspace();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    createPalletization(org.id).then((code) => navigate(`/app/palettisations/${code}`, { replace: true })).catch((e) => setError(e.message));
  }, [org.id, navigate]);
  return <div className="p-10 flex justify-center text-slate-400">{error ? <span className="text-red-700 text-sm">{error}</span> : <Loader2 className="animate-spin" />}</div>;
}

/** « 4 palette(s) · 3 complète(s) · 1 incomplète(s) » : seules les parts non nulles ; incomplète = mono-référence non pleine (reliquat). */
export function palletMix(s) {
  const partial = Math.max(0, (s.pallets ?? 0) - (s.full ?? 0) - (s.mixed ?? 0));
  return [tr('{n} palette(s)', { n: s.pallets }), s.full ? tr('{n} complète(s)', { n: s.full }) : null,
    partial ? tr('{n} incomplète(s)', { n: partial }) : null, s.mixed ? tr('{n} mixte(s)', { n: s.mixed }) : null].filter(Boolean).join(' · ');
}

export default function PalletizationEditor() {
  const { code } = useParams();
  const { org } = useEspace();
  const navigate = useNavigate();
  const refs = useReferences();
  const ed = useDocEditor({ code, load: getPalletization, update: updatePalletization, titleOf: (d) => d.label ?? tr('Palettisation') });

  // « Charger le camion » : on enregistre, on choisit le chargement, puis ses palettes sont écrites dans ce
  // chargement en base (marquées du n° de la palettisation) avant de l'ouvrir. Annuler ne laisse rien en attente.
  const [choosing, setChoosing] = useState(null); // { pz : palettisation enregistrée, rows : ses palettes }
  const [labelsOf, setLabelsOf] = useState(null); // palettisation enregistrée dont on imprime les étiquettes SSCC
  const destsOf = (doc) => (doc?.input?.rows ?? []).map((r) => r.destination);
  const loadTruck = async ({ records }) => {
    const saved = await ed.save();
    if (!saved) return;
    // Tournée : simple alerte (jamais bloquante) si les destinations sont dans plusieurs tournées.
    const warn = tourWarning(destsOf(saved), refs.tools);
    if (warn && !window.confirm(warn)) return;
    setChoosing({ pz: saved, rows: palletRows(saved.code, records) });
  };
  const count = (rows) => rows.reduce((n, r) => n + r.quantity, 0);
  const open = (code, rows = choosing.rows, extra = {}) => navigate(`/app/chargements/${code}`, { state: { received: { from: choosing.pz.code, count: count(rows), ...extra } } });
  const toNew = async (extra = {}) => open(await createShipmentForPalletization(org.id, choosing.pz, choosing.rows, extra));
  // Alerte tournée (jamais bloquante) quand l'ajout mélange des tournées ; false = annulé.
  const tourOk = async (s) => {
    const target = await getShipment(s.code).catch(() => null);
    const others = (target?.input?.rows ?? []).filter((r) => r.origin !== choosing.pz.code).map((r) => r.destination);
    const before = tourWarning(destsOf(choosing.pz), refs.tools);
    const warn = tourWarning([...destsOf(choosing.pz), ...others], refs.tools);
    return !(warn && warn !== before && !window.confirm(`${tr('En ajoutant ces palettes au chargement {code} :', { code: s.code })}\n\n${warn}`));
  };
  const toExisting = async (s) => {
    if (!(await tourOk(s))) return;
    open(await linkPalletization(choosing.pz, s, choosing.rows));
  };
  // Ajout partiel : ce qui rentre dans le chargement choisi, le reste dans un nouveau chargement (ouvert ensuite).
  const toSplit = async (s, fitRows, restRows, extra = {}) => {
    if (!(await tourOk(s))) return;
    const { kept, created } = await splitPalletization(org.id, choosing.pz, s, fitRows, restRows, extra);
    open(kept, fitRows, { split: { created, count: count(restRows) } });
  };

  if (refs.error) return <ReferencesError error={refs.error} onRetry={refs.reload} />;
  if (ed.doc === undefined || refs.items === undefined) return <div className="p-10 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>;
  if (ed.doc === null) return <div className="p-10 text-center text-slate-500">{tr('Palettisation introuvable.')} <Link to="/app/palettisations" className="text-blue-700">{tr('Retour à la liste')}</Link></div>;

  const s = ed.summary;
  // « + » d'une ligne de colis : ajoute le colis saisi librement aux articles (Paramètres › Articles).
  const createArticle = async (row) => {
    const taken = new Set((refs.items ?? []).filter((i) => i.kind === 'article').map((i) => i.code.toUpperCase()));
    const base = String(row.reference).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'ART';
    let code = base; for (let k = 2; taken.has(code); k += 1) code = `${base.slice(0, 26)}-${k}`;
    const mm = (cm) => (Number(cm) > 0 ? Math.round(Number(cm) * 10) : null);
    await saveReference(org.id, { kind: 'article', code, label: String(row.reference).trim().slice(0, 80), active: true, sort: 100,
      data: { gtin: '', length: mm(row.length), width: mm(row.width), height: mm(row.height), unitWeight: Number(row.weight) > 0 ? Number(row.weight) : null, dateKind: null, batch: false } });
    await refs.reload();
  };
  // Étiquettes SSCC : sur le plan enregistré (on enregistre d'abord si besoin).
  const openLabels = async () => {
    const d = ed.dirty ? await ed.save() : ed.doc;
    if (d) setLabelsOf(d);
  };
  const duplicate = async () => {
    const d = ed.dirty ? await ed.save() : ed.doc;
    if (d) navigate(`/app/palettisations/${await duplicatePalletization(d)}`);
  };
  const remove = async () => {
    const sh = ed.doc.shipments;
    const msg = tr('Supprimer définitivement {code} ?', { code: ed.doc.code }) + (sh ? `\n\n${tr('Ses palettes seront retirées du chargement {code} (plan à recalculer).', { code: sh.code })}` : '') + `\n\n${tr('Cette action est irréversible.')}`;
    if (!window.confirm(msg)) return;
    try { await deletePalletization(ed.doc.id); ed.discard(); navigate('/app/palettisations', { replace: true }); } catch (e) { alert(e.message); } // eslint-disable-line no-alert
  };
  return (
    <>
      <EditorHeader backTo="/app/palettisations" backTitle={tr('Retour aux palettisations')} doc={ed.doc} kindColor="#7C3AED" kindBg="#F5F3FF"
        meta={ed.meta} onMeta={ed.setMeta} dirty={ed.dirty} savedAt={ed.savedAt} saving={ed.saving} onSave={ed.save} canValidate={!!s}
        validateHint={tr('Lancez d’abord le calcul')} sourceLabel={SOURCE[ed.doc.source]} error={ed.error}
        menu={<DocMenu disabled={ed.saving} items={[
          { label: tr('Étiquettes SSCC'), icon: Tag, onClick: openLabels },
          { label: tr('Dupliquer'), icon: Copy, onClick: duplicate },
          { label: tr('Supprimer…'), icon: Trash2, danger: true, onClick: remove },
        ]} />}
        links={<span className="flex items-center gap-1.5 text-slate-500 text-xs">{tr('Chargement')} {ed.doc.shipments?.code
          ? <DocChip kind="shipment" to={`/app/chargements/${ed.doc.shipments.code}`} code={ed.doc.shipments.code} title={ed.doc.shipments.label ?? ''} />
          : <span className="text-slate-400">{tr('— choisi au clic sur « Charger le camion »')}</span>}
          {s && <button type="button" onClick={openLabels} data-testid="open-sscc" className="ml-2 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-blue-400"><Tag size={12} />{tr('Étiquettes SSCC')}</button>}</span>}
        summary={s && `${palletMix(s)} · ${fmtWeight(s.weight)}${s.unplaced ? ` · ${tr('{n} colis non palettisé(s)', { n: s.unplaced })}` : ''}`} />
      <ConflictBanner conflict={ed.conflict} saving={ed.saving} onReload={ed.reload} onOverwrite={ed.overwrite} />
      <Palletizer key={`${ed.doc.id}:${ed.instance}`} workspace={{ initial: initialOf(ed.doc), references: refs.tools, onChange: ed.onChange, origin: ed.doc.code, createArticle }} onLoadTruck={loadTruck} />
      {labelsOf && <PalletLabelsDialog doc={labelsOf} items={refs.items ?? []} onClose={() => setLabelsOf(null)} />}
      {choosing && <LoadTruckDialog orgId={org.id} pz={choosing.pz} rows={choosing.rows} tools={refs.tools} onNew={toNew} onExisting={toExisting} onSplit={toSplit} onClose={() => setChoosing(null)} />}
    </>
  );
}
