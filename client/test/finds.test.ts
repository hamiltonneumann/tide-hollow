import { describe, expect, it } from 'vitest';
import { FINDS, FIND_THEMES, FIND_WARES, PLACES, POUCH, dice, findIcon, findName, findOf, findPrice, isFindKind, mixAt, mixOf, pickFind, tidyFinds, tidyPicked, worth } from '../src/core/finds';
import { startDoc, tidyDoc } from '../src/area/doc';
import { buyRank, buysFinds, buysFrom, newWork, tidyWork } from '../src/area/jobs';
import { MODELS, findMesh } from '../src/area/findmodels';
import { READY } from '../src/maker/worlds';

describe('little treasures', () => {
  it('each has a name, a price and a picture, and a code that a merchant and a chest can hold', () => {
    expect(new Set(FINDS.map(f => f.k)).size).toBe(FINDS.length);
    for (const k of FIND_WARES) { expect(findName(k)).not.toBe(k); expect(findPrice(k)).toBeGreaterThan(0); expect(findIcon(k)).toContain('<svg'); expect(k).toMatch(/^[a-zA-Z0-9:]{2,16}$/); }
    expect(findOf('shell')).toBeUndefined(); expect(findOf('f:salmon')).toBeUndefined();
  });
  it('every theme has enough to find, and is worth spare change rather than a fortune', () => {
    for (const [t] of FIND_THEMES) { expect(mixOf(t).length).toBeGreaterThanOrEqual(4); expect(worth(t)).toBeGreaterThan(4); expect(worth(t)).toBeLessThan(9); }
  });
  it('rolls the same for the same words, and turns up the rare ones rarely', () => {
    const a = dice('x1'), b = dice('x1'); expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    let rare = 0; for (let i = 0; i < 4000; i++) { const r = dice('spot' + i); r(); if (pickFind('pirate', r()).k === 'pearl') rare++; } expect(rare).toBeGreaterThan(20); expect(rare).toBeLessThan(200);
    expect(pickFind('t:jade', .5).k).toBe('jade');
  });
  it('each is a solid thing of its own, small enough to pick up and resting on the ground', () => {
    expect(Object.keys(MODELS).sort()).toEqual(FINDS.map(f => f.k).sort());
    for (const f of FINDS) { const b = findMesh(f.k).geometry.boundingBox!; expect(Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), f.k).toBeCloseTo(MODELS[f.k].size, 2); expect(b.min.y, f.k).toBeLessThanOrEqual(.001); expect(b.min.y, f.k).toBeGreaterThan(-.08); expect(b.max.y, f.k).toBeGreaterThan(.08); }
  });
  it('turns up where it belongs: seashells on beaches and nowhere else', () => {
    for (const k of ['', ...FIND_THEMES.map(([t]) => t)]) for (const on of PLACES) {
      const all = mixAt(k, on); expect(all.length, k + ' ' + on).toBeGreaterThan(0); for (const f of all) expect(f.on, f.k).toContain(on);
      expect(all.some(f => f.k === 'shell')).toBe(on === 'beach'); expect(all.reduce((s, f) => s + f.w * f.p, 0) / all.reduce((s, f) => s + f.w, 0), k + ' ' + on).toBeLessThan(12);
    }
    expect(mixAt('wild', 'trees').map(f => f.k)).toContain('acorn'); expect(pickFind('t:jade', .5, 'beach').k).toBe('jade');
  });
  it('tidies a saved pouch, and forgets what has come back', () => {
    expect(tidyFinds({ 't:shell': 3, 't:nope': 2, shell: 1, 't:coin': 1e6, 't:pearl': -1 })).toEqual({ 't:shell': 3, 't:coin': POUCH }); expect(tidyFinds(null)).toEqual({});
    expect(tidyPicked({ a: 50, b: 200, c: 'x' }, 100)).toEqual({ b: 200 });
  });
  it('an area keeps its spots and zones within bounds', () => {
    const d = tidyDoc({ ...startDoc('Here', 'grass'), finds: [{ i: 'a1', x: 3, z: 4, rad: 999, n: 50, k: 'pirate', back: 0 }, { i: 'a2', x: 0, z: 0, k: 'rubbish' }], zones: [{ i: 'z1', x: 0, z: 0, rad: 45, k: 'peace' }, { i: 'z2', x: 0, z: 0, rad: 45, k: 'heal' }] });
    expect(d.finds[0]).toMatchObject({ rad: 40, n: 12, k: 'pirate', back: 1 }); expect(d.finds[1]).toMatchObject({ k: '', n: 3 }); expect(isFindKind('rubbish')).toBe(false);
    expect(d.zones.map(z => z.rad)).toEqual([45, 20]); expect(tidyDoc({ ...d, finds: undefined }).finds).toEqual([]);
  });
  it('every merchant buys them, unless told not to', () => {
    const w = newWork('shop'); expect(buysFinds(tidyWork(w)!)).toBe(true); expect(buysFinds(tidyWork({ ...w, finds: false })!)).toBe(false); expect(buysFinds(newWork('cook'))).toBe(false);
  });
});
describe('the ready-made worlds', () => {
  for (const r of READY) it(r.n + ' has treasures to find and a calm town', async () => {
    const d = (await r.world()).doc(), calm = d.zones.filter(z => z.k === 'peace');
    expect(d.finds.length).toBeGreaterThanOrEqual(25); expect(calm.length).toBeGreaterThanOrEqual(1); expect(d.npcs.some(p => p.work && buysFinds(p.work))).toBe(true);
    for (const z of calm) for (const f of d.foes) expect(Math.hypot(f.x - z.x, f.z - z.z) - f.rad).toBeGreaterThan(z.rad);
  }, 60000);
});
describe('who buys what', () => {
  const buys = (job: 'shop' | 'smith' | 'cook' | 'heal' | 'merc') => ['sword', 'bow', 'arrows', 't:crystal', 't:runefire', 'pole', 'f:bass', 't:pearl'].filter(k => buysFrom(newWork(job), k)).length;
  it('goes by their trade', () => { expect(buys('shop')).toBe(8); expect(buys('smith')).toBe(5); for (const j of ['cook', 'heal', 'merc'] as const) expect(buys(j), j).toBe(0); expect(buysFrom({ ...newWork('smith'), finds: false }, 'sword')).toBe(false); });
  it('a blacksmith takes weapons as rare as they can make, or as their stars', () => { expect(buyRank(newWork('smith'))).toBe(2); expect(buyRank({ ...newWork('smith'), rank: 0 })).toBe(0); expect(buyRank({ ...newWork('smith'), rank: 3 })).toBe(3); });
});
