import { describe, expect, it } from 'vitest';
import { ARROWS, ARROWS_DAY, ARROWS_P, arrowsIn, pile, pourIn } from '../src/core/arrows';
import { tidyChest } from '../src/core/chest';
import { tidyCarry } from '../src/core/tools';
import type { Kit } from '../src/core/types';
import { forSale, newWork } from '../src/area/jobs';
import { perDay } from '../src/core/trade';

describe('arrows', () => {
  it('come six to a pack, all in one place in your bag', () => {
    const bag = ['bow', ARROWS, null]; expect([arrowsIn(bag, 0, 2), arrowsIn(bag, 1, 2), arrowsIn(bag, 0, undefined), arrowsIn(['bow'], 0, 2)]).toEqual([12, 11, 6, 0]);
    for (let n = 0; n <= 30; n++) { const p = pile(n); expect(n ? arrowsIn(bag, p.shot, p.bundles) : p.bundles).toBe(n); }
  });
  it('are never made or lost when two opened packs meet', () => {
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { const p = pourIn(true, a, b); expect(arrowsIn([ARROWS], p.shot, 1 + p.more)).toBe(12 - a - b); expect(p.full).toBe(true); }
    expect(pourIn(false, 4, 3)).toEqual({ shot: 3, more: 1, full: false });
  });
  it('from an older save go together, and the camera and map leave the bag and the chest', () => {
    const P: Kit = { inv: ['camera', ARROWS, 'bow', ARROWS, null], packInv: [ARROWS, 'map'], shot: 2, chest: tidyChest([{ k: 'camera' }, { k: 'sword' }], () => true) };
    tidyCarry(P); tidyCarry(P); expect(P.inv).toEqual([null, ARROWS, 'bow', null, null]); expect(P.packInv).toEqual([null, null]); expect([P.bundles, P.shot, P.tools]).toEqual([3, 2, ['camera', 'map']]); expect(P.chest!.slice(0, 2)).toEqual([null, { k: 'sword' }]);
    const Q: Kit = { inv: ['sword'], gotKit: true }; tidyCarry(Q); expect(Q.tools).toEqual(['camera', 'map']); expect(Q.bundles).toBe(0); const N: Kit = { inv: [] }; tidyCarry(N); expect(N.tools).toEqual([]);
  });
  it('are at every merchant, whatever their rarity, a few a day', () => {
    const w = newWork('shop'); for (const k of ['bow', 'finepole', 'giantpack', 'titanpack']) expect(forSale({ ...w, wares: [{ k, p: 9 }] })).toContainEqual({ k: ARROWS, p: ARROWS_P });
    w.wares.push({ k: ARROWS, p: 3 }); expect(forSale(w).filter(q => q.k === ARROWS)).toEqual([{ k: ARROWS, p: 3 }]);
    expect(forSale(newWork('cook')).some(q => q.k === ARROWS)).toBe(false); expect(perDay(ARROWS, ARROWS_P)).toBe(ARROWS_DAY);
  });
});
