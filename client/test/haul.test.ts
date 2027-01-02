import { describe, expect, it } from 'vitest';
import { addItem, addTreasure, haulCount, HAUL_MOST, tidyHaul } from '../src/core/haul';
import { delveFloor } from '../src/area/delve';
import { delveId } from '../src/core/delve';

describe('the chest beside the cave', () => {
  const real = (k: string) => ['sword', 'arrows'].includes(k);
  it('keeps what was found, and is read safely', () => {
    const h = tidyHaul(null, real); expect(haulCount(h)).toBe(0); expect(addItem(h, { k: 'sword', lv: 2 })).toBe(true); addItem(h, { k: 'arrows' }); addItem(h, { k: 'arrows' }); addTreasure(h, 't:ruby'); h.coins = 7;
    expect(h.items.length).toBe(2); expect(haulCount(h)).toBe(5); expect(tidyHaul(JSON.parse(JSON.stringify(h)), real)).toEqual(h); expect(tidyHaul({ coins: -4, items: [{ k: 'junk' }, null], finds: 3 }, real)).toEqual({ coins: 0, finds: {}, items: [] });
    while (h.items.length < HAUL_MOST) addItem(h, { k: 'sword' }); expect(addItem(h, { k: 'sword' })).toBe(false);
  });
  it('never has food to wait for: the dungeon has none', () => { for (let n = 0; n < 6; n++) for (const c of delveFloor(delveId('food0' + n, 1, 1 + n)).doc.chests) expect(c.item).not.toBe('fruit'); });
});
