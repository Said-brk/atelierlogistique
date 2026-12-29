// /app/parametres : tout le paramétrage, en onglets.
//   Entreprise · Tables de référence · Équipe · API et notifications · Mon compte

import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Building2, UserRound, LogOut, Save, Loader2, Users, KeyRound, Database, Languages, CheckCircle2 } from 'lucide-react';
import { useEspace } from '../useEspace';
import { renameOrganization, saveOrganizationUnits, signOut, ROLES } from '../data';
import UnitsPicker from '../UnitsPicker';
import { prefsOf } from '../../shared/units/units';
import { PageHeader, Btn } from '../ui';
import PasswordForm, { hasPassword } from '../PasswordForm';
import { usesSso, saveAccountLang, saveAccountName } from '../../shared/account/supabase';
import { cleanName, nameFields, NAME_MAX } from '../../shared/account/displayName';
import { useT, useLang } from '../../shared/i18n/I18nProvider.jsx';
import { N_ } from '../../shared/i18n/core';
import LangSwitch from '../../shared/i18n/LangSwitch';
import { rememberLang } from '../../shared/i18n/userLang';
import TeamPage from './TeamPage';
import AccountPrivacy from '../AccountPrivacy';
import ApiKeysPage from './ApiKeysPage';
import ReferencesPage from './ReferencesPage';

export const SETTINGS_TABS = [
  { to: '/app/parametres', end: true, icon: Building2, label: N_('Entreprise') },
  { to: '/app/parametres/references', icon: Database, label: N_('Tables de référence') },
  { to: '/app/parametres/equipe', icon: Users, label: N_('Équipe') },
  { to: '/app/parametres/api', icon: KeyRound, label: N_('API et notifications') },
  { to: '/app/parametres/compte', icon: UserRound, label: N_('Mon compte') },
];

/** Données de démonstration : retirer (ou ajouter, si l'entreprise n'a encore aucun chargement). */
function DemoDataCard({ org }) {
  const t = useT();
  const [st, setSt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const load = () => import('../demo/demoData').then((m) => m.demoStatus(org.id)).then(setSt).catch(() => setSt(null));
  useEffect(() => { load(); }, [org.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!st || (!st.present && !st.empty)) return null;
  const run = async (fn, done) => {
    setBusy(true); setMsg('');
    try { const m = await import('../demo/demoData'); await fn(m); setMsg(done); await load(); } catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  return (
    <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-2 max-w-xl" data-demo-card>
      <div className="flex items-center gap-2 font-semibold text-slate-900"><Database size={17} /> {t('Données de démonstration')}</div>
      {st.present ? (
        <>
          <p className="text-sm text-slate-600">{t('Les chargements et palettisations « DÉMO », les agences, zones, tournées et transporteurs d’exemple sont dans votre espace.')}</p>
          <Btn variant="ghost" disabled={busy} onClick={() => window.confirm(t('Retirer toutes les données de démonstration ? Vos propres données ne sont pas touchées.')) // eslint-disable-line no-alert
            && run((m) => m.removeDemoData(org.id), t('Données de démonstration retirées.'))}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : null} {t('Retirer les données de démonstration')}</Btn>
          {st.surplus > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5" data-demo-surplus>
              <p className="text-sm text-slate-600">{t('{n} chargement(s) d’exemple en trop (historique, camions du jour). Version allégée : 4 chargements, dont 2 remplis par une palettisation, et 3 palettisations. Vos tables de référence et vos propres documents ne changent pas.', { n: st.surplus })}</p>
              <Btn disabled={busy} onClick={() => window.confirm(t('Supprimer {n} chargement(s) d’exemple ? Cette suppression est définitive.', { n: st.surplus })) // eslint-disable-line no-alert
                && run((m) => m.lightenDemoData(org.id, t.lang), t('Données de démonstration allégées.'))}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : null} {t('Alléger les données de démonstration')}</Btn>
            </div>
          )}
          {st.ssccMissing && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <p className="text-sm text-slate-600">{t('Nouveaux exemples : sites, articles (GTIN) et GLN pour les étiquettes SSCC, chargements remplis par une palettisation avec liste de colisage.')}</p>
              <Btn variant="ghost" disabled={busy} onClick={() => run((m) => m.completeDemoSscc(org.id, t.lang), t('Exemples ajoutés.'))}>{t('Ajouter les nouveaux exemples')}</Btn>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">{t('Espace encore vide : ajoutez des exemples (agences, zones, transporteurs avec tarifs, 4 chargements, 3 palettisations) pour découvrir l’outil.')}</p>
          <Btn variant="ghost" disabled={busy} onClick={() => run((m) => m.seedDemoData(org.id, t.lang), t('Données de démonstration ajoutées.'))}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : null} {t('Ajouter les données de démonstration')}</Btn>
        </>
      )}
      {msg && <div className="text-sm text-slate-600">{msg}</div>}
    </section>
  );
}

