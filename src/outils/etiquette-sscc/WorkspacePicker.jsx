// Étiquettes SSCC dans l'espace connecté : choix du site, de la destination et de l'article
// (Paramètres de l'entreprise). Chaque choix remplit le formulaire ; tout reste modifiable ensuite.

import { Settings, Warehouse, MapPin, Boxes } from 'lucide-react';
import { t } from '../../shared/i18n/core';

const cls = 'w-full px-2.5 py-2 bg-white border border-slate-200 rounded-md text-base sm:text-sm outline-none focus:border-blue-400';

function Pick({ icon: Icon, label, value, onChange, options, empty, testid }) {
  return (
    <label className="block text-xs text-slate-600">
      <span className="font-medium text-slate-700 inline-flex items-center gap-1"><Icon size={13} className="text-slate-400" />{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`mt-1 ${cls}`} data-testid={testid} disabled={!options.length}>
        <option value="">{options.length ? t('— choisir —') : empty}</option>
        {options.map((o) => <option key={o.code} value={o.code}>{o.code} · {o.label}</option>)}
      </select>
    </label>
  );
}

export default function WorkspacePicker({ refs, sel, onSite, onDest, onArticle, onSettings }) {
  const noPrefix = !refs.settings.prefix;
  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3" data-testid="ws-picker">
      <div className="flex items-center justify-between gap-2">
        <div className="font-jetbrains text-xs tracking-wide text-slate-600">{t('DEPUIS VOS PARAMÈTRES')}</div>
        {onSettings && <button type="button" onClick={() => onSettings('sscc')} className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"><Settings size={13} />{t('Paramètres')}</button>}
      </div>
      {noPrefix && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2">
          {t('Aucun préfixe GS1 dans vos paramètres : les palettes reçoivent un identifiant interne.')}{' '}
          {onSettings && <button type="button" onClick={() => onSettings('sscc')} className="underline font-medium">{t('Renseigner mon préfixe GS1')}</button>}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Pick icon={Warehouse} label={t('Site d’expédition')} value={sel.site} onChange={onSite} options={refs.sites} empty={t('— aucun site —')} testid="ws-site" />
        <Pick icon={MapPin} label={t('Destination')} value={sel.dest} onChange={onDest} options={refs.destinations} empty={t('— aucune destination —')} testid="ws-dest" />
        <Pick icon={Boxes} label={t('Article')} value={sel.article} onChange={onArticle} options={refs.articles} empty={t('— aucun article —')} testid="ws-article" />
      </div>
      {onSettings && (!refs.sites.length || !refs.articles.length) && (
        <p className="text-xs text-slate-500">
          {t('Ajoutez vos sites, destinations et articles une fois : ils remplissent ensuite l’étiquette tout seuls.')}{' '}
          {!refs.sites.length && <button type="button" onClick={() => onSettings('sites')} className="underline">{t('Sites')}</button>}{' '}
          {!refs.articles.length && <button type="button" onClick={() => onSettings('articles')} className="underline">{t('Articles')}</button>}
        </p>
      )}
    </section>
  );
}
