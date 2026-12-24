// /app/transport/factures/:id (ou /nouveau) : fiche d'une facture transporteur.
//   Fiche (transporteur, n°, date, période, total HT annoncé) · transports facturés (montant, gazole, quantité)
//   · frais annexes · collage Excel simplifié · contrôles automatiques · statut (à contrôler, bon à payer, en litige).

import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, Save, Plus, Trash2, ClipboardPaste, ListChecks, AlertTriangle, CheckCircle2, Info, XCircle, ArrowLeft, Equal } from 'lucide-react';
import { useEspace } from '../useEspace';
import useReferences from '../useReferences';
import {
  getCarrierInvoice, saveCarrierInvoice, deleteCarrierInvoice, carrierShipments, shipmentsByRefs, invoicedElsewhere, shipmentsByIdList as shipmentsByIds,
} from '../data';
import { PageHeader, Btn } from '../ui';
import { checkInvoice, parseQuickLines, LINE_KINDS, STATUS } from '../transport/invoice';
import { tolerance } from '../transport/control';
import { t as tr, tText, numLocale } from '../../shared/i18n/core';
import { fmtMoney, parseNumber, currencySymbol } from '../../shared/units/units';
import ScrollX from '../../shared/ui/ScrollX';

const iso = (d) => d.toISOString().slice(0, 10);
const prevMonth = () => { const n = new Date(); return [iso(new Date(Date.UTC(n.getFullYear(), n.getMonth() - 1, 1))), iso(new Date(Date.UTC(n.getFullYear(), n.getMonth(), 0)))]; };
const num = (s) => { if (s === '' || s == null) return null; const v = typeof s === 'number' ? s : parseNumber(String(s)); return v == null || !Number.isFinite(v) ? null : Math.round(v * 1000) / 1000; };
const txt = (v) => (v == null ? '' : String(v).replace('.', numLocale().startsWith('fr') ? ',' : '.'));
const eur = (v) => fmtMoney(v, { min: 2 });
const day = (s) => new Date(s.departure_at ?? s.created_at).toLocaleDateString(numLocale(), { day: '2-digit', month: '2-digit' });
const input = 'w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm';
const cell = 'w-24 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-sm text-right font-jetbrains';

