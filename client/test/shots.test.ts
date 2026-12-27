// The conversation shots: a cut with every line, never the same angle twice running, and always somewhere there's room.
import { describe, expect, it } from 'vitest';
import { SHOTS, choose, lens, type Framed } from '../src/camera/shots';

const clear = () => Infinity, PHONE = 874 / 402, H = { x: 5, y: 1, z: -3 };
/** What n lines in a row are filmed in. */
const run = (n: number, face = 0, gap = 1.6, free: (a: number) => number = clear) => { const out: Framed[] = []; for (let i = 0; i < n; i++) out.push(choose(out[i - 1]?.shot || null, face, gap, 1, PHONE, free)); return out; };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
describe('talk shots', () => {
  it('opens on the close-up and cuts somewhere else with every line', () => {
    expect(run(SHOTS.length).map(f => f.shot)).toEqual(SHOTS);
    for (const free of [clear, (a: number) => Math.abs(a) < .5 ? Infinity : 1, () => .8]) run(12, 0, 3, free).reduce((a, b) => { expect(b.shot).not.toBe(a.shot); return b; });
  });
  it('always sees their face, and keeps them clear of the words', () => {
    for (const face of [0, 2, -3]) for (const f of run(SHOTS.length, face)) { expect(Math.abs(wrap(f.a - face))).toBeLessThan(1.4); expect(f.shot.x).toBeLessThan(.4); }
  });
  it('is only over your shoulder when you stand at talking distance', () => {
    for (const gap of [.6, 3.4]) for (const f of run(10, 0, gap)) expect(f.shot.both).toBeFalsy();
  });
  it('drifts, slowly, and comes to rest', () => {
    for (const f of run(SHOTS.length)) {
      const at = (t: number) => { const p = lens(f, H, 1, t); return [p.x, p.y, p.z]; }, step = (a: number, b: number) => Math.hypot(...at(a).map((v, i) => v - at(b)[i]));
      expect(step(0, 3)).toBeGreaterThan(.05); expect(step(0, 1)).toBeLessThan(.3); expect(step(30, 60)).toBeLessThan(.01);
    }
  });
  it('goes to the free side, and with no room anywhere moves in and widens the view instead', () => {
    const f = choose(null, 0, 1.6, 1, PHONE, a => a > 0 ? .6 : Infinity); expect(f.a).toBeLessThan(0); expect(f.dist).toBeCloseTo(3.1);
    const tight = choose(null, 0, 1.6, 1, PHONE, () => 1.5); expect(tight.dist).toBeLessThan(2.2); expect(tight.fov).toBeGreaterThan(30); expect(tight.fov).toBeLessThanOrEqual(60.01);
    expect(Math.tan(tight.fov * Math.PI / 360) * tight.dist).toBeCloseTo(Math.tan(tight.shot.fov * Math.PI / 360) * tight.shot.dist, 5); // the same size in the picture
  });
  it('stands further back on a squarer screen, and for somebody bigger', () => {
    const d = choose(null, 0, 1.6, 1, PHONE, clear).dist; expect(choose(null, 0, 1.6, 1, 4 / 3, clear).dist).toBeGreaterThan(d * 1.4); expect(choose(null, 0, 1.6, 2, PHONE, clear).dist).toBeCloseTo(d * 2);
  });
});
