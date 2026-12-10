// Menu de navigation du site : source unique pour
//  - le menu React (src/components/SiteNav.jsx) ;
//  - le menu HTML des articles statiques et des pages pré-rendues (scripts/prerender.mjs).
// Menu volontairement court : des liens vers les pages, pas de listes à tenir à jour.
import { flagHtml, FLAG_LABEL } from '../shared/ui/flags.js';
import { BRAND_COLORS as C } from './brand.js';

export const CONTACT_EMAIL = 'contact@atelierlogistique.com';

export const NAV_LINKS = [
  { label: 'Outils', href: '/outils' },
  { label: 'Ressources', href: '/ressources' },
  { label: 'Contact', href: `mailto:${CONTACT_EMAIL}` },
];

/** Menu des pages anglaises (/en/…). */
/** Menu des pages anglaises (/en/…) : mêmes liens que le menu français. */
export const NAV_LINKS_EN = [
  { label: 'Tools', href: '/en/tools' },
  { label: 'Resources', href: '/ressources', hreflang: 'fr', title: 'Guides (in French)' },
  { label: 'Contact', href: `mailto:${CONTACT_EMAIL}` },
];

/**
 * Menu en HTML statique : liens sur ordinateur, menu burger (<details>, sans JavaScript) sur mobile.
 * lang : 'fr' | 'en' ; switchHref : lien vers la même page dans l'autre langue (sélecteur FR / EN),
 * sinon accueil de l'autre langue : le bouton est toujours présent.
 */
export function navHtml(lang = 'fr', switchHref = null) {
  const NAV_LINKS_L = lang === 'en' ? NAV_LINKS_EN : NAV_LINKS;
  const to = lang === 'en' ? 'fr' : 'en';
  const sw = { label: `${flagHtml(to)}<span class="sr-only">${FLAG_LABEL[to]}</span>`, mobile: `${flagHtml(to)} <span>${FLAG_LABEL[to]}</span>`, href: switchHref ?? (lang === 'en' ? '/' : '/en') };
  const links = sw ? [...NAV_LINKS_L, sw] : NAV_LINKS_L;
  return `
    <style>.al-mob summary::-webkit-details-marker{display:none}</style>
    <div class="hidden md:flex items-center gap-6 font-jetbrains text-xs text-slate-600">
      ${links.map((l) => `<a href="${l.href}" class="hover:text-slate-900"${l === sw ? ` hreflang="${to}" title="${FLAG_LABEL[to]}" style="display:inline-flex;align-items:center;border:1px solid #E2E8F0;border-radius:6px;padding:5px 8px;line-height:0"` : ''}>${l.label}</a>`).join('')}
    </div>
    <details class="al-mob md:hidden">
      <summary class="list-none cursor-pointer w-10 h-10 flex items-center justify-center rounded-md border border-slate-200 text-slate-700" aria-label="Menu">☰</summary>
      <div class="absolute left-0 right-0 top-full bg-white border-b border-slate-200 shadow-lg px-6 py-3 z-50">
        ${links.map((l) => `<a href="${l.href}" class="block py-3 text-base text-slate-800 border-b border-slate-100 last:border-0"${l === sw ? ` hreflang="${to}"` : ''}>${l === sw ? l.mobile : l.label}</a>`).join('')}
      </div>
    </details>`;
}

// ---------------------------------------------------------------- En-tête complet (HTML statique)
// Même en-tête que la page d'accueil React (SiteHeader + SiteNav) : logo, nom du site, liens,
// « Se connecter » / « Créer mon espace » (ou « Mon espace » si une session est enregistrée dans
// ce navigateur), drapeau de langue, menu mobile. Utilisé par les articles, les pages pré-rendues
// et les pages capacités / cartons, pour que tout le site ait la même barre.

const LOGO_SVG = '<svg viewBox="0 0 120 120" role="img" aria-label="Atelier Logistique" class="w-10 h-10 shrink-0"><path d="M16 104 L60 16 L104 104" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><line x1="38" y1="72" x2="82" y2="72" stroke="#2563EB" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 12"/><circle cx="16" cy="104" r="11" fill="#2563EB"/><circle cx="104" cy="104" r="11" fill="#2563EB"/><circle cx="60" cy="16" r="11" fill="#F59E0B"/></svg>';
const USER_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>';

/** Libellés et liens du compte (mêmes que SiteNav). */
function accountLinks(lang) {
  const en = lang === 'en';
  return {
    login: { href: `/connexion${en ? '?lang=en' : ''}`, label: en ? 'Sign in' : 'Se connecter' },
    space: { href: '/app', label: en ? 'My workspace' : 'Mon espace' },
    signup: { href: `/connexion?mode=inscription${en ? '&lang=en' : ''}`, label: en ? 'Create my free space' : 'Créer mon espace', short: en ? 'Sign up' : "S'inscrire" },
  };
}

