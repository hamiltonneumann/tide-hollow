// The conversation shots: never the same angle twice running, always moving, always somewhere there's room, and the same headroom in all of them.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HANDS, HEADROOM, SHOTS, choose, lens, slide, type Framed } from '../src/camera/shots';

const clear = () => Infinity, PHONE = 874 / 402, H = { x: 5, y: 1, z: -3 };
/** n shots in a row. */
const run = (n: number, face = 0, gap = 1.6, free: (a: number) => number = clear) => { const out: Framed[] = []; for (let i = 0; i < n; i++) out.push(choose(out[i - 1]?.shot || null, face, gap, 1, PHONE, free)); return out; };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
describe('talk shots', () => {
  it('opens on the close-up and cuts somewhere else every time', () => {
    expect(run(SHOTS.length).map(f => f.shot)).toEqual(SHOTS);
    for (const free of [clear, (a: number) => Math.abs(a) < .5 ? Infinity : 1, () => .8]) run(12, 0, 3, free).reduce((a, b) => { expect(b.shot).not.toBe(a.shot); return b; });
  });
  it('always sees their face, and keeps them clear of the words', () => {
    for (const face of [0, 2, -3]) for (const f of run(SHOTS.length, face)) { for (const t of [0, f.shot.hold]) { const p = lens(f, H, 1, t); expect(Math.abs(wrap(Math.atan2(p.x - H.x, p.z - H.z) - face))).toBeLessThan(1.4); } expect(f.shot.x).toBeLessThan(.4); }
  });
  it('is only over your shoulder when you stand at talking distance', () => {
    for (const gap of [.6, 3.4]) for (const f of run(10, 0, gap)) expect(f.shot.both).toBeFalsy();
  });
  it('keeps moving, gently, right up to the cut', () => {
    for (const f of run(SHOTS.length)) {
      const at = (t: number) => { const p = lens(f, H, 1, t); return [p.x, p.y, p.z]; }, step = (a: number, b: number) => Math.hypot(...at(a).map((v, i) => v - at(b)[i]));
      expect(f.shot.hold).toBeGreaterThan(5); for (let t = 0; t + 1 <= f.shot.hold; t++) { expect(step(t, t + 1)).toBeGreaterThan(.04); expect(step(t, t + 1)).toBeLessThan(.3); }
    }
  });
  it('leaves the same gap over their head in every shot, all the way through', () => {
    for (const f of run(SHOTS.length)) for (const top of [.4, .7]) for (const t of [0, 3, f.shot.hold]) {
      const p = lens(f, H, 1, t), cam = new THREE.PerspectiveCamera(f.fov, PHONE, .1, 100); cam.position.set(p.x, p.y, p.z); cam.lookAt(H.x, H.y, H.z);
      cam.setViewOffset(874, 402, 0, slide(Math.hypot(p.x - H.x, p.z - H.z), p.y - H.y, top, f.fov) * 402, 874, 402); cam.updateMatrixWorld();
      expect((1 - new THREE.Vector3(H.x, H.y + top, H.z).project(cam).y) / 2).toBeCloseTo(HEADROOM, 5);
    }
  });
  it('has their hands in the picture in every shot, all the way through', () => {
    for (const f of run(SHOTS.length)) for (const t of [0, 3, f.shot.hold]) {
      const p = lens(f, H, 1, t), cam = new THREE.PerspectiveCamera(f.fov, PHONE, .1, 100); cam.position.set(p.x, p.y, p.z); cam.lookAt(H.x, H.y, H.z);
      cam.setViewOffset(874, 402, (.5 - f.shot.x) * 874, slide(Math.hypot(p.x - H.x, p.z - H.z), p.y - H.y, .5, f.fov) * 402, 874, 402); cam.updateMatrixWorld();
      for (const [x, z] of [[.4, 0], [-.4, 0], [0, .4], [0, -.4]]) { const q = new THREE.Vector3(H.x + x, H.y - HANDS, H.z + z).project(cam); expect(q.y).toBeGreaterThan(-.96); expect(q.x).toBeGreaterThan(-.98); }
    }
  });
  it('checks the way is clear for the whole move, not only where it starts', () => {
    const first = SHOTS[0], end = first.turn + first.swing, f = choose(null, 0, 1.6, 1, PHONE, a => Math.abs(a - end) < .05 ? 1 : Infinity); expect(f.side).toBe(-1);
  });
  it('goes to the free side, and with no room anywhere moves in and widens the view instead', () => {
    const f = choose(null, 0, 1.6, 1, PHONE, a => a > 0 ? .6 : Infinity); expect(f.a).toBeLessThan(0); expect(f.dist).toBeCloseTo(SHOTS[0].dist);
    const tight = choose(null, 0, 1.6, 1, PHONE, () => 1.5); expect(tight.dist).toBeLessThan(2.2); expect(tight.fov).toBeGreaterThan(30); expect(tight.fov).toBeLessThanOrEqual(60.01);
    expect(Math.tan(tight.fov * Math.PI / 360) * tight.dist).toBeCloseTo(Math.tan(tight.shot.fov * Math.PI / 360) * tight.shot.dist, 5); // the same size in the picture
  });
  it('stands further back on a squarer screen, and for somebody bigger', () => {
    const d = choose(null, 0, 1.6, 1, PHONE, clear).dist; expect(choose(null, 0, 1.6, 1, 4 / 3, clear).dist).toBeGreaterThan(d * 1.4); expect(choose(null, 0, 1.6, 2, PHONE, clear).dist).toBeCloseTo(d * 2);
  });
});
