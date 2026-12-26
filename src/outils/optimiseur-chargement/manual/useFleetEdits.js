// Retouches à la main d'une flotte, camion par camion : gardées quand on passe d'un camion à l'autre, oubliées dès que la
// flotte est recalculée, reprises à la réouverture d'un chargement enregistré.

import { useCallback, useMemo, useState } from 'react';
import { applyFleetEdits, splitFleetEdits } from './fleetEdits';

const NONE = {};
const same = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * plan : flotte calculée (ou null). Renvoie
 *   edits { [n° camion]: { placed, staged, touched } } · edited (au moins un camion retouché) · fleet (flotte chargée) ;
 *   keepEdit(n°, retouches | null) ; loadFleet(flotte enregistrée) → flotte calculée à réafficher.
 */
export function useFleetEdits(plan) {
  const [kept, setKept] = useState({ plan: null, edits: NONE });
  const edits = plan && kept.plan === plan ? kept.edits : NONE;
  const keepEdit = useCallback((index, edit) => setKept((k) => {
    const cur = k.plan === plan ? k.edits : NONE;
    if (same(cur[index], edit)) return k;
    const { [index]: _, ...others } = cur;
    return { plan, edits: edit ? { ...others, [index]: edit } : others };
  }), [plan]);
  const loadFleet = useCallback((saved) => {
    const s = splitFleetEdits(saved);
    setKept(s);
    return s.plan;
  }, []);
  const fleet = useMemo(() => (plan ? applyFleetEdits(plan, edits) : null), [plan, edits]);
  return { edits, edited: Object.keys(edits).length > 0, fleet, keepEdit, loadFleet };
}
