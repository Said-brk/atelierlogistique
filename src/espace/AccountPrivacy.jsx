// Mon compte › Vos données (RGPD) : export de portabilité (JSON) et suppression définitive du compte.
// La suppression explique d'abord, entreprise par entreprise, ce qui va se passer :
//   seul membre → l'entreprise et ses données sont effacées ; propriétaire avec une équipe → choisir
//   le nouveau propriétaire ; sinon → on quitte l'entreprise, les données restent à l'équipe.

import { useState } from 'react';
import { Download, Trash2, Loader2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { accountDeletionPreview, deleteMyAccount, exportMyData } from './data';
import { Btn } from './ui';
import { useT } from '../shared/i18n/I18nProvider.jsx';

export const ACCOUNT_DELETED_FLAG = 'al.account_deleted';

function download(name, obj) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AccountPrivacy({ user }) {
  const t = useT();
  const [busy, setBusy] = useState(null); // 'export' | 'preview' | 'delete'
  const [err, setErr] = useState(null);
  const [preview, setPreview] = useState(null);
  const [succ, setSucc] = useState({});
  const [confirm, setConfirm] = useState('');

  const doExport = async () => {
    setBusy('export'); setErr(null);
    try { download(`atelier-logistique-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`, await exportMyData(user)); }
    catch (e) { setErr(e.message); } finally { setBusy(null); }
  };
  const openDelete = async () => {
    setBusy('preview'); setErr(null);
    try {
      const p = await accountDeletionPreview();
      setPreview(p);
      setSucc(Object.fromEntries(p.organizations.filter((o) => o.action === 'transfer').map((o) => [o.org_id, o.members[0]?.user_id ?? ''])));
    } catch (e) { setErr(e.message); } finally { setBusy(null); }
  };
  const doDelete = async () => {
    setBusy('delete'); setErr(null);
    try {
      await deleteMyAccount({ confirm, successors: succ, deleteOrgIds: preview.organizations.filter((o) => o.action === 'delete').map((o) => o.org_id) });
      try { sessionStorage.setItem(ACCOUNT_DELETED_FLAG, '1'); } catch { /* navigation privée */ }
      window.location.replace('/');
    } catch (e) { setErr(e.message); setBusy(null); }
  };

  const ok = preview && confirm.trim().toLowerCase() === String(preview.email ?? '').toLowerCase()
    && preview.organizations.every((o) => o.action !== 'transfer' || succ[o.org_id]);

  return (
    <div className="pt-3 border-t border-slate-100 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><ShieldCheck size={15} /> {t('Vos données')}</div>
      <p className="text-xs text-slate-500">{t('Téléchargez une copie de vos données (format JSON), ou supprimez définitivement votre compte.')}</p>
      <div className="flex flex-wrap gap-2">
        <Btn variant="ghost" onClick={doExport} disabled={!!busy}>{busy === 'export' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {t('Télécharger mes données')}</Btn>
        {!preview && <button type="button" onClick={openDelete} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-red-600 hover:text-red-700 disabled:opacity-50">
          {busy === 'preview' ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} {t('Supprimer mon compte')}</button>}
      </div>

      {preview && (
        <div className="rounded-lg border border-red-200 bg-red-50/60 p-4 space-y-3" data-testid="delete-account">
          <div className="flex items-start gap-2 text-sm text-red-800"><AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <span>{t('Suppression définitive : votre compte de connexion, vos accès et vos invitations sont effacés. Cette action est irréversible.')}</span></div>
          {preview.organizations.length > 0 && (
            <ul className="space-y-2">
              {preview.organizations.map((o) => (
                <li key={o.org_id} className="rounded-md bg-white border border-slate-200 px-3 py-2 text-sm">
                  <div className="font-semibold text-slate-800">{o.name}</div>
                  {o.action === 'delete' && <div className="text-xs text-red-700">{t('Vous êtes seul : l’entreprise et toutes ses données ({s} chargements, {p} palettisations, tables de référence, photos, clés d’API) seront effacées.', { s: o.shipments, p: o.palletizations })}</div>}
                  {o.action === 'leave' && <div className="text-xs text-slate-600">{t('Vous quittez l’entreprise : ses données restent à l’équipe, votre nom n’y apparaît plus.')}</div>}
                  {o.action === 'transfer' && (
                    <label className="block text-xs text-slate-600 space-y-1">
                      <span>{t('Vous en êtes propriétaire : choisissez le nouveau propriétaire. Les données restent à l’équipe.')}</span>
                      <select value={succ[o.org_id] ?? ''} onChange={(e) => setSucc((s) => ({ ...s, [o.org_id]: e.target.value }))}
                        className="block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm">
                        {o.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.email}{m.role === 'admin' ? ` · ${t('administrateur')}` : ''}</option>)}
                      </select>
                    </label>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-500">{t('Pensez à télécharger vos données avant. Les sauvegardes techniques sont effacées à leur expiration.')}</p>
          <label className="block text-xs text-slate-600 space-y-1">
            <span>{t('Pour confirmer, saisissez votre adresse e-mail : {e}', { e: preview.email })}</span>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="email" autoComplete="off" spellCheck={false}
              className="block w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm" aria-label={t('Adresse e-mail de confirmation')} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Btn variant="danger" onClick={doDelete} disabled={!ok || !!busy}>{busy === 'delete' ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} {t('Supprimer définitivement')}</Btn>
            <Btn variant="ghost" onClick={() => { setPreview(null); setConfirm(''); }} disabled={!!busy}>{t('Annuler')}</Btn>
          </div>
        </div>
      )}
      {err && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">{err}</div>}
    </div>
  );
}
