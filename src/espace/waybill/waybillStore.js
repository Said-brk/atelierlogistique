// Corrections saisies sur les lettres de voiture d'un chargement, gardées dans CE navigateur (localStorage).
// Une seule clé pour tous les chargements ; les 40 plus récents sont conservés.

const KEY = 'al-lettres-de-voiture';
const MAX = 40;

const readAll = () => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } };
const writeAll = (all) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* stockage indisponible : la lettre s'imprime quand même */ } };

export const readWaybill = (id) => readAll()[id] ?? null;

export function saveWaybill(id, value) {
  const all = readAll();
  if (value) all[id] = { ...value, savedAt: Date.now() }; else delete all[id];
  writeAll(Object.fromEntries(Object.entries(all).sort(([, a], [, b]) => (b.savedAt ?? 0) - (a.savedAt ?? 0)).slice(0, MAX)));
}
