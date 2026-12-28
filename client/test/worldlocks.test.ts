import { describe, it, expect } from 'vitest';
import { tidyLv, WORLD_LV, worldLv, worldOpen, worldsOpened } from '../src/core/worldlocks';
import { RECAST } from '../src/core/recast';
import { BOSSES, NEEDS } from '../src/core/unlocks';
import { readyDoc, READY } from '../src/maker/worlds';
import { startDoc, tidyDoc } from '../src/area/doc';
import { areaHead } from '../../server/src/lib.js';

describe('locked worlds', () => {
  it('give every ready-made world a level, with one open from the start', () => {
    expect(Object.keys(WORLD_LV).sort()).toEqual(RECAST.map(w => w.k).sort()); expect(Math.min(...Object.values(WORLD_LV))).toBe(0);
  });
  it('leave the world bosses that buildings ask for within reach', async () => {
    const at: Record<string, number> = {}; // the first level you can meet each boss at
    for (const r of READY) { const d = (await readyDoc(r.k))!; expect(worldLv(d), r.k).toBe(WORLD_LV[r.k]); for (const b of BOSSES) if (d.foes.some(f => b.beast ? f.k === b.k : f.name === b.n)) at[b.k] = Math.min(at[b.k] ?? 99, WORLD_LV[r.k]); }
    expect(Object.keys(at).sort()).toEqual(BOSSES.map(b => b.k).sort());
    for (const n of Object.values(NEEDS)) if (n.wins) expect(Object.values(at).filter(l => l < n.lv).length).toBeGreaterThanOrEqual(n.wins);
  }, 60_000);
  it('go by what the maker chose first, even level 0', () => {
    const own = { foes: [{ i: 'f2a', k: 'sword', x: 0, z: 0, n: 1, rad: 0 }] };
    expect(worldLv(own)).toBe(12); expect(worldLv({ ...own, lv: 0 })).toBe(0); expect(worldLv({ ...own, lv: 7 })).toBe(7); expect(worldLv(startDoc('meadow', 'Mine', 96))).toBe(0); expect(worldLv(null)).toBe(0);
    expect(tidyLv('5')).toBeUndefined(); expect(tidyLv(999)).toBe(30); expect(tidyLv(-2)).toBe(0);
    expect(tidyDoc({ lv: 4 }).lv).toBe(4); expect('lv' in tidyDoc({})).toBe(false); expect(areaHead({ ...own, lv: 7 }).lv).toBe(7); expect(areaHead(own).lv).toBe(12);
  });
  it('open at exactly their level', () => {
    const l = [{ n: 'a' }, { n: 'b', lv: 3 }, { n: 'c', lv: 6 }]; expect(worldOpen(l[0], 0)).toBe(true); expect(worldOpen(l[1], 2)).toBe(false); expect(worldOpen(l[1], 3)).toBe(true);
    expect(worldsOpened(l, 2, 3)).toEqual([l[1]]); expect(worldsOpened(l, 3, 5)).toEqual([]); expect(worldsOpened(l, 0, 9)).toEqual([l[1], l[2]]);
  });
});
