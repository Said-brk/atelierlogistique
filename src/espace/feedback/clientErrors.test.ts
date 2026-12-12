import { describe, it, expect } from 'vitest';
import { groupErrors } from './ClientErrors.jsx';

describe('erreurs de l’application', () => {
  it('regroupe les erreurs identiques, la plus récente en premier', () => {
    const g = groupErrors([
      { message: 'A', created_at: '2026-12-01', url: '/app', release: 'abc', user_id: 'u1' },
      { message: 'B', created_at: '2026-12-03', url: '/app/sscc', release: 'abc', user_id: null },
      { message: 'A', created_at: '2026-12-05', url: '/app/chargements', release: 'def', user_id: 'u1', stack: 's' },
    ]);
    expect(g.map((x: any) => [x.message, x.count])).toEqual([['A', 2], ['B', 1]]);
    expect(g[0]).toMatchObject({ last: '2026-12-05', first: '2026-12-01', stack: 's' });
    expect(g[0].users.size).toBe(1);
    expect([...g[0].releases]).toEqual(['abc', 'def']);
  });
});
