// Shops: everyone with a trade can be given one, and a saved area never points at a shop that isn't there.
import { describe, expect, it } from 'vitest';
import { tidyDoc, type AreaNpc, type AreaObj } from '../src/area/doc';
import { newWork, JOBS } from '../src/area/jobs';
import { openShops, SHOPS, signFor, tradeOf } from '../src/area/shops';
import { ROOM } from '../src/area/plans';
import { hasDoor } from '../src/area/doorways';
import { AREA, waterAt, elsewhere } from '../src/area/state';
import { SHOPR, isSwim, groundY } from '../src/world/terrain';

const who = (i: string, name: string, job: any, x = 0, z = 0): Partial<AreaNpc> => ({ i, name, x, z, r: 0, work: newWork(job) });
const opening = (free = true, spare = 9) => { let n = 0; return { style: 'castle' as const, id: () => 'new' + n++, spare, free: () => free }; };

describe('shops', () => {
  it('has a building for every trade, with a door and a known size', () => {
    for (const j of JOBS) if (j.k) { const s = SHOPS[j.k]; expect(tradeOf(s.k)).toBe(j.k); expect(hasDoor(s.k)).toBe(true); expect(ROOM[s.k]).toBeTruthy(); }
    expect(signFor('smith', 'Smith Garrick')).toBe('Garrick\'s Forge'); expect(signFor('cook', 'Islander')).toBe('Kitchen');
  });
  it('turns the nearest plain home into a shop, and leaves special ones alone', () => {
    const objs: AreaObj[] = [{ i: 'far', k: 'house', x: 9, z: 0, c: '#112233' }, { i: 'led', k: 'house', x: 1, z: 0, to: 'home' }, { i: 'nea', k: 'store', x: 4, z: 0, w: true }], npcs = [who('aaa', 'Cook Bo', 'cook'), who('bbb', 'Al', 'heal'), { ...who('ccc', 'Cy', 'shop'), work: undefined }];
    expect(openShops(objs, npcs, opening())).toEqual([]);
    expect(npcs.map(n => n.in)).toEqual(['nea', 'far', undefined]); expect(objs[2]).toMatchObject({ k: 'shop_cook', v: 'castle', t: 'Bo\'s Kitchen', s: 1.35 }); expect(objs[2].w).toBeUndefined(); expect(objs[0]).toMatchObject({ k: 'shop_heal', c: '#112233' }); expect(objs[1].k).toBe('house');
    const was = JSON.stringify([objs, npcs]); openShops(objs, npcs, opening()); expect(JSON.stringify([objs, npcs])).toBe(was); // doing it twice changes nothing
  });
  it('puts up a new one where there is no home, and says who had no room', () => {
    const objs: AreaObj[] = [], npcs = [who('aaa', 'Bo', 'smith'), who('bbb', 'Al', 'merc')];
    expect(openShops(objs, npcs, opening(true, 1)).map(n => n.name)).toEqual(['Al']); expect(objs).toHaveLength(1); expect(npcs[0].in).toBe(objs[0].i); expect(openShops([], [who('ccc', 'Cy', 'shop')], opening(false))).toHaveLength(1);
  });
  it('survives being saved, and anyone whose shop is gone is back outside', () => {
    const d = { objs: [{ i: 'shop1', k: 'shop_smith', x: 1, z: 1, v: 'pirate', t: 'Hi' }, { i: 'tree1', k: 'oak', x: 9, z: 9, v: 'nonsense' }], npcs: [{ ...who('aaa', 'A', 'smith'), in: 'shop1' }, { ...who('bbb', 'B', 'smith'), in: 'tree1' }, { ...who('ccc', 'C', 'smith'), in: 'gone1' }, { ...who('ddd', 'D', 'smith'), work: undefined, in: 'shop1' }] };
    const t = tidyDoc(d); expect(t.npcs.map(n => n.in)).toEqual(['shop1', undefined, undefined, undefined]); expect(t.objs.map(o => o.v)).toEqual(['pirate', undefined]); expect(JSON.stringify(tidyDoc(JSON.parse(JSON.stringify(t))))).toBe(JSON.stringify(t));
  });
  it('has a dry floor inside, even where the area has a sea', () => {
    AREA.on = true; AREA.doc = tidyDoc({ sea: true }); AREA.shop = '';
    expect(groundY(SHOPR.x, SHOPR.z)).toBe(SHOPR.y); expect(isSwim(SHOPR.x, SHOPR.z)).toBe(false); expect(waterAt(SHOPR.x, SHOPR.z)).toBeLessThan(SHOPR.y);
    const n = { in: 'shop1' } as AreaNpc; expect(elsewhere(n)).toBe(true); AREA.shop = 'shop1'; expect(elsewhere(n)).toBe(false); expect(elsewhere({} as AreaNpc)).toBe(false); AREA.on = false; AREA.doc = null; AREA.shop = '';
  });
});
