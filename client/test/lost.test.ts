// What you drop when you're knocked out.
import { describe, expect, it } from 'vitest';
import { hitLost, lostSays, spill, type Lost } from '../src/core/lost';

describe('what you drop when you are knocked out', () => {
  it('is half your coins and half your progress, never more than you had', () => { expect(spill(81, 101)).toEqual({ xp: 40, coins: 50 }); expect(spill(1, 1)).toEqual({ xp: 0, coins: 0 }); expect(spill(0, 0)).toEqual({ xp: 0, coins: 0 }); });
  it('all comes back on the third hit, and nothing before', () => {
    const l: Lost = { at: 'home', x: 0, y: 0, z: 0, xp: 20, coins: 50 }, none = { xp: 0, coins: 0, done: false };
    expect([hitLost(l), hitLost(l), hitLost(l)]).toEqual([none, none, { xp: 20, coins: 50, done: true }]);
  });
  it('says what it is', () => { expect(lostSays({ coins: 1200, xp: 45 })).toBe('1,200 coins and 45 XP'); expect(lostSays({ coins: 1, xp: 0 })).toBe('1 coin'); expect(lostSays({ coins: 0, xp: 7 })).toBe('7 XP'); });
});
