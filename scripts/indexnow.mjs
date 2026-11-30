// IndexNow : prévient Bing (et donc Copilot / ChatGPT search) et Yandex des pages du site à chaque
// déploiement de production, au lieu d'attendre leur prochain passage. Ne fait jamais échouer le build.
// Clé publique par conception : fichier public/<clé>.txt (vérifié par les moteurs).

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOST = 'atelierlogistique.com';

if (process.env.VERCEL_ENV !== 'production') {
  console.log('IndexNow : ignoré (pas un déploiement de production).');
  process.exit(0);
}
try {
  const key = readdirSync(join(root, 'public')).find((f) => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, 32);
  if (!key) throw new Error('clé introuvable');
  const xml = readFileSync(join(root, 'dist', 'sitemap.xml'), 'utf8');
  const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(`https://${HOST}`)).slice(0, 10000);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList }),
    signal: AbortSignal.timeout(10000),
  });
  console.log(`IndexNow : ${urlList.length} adresses envoyées (HTTP ${res.status}).`);
} catch (e) {
  console.log(`IndexNow : non envoyé (${e.message}).`);
}
