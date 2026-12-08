// Pages de compte (chargées à la demande) : /connexion et /compte.
//   Connexion : e-mail + mot de passe. Créer un compte / mot de passe oublié : lien par e-mail puis mot de passe.
//   Compte : création de son entreprise, membres, déconnexion ; « Mes chargements » et clés d'API arrivent ensuite.

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, LogOut, Building2, Loader2, CheckCircle2, Truck, KeyRound, ArrowRight } from 'lucide-react';
import { getSupabase, accountEnabled, passwordStep, SSO_PROVIDERS, signInWithProvider } from './supabase';
import { translate, N_ } from '../i18n/core';
import '../i18n/dictionaries';
import { guestLang, rememberLang } from '../i18n/userLang';
import LangSwitch from '../i18n/LangSwitch';

const BLUE = '#2563EB';

function useNoIndex(title) {
  useEffect(() => {
    document.title = `${title} | Atelier Logistique`;
    let m = document.querySelector('meta[name="robots"]');
    const prev = m?.getAttribute('content');
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'robots'); document.head.appendChild(m); }
    m.setAttribute('content', 'noindex, nofollow');
    return () => { if (prev) m.setAttribute('content', prev); else m.remove(); };
  }, [title]);
}

function Shell({ children }) {
  return (
    <div className="min-h-[70vh] bg-slate-50 flex items-start justify-center px-4 py-12 sm:py-20">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

function Card({ children }) {
  return <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 sm:p-8">{children}</div>;
}

function Disabled() {
  return <Shell><Card><p className="text-slate-600 text-sm">Les comptes ne sont pas encore activés sur ce site. Les outils restent utilisables sans compte.</p></Card></Shell>;
}

/** Session Supabase courante (null = pas connecté, undefined = en cours de lecture). */
function useSession() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    let sub;
    getSupabase().then((sb) => {
      sb.auth.getSession().then(({ data }) => setSession(data.session ?? null));
      sub = sb.auth.onAuthStateChange((_e, s) => setSession(s ?? null)).data.subscription;
    }).catch(() => setSession(null));
    return () => sub?.unsubscribe();
  }, []);
  return session;
}

// Connexion : e-mail + mot de passe.
// Créer un compte / mot de passe oublié : adresse seule → lien par e-mail → page « Choisir mon mot de passe »
// (dans l'espace) → retour ici pour se connecter avec l'e-mail et le mot de passe.
// Langue : sélecteur FR / EN (mémorisé dans ce navigateur) ; à l'inscription, elle est enregistrée sur le compte.
const LOGIN_ERRORS = [
  [/invalid login credentials/i, N_('E-mail ou mot de passe incorrect.')],
  [/email not confirmed/i, N_('Adresse pas encore confirmée : ouvrez l’e-mail reçu et cliquez sur le lien.')],
  [/signups not allowed|user not found/i, N_('Aucun compte avec cette adresse : créez-en un.')],
  [/rate|limit|security purposes/i, N_('Trop de demandes : réessayez dans quelques minutes.')],
];
const loginError = (err) => LOGIN_ERRORS.find(([re]) => re.test(err?.message ?? ''))?.[1] ?? N_('Échec. Vérifiez l’adresse et réessayez.');

// Retour de Microsoft / Google en erreur (?error=…&error_description=…) : [clé, variables].
function ssoError(params) {
  const code = params.get('error'); const desc = params.get('error_description') ?? '';
  if (!code && !desc) return null;
  if (/consent|admin/i.test(desc)) return [N_('Votre organisation exige l’accord de son administrateur pour cette application. Demandez-le à votre service informatique, ou connectez-vous par e-mail.')];
  if (/email/i.test(desc)) return [N_('Le fournisseur n’a pas transmis votre adresse e-mail. Réessayez ou utilisez l’e-mail et le mot de passe.')];
  if (/access_denied|cancel/i.test(code + desc)) return [N_('Connexion annulée.')];
  return [N_('Connexion impossible : {d}.'), { d: desc || code }];
}

/** Logos officiels (couleurs de marque) des fournisseurs. */
function MicrosoftLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" /><rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" /><rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}
function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
const PROVIDERS = {
  google: { label: N_('Continuer avec Google'), Logo: GoogleLogo },
  azure: { label: N_('Continuer avec Microsoft'), Logo: MicrosoftLogo },
};

function SsoButtons({ onError, t }) {
  const [busy, setBusy] = useState('');
  const go = async (p) => {
    setBusy(p); onError(null);
    try { await signInWithProvider(p); } catch { setBusy(''); onError([N_('Connexion impossible pour le moment. Réessayez ou utilisez l’e-mail.')]); }
  };
  const list = SSO_PROVIDERS.filter((p) => PROVIDERS[p]);
  if (!list.length) return null;
  return (
    <div className="space-y-2 mb-5">
      {list.map((p) => {
        const { label, Logo } = PROVIDERS[p];
        return (
          <button key={p} type="button" onClick={() => go(p)} disabled={!!busy}
            className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60">
            {busy === p ? <Loader2 size={18} className="animate-spin" /> : <Logo />} {t(label)}
          </button>
        );
      })}
      <div className="flex items-center gap-3 pt-2 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />{t('ou avec votre e-mail')}<span className="h-px flex-1 bg-slate-200" /></div>
    </div>
  );
}

