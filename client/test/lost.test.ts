// What you drop when you're knocked out.
import { describe, expect, it } from 'vitest';
import { hitLost, lostSays, spill, type Lost } from '../src/core/lost';

describe('what you drop when you are knocked out', () => {
  it('is half your coins and half your progress, never more than you had', () => { expect(spill(81, 101)).toEqual({ xp: 40, coins: 50 }); expect(spill(1, 1)).toEqual({ xp: 0, coins: 0 }); expect(spill(0, 0)).toEqual({ xp: 0, coins: 0 }); });
  it('comes back in three hits, a share each time and all of it in the end', () => {
    for (const [xp, coins] of [[20, 50], [1, 1], [0, 7], [100, 0]]) { const l: Lost = { at: 'home', x: 0, y: 0, z: 0, xp, coins }, got = [hitLost(l), hitLost(l), hitLost(l)]; expect(got.map(g => g.done)).toEqual([false, false, true]); expect(got.reduce((n, g) => n + g.xp, 0)).toBe(xp); expect(got.reduce((n, g) => n + g.coins, 0)).toBe(coins); expect(l).toMatchObject({ xp: 0, coins: 0, hits: 3 }); }
    expect(hitLost({ at: 'home', x: 0, y: 0, z: 0, xp: 20, coins: 50 })).toEqual({ xp: 7, coins: 17, done: false });
  });
  it('says what it is', () => { expect(lostSays({ coins: 1200, xp: 45 })).toBe('1,200 coins and 45 XP'); expect(lostSays({ coins: 1, xp: 0 })).toBe('1 coin'); expect(lostSays({ coins: 0, xp: 7 })).toBe('7 XP'); });
});
