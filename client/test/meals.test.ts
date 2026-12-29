import { describe, it, expect } from 'vitest';
import { FISH, FISH_BY, countOf, fishFood, fishIcon, fishName, fishOf, fishPrice, tidyBasket } from '../src/core/fish';
import { DISHES, dishOf, dishWare } from '../src/core/dishes';
import { MEALS, mealOf, parts, plan } from '../src/core/meals';
import { FIND_BY } from '../src/core/finds';

const FRUIT_HEAL = 30; // FRUIT.heal in entities/fruit.ts
const chowder = mealOf('m:chowder')!;
describe('campfire meals', () => {
  it('are kept, named, drawn and eaten like cooked fish', () => {
    for (const m of MEALS) { const k = 'm:' + m.k; expect(fishOf(k)).toEqual({ f: m, cooked: true }); expect(fishName(k)).toBe(m.n); expect(fishFood(k)).toEqual({ hp: m.hp, en: m.en }); expect(fishPrice(k)).toBe(m.p); expect(fishIcon(k)).toContain('<svg'); expect(FISH_BY[m.k] || FIND_BY[m.k]).toBeUndefined(); }
    expect(tidyBasket({ 'm:chowder': 2, 'm:mud': 1, 'f:trout': 1 })).toEqual({ 'm:chowder': 2, 'f:trout': 1 }); expect(countOf({ 'm:chowder': 2 })).toBe(2);
  });
  it('are better than eating what goes in them one by one', () => { const least = Math.min(...FISH.map(f => f.hp)); for (const m of MEALS) { expect(m.hp).toBeGreaterThan(m.fish * least + m.fruit * FRUIT_HEAL); expect(m.p).toBeGreaterThan(m.fish * 3 + m.fruit); } });
  it('use the least valuable fish, and never a rare one', () => {
    expect(plan(chowder, { 'f:salmon': 3, 'f:perch': 1, 'f:goldcarp': 1, 'c:trout': 4 }, 1, FISH)).toEqual({ use: { 'f:perch': 1, 'f:salmon': 1 }, short: null });
    expect(plan(chowder, { 'f:goldcarp': 5, 'f:koi': 2 }, 0, FISH).short).toEqual({ fish: 2, fruit: 1 });
  });
  it('say what they take', () => { expect(parts(chowder)).toBe('2 fish and 1 fruit'); expect(parts({ fish: 0, fruit: 2 })).toBe('2 fruit'); expect(parts({ fish: 1, fruit: 0 })).toBe('1 fish'); });
  it('a dish from a cook keeps in the basket until you eat it', () => {
    for (const [k, d] of Object.entries(DISHES)) { const w = dishWare({ k, hp: d.hp, en: d.en }); expect(w).toBe('b:' + k); expect(fishOf(w)!.cooked).toBe(true); expect(fishName(w)).toBe(d.n); expect(fishFood(w)).toEqual({ hp: d.hp, en: d.en }); expect(fishIcon(w)).toContain('<svg'); expect(fishPrice(w)).toBeGreaterThan(0); expect(fishPrice(w)).toBeLessThan(d.p); }
    const own = dishWare({ k: 'soup', hp: 55 }); expect(own).toBe('b:soup:55:0'); expect(fishFood(own)).toEqual({ hp: 55, en: 0 }); expect(fishName(own)).toBe('Hot soup');
    expect(tidyBasket({ 'b:soup': 2, [own]: 1, 'b:shoe': 4, 'b:constructor': 1 })).toEqual({ 'b:soup': 2, [own]: 1 }); expect(dishOf('m:chowder')).toBeUndefined();
  });
});
