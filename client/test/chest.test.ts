// The chest in your house.
import { describe, expect, it } from 'vitest';
import { CHEST, chestCount, chestFree, pour, takeFrom, tidyChest } from '../src/core/chest';

const real = (k: string) => ['sword', 'fruit', 'camera'].includes(k);
describe('the chest in your house', () => {
  it('has twelve places, whatever was saved', () => { for (const v of [undefined, null, 'x', [], Array(30).fill(null)]) expect(tidyChest(v, real)).toHaveLength(CHEST); expect(CHEST).toBe(12); });
  it('keeps things where they were, with their wear, upgrades and count', () => {
    const c = tidyChest([null, { k: 'sword', u: 40, lv: 2 }, { k: 'fruit', n: 3 }], real); expect(c.slice(0, 4)).toEqual([null, { k: 'sword', u: 40, lv: 2 }, { k: 'fruit', n: 3 }, null]); expect(chestCount(c)).toBe(2); expect(chestFree(c)).toBe(0);
  });
  it('drops what is not real and trims silly numbers', () => { const c = tidyChest([{ k: 'house' }, { k: 'fruit', n: 0 }, { k: 'sword', u: 900, lv: -4 }, 7], real); expect(c.slice(0, 4)).toEqual([null, null, { k: 'sword', u: 100 }, null]); });
  it('keeps what is past twelve in extra places, which close up as they are emptied', () => {
    const c = tidyChest([...Array(13).fill({ k: 'sword' }), null, { k: 'house' }, { k: 'camera' }], real); expect(c).toHaveLength(14); expect(chestFree(c)).toBe(-1);
    takeFrom(c, 0); takeFrom(c, 0); expect(c).toHaveLength(12); expect(c[11]).toEqual({ k: 'camera' }); takeFrom(c, 0); expect(c).toHaveLength(12); expect(c[0]).toBeNull();
  });
  it('knows when it is full', () => { expect(chestFree(tidyChest(Array(12).fill({ k: 'camera' }), real))).toBe(-1); });
  it('stacks fruit up to the most you can carry', () => { expect(pour(4, 3, 5)).toEqual({ move: 2, stay: 2 }); expect(pour(2, 0, 5)).toEqual({ move: 2, stay: 0 }); expect(pour(2, 5, 5)).toEqual({ move: 0, stay: 2 }); });
});
