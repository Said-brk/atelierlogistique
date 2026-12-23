// Silhouette d'un véhicule vu de côté : longueur proportionnelle au plus long de la flotte, plancher occupé en couleur
// (de la cabine vers les portes, comme le chargement réel). Décoratif : les chiffres sont écrits à côté.

const W = 240; const H = 56; const CAB = 30;
const isContainer = (c) => /^(20|40|45)/.test(String(c.id ?? '')) || /conten|container/i.test(String(c.label ?? ''));

/** props : container, maxLength (mm, le plus long de la flotte), fill (0..1), color */
export default function TruckGlyph({ container, maxLength = container.length, fill = 0, color = '#2563EB', className = '' }) {
  const box = isContainer(container);
  const body = Math.max(56, (W - CAB - 6) * Math.min(1, container.length / Math.max(1, maxLength)));
  const x0 = box ? 1 : CAB + 3;
  const f = Math.max(0, Math.min(1, fill));
  const wheels = box ? [] : [16, x0 + body - 34, x0 + body - 16];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} aria-hidden="true" preserveAspectRatio="xMinYMid meet">
      {!box && <path d={`M${CAB} 46 H4 a3 3 0 0 1 -3 -3 V29 L9 15 a4 4 0 0 1 3.4 -2 H${CAB} Z`} fill="#94A3B8" />}
      {!box && <path d={`M${CAB - 5} 18 H13.5 L7.5 28 H${CAB - 5} Z`} fill="#F8FAFC" />}
      <rect x={x0} y="4" width={body} height="40" rx="2.5" fill="#fff" stroke="#94A3B8" strokeWidth="1.5" />
      {f > 0 && <rect x={x0 + 2.5} y="12" width={(body - 5) * f} height="30" rx="1.5" fill={color} opacity="0.85" />}
      {f > 0 && Array.from({ length: Math.max(0, Math.round(((body - 5) * f) / 17) - 1) }, (_, i) => (
        <line key={i} x1={x0 + 2.5 + 17 * (i + 1)} x2={x0 + 2.5 + 17 * (i + 1)} y1="12" y2="42" stroke="#fff" strokeOpacity="0.55" />
      ))}
      {wheels.map((x) => <g key={x}><circle cx={x} cy="47" r="7" fill="#334155" /><circle cx={x} cy="47" r="2.6" fill="#CBD5E1" /></g>)}
    </svg>
  );
}
