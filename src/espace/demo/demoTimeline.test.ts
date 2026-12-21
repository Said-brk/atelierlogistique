import { describe, it, expect } from 'vitest';
import { demoTimeline } from './demoData';

describe('jalons des chargements d’exemple', () => {
  it('ordre réaliste : créé < validé < envoyé < départ < chargé, facture après le départ', () => {
    const dep = '2026-11-03T06:00:00.000Z';
    const t = demoTimeline(dep, new Date('2026-12-21T12:00:00Z'));
    const ms = (x: string) => new Date(x).getTime();
    expect(ms(t.created_at)).toBeLessThan(ms(t.validated_at));
    expect(ms(t.validated_at)).toBeLessThan(ms(t.sent_at));
    expect(ms(t.sent_at)).toBeLessThan(ms(dep));
    expect(ms(t.loaded_at)).toBeGreaterThan(ms(dep));
    expect(t.updated_at).toBe(t.loaded_at);
    expect(t.invoiced_on).toBe('2026-11-15');
  });
  it('facture jamais dans le futur', () => {
    const t = demoTimeline('2026-12-18T06:00:00.000Z', new Date('2026-12-21T12:00:00Z'));
    expect(t.invoiced_on).toBe('2026-12-21');
  });
});
