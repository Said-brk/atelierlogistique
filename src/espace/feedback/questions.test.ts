import { describe, it, expect } from 'vitest';
import { shouldPrompt, npsScore, hasAnswer, EMPTY_ANSWERS } from './questions';

const day = 86400000;
const now = Date.parse('2026-12-10T12:00:00Z');
const user = (d: number) => ({ created_at: new Date(now - d * day).toISOString() });

describe('questionnaire', () => {
  it('proposé à partir de 3 jours après l’inscription', () => {
    expect(shouldPrompt(user(2), null, now)).toBe(false);
    expect(shouldPrompt(user(3), null, now)).toBe(true);
  });
  it('pas reproposé après réponse ou refus, « plus tard » après 3 jours et 3 fois maximum', () => {
    expect(shouldPrompt(user(10), { status: 'answered', updated_at: new Date(now - 30 * day).toISOString() }, now)).toBe(false);
    expect(shouldPrompt(user(10), { status: 'dismissed', updated_at: new Date(now - 30 * day).toISOString() }, now)).toBe(false);
    expect(shouldPrompt(user(10), { status: 'later', shown_count: 1, updated_at: new Date(now - 1 * day).toISOString() }, now)).toBe(false);
    expect(shouldPrompt(user(10), { status: 'later', shown_count: 1, updated_at: new Date(now - 4 * day).toISOString() }, now)).toBe(true);
    expect(shouldPrompt(user(10), { status: 'later', shown_count: 3, updated_at: new Date(now - 4 * day).toISOString() }, now)).toBe(false);
  });
  it('NPS et réponse minimale', () => {
    expect(npsScore([10, 9, 7, 3])).toBe(25);
    expect(npsScore([])).toBe(null);
    expect(hasAnswer(EMPTY_ANSWERS)).toBe(false);
    expect(hasAnswer({ ...EMPTY_ANSWERS, nps: 0 })).toBe(true);
  });
});
