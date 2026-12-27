// What you drop when you're knocked out.
import { describe, expect, it } from 'vitest';
import { canGrab, lostSays, spill } from '../src/core/lost';

describe('what you drop when you are knocked out', () => {
  it('is half your coins and half your progress, never more than you had', () => { expect(spill(81, 101)).toEqual({ xp: 40, coins: 50 }); expect(spill(1, 1)).toEqual({ xp: 0, coins: 0 }); expect(spill(0, 0)).toEqual({ xp: 0, coins: 0 }); });
  it('is picked up by coming close, on the same level', () => { const l = { at: 'home', x: 5, y: 1, z: 5, xp: 1, coins: 1 }; expect(canGrab(l, { x: 5.8, y: 1, z: 5.5 })).toBe(true); expect(canGrab(l, { x: 7, y: 1, z: 5 })).toBe(false); expect(canGrab(l, { x: 5, y: 6, z: 5 })).toBe(false); });
  it('says what it is', () => { expect(lostSays({ coins: 1200, xp: 45 })).toBe('1,200 coins and 45 XP'); expect(lostSays({ coins: 1, xp: 0 })).toBe('1 coin'); expect(lostSays({ coins: 0, xp: 7 })).toBe('7 XP'); });
});
