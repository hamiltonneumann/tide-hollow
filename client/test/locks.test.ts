import { describe, it, expect } from 'vitest';
import { tidyKeys, tidyLock, tidyLoot, meets, lockSays, lockShort, keyId, rolls, type Lock } from '../src/core/locks';
import { LIFE, allBroken, conditions, hitWith, mend, mendPrice, putIn, takeOut, tidyWear, type Wear } from '../src/core/wear';
import { tidyDoc, tidyFoe, enlarge, startDoc } from '../src/area/doc';
import { tidyWork } from '../src/area/jobs';

const has = (level: number, coins: number, ...keys: string[]) => ({ level, coins, key: (i: string) => keys.includes(i) });
describe('locks', () => {
  it('opens for the right level, coins or key', () => {
    const lv = tidyLock({ k: 'lv', n: 5 })!, coin = tidyLock({ k: 'coin', n: 50, pay: true })!, key = tidyLock({ k: 'key', key: 'crypt', use: 1 })!;
    expect(meets(lv, has(4, 999))).toBe(false); expect(meets(lv, has(5, 0))).toBe(true);
    expect(meets(coin, has(9, 49))).toBe(false); expect(meets(coin, has(0, 50))).toBe(true); expect(coin.pay).toBe(true);
    expect(meets(key, has(9, 999, 'other'))).toBe(false); expect(meets(key, has(0, 0, 'crypt'))).toBe(true); expect(key.use).toBe(true);
  });
  it('never opens for a key that was never chosen', () => expect(meets(tidyLock({ k: 'key', key: '' })!, { level: 9, coins: 9, key: () => true })).toBe(false));
  it('says what is needed', () => {
    const keys = tidyKeys([{ i: 'crypt', n: 'Crypt key', c: '#ff0000' }]), l: Lock = { k: 'key', n: 1, key: 'crypt' };
    expect(lockShort(l, keys)).toBe('Crypt key'); expect(lockSays(l, has(0, 0), keys)).toContain('Crypt key'); expect(lockSays({ k: 'coin', n: 50, key: '' }, has(0, 20), [])).toContain('30 more coins');
  });
  it('turns junk into something safe', () => {
    for (const j of [null, 5, {}, { k: 'magic' }, []]) expect(tidyLock(j)).toBeUndefined();
    expect(tidyKeys([null, { i: 'A!' }, { i: 'abc', n: '', c: 'red' }, { i: 'abc' }])).toEqual([{ i: 'abc', n: 'Key', c: '#ffc93c' }]); expect(tidyKeys('x')).toEqual([]);
    expect(tidyLoot([{ k: 'map', p: 500 }, { k: 'map', p: 5 }, { k: '<b>' }, null])).toEqual([{ k: 'map', p: 100 }]); expect(keyId('k:crypt')).toBe('crypt'); expect(keyId('sword')).toBe('');
  });
  it('drops by chance', () => { const l = [{ k: 'map', p: 100 }, { k: 'pole', p: 10 }]; expect(rolls(l, () => .5).map(q => q.k)).toEqual(['map']); expect(rolls(l, () => .05).length).toBe(2); expect(rolls(l, () => .9999).length).toBe(1); });
  it('is kept with the area', () => {
    const d = tidyDoc({ ...startDoc('flat', 'Locks'), keys: [{ i: 'crypt', n: 'Crypt key', c: '#ff0000' }], doors: [{ i: 'door1', x: 0, z: 0, to: 'home', l: { k: 'key', key: 'crypt' } }], objs: [{ i: 'hut01', k: 'house', x: 1, z: 1, to: 'abc123', l: { k: 'lv', n: 3 } }], foes: [tidyFoe({ i: 'boss1', drops: [{ k: 'k:crypt', p: 100 }] })] });
    expect(d.keys).toHaveLength(1); expect(d.doors[0].l).toMatchObject({ k: 'key', key: 'crypt' }); expect(d.objs[0]).toMatchObject({ to: 'abc123', l: { k: 'lv', n: 3 } }); expect(d.foes[0].drops).toEqual([{ k: 'k:crypt', p: 100 }]);
    expect(tidyDoc(JSON.parse(JSON.stringify(d)))).toEqual(d); expect(enlarge(d, 192, true).keys).toEqual(d.keys);
    expect(tidyWork({ job: 'shop', wares: [{ k: 'k:ab12cd', p: 9 }] })!.wares).toHaveLength(1);
  });
});

describe('weapon wear', () => {
  const use = (w: Wear, k: string, n: number, times: number) => { for (let i = 0; i < times; i++) w = hitWith(w, k, n).wear; return w; };
  it('breaks after its last hit and not before', () => {
    let w = use({}, 'sword', 1, LIFE.sword - 1); expect(allBroken(w, 'sword', 1)).toBe(false); const last = hitWith(w, 'sword', 1); expect(last.left).toBe(0); w = last.wear; expect(allBroken(w, 'sword', 1)).toBe(true); expect(hitWith(w, 'sword', 1).left).toBeNull();
  });
  it('moves on to a spare', () => { const w = use({}, 'bow', 2, LIFE.bow + 1); expect(allBroken(w, 'bow', 2)).toBe(false); expect(conditions(w, 'bow', 2)[0]).toBe(0); expect(conditions(w, 'bow', 2)[1]).toBeLessThan(1); });
  it('keeps its wear when dropped and picked up', () => { const w = use({}, 'katana', 1, 110), out = takeOut(w, 'katana', 1, 0); expect(out.used).toBe(50); expect(out.wear).toEqual({}); expect(conditions(putIn({}, 'katana', out.used), 'katana', 1)[0]).toBeCloseTo(.5, 1); const b = takeOut(use({}, 'katana', 1, 999), 'katana', 1, 0); expect(allBroken(putIn({}, 'katana', b.used), 'katana', 1)).toBe(true); });
  it('costs more to mend the more worn it is', () => { const half = use({}, 'sword', 1, 125), done = use({}, 'sword', 1, 250); expect(mendPrice(half, 'sword', 1, 40)).toBe(20); expect(mendPrice(done, 'sword', 1, 40)).toBe(40); expect(mendPrice({}, 'sword', 1, 40)).toBe(0); expect(mendPrice(done, 'sword', 1, 0)).toBe(0); expect(mend(done, 'sword')).toEqual({}); });
  it('reads junk safely', () => { for (const j of [null, 3, 'x', { sword: 'no', axe: [5], bow: [NaN, -4, 1e9] }]) { const w = tidyWear(j); expect(Object.values(w).flat().every(v => v > 0 && v <= 350)).toBe(true); } expect(tidyWear({ bow: [NaN, 1e9] })).toEqual({ bow: [LIFE.bow] }); });
});
