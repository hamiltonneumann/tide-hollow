// Boats that run into land: turned along it, unless they ram it.
import { describe, expect, it } from 'vitest';
import { AGROUND, airtime, along, besides, fly, leap, rams, shoveFar, skid, spinFor, type Way } from '../src/area/aground';
import { BOATS } from '../src/area/boatkinds';

const off: Way = [0, -1]; // land lies towards +z
describe('ramming', () => {
  for (const [name, k] of Object.entries(BOATS)) {
    it(`${name}: flat out and head on`, () => { expect(rams(k, k.speed, 0, off, 1, 0, false)).toBe(true); expect(rams(k, k.speed, 0, off, 1, 0, true)).toBe(true); });
    it(`${name}: not when slow, pushed lightly, brushing past, or turning away`, () => {
      expect(rams(k, k.speed * .6, 0, off, 1, 0, false)).toBe(false); expect(rams(k, k.speed, 0, off, .5, 0, false)).toBe(false);
      expect(rams(k, k.speed, 1.1, off, 1, 1.1, false)).toBe(false); expect(rams(k, k.speed, 0, off, 1, 1.2, false)).toBe(false); });
    it(`${name}: a river needs it squarer`, () => { expect(rams(k, k.speed, .6, off, 1, .6, false)).toBe(true); expect(rams(k, k.speed, .6, off, 1, .6, true)).toBe(false); });
  }
});
describe('a bank', () => {
  it('turns a boat the way it was already going', () => { expect(along([.5, .8], off, null)[0]).toBeCloseTo(1); expect(along([-.5, .8], off, null)[0]).toBeCloseTo(-1); });
  it('head on, the stick decides', () => { expect(along([0, 1], off, [.4, .9])[0]).toBeCloseTo(1); expect(along([0, 1], off, [-.4, .9])[0]).toBeCloseTo(-1); });
  it('leaves out the push into it, and only that', () => { const w = besides([.6, .8], off); expect(w[0]).toBeCloseTo(.6); expect(w[1]).toBeCloseTo(0); expect(besides([.6, -.8], off)).toEqual([.6, -.8]); });
});
describe('in the air', () => {
  const trip = (up: number, floor: (t: number) => number) => { const b = { lift: .001, up, floor: floor(0) }; let t = 0; while (!fly(b, floor(t), 1 / 60)) if ((t += 1 / 60) > 5) throw new Error('never came down'); return t; };
  it('comes down about when it should, sooner on higher ground', () => { expect(trip(6, () => 0)).toBeCloseTo(airtime(6), 1); expect(trip(6, t => t > .1 ? .8 : 0)).toBeLessThan(airtime(6)); });
  it('every boat leaps further than its own length', () => { for (const k of Object.values(BOATS)) { const q = leap(k.speed); expect(q.on * airtime(q.up)).toBeGreaterThan(k.len); } });
  it('slides to a stop', () => { let v = 6; for (let i = 0; i < 60; i++) v = skid(v, 1 / 60); expect(v).toBe(0); });
  it('faces the way it was pushed by the time it lands', () => { const up = AGROUND.shoveUp; expect(spinFor(0, 2, up) * airtime(up)).toBeCloseTo(2); });
  it('a shove goes a little further when that reaches the water', () => { expect(shoveFar(() => false)).toBe(AGROUND.shove); expect(shoveFar(d => d > 3.5)).toBeCloseTo(3.6); });
});
