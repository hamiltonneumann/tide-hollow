import { describe, expect, it } from 'vitest';
import { JOINTS, findJoin, neat } from '../src/area/joins';
import type { AreaObj } from '../src/area/doc';

const flat = () => 0, H = Math.PI / 2;
const o = (k: string, x: number, z: number, more: Partial<AreaObj> = {}): AreaObj => ({ i: k + x + z, k, x, z, ...more });
const same = (a: number, b: number) => expect(Math.cos(a - b)).toBeCloseTo(1, 3);

describe('clicking pieces together', () => {
  it('puts walls end to end', () => {
    const q = findJoin({ k: 'castlewall', x: 4.6, z: .7, r: .2 }, [o('castlewall', 0, 0)], flat)!;
    expect(q.x).toBeCloseTo(4); expect(q.z).toBeCloseTo(0); same(q.r, 0); expect(q.up).toBe(0);
  });
  it('lines a gate up with a turned wall', () => {
    const r = .5, w = o('castlewall', 10, 10, { r }), q = findJoin({ k: 'castlegate', x: 10 + 5.05 * Math.cos(r) + .4, z: 10 - 5.05 * Math.sin(r) + .5, r: .3 }, [w], flat)!;
    expect(q.x).toBeCloseTo(10 + 5.05 * Math.cos(r), 1); expect(q.z).toBeCloseTo(10 - 5.05 * Math.sin(r), 1); expect(Math.abs(Math.sin(q.r - r))).toBeLessThan(.01);
  });
  it('turns a corner with no notch left outside', () => {
    const q = findJoin({ k: 'castlewall', x: 2.2, z: 2, r: H }, [o('castlewall', 0, 0)], flat)!;
    expect(q.x).toBeCloseTo(2, 1); expect(q.z).toBeCloseTo(1.5, 1); expect(Math.abs(Math.sin(q.r))).toBeCloseTo(1, 3);
  });
  it('closes a square of four walls', () => {
    const all = [o('castlewall', 0, 0)]; for (const [x, z, r] of [[2, 1.7, H], [0, 3.7, 0], [-2, 1.7, H]]) { const q = findJoin({ k: 'castlewall', x, z, r }, all, flat)!; expect(q).toBeTruthy(); all.push(o('castlewall', q.x, q.z, { r: q.r })); }
    const [, b, c, d] = all; expect(b.x).toBeCloseTo(2, 0); expect(c.z).toBeGreaterThan(3); expect(d.x).toBeCloseTo(-2, 0);
  });
  it('matches the height of its neighbour, but steps on a steep hill', () => {
    const slope = (k: number) => (_: string, x: number) => x * k;
    expect(findJoin({ k: 'wall', x: 2.2, z: 0 }, [o('wall', 0, 0)], slope(.4))!.up).toBeCloseTo(-.78, 1);
    expect(findJoin({ k: 'wall', x: 2.2, z: 0 }, [o('wall', 0, 0)], slope(2))!.up).toBe(0);
  });
  it('brings steps up to the top of a block, and a second block level with it', () => {
    const b = [o('block', 0, 0, { y: 1 })], s = findJoin({ k: 'stairs', x: -2.3, z: .2 }, b, flat)!; expect(s.x).toBeCloseTo(-2); expect(s.up).toBeCloseTo(1); same(s.r, 0);
    expect(findJoin({ k: 'block', x: 2.3, z: 0 }, b, flat)!.up).toBeCloseTo(1);
  });
  it('allows for size', () => { expect(findJoin({ k: 'wall', x: 3, z: 0, s: 2 }, [o('wall', 0, 0)], flat)!.x).toBeCloseTo(2.94); });
  it('leaves things alone when they are far away, a different kind, or already there', () => {
    expect(findJoin({ k: 'wall', x: 9, z: 0 }, [o('wall', 0, 0)], flat)).toBeNull();
    expect(findJoin({ k: 'oak', x: 1, z: 0 }, [o('wall', 0, 0)], flat)).toBeNull();
    expect(findJoin({ k: 'fishdock', x: 2, z: 0 }, [o('wall', 0, 0)], flat)).toBeNull();
    const two = [o('wall', 0, 0), o('wall', 1.96, 0)], q = findJoin({ k: 'wall', x: 2, z: 0 }, two, flat); expect(!q || Math.hypot(q.x - 1.96, q.z) > .5).toBe(true);
  });
  it('fits every kind of piece to itself', () => {
    for (const k of Object.keys(JOINTS)) { if (k === 'castlegate' || k === 'drawbridge') continue; const e = JOINTS[k][0], q = findJoin({ k, x: Math.sin(e.a) * Math.hypot(e.x, e.z) * 2 + .3, z: Math.cos(e.a) * Math.hypot(e.x, e.z) * 2 + .2 }, [o(k, 0, 0)], flat); expect(q, k).toBeTruthy(); }
  });
  it('turns a drawbridge round so its winch is at the gate', () => { const q = findJoin({ k: 'drawbridge', x: .3, z: 3.6 }, [o('castlegate', 0, 0)], flat)!; expect(q.x).toBeCloseTo(0); expect(q.z).toBeCloseTo(3.2); same(q.r, -H); });
  it('turns in neat steps', () => { expect(neat(.8)).toBe(.79); expect(neat(-.02)).toBe(0); expect(neat(6.27)).toBe(0); expect(neat(-1.5)).toBe(4.71); });
});
