import { describe, it, expect } from 'vitest';
import { Outbox, retryIn, sameMap } from '../src/net/steady';

describe('what the host did while the connection was gone', () => {
  it('keeps building, and lets go of talk and movement', () => {
    const b = new Outbox();
    expect(b.keep({ t: 'ground', cells: [[1, 2, 'path']] })).toBe(true);
    expect(b.keep({ t: 'chat', text: 'hi' })).toBe(false);
    expect(b.keep({ t: 'foe', h: 1 })).toBe(false);
    expect(b.all.map(o => o.t)).toEqual(['ground']);
  });
  it('forgets only what the server is known to have', () => {
    const b = new Outbox();
    b.keep({ t: 'obj', id: 'a' }); const n = b.ping(); b.keep({ t: 'obj', id: 'b' });
    b.answered(n);
    expect(b.all).toEqual([{ t: 'obj', id: 'b' }]);
    b.answered(b.ping());
    expect(b.all).toEqual([]);
  });
  it('sends things in the order they happened, and only the last flag', () => {
    const b = new Outbox();
    b.keep({ t: 'flag', flag: '1' }); b.keep({ t: 'house_lift' }); b.keep({ t: 'house' }); b.keep({ t: 'flag', flag: '2' });
    expect(b.all).toEqual([{ t: 'house_lift' }, { t: 'house' }, { t: 'flag', flag: '2' }]);
  });
});
it('tries again quickly, then every few seconds', () => {
  expect(retryIn(0)).toBeLessThan(1000);
  expect(retryIn(50)).toBe(6000);
});
it('compares maps whatever the order', () => {
  expect(sameMap({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true);
  expect(sameMap({ a: 1 }, { a: 2 })).toBe(false);
  expect(sameMap({ a: 1 }, { a: 1, b: 1 })).toBe(false);
});
