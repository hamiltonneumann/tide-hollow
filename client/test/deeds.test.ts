import { describe, it, expect } from 'vitest';
import { DEEDS, addTo, medals, nextMedal, startLife } from '../src/core/deeds';

const spent = DEEDS.find(d => d.k === 'spent')!, kos = DEEDS.find(d => d.k === 'kos')!;
describe('lifetime achievements', () => {
  it('gives a medal on reaching each mark, and says what comes next', () => {
    expect([99, 100, 1000, 10000].map(n => medals(spent, n))).toEqual([0, 1, 2, 3]);
    expect(nextMedal(spent, 500)).toEqual({ name: 'Silver', at: 1000, k: .5 });
    expect(nextMedal(spent, 10000)).toBeNull(); expect(nextMedal(kos, 5)).toBeNull(); expect(medals(kos, 500)).toBe(0);
  });
  it('has marks that go up, and one total for each name', () => {
    for (const d of DEEDS) if (d.at) expect([...d.at].sort((a, b) => a - b)).toEqual(d.at);
    expect(new Set(DEEDS.map(d => d.k)).size).toBe(DEEDS.length);
  });
  it('only ever counts up, in whole numbers', () => {
    const l = {}; addTo(l, 'foes', 1); addTo(l, 'foes', -5); addTo(l, 'foes', NaN); addTo(l, 'foes', 2); expect(l).toEqual({ foes: 3 });
  });
  it('starts from the best island, never adding up levels and coins that were copied from one to the next', () => {
    const kits = { A: { level: 5, coins: 20, folkIds: ['x'] }, B: { level: 3, coins: 7, folkIds: null }, C: null };
    expect(startLife(undefined, { level: 6, coins: 30, folkIds: ['x', 'y'] }, kits, 'A')).toEqual({ levels: 5, earned: 30, friends: 2 });
    expect(startLife(undefined, { level: 1, coins: 0 }, undefined)).toEqual({});
  });
  it('keeps saved totals as they are, and drops nonsense', () => {
    expect(startLife({ foes: 12, spent: 'lots', junk: 4, kos: -2 }, { level: 50 }, {})).toEqual({ foes: 12 });
  });
});
