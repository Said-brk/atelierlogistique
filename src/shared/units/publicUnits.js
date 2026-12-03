// Unités des outils publics (sans compte) : choix du visiteur mémorisé dans le navigateur,
// sinon unités de la langue (anglais → US : pouces, livres, pieds, $ ; français → métrique, €).
// Dans l'Espace, ce sont les réglages de l'entreprise qui s'appliquent (EspaceApp).
import { useCallback, useState } from 'react';
import { defaultUnits } from './units';

const KEY = 'al.units.v1';

/** Réglages pour un système choisi : la devise suit (US → $, métrique → devise de la langue). */
export const prefsForSystem = (units, lang) => (units === 'imperial' ? { units, currency: 'USD' } : { units: 'metric', currency: lang === 'en' ? 'EUR' : defaultUnits(lang).currency });

export function readPublicUnits(lang) {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'imperial' || v === 'metric') return prefsForSystem(v, lang);
  } catch { /* stockage indisponible */ }
  return defaultUnits(lang);
}

/** [réglages, changer(système)] — le choix est mémorisé pour toutes les pages outils. */
export function usePublicUnits(lang) {
  const [prefs, setPrefs] = useState(() => readPublicUnits(lang));
  const choose = useCallback((units) => {
    try { localStorage.setItem(KEY, units); } catch { /* stockage indisponible */ }
    setPrefs(prefsForSystem(units, lang));
  }, [lang]);
  return [prefs, choose];
}
