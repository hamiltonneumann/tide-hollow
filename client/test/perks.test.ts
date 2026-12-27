import { describe, expect, it } from 'vitest';
import { nextPerk, perkAt, PERKS, rankAt } from '../src/core/perks';

describe('perks', () => {
  it('unlock at 5 points and grow at 10 and 15', () => {
    expect([0, 4, 5, 9, 10, 14, 15, 40].map(rankAt)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    for (const p of PERKS) { expect(perkAt(p.k, 4)).toBe(0); expect([5, 10, 15, 99].map(n => perkAt(p.k, n))).toEqual([...p.v, p.v[2]]); }
  });
  it('say how far the next one is', () => {
    expect(nextPerk(0)).toEqual({ rank: 1, at: 5, have: 0 });
    expect(nextPerk(4)).toEqual({ rank: 1, at: 5, have: 4 });
    expect(nextPerk(5)).toEqual({ rank: 2, at: 10, have: 0 });
    expect(nextPerk(15)).toBeNull();
  });
  it('one for each trait, with whole numbers in the words', () => {
    expect(PERKS.map(p => p.k)).toEqual(['hp', 'str', 'dex', 'acc', 'luck']);
    expect(PERKS.flatMap(p => p.d).join(' ')).not.toMatch(/\d\.\d{3}|NaN|undefined/);
  });
});
