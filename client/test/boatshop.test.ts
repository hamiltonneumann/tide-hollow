import { describe, it, expect } from 'vitest';
import { BOAT_WARES, boatsOpened, moored, ownsBoat, takeBoat, tidyOwn, withBoat } from '../src/core/boatshop';
import { BOATS } from '../src/area/boatkinds';

describe('Sailor Sam\'s boats', () => {
  it('get dearer, open later and find better fish as they get nicer', () => { for (let i = 0; i < BOAT_WARES.length; i++) { const b = BOAT_WARES[i], a = BOAT_WARES[i - 1]; expect(BOATS[b.k]).toBeTruthy(); if (a) { expect(b.lv).toBeGreaterThan(a.lv); expect(b.p).toBeGreaterThan(a.p); expect(b.luck).toBeGreaterThan(a.luck); expect(BOATS[b.k].speed).toBeGreaterThan(BOATS[a.k].speed); } } });
  it('are sold to whoever has the level and pays', () => {
    expect(takeBoat({}, [], 'a', 'sailboat', 7, true)).toBeNull(); expect(takeBoat({}, [], 'a', 'sailboat', 8, false)).toBeNull(); expect(takeBoat({}, [], 'a', 'raft', 99, true)).toBeNull(); expect(takeBoat({ b: ['rowboat'] }, [], 'a', 'sailboat', 8, true)).toEqual({ b: ['rowboat'], a: ['sailboat'] });
  });
  it('stay yours when they\'re dug up, one of each kind, and so do ones built before Sam sold them', () => {
    const objs = [{ k: 'rowboat', by: 'a' }]; expect(ownsBoat({}, objs, 'a', 'rowboat')).toBe(true); expect(ownsBoat({}, objs, 'b', 'rowboat')).toBe(false); expect(takeBoat({}, objs, 'a', 'rowboat', 9, true)).toBeNull();
    const own = withBoat({}, 'a', 'rowboat'); expect(moored([], 'a', 'rowboat')).toBe(false); expect(takeBoat(own, [], 'a', 'rowboat', 0, false)).toEqual(own); expect(withBoat(own, 'a', 'rowboat')).toEqual(own);
  });
  it('reads who owns what from anything saved', () => { expect(tidyOwn(null)).toEqual({}); expect(tidyOwn({ a: ['rowboat', 'yacht'], b: 3 })).toEqual({ a: ['rowboat'] }); });
  it('show up when you reach their level', () => { expect(boatsOpened(2, 3).map(b => b.k)).toEqual(['rowboat']); expect(boatsOpened(0, 30)).toHaveLength(BOAT_WARES.length); expect(boatsOpened(3, 7)).toEqual([]); });
});
