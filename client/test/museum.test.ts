import { describe, expect, it } from 'vitest';
import { FISH_WARES } from '../src/core/fish';
import { FIND_WARES } from '../src/core/finds';
import { ALL_COINS, countIn, donate, EXHIBITS, ROOM_COINS, tidyMuseum, WINGS, xpGift, type Gifts } from '../src/core/museum';

const me = { pid: 'p_a', name: 'Ana' };
describe('the museum', () => {
  it('has one place for every raw fish and every treasure, and room for them', () => {
    expect([...EXHIBITS].sort()).toEqual([...FISH_WARES.filter(k => k.startsWith('f:')), ...FIND_WARES].sort()); expect(new Set(EXHIBITS).size).toBe(EXHIBITS.length);
    for (const w of WINGS) expect(w.items.length, w.k).toBeLessThanOrEqual(15 /* ROWS in world/museumroom.ts */); for (const k of EXHIBITS) expect(xpGift(k), k).toBeGreaterThan(0);
  });
  it('takes one of each, and nothing else', () => {
    const g: Gifts = {}; expect(donate(g, 'f:salmon', me)).toEqual({ t: 'museum', k: 'f:salmon', by: 'p_a', n: 'Ana' }); expect(donate(g, 'f:salmon', me)).toBeNull();
    for (const k of ['c:salmon', 'f:boot', 'v:carrot', 't:junk', 'toString', '', null, 7]) expect(donate(g, k, me), String(k)).toBeNull(); expect(Object.keys(g)).toEqual(['f:salmon']);
  });
  it('pays when a room is full, and more for the last one', () => {
    const g: Gifts = {}, paid: number[] = []; for (const k of EXHIBITS) { const r = donate(g, k, me)!; if (r.full) paid.push(r.coins!); } expect(countIn(g)).toBe(EXHIBITS.length); expect(paid).toEqual([...WINGS.slice(1).map(() => ROOM_COINS), ROOM_COINS + ALL_COINS]);
  });
  it('is read safely', () => { expect(tidyMuseum({ 't:shell': { by: 'p', n: 'Bo' }, 't:nope': {}, 'f:koi': 1 })).toEqual({ 't:shell': { by: 'p', n: 'Bo' }, 'f:koi': { by: '', n: 'Someone' } }); expect(tidyMuseum(null)).toEqual({}); });
});