export default function CarrierInvoiceEditor() {
  const { id } = useParams();
  const isNew = id === 'nouveau';
  const { org } = useEspace();
  const refs = useReferences();
  const navigate = useNavigate();
  const carriers = useMemo(() => (refs.items ?? []).filter((i) => i.kind === 'carrier' && i.active).sort((a, b) => a.label.localeCompare(b.label)), [refs.items]);
  const [p0, p1] = prevMonth();
  const [form, setForm] = useState(isNew ? { carrier: '', number: '', invoice_date: iso(new Date()), period_from: p0, period_to: p1, total_ht: '', status: 'to_check', note: '' } : null);
  const [ships, setShips] = useState({});          // id → chargement
  const [tl, setTl] = useState([]);                // [{ shipment_id, transport, fuel, qty }]
  const [xl, setXl] = useState([]);                // [{ kind, shipment_id, label, amount }]
  const [period, setPeriod] = useState(null);      // tous les chargements de la période (tous transporteurs)
  const [periodErr, setPeriodErr] = useState('');
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(() => new Set());
  const [elsewhere, setElsewhere] = useState({});
  const [paste, setPaste] = useState(null);        // texte du collage (null = fermé)
  const [pasteMsg, setPasteMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setSaved(''); };

  // Lecture d'une facture existante.
  useEffect(() => {
    if (isNew) return;
    getCarrierInvoice(id).then(async (inv) => {
      setForm({ ...inv, total_ht: txt(inv.total_ht), note: inv.note ?? '' });
      const ids = [...new Set(inv.lines.map((l) => l.shipment_id).filter(Boolean))];
      const list = ids.length ? await shipmentsByIds(org.id, ids) : [];
      setShips(Object.fromEntries(list.map((s) => [s.id, s])));
      const t = new Map();
      const x = [];
      for (const l of inv.lines) {
        if (l.shipment_id && (l.kind === 'transport' || l.kind === 'fuel')) {
          const r = t.get(l.shipment_id) ?? { shipment_id: l.shipment_id, code: l.shipment_code, transport: '', fuel: '', qty: '' };
          if (l.kind === 'transport') { r.transport = txt(l.amount); r.qty = txt(l.qty); } else r.fuel = txt(l.amount);
          t.set(l.shipment_id, r);
        } else x.push({ kind: l.kind, shipment_id: l.shipment_id ?? '', label: l.label ?? '', amount: txt(l.amount) });
      }
      setTl([...t.values()]); setXl(x);
    }).catch((e) => setError(e.message));
  }, [id, isNew, org.id]);

  // Chargements du transporteur sur la période (proposition + « pas encore facturés »).
  useEffect(() => {
    if (!form?.period_from || !form.period_to) { setPeriod(null); return; }
    let live = true; setPeriodErr('');
    carrierShipments(org.id, null, form.period_from, form.period_to).then((l) => live && setPeriod(l))
      .catch((e) => { if (live) { setPeriod([]); setPeriodErr(e.message); } });
    return () => { live = false; };
  }, [org.id, form?.period_from, form?.period_to]);
  const cands = useMemo(() => (period && form?.carrier ? period.filter((s) => s.carrier === form.carrier) : null), [period, form?.carrier]);

  // Doublons : ces chargements sont-ils déjà sur une autre facture ?
  const idsKey = tl.map((r) => r.shipment_id).sort().join(',');
  useEffect(() => {
    let live = true;
    invoicedElsewhere(org.id, idsKey ? idsKey.split(',') : [], isNew ? null : id).then((m) => live && setElsewhere(m)).catch(() => {});
    return () => { live = false; };
  }, [org.id, idsKey, id, isNew]);

  const lines = useMemo(() => [
    ...tl.flatMap((r) => [
      { kind: 'transport', shipment_id: r.shipment_id, shipment_code: ships[r.shipment_id]?.code ?? r.code, amount: num(r.transport), qty: num(r.qty) },
      ...(num(r.fuel) != null ? [{ kind: 'fuel', shipment_id: r.shipment_id, shipment_code: ships[r.shipment_id]?.code ?? r.code, amount: num(r.fuel) }] : []),
    ]),
    ...xl.map((x) => ({ kind: x.kind, shipment_id: x.shipment_id || null, shipment_code: x.shipment_id ? ships[x.shipment_id]?.code : null, label: x.label, amount: num(x.amount) })),
  ], [tl, xl, ships]);
  const inInvoice = new Set(tl.map((r) => r.shipment_id));
  const uninvoiced = (cands ?? []).filter((s) => !s.invoice_ref && !inInvoice.has(s.id));
  const check = useMemo(() => checkInvoice({
    lines: lines.filter((l) => l.amount != null), shipments: ships, totalHt: num(form?.total_ht), tolerancePct: tolerance(), elsewhere, uninvoiced,
  }), [lines, ships, form?.total_ht, elsewhere, uninvoiced.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const rowCheck = Object.fromEntries(check.rows.map((r) => [r.shipment_id, r]));

  const addShipments = (list) => {
    setShips((m) => ({ ...m, ...Object.fromEntries(list.map((s) => [s.id, s])) }));
    setTl((rows) => [...rows, ...list.filter((s) => !rows.some((r) => r.shipment_id === s.id)).map((s) => ({ shipment_id: s.id, code: s.code, transport: '', fuel: '', qty: '' }))]);
    setSaved('');
  };
  const addPicked = () => { addShipments((period ?? []).filter((s) => picked.has(s.id))); setPicked(new Set()); setPicking(false); };
  const dayLong = (d) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(numLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const addPeriod = () => addShipments((cands ?? []).filter((s) => !inInvoice.has(s.id) && !s.invoice_ref));
  const copyTheoretical = () => setTl((rows) => rows.map((r) => (r.transport === '' && ships[r.shipment_id]?.carrier_cost != null ? { ...r, transport: txt(Number(ships[r.shipment_id].carrier_cost)) } : r)));
  const setRow = (sid, patch) => { setTl((rows) => rows.map((r) => (r.shipment_id === sid ? { ...r, ...patch } : r))); setSaved(''); };

  const importPaste = async () => {
    const p = parseQuickLines(paste ?? '');
    if (!p.lines.length) { setPasteMsg(p.errors[0] ?? tr('Rien à importer.')); return; }
    setBusy(true);
    try {
      const found = await shipmentsByRefs(org.id, p.lines.map((l) => l.ref));
      const key = (s) => String(s ?? '').trim().toUpperCase();
      const by = new Map(); for (const s of found) { by.set(key(s.code), s); if (s.external_id) by.set(key(s.external_id), s); }
      const ok = []; const unknown = [];
      for (const l of p.lines) { const s = by.get(key(l.ref)); if (s) ok.push([s, l]); else unknown.push(l.ref); }
      setShips((m) => ({ ...m, ...Object.fromEntries(ok.map(([s]) => [s.id, s])) }));
      setTl((rows) => {
        const out = [...rows];
        for (const [s, l] of ok) {
          const i = out.findIndex((r) => r.shipment_id === s.id);
          const r = { shipment_id: s.id, code: s.code, transport: txt(l.amount), fuel: i >= 0 ? out[i].fuel : '', qty: l.qty != null ? txt(l.qty) : (i >= 0 ? out[i].qty : '') };
          if (i >= 0) out[i] = r; else out.push(r);
        }
        return out;
      });
      setPasteMsg(unknown.length ? tr('{n} ligne(s) ajoutée(s). Références inconnues : {r}', { n: ok.length, r: unknown.slice(0, 10).join(', ') }) : '');
      if (!unknown.length && !p.errors.length) setPaste(null);
      else if (p.errors.length) setPasteMsg((m) => `${m} ${p.errors.slice(0, 3).join(' · ')}`.trim());
      setSaved('');
    } catch (e) { setPasteMsg(e.message); } finally { setBusy(false); }
  };

  const save = async (status) => {
    setError('');
    if (!form.carrier) { setError(tr('Choisissez le transporteur.')); return; }
    if (!form.number.trim()) { setError(tr('Saisissez le n° de facture.')); return; }
    if (num(form.total_ht) === undefined) { setError(tr('Total HT illisible.')); return; }
    if (lines.some((l) => l.kind === 'transport' && l.amount == null)) { setError(tr('Saisissez le montant de chaque transport (ou retirez la ligne).')); return; }
    setBusy(true);
    try {
      const nid = await saveCarrierInvoice(org.id, { ...form, id: isNew ? null : id, total_ht: num(form.total_ht), status: status ?? form.status }, lines);
      if (status) setForm((f) => ({ ...f, status }));
      setSaved(tr('Facture enregistrée.'));
      if (isNew) navigate(`/app/transport/factures/${nid}`, { replace: true });
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(tr('Supprimer cette facture ? Les montants facturés des chargements seront retirés.'))) return;
    setBusy(true);
    try { await deleteCarrierInvoice(id); navigate('/app/transport/factures', { replace: true }); } catch (e) { setError(e.message); setBusy(false); }
  };

  if (!form) return <div className="flex justify-center py-20">{error ? <div className="text-sm text-red-700">{error}</div> : <Loader2 className="animate-spin text-slate-400" />}</div>;
  const st = STATUS[form.status];
  const ICON = { error: XCircle, warn: AlertTriangle, info: Info };
  const CLS = { error: 'text-red-700', warn: 'text-amber-700', info: 'text-slate-600' };
  return (
    <>
      <PageHeader title={isNew ? tr('Nouvelle facture') : tr('Facture {n}', { n: form.number })}
        subtitle={<span className="inline-flex items-center gap-2">{carriers.find((c) => c.code === form.carrier)?.label ?? ''}
          {!isNew && <span className={`rounded-full text-xs font-medium px-2 py-0.5 ${st.cls}`}>{tText(st.label)}</span>}</span>}
        actions={<>
          <Btn variant="ghost" onClick={() => navigate('/app/transport/factures')}><ArrowLeft size={15} /> {tr('Factures')}</Btn>
          {!isNew && form.status !== 'approved' && <Btn variant="ghost" onClick={() => save('approved')} disabled={busy}><CheckCircle2 size={15} /> {tr('Bon à payer')}</Btn>}
          {!isNew && form.status !== 'disputed' && <Btn variant="ghost" onClick={() => save('disputed')} disabled={busy}><AlertTriangle size={15} /> {tr('En litige')}</Btn>}
          {!isNew && form.status !== 'to_check' && <Btn variant="ghost" onClick={() => save('to_check')} disabled={busy}>{tr('À contrôler')}</Btn>}
          <Btn onClick={() => save()} disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {tr('Enregistrer')}</Btn>
        </>} />
      <div className="px-4 md:px-8 py-5 space-y-4 max-w-6xl">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {saved && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 flex items-center gap-2"><CheckCircle2 size={16} /> {saved}</div>}

        <section className="rounded-xl bg-white border border-slate-200 p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs text-slate-500 space-y-1"><span>{tr('Transporteur')}</span>
            <select value={form.carrier} onChange={(e) => set({ carrier: e.target.value })} className={input} aria-label={tr('Transporteur')}>
              <option value="">{tr('Choisir…')}</option>
              {carriers.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select></label>
          <label className="text-xs text-slate-500 space-y-1"><span>{tr('N° de facture')}</span>
            <input value={form.number} onChange={(e) => set({ number: e.target.value })} className={input} maxLength={60} placeholder="F-2026-118" /></label>
          <label className="text-xs text-slate-500 space-y-1"><span>{tr('Date de facture')}</span>
            <input type="date" value={form.invoice_date} onChange={(e) => set({ invoice_date: e.target.value })} className={input} /></label>
          <label className="text-xs text-slate-500 space-y-1"><span>{tr('Période du')}</span>
            <input type="date" value={form.period_from ?? ''} onChange={(e) => set({ period_from: e.target.value })} className={input} /></label>
          <label className="text-xs text-slate-500 space-y-1"><span>{tr('au')}</span>
            <input type="date" value={form.period_to ?? ''} onChange={(e) => set({ period_to: e.target.value })} className={input} /></label>
          <label className="text-xs text-slate-500 space-y-1"><span>{tr('Total HT annoncé ({c})', { c: currencySymbol() })}</span>
            <input value={form.total_ht} onChange={(e) => set({ total_ht: e.target.value })} inputMode="decimal" className={`${input} font-jetbrains`} placeholder="0,00" /></label>
          <label className="text-xs text-slate-500 space-y-1 sm:col-span-2 lg:col-span-3"><span>{tr('Note')}</span>
            <input value={form.note} onChange={(e) => set({ note: e.target.value })} className={input} maxLength={2000} /></label>
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-4 space-y-3" data-testid="invoice-check">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { l: tr('Total des lignes'), v: eur(check.total) },
              { l: tr('Coût théorique'), v: eur(check.theoretical) },
              { l: tr('Écart transports'), v: eur(check.gap), cls: check.gap > 0.005 ? 'text-red-700' : check.gap < -0.005 ? 'text-emerald-700' : '' },
              { l: tr('Frais annexes'), v: eur(check.extras), cls: check.extras > 0 ? 'text-amber-700' : '' },
            ].map((k) => (
              <div key={k.l}><div className="font-jetbrains text-[10px] uppercase text-slate-400">{k.l}</div><div className={`font-bricolage font-bold text-xl ${k.cls ?? 'text-slate-900'}`}>{k.v}</div></div>
            ))}
          </div>
          {check.alerts.length > 0 && (
            <ul className="space-y-1">
              {check.alerts.map((a) => { const I = ICON[a.level]; return <li key={a.text} className={`flex items-start gap-2 text-sm ${CLS[a.level]}`}><I size={15} className="shrink-0 mt-0.5" /> <span>{a.text}</span></li>; })}
            </ul>
          )}
        </section>

        <section className="rounded-xl bg-white border border-slate-200 overflow-clip">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2">
            <div className="font-semibold text-slate-900 text-sm flex-1">{tr('Transports facturés')} <span className="text-slate-400 font-normal">· {tl.length}</span></div>
            <Btn variant="ghost" onClick={addPeriod} disabled={!cands?.length}><ListChecks size={15} /> {tr('Ajouter les chargements de la période')}{cands ? ` (${uninvoiced.length})` : ''}</Btn>
            <Btn variant="ghost" onClick={() => setPicking((v) => !v)} disabled={!period?.length}><ListChecks size={15} /> {tr('Choisir…')}</Btn>
            <Btn variant="ghost" onClick={() => { setPaste(paste == null ? '' : null); setPasteMsg(''); }}><ClipboardPaste size={15} /> {tr('Coller depuis Excel')}</Btn>
            <Btn variant="ghost" onClick={copyTheoretical} disabled={!tl.some((r) => r.transport === '')} title={tr('Recopier le coût théorique dans les montants vides')}><Equal size={15} /> {tr('= théorique')}</Btn>
          </div>
          {periodErr && <div className="px-4 py-2 text-xs text-red-700 bg-red-50 border-b border-red-100">{periodErr}</div>}
          {form.carrier && cands && !cands.length && period && (
            <div className="px-4 py-2 text-xs text-amber-800 bg-amber-50 border-b border-amber-100" data-testid="period-hint">
              {period.length
                ? tr('Aucun chargement de ce transporteur du {a} au {b}, mais {n} autre(s) sur la période (sans transporteur ou autre transporteur) : utilisez « Choisir… ».', { a: dayLong(form.period_from), b: dayLong(form.period_to), n: period.length })
                : tr('Aucun chargement du {a} au {b}. La date retenue est la date de départ, sinon la date de création du chargement.', { a: dayLong(form.period_from), b: dayLong(form.period_to) })}
            </div>
          )}
          {picking && period?.length > 0 && (
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 space-y-2" data-testid="picker">
              <p className="text-xs text-slate-500">{tr('Chargements du {a} au {b} (date de départ, sinon de création).', { a: dayLong(form.period_from), b: dayLong(form.period_to) })}</p>
              <div className="max-h-72 overflow-y-auto rounded-md border border-slate-200 bg-white divide-y divide-slate-100">
                {[...period].sort((a, b) => (a.carrier === form.carrier ? 0 : 1) - (b.carrier === form.carrier ? 0 : 1)).map((s) => {
                  const on = inInvoice.has(s.id);
                  return (
                    <label key={s.id} className={`flex items-center gap-3 px-3 py-1.5 text-sm ${on ? 'opacity-50' : 'cursor-pointer hover:bg-slate-50'}`}>
                      <input type="checkbox" disabled={on} checked={on || picked.has(s.id)} onChange={(e) => setPicked((p) => { const n = new Set(p); if (e.target.checked) n.add(s.id); else n.delete(s.id); return n; })} />
                      <span className="font-jetbrains text-xs text-blue-700 w-20 shrink-0">{s.code}</span>
                      <span className="text-slate-500 w-12 shrink-0">{day(s)}</span>
                      <span className="flex-1 min-w-0 truncate text-slate-700">{s.label}</span>
                      {!s.carrier ? <span className="text-[11px] rounded-full bg-amber-50 text-amber-800 px-2 py-0.5">{tr('sans transporteur')}</span>
                        : s.carrier !== form.carrier ? <span className="text-[11px] rounded-full bg-slate-100 text-slate-600 px-2 py-0.5">{carriers.find((c) => c.code === s.carrier)?.label ?? s.carrier}</span> : null}
                      {s.invoice_ref && <span className="text-[11px] rounded-full bg-red-50 text-red-700 px-2 py-0.5">{tr('facturé {f}', { f: s.invoice_ref })}</span>}
                    </label>
                  );
                })}
              </div>
              <Btn onClick={addPicked} disabled={!picked.size}>{tr('Ajouter la sélection ({n})', { n: picked.size })}</Btn>
            </div>
          )}
          {paste != null && (
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 space-y-2">
              <p className="text-xs text-slate-500">{tr('Une ligne par transport : référence (CH-… ou réf. WMS / ERP), montant, puis MPL facturés si besoin. Copiez les colonnes depuis Excel ou le PDF.')}</p>
              <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} className={`${input} font-jetbrains`} placeholder={'CH-0012\t685,40\t6,8\nCH-0013\t412,00'} aria-label={tr('Lignes à coller')} />
              <div className="flex flex-wrap items-center gap-2">
                <Btn onClick={importPaste} disabled={busy || !paste.trim()}>{tr('Ajouter les lignes')}</Btn>
                {pasteMsg && <span className="text-xs text-amber-700">{pasteMsg}</span>}
              </div>
            </div>
          )}
          {!tl.length ? (
            <div className="px-4 py-8 text-center text-sm text-slate-500">
              {form.carrier ? tr('Ajoutez les chargements de la période, ou collez les lignes de la facture.') : tr('Choisissez d’abord le transporteur et la période.')}
            </div>
          ) : (
            <ScrollX>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500">
                  <tr>{[tr('Chargement'), tr('Départ'), tr('MPL'), tr('Théorique'), tr('Transport'), tr('Gazole'), tr('MPL facturés'), tr('Écart'), ''].map((h, i) => <th key={i} className="px-3 py-2 font-medium whitespace-nowrap">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {tl.map((r) => {
                    const s = ships[r.shipment_id]; const c = rowCheck[r.shipment_id];
                    return (
                      <tr key={r.shipment_id} className="border-t border-slate-100">
                        <td className="px-3 py-1.5 whitespace-nowrap"><a href={`/app/chargements/${s?.code ?? r.code}`} className="font-jetbrains text-xs text-blue-700 hover:underline">{s?.code ?? r.code ?? '—'}</a>
                          {c?.duplicates.length > 0 && <span className="ml-1.5 rounded-full bg-red-50 text-red-700 text-[10px] font-semibold px-1.5 py-0.5" title={tr('Déjà sur la facture {f}', { f: c.duplicates.join(', ') })}>{tr('doublon')}</span>}</td>
                        <td className="px-3 py-1.5 text-slate-600">{s ? day(s) : '—'}</td>
                        <td className="px-3 py-1.5 font-jetbrains text-xs">{s?.summary?.ldm != null ? Number(s.summary.ldm).toLocaleString(numLocale(), { maximumFractionDigits: 1 }) : '—'}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">{s?.carrier_cost != null ? eur(Number(s.carrier_cost)) : '—'}</td>
                        <td className="px-3 py-1.5"><input value={r.transport} onChange={(e) => setRow(r.shipment_id, { transport: e.target.value })} inputMode="decimal" className={cell} aria-label={tr('Transport {c}', { c: s?.code ?? '' })} /></td>
                        <td className="px-3 py-1.5"><input value={r.fuel} onChange={(e) => setRow(r.shipment_id, { fuel: e.target.value })} inputMode="decimal" className={cell} placeholder="—" aria-label={tr('Gazole {c}', { c: s?.code ?? '' })} /></td>
                        <td className="px-3 py-1.5"><input value={r.qty} onChange={(e) => setRow(r.shipment_id, { qty: e.target.value })} inputMode="decimal" className={`${cell} w-20 ${c?.qtyOver ? 'border-red-400 text-red-700' : ''}`} placeholder="—" aria-label={tr('MPL facturés {c}', { c: s?.code ?? '' })} /></td>
                        <td className={`px-3 py-1.5 whitespace-nowrap ${c?.flag === 'over' ? 'text-red-700 font-semibold' : c?.flag === 'under' ? 'text-amber-700' : 'text-slate-600'}`}>
                          {c?.gap != null && num(r.transport) != null ? `${c.gap > 0 ? '+' : ''}${eur(c.gap)}` : '—'}</td>
                        <td className="px-2"><button onClick={() => { setTl((rows) => rows.filter((x) => x.shipment_id !== r.shipment_id)); setSaved(''); }} className="p-1 text-slate-400 hover:text-red-600" aria-label={tr('Retirer')}><Trash2 size={15} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ScrollX>
          )}
        </section>

        <section className="rounded-xl bg-white border border-slate-200 overflow-clip">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <div className="font-semibold text-slate-900 text-sm flex-1">{tr('Frais annexes et autres lignes')} <span className="text-slate-400 font-normal">· {xl.length}</span></div>
            <Btn variant="ghost" onClick={() => { setXl((x) => [...x, { kind: 'waiting', shipment_id: '', label: '', amount: '' }]); setSaved(''); }}><Plus size={15} /> {tr('Ajouter une ligne')}</Btn>
          </div>
          {xl.length > 0 && (
            <div className="divide-y divide-slate-100">
              {xl.map((x, i) => (
                <div key={i} className="px-4 py-2 grid gap-2 grid-cols-2 sm:grid-cols-[10rem_10rem_1fr_7rem_2rem] items-center">
                  <select value={x.kind} onChange={(e) => setXl((l) => l.map((y, j) => (j === i ? { ...y, kind: e.target.value } : y)))} className={input} aria-label={tr('Type')}>
                    {LINE_KINDS.filter((k) => k.value !== 'transport').map((k) => <option key={k.value} value={k.value}>{tText(k.label)}</option>)}
                  </select>
                  <select value={x.shipment_id} onChange={(e) => setXl((l) => l.map((y, j) => (j === i ? { ...y, shipment_id: e.target.value } : y)))} className={input} aria-label={tr('Chargement')}>
                    <option value="">{tr('Toute la facture')}</option>
                    {tl.map((r) => <option key={r.shipment_id} value={r.shipment_id}>{ships[r.shipment_id]?.code ?? r.code}</option>)}
                  </select>
                  <input value={x.label} onChange={(e) => setXl((l) => l.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} className={`${input} col-span-2 sm:col-span-1`} placeholder={tr('Libellé (ex. attente 2 h quai B)')} maxLength={200} />
                  <input value={x.amount} onChange={(e) => setXl((l) => l.map((y, j) => (j === i ? { ...y, amount: e.target.value } : y)))} inputMode="decimal" className={`${input} font-jetbrains text-right`} placeholder="0,00" aria-label={tr('Montant')} />
                  <button onClick={() => setXl((l) => l.filter((_, j) => j !== i))} className="p-1 text-slate-400 hover:text-red-600 justify-self-end" aria-label={tr('Retirer')}><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          )}
        </section>

        {!isNew && <div className="pt-2"><button onClick={remove} disabled={busy} className="text-sm text-red-600 hover:text-red-700 inline-flex items-center gap-1.5"><Trash2 size={14} /> {tr('Supprimer la facture')}</button></div>}
      </div>
    </>
  );
}

