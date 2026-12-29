import { describe, expect, it } from 'vitest';
import { ALL_OFF, BEASTS, countOff, nextOff, TAKE, takeAct, CLOUD, spell, QUAKE, beastDmg, beastFate, grabs, HEAP, isBeast, lampOf, QUEEN, stageOf, MINI, partOf, SACK, type BeastKind } from '../src/core/beasts';
import { ENEMIES, tidyDoc, tidyFoe, startDoc } from '../src/area/doc';
import { findOf } from '../src/core/finds';

const kinds = Object.keys(BEASTS) as BeastKind[];
describe('Rattlebones, Puddlets and Grubbins', () => {
  it('can be placed in the world maker, and are kept when an area is saved', () => {
    for (const k of kinds) { expect(ENEMIES.some(e => e.k === k)).toBe(true); expect(tidyFoe({ k, ...BEASTS[k].start })).toMatchObject({ k, ...BEASTS[k].start }); expect(tidyDoc({ ...startDoc('flat', 'Den'), foes: [{ i: 'den00001', k, x: 1, z: 1 }] }).foes[0].k).toBe(k); }
    expect(isBeast('sword')).toBe(false); expect(isBeast('toString')).toBe(false); expect(isBeast(undefined)).toBe(false);
  });
  it('leave things that exist', () => { for (const k of kinds) { const l = BEASTS[k].leaves; if (l) expect(l.k === 'fruit' || !!findOf(l.k)).toBe(true); } });
  it('Rattlebones falls into a heap once, and a blow to its skull there ends it', () => {
    expect(beastFate('bones', '', 'sword', 10, false)).toBe('on'); expect(beastFate('bones', '', 'sword', 0, false)).toBe('heap'); expect(beastFate('bones', '', 'sword', -3, true)).toBe('beaten'); expect(beastFate('bones', '', 'greatsword', 0, false)).toBe('beaten');
    expect(beastDmg('bones', 'greatsword', 24, 45, 45)).toBeGreaterThanOrEqual(45); // one blow
    expect(HEAP.back).toBeLessThan(1);
  });
  it('a heavy blade splits a Puddlet once, a dagger bursts it, and any other weapon just wears it down', () => {
    for (const wk of ['greatsword', 'katana']) { expect(beastFate('puddlet', '', wk, 20, false)).toBe('split'); expect(beastFate('puddlet', '', wk, -9, false)).toBe('split'); expect(beastFate('puddlet', 'mini', wk, -9, false)).toBe('beaten'); }
    expect(beastDmg('puddlet', 'dagger', 5, 34.5, 35)).toBe(35); expect(beastDmg('puddlet', 'dagger', 5, 600, 600)).toBe(20); expect(beastDmg('puddlet', 'sword', 12, 35, 35)).toBe(12); expect(beastFate('puddlet', '', 'sword', 0, false)).toBe('beaten');
    expect(MINI.hp * 2).toBeLessThan(1);
  });
  it('the first Grubbin has the lid, and a grab never takes more than you have or the sack holds', () => {
    expect([0, 1, 2].map(n => partOf('grubbin', n))).toEqual(['lid', 'sack', 'sack']); expect(partOf('bones', 0)).toBe('');
    expect(grabs(0, 0, .9)).toBe(0); expect(grabs(2, 0, .9)).toBe(2); expect(grabs(99, SACK.max, .5)).toBe(0); expect(grabs(99, 0, 0)).toBe(SACK.grab[0]); expect(grabs(99, 0, .999)).toBe(SACK.grab[1]);
  });
  it('a Stonewing is nearly safe as stone, and soft once it has dropped; a greatsword cracks it either way', () => {
    const at = (wk: string, how: '' | 'down' | 'stone') => beastDmg('stonewing', wk, 20, 150, 150, how); expect(at('sword', 'stone')).toBe(6); expect(at('greatsword', 'stone')).toBe(20); expect(at('sword', 'down')).toBe(30); expect(at('greatsword', 'down')).toBe(50); expect(at('sword', '')).toBe(20); expect(beastDmg('stonewing', 'dagger', 1, 9, 150, 'stone')).toBe(1);
  });
  it('Queen Silkmaw is soft once she is down, and The Hollow goes by the colour of its light', () => {
    expect(beastDmg('silkmaw', 'sword', 20, 900, 900, 'down')).toBeGreaterThan(beastDmg('silkmaw', 'sword', 20, 900, 900) * 2); expect(QUEEN.leg * QUEEN.legs).toBeLessThan(.4); // she falls more than once in a fight
    expect(['greatsword', 'katana', 'sword', 'cutlass', 'dual', 'dagger', 'bow'].map(lampOf)).toEqual([0, 0, 1, 1, 1, 1, 2]); expect(beastDmg('hollow', 'bow', 20, 900, 1500, 'lit')).toBe(30); expect(beastDmg('hollow', 'bow', 20, 900, 1500, 'dim')).toBe(7);
    expect([1500, 1001, 1000, 501, 500, 1].map(h => stageOf(h, 1500))).toEqual([1, 1, 2, 2, 3, 3]);
  });
  it('every one of them can be beaten with any weapon', () => { for (const k of kinds) for (const wk of ['sword', 'katana', 'greatsword', 'cutlass', 'dual', 'dagger', 'bow']) for (const how of ['', 'down', 'stone', 'lit', 'dim'] as const) expect(beastDmg(k, wk, 5, 30, 200, how)).toBeGreaterThan(0); expect(QUAKE.club).toBeGreaterThan(0); });
});