function CompanyTab() {
  const { org, reloadOrgs } = useEspace();
  const t = useT();
  const [name, setName] = useState(org.name);
  const [prefs, setPrefs] = useState(() => prefsOf(org, t.lang));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const admin = org.role === 'owner' || org.role === 'admin';
  const save = async () => {
    setBusy(true); setMsg('');
    try {
      await renameOrganization(org.id, name);
      const before = prefsOf(org, t.lang);
      if (prefs.units !== before.units || prefs.currency !== before.currency || org.units == null) await saveOrganizationUnits(org.id, prefs);
      await reloadOrgs(); setMsg(t('Enregistré.'));
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  return (
    <>
    <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3 max-w-xl">
      <div className="flex items-center gap-2 font-semibold text-slate-900"><Building2 size={17} /> {t('Entreprise')}</div>
      <label className="block text-xs text-slate-500">{t('Nom')}
        <input value={name} onChange={(e) => setName(e.target.value)} disabled={!admin}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" /></label>
      <div className="space-y-1.5 pt-1">
        <div className="text-xs text-slate-500">{t('Unités et devise')}</div>
        <UnitsPicker value={prefs} onChange={setPrefs} disabled={!admin} />
        <div className="text-xs text-slate-400">{t('Saisie et affichage des dimensions, poids, volumes et montants. Les données enregistrées ne changent pas.')}</div>
      </div>
      <div className="text-sm text-slate-600">{t('Votre rôle :')} <b>{ROLES[org.role] ?? org.role}</b></div>
      <div className="text-sm text-slate-600">{t('Chargements conservés {n} jours, puis supprimés automatiquement.', { n: org.retention_days })}</div>
      {admin && <Btn onClick={save} disabled={busy || name.trim().length < 2}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {t('Enregistrer')}</Btn>}
      {msg && <div className="text-sm text-slate-600">{msg}</div>}
    </section>
    {admin && <DemoDataCard org={org} />}
    </>
  );
}

/** Prénom et nom : affichés sur le tableau de bord (« Bonjour Saïd Barko »). */
function NameSetting({ user }) {
  const t = useT();
  const [f, setF] = useState(() => nameFields(user));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const m = user.user_metadata ?? {};
  const changed = cleanName(f.firstName) !== cleanName(m.first_name) || cleanName(f.lastName) !== cleanName(m.last_name);
  const field = (k, label, autoComplete) => (
    <label className="block text-xs text-slate-500">{label}
      <input value={f[k]} maxLength={NAME_MAX} autoComplete={autoComplete} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setMsg(null); }}
        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200" /></label>
  );
  const save = async (e) => {
    e.preventDefault();
    if (!changed || busy) return;
    setBusy(true); setMsg(null);
    try { await saveAccountName(f.firstName, f.lastName); setF({ firstName: cleanName(f.firstName), lastName: cleanName(f.lastName) }); setMsg({ ok: true }); } catch (err) { setMsg({ ok: false, text: err.message }); }
    setBusy(false);
  };
  return (
    <form onSubmit={save} className="space-y-2" data-testid="account-name">
      <div className="grid sm:grid-cols-2 gap-3">
        {field('firstName', t('Prénom'), 'given-name')}
        {field('lastName', t('Nom de famille'), 'family-name')}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Btn type="submit" disabled={busy || !changed}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {t('Enregistrer')}</Btn>
        {msg?.ok && <span className="text-sm text-emerald-700 flex items-center gap-1"><CheckCircle2 size={14} /> {t('Enregistré.')}</span>}
        {msg && !msg.ok && <span className="text-sm text-red-700">{msg.text}</span>}
      </div>
      <div className="text-xs text-slate-500">{t('Affichés sur votre tableau de bord.')}</div>
    </form>
  );
}

