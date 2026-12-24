import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-ignore — module JS sans types
import { HOME_REDIRECTS, HOME_MARK, homeTarget, homeArrival, withoutHomeMark } from './homeRedirect.js';

const SITE = 'https://atelierlogistique.com';
type Rule = { source: string; destination: string; permanent: boolean; missing?: { type: string; key: string }[] };

describe('accueil redirigé', () => {
  it('vercel.json et l’application redirigent vers les mêmes pages, temporairement', () => {
    const rules = (JSON.parse(readFileSync('vercel.json', 'utf8')).redirects as Rule[]).filter((r) => ['/', '/en'].includes(r.source));
    expect(Object.fromEntries(rules.map((r) => [r.source, r.destination]))).toEqual(
      Object.fromEntries(Object.entries(HOME_REDIRECTS).map(([k, v]) => [k, `${v}?${HOME_MARK.key}=${HOME_MARK.value}`])));
    for (const r of rules) { expect(r.permanent).toBe(false); expect(r.missing).toEqual([{ type: 'query', key: 'tool' }]); }
  });
  it('pas de boucle : aucune page d’arrivée n’est elle-même un accueil redirigé', () => {
    for (const to of Object.values(HOME_REDIRECTS)) expect(homeTarget(to)).toBeNull();
  });
  it('les anciens liens /?tool=ddmrp ne sont pas redirigés', () => {
    expect(homeTarget('/', '?tool=ddmrp')).toBeNull();
    expect(homeTarget('/', '?utm_source=g2')).toBe(HOME_REDIRECTS['/'] ?? null);
  });
  it('compte une arrivée depuis l’extérieur, pas un clic sur le logo', () => {
    expect(homeArrival('?src=home', 'https://www.google.com/', SITE)).toEqual({ marked: true, entry: true });
    expect(homeArrival('?src=home', '', SITE)).toEqual({ marked: true, entry: true });
    expect(homeArrival('?src=home', `${SITE}/outils`, SITE)).toEqual({ marked: true, entry: false });
    expect(homeArrival('', 'https://www.google.com/', SITE)).toEqual({ marked: false, entry: false });
  });
  it('nettoie l’adresse en gardant le reste', () => {
    expect(withoutHomeMark('/chargement-palettisation', '?src=home')).toBe('/chargement-palettisation');
    expect(withoutHomeMark('/x', '?src=home&utm_source=g2', '#faq')).toBe('/x?utm_source=g2#faq');
  });
});
