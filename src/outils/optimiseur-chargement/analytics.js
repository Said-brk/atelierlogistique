// Suivi d'usage minimal et anonyme : on n'envoie jamais les références ni les dimensions saisies, seulement
// le nom de l'événement (et au plus 2 métriques agrégées pour Vercel).
//  1. Compteur anonyme par jour dans la base (track_tool_event) : vu dans Paramètres › Retours (admin).
//  2. Vercel Web Analytics (événements personnalisés : plan Pro) et gtag / Plausible s'ils existent.
// Le suivi ne doit jamais casser l'outil ni ralentir la page.
import { track as vercelTrack } from '@vercel/analytics';

const sent = new Map(); // anti-rafale : un même événement au plus toutes les 2 s
export function track(event, payload = {}) {
  try {
    if (typeof window === 'undefined') return;
    const now = Date.now();
    if (now - (sent.get(event) ?? 0) < 2000) return;
    sent.set(event, now);
    const small = Object.fromEntries(Object.entries(payload).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)).slice(0, 2));
    try { vercelTrack(event, small); } catch { /* plan sans événements personnalisés */ }
    if (typeof window.gtag === 'function') window.gtag('event', event, payload);
    else if (typeof window.plausible === 'function') window.plausible(event, { props: payload });
    if (/^localhost$|^127\./.test(window.location.hostname)) return;
    // Appel REST direct (sans charger le client Supabase sur les outils publics).
    const url = import.meta.env.VITE_SUPABASE_URL; const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key || import.meta.env.DEV) return;
    fetch(`${url}/rest/v1/rpc/track_tool_event`, {
      method: 'POST', keepalive: true,
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_event: event }),
    }).catch(() => { /* hors ligne, quota… */ });
  } catch {
    /* le suivi ne doit jamais casser l'outil */
  }
}
