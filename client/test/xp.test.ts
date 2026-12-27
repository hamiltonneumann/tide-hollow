import { describe, expect, it } from 'vitest';
import { FINDS } from '../src/core/finds';
import { FISH } from '../src/core/fish';
import { XP_FISH, xpFind } from '../src/core/xp';

describe('XP from everything', () => {
  it('a rarer fish gives more', () => {
    const v = ['common', 'uncommon', 'rare', 'epic', 'legendary'].map(r => XP_FISH[r as keyof typeof XP_FISH]); expect([...v].sort((a, b) => a - b)).toEqual(v); for (const f of FISH) expect(XP_FISH[f.rar]).toBeGreaterThan(0);
  });
  it('so does a treasure that is worth more, in whole numbers and never too much', () => {
    for (const f of FINDS) { const n = xpFind(f.p); expect(Number.isInteger(n)).toBe(true); expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(20); } expect(xpFind(35)).toBeGreaterThan(xpFind(3));
  });
});
