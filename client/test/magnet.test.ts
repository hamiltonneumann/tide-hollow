// Coins and XP flying to whoever is near them.
import { describe, expect, it } from 'vitest';
import { flight, fly, MAGNET, NEEDLE, needle, needleAt, needleWay, shares } from '../src/core/magnet';

const still = { x: 0, y: 0, z: 0 };
/** Flies one from `far` metres away to someone running off at `speed`. Gives back how long it took and every step it made. */
const chase = (far: number, speed = 0, dt = 1 / 60, v = still) => {
  const f = flight({ x: far, y: .35, z: 0 }, v, far), me = { x: 0, y: 1, z: 0 }, at = { x: far, y: .35, z: 0 }, steps: number[] = []; let t = 0;
  for (;;) { t += dt; me.x -= speed * dt; const was = { ...at }, size = fly(f, me, dt, at); steps.push(Math.hypot(at.x - was.x, at.y - was.y, at.z - was.z) / dt); if (!size) return { t, steps, at, me }; if (t > 5) throw new Error('never arrived'); }
};

describe('coins and XP on their way to you', () => {
  it('arrive exactly where you are, in about half a second at most', () => { for (const d of [.2, 3, MAGNET.reach]) { const r = chase(d); expect(r.t).toBeLessThan(MAGNET.most + .03); expect(r.at.x).toBeCloseTo(r.me.x); expect(r.at.y).toBeCloseTo(r.me.y); } });
  it('take no longer when you run from them', () => { expect(chase(5, 9).t).toBeCloseTo(chase(5).t); });
  it('set off gently and gather pace', () => { const { steps } = chase(6), n = steps.length; expect(steps[0]).toBeLessThan(2); expect(steps[n >> 1]).toBeGreaterThan(steps[0]); expect(steps[n - 2]).toBeGreaterThan(steps[n >> 1] * 1.5); });
  it('carry on the way they were moving when caught, without a jolt', () => { expect(chase(4, 0, 1 / 120, { x: 0, y: 5, z: 0 }).steps[0]).toBeCloseTo(5, 0); });
  it('take the same time at a low frame rate', () => { expect(Math.abs(chase(6, 6, 1 / 20).t - chase(6, 6).t)).toBeLessThan(.06); });
});

describe('XP shards', () => {
  const at = { x: 0, y: 0, z: 0 }, to = { x: 6, y: 1, z: 0 }, n = needle({ x: 0, y: .4, z: 0 }, still, to, 1);
  it('share out all of the XP, with none worth nothing', () => { for (const x of [1, 2, 3, 7, 15, 17, 40, 250, 1000]) { const s = shares(x); expect(s.reduce((a, b) => a + b, 0)).toBe(x); expect(Math.min(...s)).toBeGreaterThan(0); expect(s.length).toBeLessThanOrEqual(10); } expect(shares(15).length).toBe(5); expect(shares(0)).toEqual([]); });
  it('take aim first, then get to you wherever you are by then', () => { needleAt(n, to, NEEDLE.aim, at); expect(at.x).toBeCloseTo(0); expect(at.y).toBeCloseTo(.4 + NEEDLE.lift); const ran = { x: 20, y: 1, z: 9 }; expect(needleAt(n, ran, n.T, at)).toBe(true); expect(at.x).toBeCloseTo(20); expect(at.y).toBeCloseTo(1); expect(at.z).toBeCloseTo(9); });
  it('swing out to the side on the way, and point where they are going', () => { needleAt(n, to, (NEEDLE.aim + n.T) / 2, at); expect(Math.abs(at.z)).toBeGreaterThan(1); const w = { x: 0, y: 0, z: 0 }; needleWay(n, to, 0, w); expect(w.x).toBeGreaterThan(0); expect(w.z * at.z).toBeGreaterThan(0); needleWay(n, to, n.T, w); expect(w.z * at.z).toBeLessThan(0); });
  it('are with you in about half a second', () => { for (const d of [.2, 3, MAGNET.reach]) expect(needle(still, still, { x: d, y: 1, z: 0 }, 1).T).toBeLessThan(.55); });
});
