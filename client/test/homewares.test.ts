import { describe, expect, it } from 'vitest';
import { asks, clash, FLOORS, fresh, heightOf, isOpen, levelWares, MOST, settle, spotFor, starter, tidyHome, turned, WALLS, WARES, wareOf, WORLDS, type Done, type Put, type Size } from '../src/core/homewares';
import { RACES } from '../src/core/races';
import { BOSSES } from '../src/core/unlocks';
import { READY } from '../src/maker/worlds';

const none: Done = { lv: 0, boss: [], world: [], friends: 0, pets: 0, finds: 0, fish: 0, chests: 0, race: [], races: 0, had: [] };
const size = (k: string): Size => (({ bed: [1, 1.6], chest: [.6, .4], rug: [1.3, .85], window: [.7, .1], sidetable: [.35, .35], teacup: [.12, .12] }) as Record<string, Size>)[k] || [.5, .5];
const at = (k: string, x: number, z: number, r = 0): Put => ({ k, x, z, r });

describe('what opens things up', () => {
  it('has every thing once, with something that can really open it', () => {
    expect(new Set(WARES.map(w => w.k)).size).toBe(WARES.length);
    for (const { need } of [...WARES, ...WALLS, ...FLOORS]) if (need?.k) expect((need.by === 'boss' ? BOSSES : need.by === 'race' ? RACES.map(r => ({ k: r.id })) : WORLDS).some(q => q.k === need.k)).toBe(true); else if (need) expect(need.n).toBeGreaterThan(0);
    for (const b of BOSSES) expect(WARES.some(w => w.need?.k === b.k)).toBe(true);
  });
  it('knows the ready-made worlds by the ids they are published under', async () => { expect(await Promise.all(READY.map(async r => (await r.world()).id)).then(a => a.sort())).toEqual(WORLDS.map(w => w.k).sort()); }, 60_000);
  it('starts with a bed and a chest, and nothing else open', () => { expect(starter().put.map(p => p.k)).toEqual(['bed', 'chest']); expect(WARES.filter(w => isOpen(w.k, w.need, none)).map(w => w.k)).toEqual(['bed', 'chest']); expect(fresh(none)).toEqual([]); });
  it('opens with what you did, and says how far you are', () => {
    expect(isOpen('throne', wareOf('throne')!.need, { ...none, boss: ['king'] })).toBe(true); expect(asks(wareOf('throne')!.need!, none).t).toBe('Beat The Black King');
    expect(asks(wareOf('luckycat')!.need!, { ...none, friends: 2 })).toEqual({ t: 'Bring 5 villagers home', got: 2, of: 5 }); expect(fresh({ ...none, lv: 2 })).toEqual(['rug', 'nightstand']); expect(fresh({ ...none, lv: 2, had: ['rug'] })).toEqual(['nightstand']);
  });
  it('opens the race things by winning', () => { expect(isOpen('modelboat', wareOf('modelboat')!.need, { ...none, race: ['lagoon'] })).toBe(true); expect(asks(wareOf('redlamp')!.need!, none).t).toBe('Win the Sakura Village Dash'); expect(asks(wareOf('trophy')!.need!, { ...none, races: 2 })).toEqual({ t: 'Win 5 races', got: 2, of: 5 }); });
  it('tells the level-up screen what a level opens', () => { expect(levelWares(0, 1)).toEqual([]); expect(levelWares(4, 5)).toEqual([{ n: 'Armchair' }]); expect(levelWares(8, 9)).toEqual([{ n: 'Blue sky wallpaper' }]); expect(levelWares(1, 4)).toEqual([{ n: '8 new things for your house' }]); });
  it('stays open for good', () => { expect(isOpen('clock', wareOf('clock')!.need, { ...none, had: ['clock'] })).toBe(true); });
});

describe('a saved room', () => {
  it('is made safe', () => {
    for (const v of [null, undefined, 3, {}, { put: 'x' }]) expect(tidyHome(v)).toEqual(starter());
    const h = tidyHome({ put: [at('bed', 99, NaN, 7), at('bed', 0, 0), { k: 'nope', x: 0, z: 0, r: 0 }, null, { ...at('armchair', 1, 1, -1), c: 'url(x)' }, { ...at('rug', 0, 0), c: '#5b8def' }], wall: 'nope', floor: 'pale' });
    expect(h).toEqual({ put: [at('chest', -1.2, -4.35), at('bed', 5, 0, 3), at('armchair', 1, 1, 3), { ...at('rug', 0, 0), c: '#5b8def' }], floor: 'pale' });
  });
  it('holds only so much', () => { expect(tidyHome({ put: Array.from({ length: 99 }, () => at('teacup', 0, 0)) }).put.length).toBeLessThanOrEqual(MOST + 2); });
});

describe('where things go', () => {
  it('keeps them inside, on a grid, and windows on a wall', () => {
    expect(settle(at('bed', 9, -9), size('bed'))).toMatchObject({ x: 4, z: -3.4 }); expect(settle(at('bed', 9, -9, 1), size('bed'))).toMatchObject({ x: 3.4, z: -4 }); expect(turned([1, 2], 3)).toEqual([2, 1]);
    expect(settle(at('window', 1.1, -4), size('window'))).toMatchObject({ x: 1, z: -4.98, r: 0 }); expect(settle(at('window', -4.6, 1), size('window'))).toMatchObject({ x: -4.98, r: 1 }); expect(settle(at('window', 4.6, 1), size('window'))).toMatchObject({ x: 4.98, r: 3 });
  });
  it('lets nothing overlap or stand in the doorway, except rugs, and small things on tables', () => {
    const room = [at('bed', 0, 0)]; expect(clash(at('chest', 1, 0), room, size)).not.toBe(''); expect(clash(at('chest', 2, 0), room, size)).toBe(''); expect(clash(at('rug', 0, 0), room, size)).toBe(''); expect(clash(at('chest', 0, 4), [], size)).toContain('doorway');
    const t = [at('sidetable', 2, 2)]; expect(clash(at('teacup', 2, 2), t, size)).toBe(''); expect(heightOf(at('teacup', 2, 2), t, size)).toBeCloseTo(.65); expect(heightOf(at('teacup', 0, 0), t, size)).toBe(0); expect(clash(at('teacup', 0, 0), room, size)).not.toBe('');
    expect(clash(at('window', 0, -4.98), [at('window', .5, -4.98)], size)).not.toBe(''); expect(clash(at('window', 0, -4.98), [at('bed', 0, -3)], size)).toBe('');
  });
  it('finds a free spot nearby, or says there is none', () => {
    const q = spotFor(at('chest', 0, 0), [at('bed', 0, 0)], size)!; expect(clash(q, [at('bed', 0, 0)], size)).toBe(''); expect(spotFor(at('bed', 0, 0), [at('statue', 0, 0)], k => (k === 'statue' ? [5, 5] : [1, 1]))).toBeNull();
  });
});
