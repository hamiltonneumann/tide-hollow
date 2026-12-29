// A run that gathers momentum, and swims that end.
import { describe, expect, it } from 'vitest';
import { DASH, flatOut, pace, RUN, stride, SWIM } from '../src/core/pace';

const DT = 1 / 60;
/** Pace after this long pushing one way. */
const run = (s: number, want = 1, p = RUN.start, along = 1) => { for (let t = 0; t < s; t += DT) p = pace(p, want, along, DT); return p; };

describe('a run', () => {
  it('builds up to full speed over about two seconds, faster as it goes', () => {
    expect(run(.5)).toBeLessThan(.55); expect(run(1)).toBeLessThan(.75); expect(run(1.5)).toBeLessThan(1); expect(run(2.2)).toBe(1);
    expect(run(1.5) - run(1)).toBeGreaterThan(run(.5) - RUN.start);
  });
  it('stays at a stroll when you only push a little, and builds on from there', () => { expect(run(5, .3)).toBe(RUN.start); expect(run(5, .6)).toBeCloseTo(.6); expect(run(.5, 1, .6)).toBeLessThan(.85); });
  it('goes past full speed with Shift, and settles back without it', () => { expect(run(5, 1.5)).toBe(1.5); expect(run(1, 1, 1.5)).toBe(1); });
  it('keeps most of its pace through a quick change of keys, and loses it when you stop', () => { expect(run(.05, 0, 1)).toBeGreaterThan(.8); expect(run(.5, 0, 1)).toBe(RUN.start); });
  it('carries through a bend but not a turn right round', () => { expect(run(.3, 1, 1, .7)).toBe(1); expect(run(.12, 1, 1, -1)).toBeLessThan(.7); });
  it('is the same at any frame rate', () => { let p = RUN.start; for (let i = 0; i < 20; i++) p = pace(p, 1, 1, .05); expect(p).toBeCloseTo(run(1), 1); });
});

it('a full bar swims well past the shallows round an island, and there is time to turn back when warned', () => {
  expect(SWIM.speed * 100 / SWIM.cost).toBeGreaterThan(30);
  expect(SWIM.warn / SWIM.cost + SWIM.gasp).toBeGreaterThan(10);
});

it('staying afloat takes far less out of you than swimming', () => { expect(SWIM.tread).toBeLessThanOrEqual(SWIM.cost / 4); });

it('leans in only at full speed, and holds it through a wobble', () => {
  const v = (share: number) => RUN.top * share;
  expect(flatOut(false, v(.9))).toBe(false); expect(flatOut(false, v(1))).toBe(true);
  expect(flatOut(true, v(.88))).toBe(true); expect(flatOut(true, v(.75))).toBe(false);
  expect(DASH.off).toBeLessThan(DASH.on);
});

describe('steps', () => {
  for (const leg of [.25, .3, .35, .4]) it(`with legs ${leg} m long, never get slower as you speed up, and are quickest at full speed`, () => {
    const beat = (v: number) => v / stride(v, leg).len; // strides a second
    for (let v = 2.4; v < RUN.top; v += .1) expect(beat(v + .1), 'at ' + v.toFixed(1)).toBeGreaterThanOrEqual(beat(v) - 1e-9);
    expect(beat(RUN.top * RUN.start)).toBeLessThan(beat(RUN.top) * .75);
  });
  it('hold the ground from a walk up to a jog', () => { for (const v of [.8, 1.5, 2, 2.4]) { const s = stride(v, .3); expect(s.len).toBeCloseTo(2 * .3 * Math.sin(s.swing) / s.down); } });
});
