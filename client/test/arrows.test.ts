import { describe, expect, it } from 'vitest';
import { ARROWS, ARROWS_DAY, ARROWS_P, arrowsIn, pourIn, shootOne } from '../src/core/arrows';
import { forSale, newWork } from '../src/area/jobs';
import { perDay } from '../src/core/trade';

describe('arrows', () => {
  it('come six to a pack, and an empty pack leaves your bag', () => {
    const bag: (string | null)[] = ['bow', ARROWS, null, ARROWS]; let shot = 0, n = 0; expect(arrowsIn(bag, shot)).toBe(12);
    for (;;) { const s = shootOne(bag, shot); if (!s) break; n++; shot = s.shot; if (s.empty) bag[bag.indexOf(ARROWS)] = null; expect(arrowsIn(bag, shot)).toBe(12 - n); }
    expect(n).toBe(12); expect(bag).toEqual(['bow', null, null, null]);
  });
  it('are never made or lost when two opened packs meet', () => {
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { const p = pourIn(true, a, b); expect(arrowsIn(p.full ? [ARROWS] : [ARROWS, ARROWS], p.shot)).toBe(12 - a - b); }
    expect(pourIn(false, 4, 3)).toEqual({ shot: 3, full: false });
  });
  it('are at every merchant, whatever their rarity, a few a day', () => {
    const w = newWork('shop'); for (const k of ['bow', 'finepole', 'giantpack', 'titanpack']) expect(forSale({ ...w, wares: [{ k, p: 9 }] })).toContainEqual({ k: ARROWS, p: ARROWS_P });
    w.wares.push({ k: ARROWS, p: 3 }); expect(forSale(w).filter(q => q.k === ARROWS)).toEqual([{ k: ARROWS, p: 3 }]);
    expect(forSale(newWork('cook')).some(q => q.k === ARROWS)).toBe(false); expect(perDay(ARROWS, ARROWS_P)).toBe(ARROWS_DAY);
  });
});