export function siteHeaderHtml(lang = 'fr', switchHref = null) {
  const en = lang === 'en';
  const links = en ? NAV_LINKS_EN : NAV_LINKS;
  const to = en ? 'fr' : 'en';
  const swHref = switchHref ?? (en ? '/' : '/en');
  const a = accountLinks(lang);
  const tag = en
    ? `<span style="color:${C.muted}">SUPPLY CHAIN</span> <span class="font-semibold" style="color:${C.amber}">TOOLBOX</span>`
    : `<span style="color:${C.muted}">BOÎTE À OUTILS</span> <span class="font-semibold" style="color:${C.amber}">SUPPLY CHAIN</span>`;
  const linkAttrs = (l) => `${l.hreflang ? ` hreflang="${l.hreflang}"` : ''}${l.title ? ` title="${l.title}"` : ''}`;
  return `
  <style>.al-mob summary::-webkit-details-marker{display:none}html.al-in .al-out{display:none!important}html:not(.al-in) .al-only-in{display:none!important}</style>
  <script>try{if(Object.keys(localStorage).some(function(k){return /^sb-.+-auth-token$/.test(k)}))document.documentElement.classList.add('al-in')}catch(e){}</script>
  <nav class="border-b border-slate-200 sticky top-0 z-30 bg-white/90 backdrop-blur-sm" data-site-header>
    <div class="relative max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-4 flex items-center justify-between gap-2">
      <a href="${en ? '/en' : '/'}" class="flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden">
        ${LOGO_SVG}
        <div>
          <div class="sm:hidden font-bricolage font-bold text-[13px] leading-[1.05] tracking-tight"><span class="block" style="color:${C.navy}">ATELIER</span><span class="block" style="color:${C.blue}">LOGISTIQUE</span></div>
          <div class="hidden sm:block font-bricolage font-bold text-lg tracking-tight whitespace-nowrap"><span style="color:${C.navy}">ATELIER</span> <span style="color:${C.blue}">LOGISTIQUE</span></div>
          <div class="hidden sm:block font-jetbrains text-[10px] -mt-1 tracking-wider whitespace-nowrap">${tag}</div>
        </div>
      </a>
      <div class="flex items-center shrink-0">
        <div class="hidden md:flex items-center gap-6 font-jetbrains text-xs text-slate-600">
          ${links.map((l) => `<a href="${l.href}"${linkAttrs(l)} class="hover:text-slate-900 transition-colors">${l.label}</a>`).join('')}
          <a href="${a.login.href}" class="al-out inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 text-slate-700 hover:text-slate-900 hover:border-slate-400">${USER_ICON}${a.login.label}</a>
          <a href="${a.space.href}" class="al-only-in inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 text-slate-700 hover:text-slate-900 hover:border-slate-400">${USER_ICON}${a.space.label}</a>
          <a href="${a.signup.href}" class="al-out inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold shadow-sm hover:brightness-105" style="background:#F59E0B;color:#0F172A">${a.signup.label} →</a>
        </div>
        <a href="${a.signup.href}" class="al-out md:hidden mr-2 inline-flex items-center h-10 px-2.5 rounded-md font-jetbrains text-[11px] font-semibold whitespace-nowrap" style="background:#F59E0B;color:#0F172A">${a.signup.short}</a>
        <a href="${swHref}" hreflang="${to}" lang="${to}" title="${en ? 'Version française' : 'English version'}" aria-label="${en ? 'Version française' : 'English version'}" data-lang-switch
          class="inline-flex items-center justify-center h-7 w-9 rounded-md border border-slate-200 hover:border-slate-300 bg-white ml-0 md:ml-3 mr-2 md:mr-0">${flagHtml(to)}</a>
        <details class="al-mob md:hidden">
          <summary class="list-none cursor-pointer w-10 h-10 flex items-center justify-center rounded-md border border-slate-200 text-slate-700 bg-white" aria-label="${en ? 'Open menu' : 'Ouvrir le menu'}">☰</summary>
          <div class="absolute left-0 right-0 top-full bg-white border-y border-slate-200 shadow-lg px-6 py-2 z-50">
            ${links.map((l) => `<a href="${l.href}"${linkAttrs(l)} class="block py-3 text-base text-slate-800 border-b border-slate-100">${l.label}</a>`).join('')}
            <a href="${a.login.href}" class="al-out block py-3 text-base font-semibold border-b border-slate-100" style="color:#2563EB">${a.login.label}</a>
            <a href="${a.space.href}" class="al-only-in block py-3 text-base font-semibold border-b border-slate-100" style="color:#2563EB">${a.space.label}</a>
            <a href="${a.signup.href}" class="al-out block py-3 text-base font-semibold" style="color:#B45309">${a.signup.label} →</a>
          </div>
        </details>
      </div>
    </div>
  </nav>`;
}
