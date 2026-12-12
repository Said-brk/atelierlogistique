// Tâche planifiée Vercel (vercel.json › crons, chaque nuit après la purge de la base à 03:15 UTC) :
// efface du stockage les photos de preuve des chargements supprimés (file public.storage_trash,
// alimentée par la base). Clé secrète Supabase côté serveur seulement (SUPABASE_SERVICE_ROLE_KEY).
// Protection : si la variable CRON_SECRET existe (recommandé), Vercel l'envoie et elle est exigée.
import { createClient } from '@supabase/supabase-js';

const BATCH = 100;
const MAX = 2000;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) { res.status(401).json({ error: 'unauthorized' }); return; }

  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { res.status(500).json({ error: 'configuration' }); return; }
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data, error } = await sb.from('storage_trash').select('bucket, path').order('queued_at').limit(MAX);
  if (error) { console.error('[cron] storage_trash', error.message); res.status(500).json({ error: 'read' }); return; }

  let removed = 0;
  let failed = 0;
  const byBucket = new Map();
  for (const r of data ?? []) byBucket.set(r.bucket, [...(byBucket.get(r.bucket) ?? []), r.path]);
  for (const [bucket, paths] of byBucket) {
    for (let i = 0; i < paths.length; i += BATCH) {
      const chunk = paths.slice(i, i + BATCH);
      const { error: e } = await sb.storage.from(bucket).remove(chunk);
      if (e) { failed += chunk.length; console.error('[cron] remove', bucket, e.message); continue; }
      await sb.from('storage_trash').delete().eq('bucket', bucket).in('path', chunk);
      removed += chunk.length;
    }
  }
  res.status(200).json({ ok: true, removed, failed });
}
