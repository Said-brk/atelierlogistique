// Historique des SSCC : chaque palette étiquetée (numéro, palettisation, destination, contenu, impressions).
// Recherche par SSCC scanné ou tapé (avec ou sans espaces, avec ou sans « (00) »), n° de palettisation ou destination.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Loader2, Tag } from 'lucide-react';
import { useEspace } from '../useEspace';
import { searchPalletLabels, PAGE_SIZE } from '../data';
import Pager from '../Pager';
import { PageHeader, fmtDateTime } from '../ui';
import { formatSscc } from '../../outils/etiquette-sscc/gs1';
import { t as tr, numLocale } from '../../shared/i18n/core';
import ScrollX from '../../shared/ui/ScrollX';

export default function SsccHistory() {
  const { org } = useEspace();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const list = res?.rows ?? null;

  useEffect(() => { setPage(0); }, [q]);
  useEffect(() => {
    let alive = true;
    const id = setTimeout(() => {
      searchPalletLabels(org.id, q, { page }).then((r) => alive && (setRes(r), setError(''))).catch((e) => alive && (setError(e.message), setRes({ rows: [], total: 0 })));
    }, 250);
    return () => { alive = false; clearTimeout(id); };
  }, [org.id, q, page]);

  return (
    <>
      <PageHeader title={tr('SSCC des palettes')} subtitle={tr('Chaque palette étiquetée depuis une palettisation : retrouvez-la en scannant ou tapant son SSCC.')} />
      <div className="p-5 sm:p-8 space-y-4">
        <label className="relative block max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder={tr('SSCC, palettisation (PZ-…) ou destination')}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm font-jetbrains" data-testid="sscc-search" />
        </label>
        {error && <div className="text-sm text-red-700">{error}</div>}
        {list == null ? <div className="flex justify-center py-10 text-slate-400"><Loader2 className="animate-spin" /></div>
          : list.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              <Tag className="mx-auto mb-2 text-slate-300" />
              {q ? tr('Aucun SSCC ne correspond.') : tr('Aucune palette étiquetée pour l’instant : ouvrez une palettisation calculée, puis « Étiquettes SSCC ».')}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white overflow-clip">
              <ScrollX>
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500"><tr>
                    {['SSCC', tr('Palette'), tr('Palettisation'), tr('Destination'), tr('Contenu'), tr('Poids brut'), tr('Créé le'), tr('Impressions')].map((h) => <th key={h} className="text-left font-medium px-3 py-2 whitespace-nowrap">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {list.map((l) => (
                      <tr key={l.id} className={`border-t border-slate-100 align-top ${l.status === 'cancelled' ? 'opacity-50' : ''}`} data-testid="sscc-row">
                        <td className="px-3 py-2 font-jetbrains text-xs whitespace-nowrap">{formatSscc(l.sscc, 7)}
                          {l.status === 'cancelled' && <span className="ml-1.5 text-[10px] rounded bg-slate-100 text-slate-600 px-1 py-0.5">{tr('annulé')}</span>}</td>
                        <td className="px-3 py-2 font-jetbrains text-xs">{l.pallet_ref}</td>
                        <td className="px-3 py-2 font-jetbrains text-xs">{l.palletization_id && l.palletization_code
                          ? <Link to={`/app/palettisations/${l.palletization_code}`} className="text-blue-700 hover:underline">{l.palletization_code}</Link> : (l.palletization_code ?? '—')}</td>
                        <td className="px-3 py-2">{l.destination ?? '—'}</td>
                        <td className="px-3 py-2 text-xs text-slate-600">{(l.contents ?? []).map((c) => `${c.quantity} × ${c.reference}`).join(' · ')}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{l.gross_weight == null ? '—' : `${Number(l.gross_weight).toLocaleString(numLocale())} kg`}</td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs">{fmtDateTime(l.created_at)}</td>
                        <td className="px-3 py-2 text-xs">{l.print_count ? `${l.print_count} · ${fmtDateTime(l.printed_at)}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollX>
              <Pager page={page} pageSize={PAGE_SIZE} total={res?.total ?? 0} onPage={setPage} />
            </div>
          )}
      </div>
    </>
  );
}
