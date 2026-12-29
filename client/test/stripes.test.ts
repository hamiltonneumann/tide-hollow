import { describe, it, expect } from 'vitest';
import { CLOTHS } from '../src/core/bankrewards';
import { ALL_STRIPES, STORE_STRIPES, STRIPES, bossStripe, hasStripe, levelStripes, stripeHow, stripeId, stripeKey, stripeOf, stripeToday, tidyStripes } from '../src/core/stripes';
import { noteBought, perDay, stockDay } from '../src/core/trade';
import { BOSSES } from '../src/core/unlocks';

const none = { lv: 0, beat: [], got: [], won: [] };
describe('color stripes', () => {
  it('are all different, each with one way to get it', () => {
    expect(new Set(ALL_STRIPES).size).toBe(Object.keys(STRIPES).length + Object.keys(CLOTHS).length);
    expect(new Set(ALL_STRIPES.map(k => stripeOf(k)!.n)).size).toBe(ALL_STRIPES.length); expect(new Set(ALL_STRIPES.map(k => stripeOf(k)!.c.join())).size).toBe(ALL_STRIPES.length);
    for (const s of Object.values(STRIPES)) { expect([s.lv, s.boss, s.p].filter(Boolean).length).toBe(1); for (const c of s.c) expect(c).toMatch(/^#[0-9a-f]{6}$/); }
    for (const k of ALL_STRIPES) { expect(stripeHow(k)).toBeTruthy(); expect(hasStripe(k, none)).toBe(false); } for (const b of BOSSES) expect(bossStripe(b.k)).toBeTruthy();
  });
  it('come with levels, bosses, the bank and stores', () => {
    expect(levelStripes(1, 4)).toEqual(['meadow', 'lemonade']); expect(hasStripe('meadow', { ...none, lv: 2 })).toBe(true); expect(hasStripe('shogun', { ...none, beat: ['takeda'] })).toBe(true);
    expect(hasStripe('copper', { ...none, won: ['spent:0'] })).toBe(true); expect(hasStripe('mint', { ...none, lv: 99 })).toBe(false); expect(hasStripe('mint', { ...none, got: ['mint'] })).toBe(true);
    expect(tidyStripes(['mint', 'mint', 'toString', 4, 'copper'])).toEqual(['mint']);
  });
  it('turn up in a store on some days, one at a time', () => {
    const day = (n: number) => new Date(2027, 0, 1 + n, 12), no = () => false, seen = Array.from({ length: 400 }, (_, n) => stripeToday('home/odo', day(n), no)), some = seen.filter(Boolean).length;
    expect(some).toBeGreaterThan(100); expect(some).toBeLessThan(180); expect(new Set(seen.filter(Boolean)).size).toBe(STORE_STRIPES.length);
    const n = seen.findIndex(Boolean), id = seen[n], t = day(n); expect(stripeToday('home/odo', t, no)).toBe(id); expect(perDay(stripeKey(id), 40)).toBe(1);
    // bought: it stays there as yours today, and nothing takes its place
    const has = (k: string) => k === id, stock = noteBought(null, 'home/odo', stripeKey(id), t); expect(stockDay(t)).toBe(stock.d); expect(stripeToday('home/odo', t, has, stock)).toBe(id); expect(stripeToday('home/odo', t, has)).not.toBe(id);
    expect(stripeToday('home/odo', t, () => true)).toBe(''); expect(stripeId('d:nope')).toBe('');
  });
});
