// The pirate ship leaving its dock and coming in: smooth all the way, and never through the dock.
import { describe, expect, it } from 'vitest';
import { Even, timeOut, turned, wayOut } from '../src/world/slip';
import { BERTH, LANE, PIER } from '../src/area/landing';

const F = 1 / 60;
describe('casting off', () => {
  it('starts from a standstill and never jumps in place, speed or heading', () => {
    expect(wayOut(1)).toBeLessThan(1); let was = 0, speed = 0, turn = 0, spin = 0;
    for (let t = F; t < 9; t += F) {
      const u = wayOut(t), v = (u - was) / F, h = turned(u) * Math.PI / 2, w = (h - turn) / F;
      expect(Math.abs(v - speed)).toBeLessThan(.06); expect(Math.abs(w - spin)).toBeLessThan(.05); expect(w).toBeLessThan(.95); // radians a second
      was = u; speed = v; turn = h; spin = w;
    }
    expect(was).toBeGreaterThan(LANE); expect(turned(0)).toBe(0); expect(turned(LANE)).toBe(1);
  });
  it('gets there when it says it does', () => { for (const u of [0, .5, 10, 24, LANE, 90]) expect(wayOut(timeOut(u))).toBeCloseTo(u); });
  it('keeps its hull clear of the dock as it turns', () => {
    const long = 7, broad = 2; // half the hull and its bowsprit, at the size it's drawn, with a little over
    for (let u = 0; u < LANE; u += .25) { const a = turned(u) * Math.PI / 2; expect(BERTH + u - (long * Math.sin(a) + broad * Math.cos(a))).toBeGreaterThan(PIER); }
  });
});
describe('evening out the frames', () => {
  it('hides a wobble, and keeps time', () => {
    const e = new Even(); let real = 0, out = 0; const steps: number[] = [];
    for (let i = 0; i < 600; i++) { const r = i % 2 ? .012 : .021; real += r; const d = e.step(r); out += d; if (i > 60) steps.push(d); }
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(.003); expect(Math.abs(real - out)).toBeLessThan(.05);
  });
  it('spreads one long frame over many', () => { const e = new Even(); for (let i = 0; i < 60; i++) e.step(F); expect(e.step(.4)).toBeLessThan(.045); for (let i = 0; i < 90; i++) e.step(F); expect(e.step(F)).toBeCloseTo(F, 2); });
  it('keeps up on a very slow device', () => { const e = new Even(); let out = 0; for (let i = 0; i < 20; i++) out += e.step(.8); expect(out).toBeGreaterThan(9); });
});