describe('the ones you take apart', () => {
  const taken = Object.keys(TAKE) as BeastKind[];
  it('lose four parts, one after the other, and are soft once they are all gone', () => {
    let off = 0; const seen: number[] = []; while (off !== ALL_OFF) { const i = nextOff(off); seen.push(i); off |= 1 << i; } expect(seen).toEqual([0, 1, 2, 3]); expect(nextOff(ALL_OFF)).toBe(-1); expect(countOff(5)).toBe(2); expect(nextOff(5)).toBe(1); // one that crawled back comes off again first
    for (const k of taken) { const T = TAKE[k]!; expect(T.off).toHaveLength(4); expect(T.part * 4).toBeLessThan(.4); expect(beastDmg(k, 'sword', 20, 300, 300, 'down')).toBeGreaterThan(beastDmg(k, 'sword', 20, 300, 300) * 2); }
  });
  it('only do what they still have the parts for, and always have something left to do up close', () => {
    const over = (k: BeastKind, off: number, d: number) => new Set(Array.from({ length: 12 }, (_, i) => takeAct(k, off, i, d, 1)));
    expect(over('dustail', 0, 1)).toEqual(new Set(['snap', 'grip', 'dig'])); expect(over('dustail', 5, 1)).toEqual(new Set(['sting', 'dig'])); expect(over('dustail', 0, 3)).toContain('sting'); expect(over('dustail', 2, 3)).not.toContain('sting');
    expect(over('clatter', 0, 1)).toEqual(new Set(['slash', 'bash', 'leap'])); expect(over('clatter', 0, 5)).toContain('lob'); expect(over('clatter', 2, 5)).not.toContain('lob'); expect(over('clatter', 4, 1)).toEqual(new Set(['bash', 'leap']));
    expect(over('duchess', 0, 2)).toEqual(new Set(['jab', 'seal', 'dive'])); expect(over('duchess', 0, 8)).toEqual(new Set(['', 'seal', 'dive'])); expect(over('klonk', 0, 2)).toEqual(new Set(['punch', 'reel', 'charge'])); expect(over('klonk', 5, 1)).toEqual(new Set(['ram', 'charge']));
    expect(over('knotroot', 0, 1)).toEqual(new Set(['swat', 'bind', 'stomp'])); expect(over('marktwo', 0, 1)).toEqual(new Set(['jag', 'beam', 'rocket'])); expect(over('lantern', 0, 1)).toEqual(new Set(['bite', 'coil', 'breath', 'dart'])); expect(over('inkbeard', 0, 12)).toEqual(new Set(['sink'])); // he can't walk
    for (const k of taken) for (let off = 0; off < ALL_OFF; off++) for (let c = 0; c < 4; c++) expect(takeAct(k, off, c, 1, 1)).not.toBe('');
  });
});

describe('being dizzy', () => {
  /** Seconds dizzy at a time, and between times, over a minute in which a cloud reaches you whenever `hit` says so. */
  const minute = (hit: (t: number) => boolean) => { let left = 0, clear = 0, on: number[] = [], off: number[] = [], run = 0, was = false; for (let t = 0; t < 60; t += .05) { [left, clear] = spell(left, clear, hit(t), CLOUD.dizzy, CLOUD.clear, .05); if (left > 0 !== was) { (was ? on : off).push(run); run = 0; was = !was; } run += .05; } return { on, off: off.slice(1) }; };
  it('always wears off, even in one cloud after another, and leaves you alone for a while', () => {
    const { on, off } = minute(() => true); expect(on.length).toBeGreaterThan(5); expect(Math.max(...on)).toBeLessThan(CLOUD.dizzy + .11); expect(Math.min(...off)).toBeGreaterThan(CLOUD.clear - .11);
  });
  it('lasts as long as ever after a single cloud, once', () => { const { on } = minute(t => t > 1 && t < 1.2); expect(on).toHaveLength(1); expect(on[0]).toBeCloseTo(CLOUD.dizzy, 0); });
});