/** Langue de l'interface : enregistrée sur le compte, appliquée tout de suite. */
function LanguageSetting() {
  const t = useT();
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const change = async (l) => {
    if (l === lang) return;
    setBusy(true); setMsg(null);
    try { await saveAccountLang(l); rememberLang(l); setMsg({ ok: true }); } catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  };
  return (
    <div className="space-y-2 pt-3 border-t border-slate-100">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-800"><Languages size={15} /> {t('Langue de l’interface')}</div>
      <div className="flex flex-wrap items-center gap-3">
        <LangSwitch value={lang} onChange={change} full disabled={busy} label={t('Langue de l’interface')} />
        {busy && <Loader2 size={15} className="animate-spin text-slate-400" />}
        {msg?.ok && <span className="text-sm text-emerald-700 flex items-center gap-1"><CheckCircle2 size={14} /> {t('Langue enregistrée.')}</span>}
        {msg && !msg.ok && <span className="text-sm text-red-700">{msg.text}</span>}
      </div>
      <div className="text-xs text-slate-500">{t('Tout l’espace, y compris le guide cariste (QR code). Les petits outils du catalogue (ZPL, DDMRP…) restent en français.')}</div>
    </div>
  );
}

function AccountTab() {
  const { user } = useEspace();
  const t = useT();
  const navigate = useNavigate();
  const provider = (user.app_metadata?.providers ?? []).includes('google') ? 'Google' : 'Microsoft';
  return (
    <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3 max-w-xl">
      <div className="flex items-center gap-2 font-semibold text-slate-900"><UserRound size={17} /> {t('Mon compte')}</div>
      <NameSetting user={user} />
      <div className="text-sm text-slate-600 pt-3 border-t border-slate-100">{user.email}</div>
      <div className="text-xs text-slate-500">{usesSso(user)
        ? (hasPassword(user) ? t('Connexion avec {p}, ou par e-mail et mot de passe.', { p: provider }) : t('Connexion avec {p}. Vous pouvez aussi définir un mot de passe.', { p: provider }))
        : hasPassword(user) ? t('Connexion par e-mail et mot de passe.') : t('Pas encore de mot de passe : définissez-en un pour vous connecter sans attendre d’e-mail.')}</div>
      <PasswordForm user={user} />
      <LanguageSetting />
      <div className="pt-3 border-t border-slate-100">
        <Btn variant="ghost" onClick={async () => { await signOut(); navigate('/', { replace: true }); }}><LogOut size={15} /> {t('Se déconnecter')}</Btn>
      </div>
      <AccountPrivacy user={user} />
    </section>
  );
}

export default function SettingsPage() {
  const t = useT();
  useEffect(() => { document.title = `${t('Paramètres')} | Atelier Logistique`; }, [t]);
  return (
    <>
      <PageHeader title={t('Paramètres')}>
        <nav className="px-5 sm:px-8 flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {SETTINGS_TABS.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.end}
              className={({ isActive }) => `shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-sm border-b-2 -mb-px ${isActive ? 'border-blue-600 text-blue-700 font-medium' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              <tab.icon size={15} /> {t(tab.label)}
            </NavLink>
          ))}
        </nav>
      </PageHeader>
      <Routes>
        <Route index element={<div className="px-5 sm:px-8 py-6 space-y-5"><CompanyTab /></div>} />
        <Route path="references/*" element={<ReferencesPage />} />
        <Route path="equipe" element={<TeamPage inSettings />} />
        <Route path="api" element={<ApiKeysPage inSettings />} />
        <Route path="compte" element={<div className="px-5 sm:px-8 py-6"><AccountTab /></div>} />
        <Route path="*" element={<Navigate to="/app/parametres" replace />} />
      </Routes>
    </>
  );
}
