// Paramètres › tables de référence : import CSV / Excel / collage (destinations, sites, articles).
// Réutilise l'assistant d'import partagé ; le schéma est déduit des champs de la table.
// Une ligne dont le code existe déjà met à jour la fiche (les champs absents du fichier sont conservés).

import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, Loader2, X } from 'lucide-react';
import ImportWizard from '../../shared/import/ImportWizard.jsx';
import { createLocalProfileStore } from '../../shared/import';
import { useEspace } from '../useEspace';
import { saveReference } from '../data';
import { Btn } from '../ui';
import { t as tr } from '../../shared/i18n/core';
import { imperial } from '../../shared/units/units';

/** Noms de colonnes reconnus, en plus du code et du libellé du champ. */
const ALIASES = {
  code: ['code', 'reference', 'ref', 'code article', 'code client', 'code site', 'sku', 'item', 'id'],
  label: ['libelle', 'designation', 'nom', 'description', 'raison sociale', 'name', 'client', 'site'],
  address: ['adresse', 'address', 'rue', 'street', 'adresse 1'],
  postalCode: ['code postal', 'cp', 'zip', 'zip code', 'postal code', 'postcode'],
  city: ['ville', 'city', 'commune'],
  country: ['pays', 'country', 'code pays'],
  gln: ['gln', 'code gln', 'ean lieu', 'gln livraison'],
  gtin: ['gtin', 'ean', 'ean13', 'ean 13', 'gtin14', 'dun14', 'dun 14', 'code barre', 'code-barres', 'barcode'],
  unitsPerPallet: ['colis par palette', 'colis palette', 'nb colis palette', 'pcb palette', 'units per pallet', 'cases per pallet', 'par palette'],
  length: ['longueur', 'long', 'length', 'longueur colis'],
  width: ['largeur', 'larg', 'width', 'largeur colis'],
  height: ['hauteur', 'haut', 'height', 'hauteur colis'],
  unitWeight: ['poids colis', 'poids', 'poids brut colis', 'poids unitaire', 'case weight', 'weight'],
  pallet: ['support', 'palette', 'type palette', 'type de palette', 'pallet'],
  zone: ['zone', 'zone tarifaire'],
  tour: ['tournee', 'tour', 'route'],
  order: ['rang', 'ordre', 'sequence'],
};
const SKIP = new Set(['sort', 'active', 'isDefault', 'orderRequired', 'copies', 'format', 'dateKind']);
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function schemaOf(kind, fields) {
  return {
    id: `atelier-logistique/references-${kind}`, version: 1, label: 'Import',
    fields: fields.filter((f) => ['text', 'area', 'num', 'cm', 'select'].includes(f.type) && !SKIP.has(f.key)).map((f) => ({
      id: f.key, label: f.label, required: f.key === 'code' || f.key === 'label',
      type: f.type === 'num' || f.type === 'cm' ? 'number' : 'text',
      ...(f.type === 'num' && f.unit === 'kg' ? { unitKind: 'mass', defaultUnit: imperial() ? 'lb' : 'kg' } : {}),
      ...(f.type === 'cm' ? { unitKind: 'length', defaultUnit: imperial() ? 'in' : 'cm' } : {}), // valeur lue en mm
      aliases: [...new Set([norm(f.key), norm(tr(f.label)), ...(ALIASES[f.key] ?? [])])],
    })),
  };
}

export default function ImportDialog({ table, kind, rows, onClose, onDone }) {
  const { org } = useEspace();
  const schema = useMemo(() => schemaOf(kind, table.fields), [kind, table.fields]);
  const store = useMemo(() => createLocalProfileStore(), []);
  const [state, setState] = useState(null); // { busy, created, updated, errors }

  const run = async ({ records }) => {
    const byCode = new Map(rows.map((r) => [r.code.toUpperCase(), r]));
    const out = { busy: true, created: 0, updated: 0, errors: [] };
    setState({ ...out });
    for (const [n, rec] of records.entries()) {
      const code = String(rec.code ?? '').trim();
      const line = rec.__line ?? n + 2;
      if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(code)) { out.errors.push(tr('Ligne {n} : code « {c} » invalide.', { n: line, c: code })); continue; }
      const base = byCode.get(code.toUpperCase()) ?? table.blank();
      const item = { ...base, code: base.id ? base.code : code, label: String(rec.label ?? base.label ?? '').trim().slice(0, 80) || base.label, data: { ...base.data } };
      let bad = null;
      for (const f of table.fields) {
        if (f.key === 'code' || f.key === 'label' || !(f.key in rec)) continue;
        let v = rec[f.key];
        if (v === undefined || v === null || v === '') continue;
        if (f.type === 'num' || f.type === 'cm') { v = Number(v); if (!Number.isFinite(v) || v < 0) { bad = tr(f.label); break; } if (f.type === 'cm') v = Math.round(v); }
        else { v = String(v).trim(); if (f.digits) v = v.replace(/\s/g, ''); }
        if (f.check?.(v)) { bad = `${tr(f.label)} : ${tr(f.check(v))}`; break; }
        item.data[f.key] = v;
      }
      if (!item.label) bad = tr('Libellé manquant');
      if (bad) { out.errors.push(tr('Ligne {n} ({c}) : {e}', { n: line, c: code, e: bad })); continue; }
      try { await saveReference(org.id, item); if (base.id) out.updated += 1; else { out.created += 1; byCode.set(code.toUpperCase(), item); } }
      catch (e) { out.errors.push(tr('Ligne {n} ({c}) : {e}', { n: line, c: code, e: e.message })); }
      setState({ ...out });
    }
    setState({ ...out, busy: false });
  };

  if (!state) return <ImportWizard schema={schema} store={store} onImport={run} onClose={onClose} canAppend={false} />;
  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={state.busy ? undefined : onDone}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-5 space-y-3" onClick={(e) => e.stopPropagation()} data-testid="ref-import-result">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          {state.busy ? <Loader2 size={18} className="animate-spin text-blue-700" /> : state.errors.length ? <AlertTriangle size={18} className="text-amber-600" /> : <CheckCircle2 size={18} className="text-green-600" />}
          <span className="flex-1">{tr(table.title)}</span>
          {!state.busy && <button onClick={onDone} className="p-1 text-slate-400 hover:text-slate-700" aria-label={tr('Fermer')}><X size={18} /></button>}
        </div>
        <p className="text-sm text-slate-700">{tr('{c} créé(s), {u} mis à jour.', { c: state.created, u: state.updated })}</p>
        {state.errors.length > 0 && (
          <ul className="text-sm text-red-700 max-h-48 overflow-y-auto list-disc pl-5">{state.errors.slice(0, 50).map((e) => <li key={e}>{e}</li>)}</ul>
        )}
        {!state.busy && <div className="flex justify-end"><Btn onClick={onDone}>{tr('Fermer')}</Btn></div>}
      </div>
    </div>, document.body);
}
