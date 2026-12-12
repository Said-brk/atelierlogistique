// Suivi des erreurs en production : les plantages du navigateur sont envoyés à la base (report_client_error,
// volume plafonné côté serveur) et lus par les administrateurs du site (Espace › Retours › Erreurs).
// Rien n'est envoyé en développement. Supabase n'est chargé qu'à la première erreur.
//
// Déploiement pendant qu'un onglet est ouvert : les anciens fichiers JS n'existent plus et l'import d'un
// écran échoue. On recharge alors la page une fois (nouveaux fichiers) au lieu d'afficher une erreur.

import { accountEnabled, getSupabase } from '../account/supabase';

declare const __APP_RELEASE__: string;
export const RELEASE = typeof __APP_RELEASE__ === 'string' ? __APP_RELEASE__ : 'dev';

const MAX_PER_PAGE = 5;
const sent = new Set<string>();

/** Erreurs sans intérêt : extensions, bruit des navigateurs, scripts tiers opaques. */
export function isNoise(message: string, stack = ''): boolean {
  return /ResizeObserver loop|^Script error\.?$|Non-Error promise rejection captured|AbortError|The operation was aborted/i.test(message)
    || /chrome-extension:|moz-extension:|safari-extension:/i.test(stack);
}

/** Échec de chargement d'un fichier JS après un déploiement. */
export function isChunkError(message: string): boolean {
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk \d+ failed|Unable to preload CSS/i.test(message);
}

const RELOAD_KEY = 'al-chunk-reload';
/** Recharge une seule fois par minute (évite une boucle si le fichier manque vraiment). */
function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch { return false; }
  location.reload();
  return true;
}

function normalize(e: unknown): { message: string; stack: string } {
  if (e instanceof Error) return { message: `${e.name}: ${e.message}`, stack: e.stack ?? '' };
  if (typeof e === 'string') return { message: e, stack: '' };
  try { return { message: JSON.stringify(e).slice(0, 500), stack: '' }; } catch { return { message: String(e), stack: '' }; }
}

/** Envoie une erreur (au mieux, jamais bloquant). `context` précise où elle s'est produite. */
export function reportError(e: unknown, context?: string): void {
  const { message, stack } = normalize(e);
  if (!message || isNoise(message, stack)) return;
  if (isChunkError(message) && reloadOnce()) return;
  if (import.meta.env.DEV || !accountEnabled) return;
  const key = message.slice(0, 200);
  if (sent.has(key) || sent.size >= MAX_PER_PAGE) return;
  sent.add(key);
  getSupabase()
    .then((sb) => sb.rpc('report_client_error', {
      p_message: context ? `${message} [${context}]` : message,
      p_stack: stack,
      p_url: location.pathname + location.search,
      p_release: RELEASE,
      p_user_agent: navigator.userAgent,
    }))
    .catch(() => {});
}

let installed = false;
/** Écoute les erreurs non interceptées de la page (à appeler une fois au démarrage). */
export function installErrorReporting(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (ev) => reportError(ev.error ?? ev.message));
  window.addEventListener('unhandledrejection', (ev) => reportError(ev.reason));
  window.addEventListener('vite:preloadError', (ev) => { if (reloadOnce()) ev.preventDefault(); });
}
