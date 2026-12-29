import { describe, expect, it } from 'vitest';
import { boughtOf, NEW_P, noteBought, perDay, rankFor, resale, restockIn, stockDay, storeRank } from '../src/core/trade';
import { FISH_WARES } from '../src/core/fish';
import { PACKS } from '../src/core/packs';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
describe('the day\'s stock', () => {
  it('counts what you buy, by store, and starts again at midnight on your own clock', () => {
    let s = noteBought(null, 'home/a', 'sword', at(28, 9)); s = noteBought(s, 'home/a', 'sword', at(28, 23, 59)); s = noteBought(s, 'home/b', 'sword', at(28, 23, 59));
    expect(boughtOf(s, 'home/a', 'sword', at(28, 23, 59))).toBe(2); expect(boughtOf(s, 'home/b', 'sword', at(28, 23, 59))).toBe(1); expect(boughtOf(s, 'home/a', 'bow', at(28, 12))).toBe(0);
    expect(boughtOf(s, 'home/a', 'sword', at(29, 0))).toBe(0); expect(noteBought(s, 'home/b', 'bow', at(29, 0)).got).toEqual({ 'home/b': { bow: 1 } }); expect(stockDay(at(29, 0)) - stockDay(at(28, 23, 59))).toBe(1);
  });
  it('says how long until there\'s more', () => { expect(restockIn(at(28, 17, 48))).toBe('6 h 12 min'); expect(restockIn(at(28, 22))).toBe('2 h'); expect(restockIn(at(28, 23, 59))).toBe('1 min'); });
  it('never runs out of clothes or keys', () => { for (const k of ['o:pirate', 'w:hat:crown']) expect(perDay(k, 80)).toBe(Infinity); expect(perDay('sword', 40)).toBe(1); expect(perDay('spade', 30)).toBe(3); expect([3, 12, 35].map(p => perDay('x', p, true))).toEqual([5, 3, 1]); });
});
describe('selling your things', () => {
  it('pays for every pack, pole, weapon and fish, and never more than they cost new', () => {
    for (const p of PACKS) expect(resale(p.item), p.item).toBeGreaterThan(0); for (const k of FISH_WARES) expect(resale(k), k).toBeGreaterThan(0);
    for (const [k, p] of Object.entries(NEW_P)) { expect(resale(k), k).toBeGreaterThan(0); expect(resale(k), k).toBeLessThan(p); expect(resale(k, 0, 9), k).toBeLessThan(9); }
    for (const k of FISH_WARES.filter(k => k.startsWith('f:'))) expect(resale('c' + k.slice(1)), k).toBeGreaterThan(resale(k)); // cooked is worth more
    expect(resale('sword', 3)).toBeGreaterThan(resale('sword')); expect(resale('sword', 3)).toBeLessThan(NEW_P.sword + 180);
  });
  it('won\'t take clothes or color stripes: those are yours for good', () => { for (const k of ['w:hat:crown', 'w:shirt:tee', 'o:pirate', 'd:mint']) expect(resale(k), k).toBe(0); });
  it('won\'t take the camera, the map, keys, permits or buildings', () => { for (const k of ['camera', 'map', 'k:gate', 'shovel', 'path', 'tree', 'house', 'townhall', 'dock', 'vilshop', 'o_bench']) expect(resale(k), k).toBe(0); });
  it('a store is as rare as the rarest thing it sells', () => {
    expect(storeRank([{ k: 'backpack' }, { k: 'sword' }])).toBe(0); expect(storeRank([{ k: 'pole' }, { k: 'finepole' }])).toBe(1); expect(storeRank([{ k: 'giantpack' }])).toBe(2); expect(storeRank([{ k: 'titanpack' }])).toBe(3);
    expect([0, 1, 2, 3].map(u => rankFor('sword', u))).toEqual([0, 1, 2, 3]); expect(['f:sardine', 'f:bass', 'c:koi', 'f:goldcarp'].map(k => rankFor(k))).toEqual([0, 1, 2, 3]);
  });
});
