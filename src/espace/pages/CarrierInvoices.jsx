// /app/transport/factures : factures transporteurs (fiche par facture : un transport ou un relevé de plusieurs).

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Plus, FileText, ArrowLeft } from 'lucide-react';
import { useEspace } from '../useEspace';
import useReferences from '../useReferences';
import { listCarrierInvoices } from '../data';
import { PageHeader, Btn } from '../ui';
import ResizableTable from '../ResizableTable';
import { STATUS } from '../transport/invoice';
import { t as tr, tText, numLocale } from '../../shared/i18n/core';
import { fmtMoney } from '../../shared/units/units';

const day = (d) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(numLocale(), { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—');

export default function CarrierInvoices() {
  const { org } = useEspace();
  const refs = useReferences();
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => { listCarrierInvoices(org.id).then(setList).catch((e) => { setError(e.message); setList([]); }); }, [org.id]);
  const names = useMemo(() => Object.fromEntries((refs.items ?? []).filter((i) => i.kind === 'carrier').map((c) => [c.code, c.label])), [refs.items]);
  const shown = (list ?? []).filter((i) => !status || i.status === status);
  const cols = [
    { key: 'num', h: tr('N° facture'), cell: (i) => <span className="font-jetbrains text-xs text-blue-700">{i.number}</span> },
    { key: 'carrier', h: tr('Transporteur'), min: 120, cell: (i) => <span className="font-medium text-slate-900">{names[i.carrier] ?? i.carrier}</span> },
    { key: 'date', h: tr('Date'), cell: (i) => day(i.invoice_date) },
    { key: 'period', h: tr('Période'), cell: (i) => (i.period_from ? `${day(i.period_from)} → ${day(i.period_to)}` : '—') },
    { key: 'n', h: tr('Transports'), cell: (i) => new Set(i.carrier_invoice_lines.filter((l) => l.shipment_id && l.kind === 'transport').map((l) => l.shipment_id)).size },
    { key: 'total', h: tr('Total HT'), cell: (i) => <b className="whitespace-nowrap">{fmtMoney(i.total_ht ?? i.carrier_invoice_lines.reduce((t, l) => t + Number(l.amount), 0), { min: 2 })}</b> },
    { key: 'st', h: tr('Statut'), cell: (i) => <span className={`rounded-full text-xs font-medium px-2 py-0.5 whitespace-nowrap ${STATUS[i.status].cls}`}>{tText(STATUS[i.status].label)}</span> },
  ];
  return (
    <>
      <PageHeader title={tr('Factures transporteurs')} subtitle={tr('Une fiche par facture : un transport ou un relevé de plusieurs, frais annexes compris.')}
        actions={<>
          <Btn variant="ghost" onClick={() => navigate('/app/transport')}><ArrowLeft size={15} /> {tr('Contrôle transport')}</Btn>
          <Btn onClick={() => navigate('/app/transport/factures/nouveau')}><Plus size={15} /> {tr('Saisir une facture')}</Btn>
        </>} />
      <div className="px-4 md:px-8 py-5 space-y-4">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <div className="flex flex-wrap gap-2">
          {[['', tr('Toutes')], ...Object.entries(STATUS).map(([k, v]) => [k, tText(v.label)])].map(([k, l]) => (
            <button key={k} onClick={() => setStatus(k)} className={`rounded-full px-3 py-1 text-sm border ${status === k ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}>{l}</button>
          ))}
        </div>
        {list === null ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-400" /></div>
          : !shown.length ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              <FileText className="mx-auto mb-2 text-slate-300" />
              {tr('Aucune facture. Saisissez la première : un transport, ou le relevé mensuel du transporteur.')}
            </div>
          ) : (
            <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
              <ResizableTable id="carrier-invoices" rows={shown} columns={cols} onRowClick={(i) => navigate(`/app/transport/factures/${i.id}`)}
                theadClass="bg-slate-50 text-left text-xs text-slate-500" thClass="px-4 py-2 font-medium" />
            </section>
          )}
      </div>
    </>
  );
}
