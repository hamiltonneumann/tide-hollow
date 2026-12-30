import { describe, expect, it } from 'vitest';
import { coinsSay, giveable, GIVE_MOST, heapOf } from '../src/core/money';

describe('giving coins away', () => {
  it('is never more than you have, less than one, or a part of a coin', () => {
    expect([giveable(50, 80), giveable(500, 80), giveable(0, 80), giveable(-5, 80), giveable(2.9, 80), giveable('12', 80), giveable('x', 80), giveable(5, 0)]).toEqual([50, 80, 1, 1, 2, 12, 1, 0]);
    expect(giveable(1e9, 1e9)).toBe(GIVE_MOST); expect(giveable(Infinity, 80)).toBe(80);
  });
  it('is put into words', () => { expect([coinsSay(1), coinsSay(1200)]).toEqual(['1 coin', '1,200 coins']); });
  it('lies in a heap that stays small', () => { expect([heapOf(1), heapOf(10), heapOf(1e6)]).toEqual([1, 4, 9]); });
});
