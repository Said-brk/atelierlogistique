// Paramètres › Étiquettes SSCC : compteur partagé du préfixe GS1 (prochain numéro, reprise d'une numérotation).

import { useEffect, useState } from 'react';
import { Hash, Loader2 } from 'lucide-react';
import { useEspace } from '../useEspace';
import { getSsccCounter, setSsccCounter } from '../data';
import { Btn } from '../ui';
import { makeSscc, formatSscc, maxSerial, validPrefix } from '../../outils/etiquette-sscc/gs1';
import { t as tr } from '../../shared/i18n/core';

export default function SsccCounter({ setting, admin }) {
  const { org } = useEspace();
  const prefix = String(setting?.prefix ?? '').replace(/\D/g, '');
  const ext = Number(setting?.extension ?? 0) || 0;
  const [next, setNext] = useState(undefined); // undefined : lecture ; null : jamais utilisé
  const [missing, setMissing] = useState(false);
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!validPrefix(prefix)) return;
    setNext(undefined); setMissing(false);
    getSsccCounter(org.id, prefix).then((n) => { if (n === undefined) { setMissing(true); setNext(null); } else setNext(n); }).catch((e) => { setMsg(e.message); setNext(null); });
  }, [org.id, prefix]);

  if (!validPrefix(prefix)) {
    return <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600">{tr('Sans préfixe GS1, les palettes reçoivent un identifiant interne (code 128) : pas de SSCC ni de compteur partagé.')}</div>;
  }
  if (missing) return <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">{tr('Compteur indisponible : le script SQL {n} n’a pas encore été exécuté dans Supabase.', { n: '20261210000022' })}</div>;

  const current = next ?? 1;
  const save = async () => {
    const n = Number(String(value).replace(/\s/g, ''));
    if (!Number.isInteger(n) || n < 0 || n > maxSerial(prefix)) { setMsg(tr('Numéro invalide')); return; }
    const back = n < current;
    if (back && !window.confirm(tr('Revenir en arrière au n° {n} ? Les SSCC de {n} à {m} risquent d’être imprimés deux fois.', { n, m: current - 1 }))) return;
    setBusy(true); setMsg('');
    try { setNext(await setSsccCounter(org.id, prefix, n, back)); setValue(''); setMsg(tr('Enregistré.')); } catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  return (
    <div className="rounded-lg border border-slate-200 px-3 py-3 space-y-2" data-testid="sscc-counter">
      <div className="flex items-center gap-2 font-jetbrains text-[11px] tracking-wider text-slate-500"><Hash size={13} /> {tr('COMPTEUR PARTAGÉ')}</div>
      {next === undefined ? <Loader2 size={16} className="animate-spin text-slate-400" /> : (
        <div className="text-sm text-slate-700">
          {tr('Prochain numéro de série :')} <b className="font-jetbrains">{current.toLocaleString()}</b>
          <span className="block text-xs text-slate-500 mt-0.5">{tr('Prochain SSCC :')} <span className="font-jetbrains">{formatSscc(makeSscc(ext, prefix, Math.min(current, maxSerial(prefix))), prefix.length)}</span></span>
        </div>
      )}
      {admin && (
        <div className="flex flex-wrap items-center gap-2">
          <input value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d\s]/g, ''))} inputMode="numeric" placeholder={tr('Reprendre à…')}
            className="w-40 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-jetbrains" />
          <Btn variant="ghost" onClick={save} disabled={busy || !value}>{tr('Placer le compteur')}</Btn>
          <span className="text-xs text-slate-500">{tr('Pour continuer une numérotation commencée dans un autre logiciel.')}</span>
        </div>
      )}
      {msg && <div className="text-sm text-slate-600">{msg}</div>}
    </div>
  );
}
