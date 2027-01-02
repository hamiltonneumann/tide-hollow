import { describe, expect, it } from 'vitest';
import { CROPS, cropOf, farmAct, growth } from '../src/core/farm';
import { FISH_BY, fishFood, fishIcon, fishName, fishOf, fishPrice, tidyBasket } from '../src/core/fish';
import { MEALS, mealOf, parts, plan } from '../src/core/meals';
import { TASTES } from '../src/core/villagers';

const me = (now: number, islander = true) => ({ pid: 'a', islander, now });
describe('farming', () => {
  it('goes from seed to harvest, and waits for water in between', () => {
    for (const q of CROPS) {
      const beds: any[] = [{ id: 'o1', k: 'plot' }]; let now = 1e12; expect(farmAct(beds, { op: 'plant', id: 'o1', k: q.k }, me(now))).toMatchObject({ op: 'plant', k: q.k, by: 'a' });
      expect(farmAct(beds, { op: 'plant', id: 'o1', k: q.k }, me(now))).toBeNull(); now += 1e9; // left alone, nothing grows and nothing dies
      for (let i = 0; i < q.waters; i++) { expect(growth(beds[0].crop, now)).toMatchObject({ thirsty: true, ripe: false }); expect(farmAct(beds, { op: 'pick', id: 'o1' }, me(now))).toBeNull(); expect(farmAct(beds, { op: 'water', id: 'o1' }, me(now, false))).toBeTruthy(); expect(farmAct(beds, { op: 'water', id: 'o1' }, me(now + 1000))).toBeNull(); now += q.mins * 6e4; }
      expect(growth(beds[0].crop, now)).toEqual({ grown: 1, thirsty: false, ripe: true, left: 0 }); expect(farmAct(beds, { op: 'pick', id: 'o1' }, me(now, false))).toBeNull();
      expect(farmAct(beds, { op: 'pick', id: 'o1' }, me(now))).toMatchObject({ op: 'pick', k: q.k, crop: null }); expect(beds).toEqual([{ id: 'o1', k: 'plot' }]); expect(farmAct(beds, { op: 'pick', id: 'o1' }, me(now))).toBeNull();
    }
  });
  it('turns down what makes no sense', () => { const beds: any[] = [{ id: 'o1', k: 'plot' }, { id: 'o2', k: 'lamp' }]; for (const m of [{ op: 'plant', id: 'o2', k: 'corn' }, { op: 'plant', id: 'o1', k: 'constructor' }, { op: 'plant', id: 'o1' }, { op: 'water', id: 'o1' }, {}]) expect(farmAct(beds, m, me(1))).toBeNull(); expect(farmAct(beds, { op: 'plant', id: 'o1', k: 'corn' }, me(1, false))).toBeNull(); });
  it('pays for its seeds, and more as it takes longer', () => { const gain = CROPS.map(q => q.gives * q.p - q.seed); expect(gain[0]).toBeGreaterThan(0); expect(gain).toEqual([...gain].sort((a, b) => a - b)); });
  it('keeps the harvest in the basket, as food and not as fish', () => {
    for (const q of CROPS) { const k = 'v:' + q.k; expect(fishOf(k)).toEqual({ f: q, cooked: false }); expect(fishName(k)).toBe(q.n); expect(fishFood(k).hp).toBe(q.hp); expect(fishPrice(k)).toBe(q.p); expect(fishIcon(k)).toContain('<svg'); expect(FISH_BY[q.k]).toBeUndefined(); expect(TASTES.food.has(k)).toBe(true); expect(TASTES.fish.has(k)).toBe(false); }
    expect(tidyBasket({ 'v:corn': 2, 'v:mud': 1, 'v:constructor': 1 })).toEqual({ 'v:corn': 2 });
  });
  it('makes meals worth more than what goes in them', () => {
    const stew = mealOf('m:gardenstew')!; expect(parts(stew)).toBe('1 fish, 1 carrot and 2 tomatoes');
    expect(plan(stew, { 'v:carrot': 3, 'v:tomato': 1 }, 0, []).short).toEqual({ fish: 1, fruit: 0, crops: { tomato: 1 } }); expect(plan(mealOf('m:roastcorn')!, { 'v:corn': 5 }, 0, [])).toEqual({ use: { 'v:corn': 2 }, short: null });
    for (const m of MEALS) if (m.crops) { let p = m.fish * 3 + m.fruit, hp = 0; for (const [k, n] of Object.entries(m.crops)) { const q = cropOf('v:' + k)!; p += q.p * n; hp += q.hp * n; } expect(m.p, m.k).toBeGreaterThan(p); expect(m.hp, m.k).toBeGreaterThan(hp); }
  });
});