const fieldCls = 'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const TITLES = {
  login: [N_('Se connecter'), N_('Retrouvez vos chargements et palettisations. Les outils restent utilisables sans compte.')],
  signup: [N_('Créer un compte'), N_('Saisissez votre adresse : vous recevez un lien pour choisir votre mot de passe.')],
  forgot: [N_('Mot de passe oublié'), N_('Saisissez votre adresse : vous recevez un lien pour choisir un nouveau mot de passe.')],
};

export function LoginPage() {
  // ?lang=en (lien depuis les pages anglaises) : choix explicite, mémorisé.
  const [lang, setLangState] = useState(() => { const q = new URLSearchParams(window.location.search).get('lang'); if (q === 'en' || q === 'fr') { rememberLang(q); return q; } return guestLang(); });
  const t = (key, vars) => translate(lang, key, vars);
  useNoIndex(t('Connexion'));
  const navigate = useNavigate();
  const session = useSession();
  const params = new URLSearchParams(window.location.search);
  const ready = params.get('pret') === '1'; // retour après « Choisir mon mot de passe »
  const [mode, setMode] = useState(() => (params.get('mode') === 'inscription' ? 'signup' : 'login'));
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [state, setState] = useState(() => (ssoError(params) ? 'error' : 'idle')); // idle | sending | sent | error
  const [error, setError] = useState(() => ssoError(params)); // [clé, variables] | null
  // Nettoie l'URL après un retour en erreur de Microsoft / Google.
  useEffect(() => { if (params.get('error') || params.get('error_description')) window.history.replaceState(null, '', '/connexion'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  useEffect(() => { if (session) navigate('/app', { replace: true }); }, [session, navigate]);
  if (!accountEnabled) return <Disabled />;

  const setLang = (l) => { setLangState(l); rememberLang(l); };
  const switchTo = (m) => { setMode(m); setState('idle'); setError(null); };
  const submit = async (e) => {
    e.preventDefault();
    setState('sending'); setError(null);
    try {
      const sb = await getSupabase();
      if (mode === 'login') {
        const { error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
        navigate('/app', { replace: true });
        return;
      }
      // Créer un compte (ou adresse déjà inscrite) / mot de passe oublié : lien → choisir le mot de passe.
      // La langue choisie est enregistrée sur le nouveau compte (sans effet sur un compte existant).
      const { error: err } = await sb.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/app`, shouldCreateUser: mode === 'signup', data: mode === 'signup' ? { lang } : undefined },
      });
      if (err) throw err;
      passwordStep.set();
      setState('sent');
    } catch (err) {
      setState('error');
      setError([loginError(err)]);
    }
  };

  const [title, subtitle] = TITLES[mode];
  const link = (m, label) => <button type="button" onClick={() => switchTo(m)} className="font-medium hover:underline" style={{ color: BLUE }}>{label}</button>;
  return (
    <Shell>
      <Card>
        <div className="flex items-start justify-between gap-3 mb-1">
          <h1 className="font-bricolage font-bold text-2xl text-slate-900">{t(title)}</h1>
          {mode !== 'signup' && <LangSwitch value={lang} onChange={setLang} label={t('Langue')} flags />}
        </div>
        <p className="text-sm text-slate-500 mb-6">{t(subtitle)}</p>
        {ready && mode === 'login' && state !== 'error' && (
          <div className="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800 flex gap-2">
            <CheckCircle2 size={18} className="shrink-0" /> {t('Mot de passe enregistré. Connectez-vous.')}
          </div>
        )}
        {state === 'sent' ? (
          <div className="space-y-3">
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex gap-2">
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
              <div>{t('Lien envoyé à {email}. Ouvrez l’e-mail et cliquez sur le lien pour choisir votre mot de passe (pensez aux indésirables).', { email })}
                <span className="block mt-1 text-emerald-700/80 text-xs">{t('Ouvrez-le sur cet appareil, dans ce même navigateur.')}</span></div>
            </div>
            <p className="text-sm text-slate-500">{link('login', t('← Retour à la connexion'))}</p>
          </div>
        ) : (<>
          {mode !== 'forgot' && <SsoButtons t={t} onError={(m) => { setError(m); setState(m ? 'error' : 'idle'); }} />}
          <form onSubmit={submit} className="space-y-3">
            <label className="block text-xs font-jetbrains text-slate-500" htmlFor="email">{t('ADRESSE E-MAIL PROFESSIONNELLE')}</label>
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder={t('prenom.nom@entreprise.com')} className={fieldCls} />
            {mode === 'signup' && (
              <div className="space-y-1.5 pt-1">
                <div className="block text-xs font-jetbrains text-slate-500">{t('LANGUE DE L’INTERFACE')}</div>
                <LangSwitch value={lang} onChange={setLang} full label={t('Langue de l’interface')} flags />
                <div className="text-[11px] text-slate-400">{t('Modifiable ensuite dans Paramètres › Mon compte.')}</div>
              </div>
            )}
            {mode === 'login' && (<>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-jetbrains text-slate-500" htmlFor="password">{t('MOT DE PASSE')}</label>
                <button type="button" onClick={() => switchTo('forgot')} className="text-xs hover:underline" style={{ color: BLUE }}>{t('Mot de passe oublié ?')}</button>
              </div>
              <input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={fieldCls} />
            </>)}
            <button type="submit" disabled={state === 'sending'}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: BLUE }}>
              {state === 'sending' ? <Loader2 size={16} className="animate-spin" /> : mode === 'login' ? <ArrowRight size={16} /> : <Mail size={16} />}
              {mode === 'login' ? t('Se connecter') : t('Envoyer le lien')}
            </button>
            {error && <div className="text-sm text-red-700">{t(error[0], error[1])}</div>}
            <div className="pt-2 border-t border-slate-100 text-sm text-slate-500">
              {mode === 'login' ? <p>{t('Pas encore de compte ?')} {link('signup', t('Créer un compte'))}</p> : <p>{link('login', t('← Retour à la connexion'))}</p>}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">{t('Vos données sont traitées selon notre')} <a href={lang === 'en' ? '/en/privacy' : '/confidentialite'} target="_blank" rel="noopener" className="underline hover:text-slate-600">{t('politique de confidentialité')}</a>.</p>
          </form>
        </>)}
      </Card>
    </Shell>
  );
}

export function AccountPage() {
  useNoIndex('Mon compte');
  const navigate = useNavigate();
  const session = useSession();
  const [orgs, setOrgs] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (session === null) navigate('/connexion', { replace: true }); }, [session, navigate]);

  const loadOrgs = async () => {
    const sb = await getSupabase();
    const { data, error: err } = await sb.from('organization_members')
      .select('role, organizations(id, name, retention_days, created_at)').eq('user_id', session.user.id);
    if (err) { setError('Lecture du compte impossible.'); setOrgs([]); return; }
    setOrgs(data.map((m) => ({ ...m.organizations, role: m.role })));
  };
  useEffect(() => { if (session) loadOrgs(); }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!accountEnabled) return <Disabled />;
  if (!session || orgs === null) return <Shell><div className="flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div></Shell>;

  const createOrg = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    const sb = await getSupabase();
    const { error: err } = await sb.rpc('create_organization', { p_name: name.trim() });
    setBusy(false);
    if (err) { setError('Création impossible : ' + err.message); return; }
    await loadOrgs();
  };
  const signOut = async () => { const sb = await getSupabase(); await sb.auth.signOut(); navigate('/', { replace: true }); };
  const ROLE = { owner: 'Propriétaire', admin: 'Administrateur', member: 'Membre' };

  return (
    <Shell>
      <Card>
        <div className="flex items-start justify-between gap-3 mb-6">
          <div>
            <h1 className="font-bricolage font-bold text-2xl text-slate-900">Mon compte</h1>
            <p className="text-sm text-slate-500 break-all">{session.user.email}</p>
          </div>
          <button onClick={signOut} className="inline-flex items-center gap-1.5 text-xs font-jetbrains text-slate-500 hover:text-slate-900 shrink-0">
            <LogOut size={13} /> Se déconnecter
          </button>
        </div>

        {orgs.length === 0 ? (
          <form onSubmit={createOrg} className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Building2 size={16} /> Créez votre entreprise</div>
            <p className="text-sm text-slate-500">Vos chargements et vos clés d’API seront rattachés à votre entreprise. Vous pourrez inviter vos collègues ensuite.</p>
            <input required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom de l’entreprise"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" />
            <button type="submit" disabled={busy} className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: BLUE }}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />} Créer
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            {orgs.map((o) => (
              <div key={o.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-slate-900"><Building2 size={16} /> {o.name}</div>
                  <span className="font-jetbrains text-[10px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{ROLE[o.role] ?? o.role}</span>
                </div>
                <div className="font-jetbrains text-[11px] text-slate-500 mt-1">Chargements conservés {o.retention_days} jours</div>
              </div>
            ))}
            <div className="grid gap-2">
              {[[Truck, 'Mes chargements', 'arrivés de votre WMS / ERP ou d’un fichier'], [KeyRound, 'Clés d’API', 'pour connecter votre WMS / ERP']].map(([Icon, t, d]) => (
                <div key={t} className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-slate-500">
                  <Icon size={16} />
                  <div className="text-sm"><b className="text-slate-700">{t}</b> — {d}</div>
                  <span className="ml-auto font-jetbrains text-[10px] text-amber-700 bg-amber-50 rounded px-1.5 py-0.5">bientôt</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {error && <div className="text-sm text-red-700 mt-3">{error}</div>}
      </Card>
    </Shell>
  );
}
