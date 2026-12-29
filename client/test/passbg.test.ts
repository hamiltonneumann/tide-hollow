import { describe, it, expect } from 'vitest';
import { BG_IDS, BG_LEGEND, BGS, bgHow, bgOf, bossBg, deedBgs, folkBg, hasBg, levelBgs } from '../src/core/passbg';
import { bgSvg, DRAWN } from '../src/ui/passart';
import { appFromRow, lookRow } from '../../server/src/lib.js';

const none = { lv: 0, life: {}, beat: [], got: [] };
describe('passport backgrounds', () => {
  it('all have a picture, a name and one way to get them', () => {
    expect([...DRAWN].sort()).toEqual([...BG_IDS].sort()); expect(new Set(BG_IDS.map(k => BGS[k].n)).size).toBe(BG_IDS.length);
    expect(BG_IDS.filter(k => hasBg(k, none))).toEqual(['beach', 'meadow']);
    for (const k of BG_IDS.slice(2)) { const b = BGS[k]; expect([b.lv, b.deed, b.boss].filter(Boolean).length).toBe(1); expect(bgHow(k)).toBeTruthy(); }
    for (const k of BG_IDS) expect(bgSvg(k)).not.toMatch(/NaN|undefined|@/);
  });
  it('unlock with levels, achievements and bosses', () => {
    expect(levelBgs(0, 8)).toEqual(['sunset', 'blossom']); expect(hasBg('sunset', { ...none, lv: 3 })).toBe(true);
    expect(deedBgs('fish', ['Bronze'])).toEqual([]); expect(deedBgs('fish', ['Silver'])).toEqual(['reef']); expect(hasBg('reef', { ...none, life: { fish: 49 } })).toBe(false); expect(hasBg('reef', { ...none, life: { fish: 50 } })).toBe(true);
    expect(bossBg('king')).toBe('castle'); expect(hasBg('castle', { ...none, beat: ['king'] })).toBe(true); expect(hasBg('castle', { ...none, got: ['checkmate'] })).toBe(true); // the island it was beaten from is gone
  });
  it('ride along with a look, and fall back to the beach', () => {
    expect(appFromRow(lookRow({ id: 'p_x', app: { skin: '#fff', bg: 'space' } }))).toHaveProperty('bg', 'space'); expect(bgOf({ bg: 'space' })).toBe('space'); for (const a of [null, {}, { bg: 'toString' }, { bg: 4 }]) expect(bgOf(a)).toBe('beach');
  });
  it('give every villager one of their own, legendary now and then', () => {
    const all = Array.from({ length: 4000 }, (_, i) => folkBg('v_' + i.toString(36))); expect(folkBg('v_1a')).toBe(folkBg('v_1a')); expect(new Set(all).size).toBe(BG_IDS.length);
    const l = all.filter(k => BGS[k].leg).length / 40; expect(Math.abs(l - BG_LEGEND)).toBeLessThan(3);
  });
});
