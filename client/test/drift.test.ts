// Boats glide as if on ice.
import { describe, expect, it } from 'vitest';
import { ahead, drift, DRIFT } from '../src/area/drift';
import { BOATS } from '../src/area/boatkinds';
import type { Way } from '../src/area/aground';

const dt = 1 / 60, run = (v: Way, r: number, go: number | null, pull: number, s: number, grip = DRIFT.grip) => { let way = 0; for (let i = 0; i < s * 60; i++) { v = drift(v, r, go, pull, grip, dt); way += Math.hypot(v[0], v[1]) * dt; } return { v, way, speed: Math.hypot(v[0], v[1]) }; };
describe('gliding', () => {
  for (const [name, k] of Object.entries(BOATS)) it(`${name}: carries on well past its own length when you let go, and stops in the end`, () => {
    expect(run([0, k.speed], 0, null, k.pull, 2).speed).toBeGreaterThan(k.speed * .3); expect(run([0, k.speed], 0, null, k.pull, 60).way).toBeGreaterThan(k.len * 3); expect(run([0, k.speed], 0, null, k.pull, 14).speed).toBe(0); });
  it('slides on the old way after the bow has turned, then follows it', () => {
    const k = BOATS.motorboat, soon = run([0, k.speed], Math.PI / 2, k.speed, k.pull, .5).v, later = run([0, k.speed], Math.PI / 2, k.speed, k.pull, 5).v;
    expect(soon[1]).toBeGreaterThan(k.speed * .5); expect(ahead(later, Math.PI / 2)).toBeGreaterThan(k.speed * .95); expect(Math.abs(later[1])).toBeLessThan(k.speed * .05); });
  it('never goes faster than it can', () => { const k = BOATS.motorboat; expect(run([0, k.speed], 0, k.speed, k.pull, 5).speed).toBeLessThanOrEqual(k.speed + 1e-9); });
  it('holds the course better in a race', () => { const k = BOATS.motorboat, at = (g: number) => run([0, k.speed], Math.PI / 2, k.speed, k.pull, 1, g).v[1]; expect(at(DRIFT.raceGrip)).toBeLessThan(at(DRIFT.grip) * .5); });
});
