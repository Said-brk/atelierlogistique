import { describe, it, expect } from 'vitest';
import { sumUsage } from './ToolUsage.jsx';

describe('usage des outils', () => {
  it('totaux 7 / 30 jours, événements clés d’abord', () => {
    const rows = [
      { day: '2026-12-01', event: 'load_optimizer_view', n: 50 },
      { day: '2026-12-01', event: 'ldm_calculated', n: 3 },
      { day: '2026-12-15', event: 'ldm_calculated', n: 2 },
      { day: '2026-12-16', event: 'load_plan_calculated', n: 4 },
    ];
    const out = sumUsage(rows, '2026-12-17');
    expect(out.map((g) => g.event)).toEqual(['load_plan_calculated', 'ldm_calculated', 'load_optimizer_view']);
    expect(out[1]).toMatchObject({ d7: 2, d30: 5 });
  });
});
