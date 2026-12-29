import { describe, expect, it } from 'vitest';
import { costNow, FREEBIES, homeKey, priceKey, PRICES, putDown, takeUp, tidySpare } from '../src/core/prices';
import { NEEDS, type Place } from '../src/core/unlocks';

describe('what building costs', () => {
  it('is nothing for the town hall, the dock, your house and Thomas\'s', () => { for (const k of FREEBIES) { expect(priceKey(k), k).toBe(''); expect(costNow({}, priceKey(k)), k).toBe(0); } expect(homeKey({}, 'thomas')).toBe(''); });
  it('is something for everything else, in whole coins', () => { for (const [k, p] of Object.entries(PRICES)) { expect(p, k).toBeGreaterThan(0); expect(Number.isInteger(p), k).toBe(true); } });
  it('goes up with the level a building opens at', () => { const all = (Object.keys(NEEDS) as Place[]).sort((a, b) => NEEDS[a].lv - NEEDS[b].lv).map(k => PRICES[k]); expect(all.every(Boolean)).toBe(true); expect(all).toEqual([...all].sort((a, b) => a - b)); });
  it('knows everything by its name on the list, and by where it stands', () => {
    expect([priceKey('o_bridge'), priceKey('path'), priceKey('bank'), priceKey('vil:v_1'), priceKey('shop:cook'), priceKey('shop:v_1', () => 'heal'), priceKey('shop:v_1'), priceKey('o_rowboat')]).toEqual(['bridge', 'path', 'bank', 'villager', 'cook', 'heal', '', '']);
    const h = { folk: { v_1: { job: 'smith' } } as any }; expect([homeKey(h, 'v_1'), homeKey(h, 's_v_1'), homeKey(h, 's_cook'), homeKey(h, 'shelter')]).toEqual(['villager', 'smith', 'cook', 'shelter']);
  });
});
describe('what was dug up', () => {
  it('goes back up for free, once for each', () => {
    const s = {}; expect(costNow(s, 'bridge')).toBe(PRICES.bridge); takeUp(s, 'bridge'); expect(costNow(s, 'bridge')).toBe(0); expect(putDown(s, 'bridge')).toBe(true); expect(putDown(s, 'bridge')).toBe(false); expect(costNow(s, 'bridge')).toBe(PRICES.bridge); expect(s).toEqual({});
  });
  it('is read safely', () => { expect(tidySpare({ path: 3.7, bank: -1, cook: 'x', junk: 4, toString: 2 })).toEqual({ path: 3 }); expect(tidySpare(null)).toEqual({}); const s = {}; takeUp(s, 'house'); takeUp(s, 'rowboat'); expect(s).toEqual({}); });
});
