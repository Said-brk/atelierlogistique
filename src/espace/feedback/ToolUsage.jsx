// Usage des outils (administrateurs du site) : compteurs anonymes par événement, 7 et 30 derniers jours.
// Données : public.tool_event_counts (script 20261217000028), envoyées par src/outils/optimiseur-chargement/analytics.js.
import { useEffect, useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import { useT } from '../../shared/i18n/I18nProvider.jsx';
import { adminToolUsage } from './feedbackData';
import ScrollX from '../../shared/ui/ScrollX';

// Libellés des événements clés (les autres s'affichent sous leur nom technique).
const LABELS = {
  landing_view: 'Visites de la page chargement + palettisation', landing_from_home: '… dont arrivées par la page d’accueil',
  landing_tool_open: '… clics vers un outil depuis cette page',
  load_plan_calculated: 'Plans de chargement calculés', container_plan_calculated: 'Plans conteneur calculés',
  ldm_calculated: 'Calculs de mètres plancher', pallet_calculated: 'Palettisations calculées',
  pdf_exported: 'Fiches PDF imprimées', load_optimizer_import: 'Imports Excel / CSV',
  load_optimizer_guide_qr: 'QR codes cariste', sscc_labels_printed: 'Étiquettes SSCC imprimées',
  sscc_zpl_exported: 'Fichiers ZPL exportés', account_created: 'Espaces créés',
};
const KEY = Object.keys(LABELS);

/** Totaux par événement sur 7 et 30 jours ; événements clés d'abord. */
export function sumUsage(rows, today = new Date().toISOString().slice(0, 10)) {
  const d7 = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 864e5).toISOString().slice(0, 10);
  const map = new Map();
  for (const r of rows) {
    const g = map.get(r.event) ?? { event: r.event, d30: 0, d7: 0 };
    g.d30 += r.n; if (r.day >= d7) g.d7 += r.n;
    map.set(r.event, g);
  }
  const rank = (e) => (KEY.includes(e) ? KEY.indexOf(e) : 100);
  return [...map.values()].sort((a, b) => rank(a.event) - rank(b.event) || b.d30 - a.d30);
}

export default function ToolUsage() {
  const t = useT();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { adminToolUsage().then(setRows).catch((e) => setError(e.message)); }, []);
  const list = useMemo(() => sumUsage(rows ?? []), [rows]);
  return (
    <div className="mt-8">
      <div className="flex items-center gap-2 mb-1"><Activity size={16} className="text-slate-500" /><h2 className="font-bricolage font-semibold text-lg text-slate-900">{t('Usage des outils')}</h2></div>
      <p className="text-xs text-slate-500 mb-3">{t('Compteurs anonymes, visiteurs et comptes confondus · 30 derniers jours')}</p>
      {error ? <div className="text-sm text-red-700">{error}</div>
        : rows === null ? <div className="text-sm text-slate-400">{t('Chargement…')}</div>
          : list.length === 0 ? <div className="text-sm text-slate-500">{t('Aucun usage enregistré pour l’instant.')}</div>
            : (
              <ScrollX className="rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="px-3 py-2">{t('Événement')}</th><th className="px-3 py-2 text-right">{t('7 jours')}</th><th className="px-3 py-2 text-right">{t('30 jours')}</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {list.map((g) => (
                      <tr key={g.event} className={KEY.includes(g.event) ? '' : 'text-slate-500'}>
                        <td className="px-3 py-2">{LABELS[g.event] ? t(LABELS[g.event]) : <span className="font-jetbrains text-xs">{g.event}</span>}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{g.d7.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">{g.d30.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollX>
            )}
    </div>
  );
}
