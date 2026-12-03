// Bascule métrique / US des outils publics (barre de l'outil). Compacte : « cm · kg » | « in · lb ».
export default function UnitsToggle({ value, onChange, lang = 'fr' }) {
  const en = lang === 'en';
  const opts = [['metric', ['cm', 'kg'], en ? 'Metric units (cm, kg, m)' : 'Unités métriques (cm, kg, m)'], ['imperial', ['in', 'lb'], en ? 'US units (in, lb, ft)' : 'Unités US (pouces, livres, pieds)']];
  return (
    <div role="radiogroup" aria-label={en ? 'Units' : 'Unités'} className="inline-flex p-0.5 rounded-md border border-slate-200 bg-slate-50" data-testid="units-toggle">
      {opts.map(([v, label, title]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} title={title} onClick={() => value !== v && onChange(v)}
          className={`px-2 py-1 rounded text-[11px] font-jetbrains whitespace-nowrap transition ${value === v ? 'bg-white shadow-sm text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-800'}`}>
          {label[0]}<span className="hidden sm:inline"> · {label[1]}</span>
        </button>
      ))}
    </div>
  );
}
