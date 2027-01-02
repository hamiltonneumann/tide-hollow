// Hills: no hopping up mountains, climbing that ends, sliding, ledges and what a fall costs.
import { beforeEach, describe, expect, it } from 'vitest';
import { setGrid, landY, G, FN, FW, GS } from '../src/world/terrain';
import { GN, GO } from '../src/world/ground';
import { AREA } from '../src/area/state';
import { climb, dropped, fallHurts, leapUp, wall, CLIMB, FALL } from '../src/area/walk';
import { coast, landlocked, levelWater, startDoc, tidyDoc, unpackHeights } from '../src/area/doc';

const DT = 1 / 60;
/** Flat ground west of x=0, then a slope this steep up to `top` metres. */
function hill(slope: number, top: number) {
  setGrid(96); AREA.on = true; AREA.doc = tidyDoc({ sea: false }); AREA.decks = []; AREA.wd.fill(-99);
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) AREA.h[j * (GN + 1) + i] = Math.max(0, Math.min(top, (i - GO) * slope));
  if (G.hf.length !== FW * FW) G.hf = new Float32Array(FW * FW);
  for (let j = 0; j <= FN; j++) for (let i = 0; i <= FN; i++) G.hf[j * FW + i] = Math.max(0, Math.min(top, (i / GS - GO) * slope));
}
const body = (x: number): any => ({ pos: { x, y: landY(x, 0), z: 0 }, jy: 0, vy: 0, by: landY(x, 0), c: { swim: false } });
/** One frame the way updateMe does it: move, then gravity. */
function step(m: any, vx: number, hold = true): number {
  const [x, z] = climb(m, m.pos.x + vx * DT, m.pos.z, DT, vx !== 0, hold); m.pos.x = x; m.pos.z = z;
  if (m.jy > 0 || m.vy > 0) { m.vy -= 26 * DT; m.jy = Math.max(0, m.jy + m.vy * DT); if (m.jy === 0) { m.sl = Math.max(0, -m.vy) * .6; m.vy = 0; } }
  if (!(m.jy > 0)) m.by = landY(x, z);
  m.pos.y = m.by + m.jy; return dropped(m);
}
const leap = (m: any) => { if (m.cl || !(m.jy > 0) && (m.slide || wall(m.pos.x, m.pos.z))) return; if (m.jy > 0) { if (m.dbl) return; m.dbl = true; m.vy = 8.2; } else { m.vy = 8.5; m.jy = .001; m.dbl = false; } };

beforeEach(() => hill(3, 24));

describe('mountains', () => {
  it('cannot be hopped up, however fast you press jump', () => {
    const m = body(-1); let high = 0;
    for (let i = 0; i < 900; i++) { leap(m); step(m, 6, false); high = Math.max(high, m.pos.y); }
    expect(high).toBeLessThan(3.2);
  });
  it('can be climbed at climbing speed, and you stand at the top', () => {
    const m = body(-1); let t = 0; while (m.pos.x < 9 && t < 40) { step(m, 6); t += DT; }
    expect(m.pos.y).toBeCloseTo(24, 0); expect(m.cl).toBeFalsy(); expect(t).toBeGreaterThan(10); expect(t).toBeLessThan(22);
  });
  it('holds you still when you let go of the stick', () => {
    const m = body(-1); for (let i = 0; i < 240; i++) step(m, 6); const y = m.pos.y; expect(m.cl).toBe(true);
    for (let i = 0; i < 120; i++) step(m, 0); expect(m.pos.y).toBeCloseTo(y, 3);
  });
  it('lets you jump up the wall, faster than climbing, and counts every metre of it', () => {
    const m = body(-1); while (m.pos.y < 5) step(m, 6); const y = m.pos.y; let paid = 0; expect(leapUp(m)).toBe(true); expect(leapUp(m)).toBe(false);
    for (let i = 0; i < 24; i++) { step(m, 0); paid += m.rise; } expect(m.cl).toBe(true); expect(m.pos.y - y).toBeCloseTo(CLIMB.leap, 1); expect(paid).toBeCloseTo(m.pos.y - y, 2);
    const t = 24 * DT; expect(m.pos.y - y).toBeGreaterThan(CLIMB.up * t * 1.5);
    for (let i = 0; i < 2000 && m.cl; i++) { leapUp(m); step(m, 0); } expect(m.pos.y).toBeCloseTo(24, 0); // and over the top onto your feet
  });
  it('drops you back down when your energy runs out, and that hurts from high up', () => {
    const m = body(-1); while (m.pos.y < 15) step(m, 6); let hit = 0;
    for (let i = 0; i < 400; i++) hit = Math.max(hit, step(m, 0, false));
    expect(m.pos.y).toBeLessThan(.5); expect(hit).toBeGreaterThan(FALL.safe); expect(hit).toBeLessThan(17);
  });
  it('gets you up any slope, walking or climbing, with none that just stop you', () => {
    for (const k of [1.1, 1.2, 1.25, 1.27, 1.3, 1.34, 1.36, 1.5, 6]) { hill(k, 6); const m = body(-1); for (let i = 0; i < 700; i++) step(m, 6); expect(m.pos.x, 'slope ' + k).toBeGreaterThan(6 / k); }
  });
  it('leaves gentle hills alone', () => {
    hill(.8, 10); const m = body(-1); for (let i = 0; i < 400; i++) { step(m, 6); expect(m.cl || m.slide).toBeFalsy(); } expect(m.pos.y).toBeCloseTo(10, 1);
  });
});

describe('falling', () => {
  it('counts the drop off a cliff', () => {
    hill(12, 12); const m = body(3); let hit = 0; for (let i = 0; i < 300; i++) hit = Math.max(hit, step(m, -6, false));
    expect(hit).toBeGreaterThan(10); expect(hit).toBeLessThan(13);
  });
  it('never hurts for a double jump on the flat', () => {
    const m = body(-20); let hit = 0; for (let i = 0; i < 300; i++) { if (i === 5 || i === 25) leap(m); hit = Math.max(hit, step(m, 1)); }
    expect(hit).toBeGreaterThan(1); expect(fallHurts(hit)).toBe(0);
  });
  it('does not count being moved somewhere else', () => { const m = body(8); step(m, 0); m.pos.x = -20; m.by = 0; expect(step(m, 0)).toBe(0); expect(m.jy).toBe(0); });
  it('takes far less energy to hang on than to climb', () => { expect(CLIMB.hang).toBeLessThanOrEqual(CLIMB.cost / 4); });
  it('costs more the further you fall', () => { expect(fallHurts(5)).toBe(0); expect(fallHurts(8)).toBeGreaterThan(.1); expect(fallHurts(12)).toBeLessThan(.6); expect(fallHurts(25)).toBe(1); });
});

describe('the edge of an area', () => {
  it('keeps its mountains, and has none unless asked', () => { expect(tidyDoc({ peaks: 1 }).peaks).toBe(true); expect('peaks' in tidyDoc({})).toBe(false); });
  it('gives landlocked ground a coast, without touching the middle', () => {
    const d = startDoc('flat', 'A', 192), c = coast({ ...d, peaks: true }), h = new Float32Array(193 * 193), h0 = h.slice(); unpackHeights(d.h, h0); unpackHeights(c.h, h);
    expect(landlocked(h0, 192)).toBe(true); expect(landlocked(h, 192)).toBe(false); expect(c.sea).toBe(true); expect('peaks' in c).toBe(false);
    for (let j = 30; j < 163; j += 7) for (let i = 30; i < 163; i += 7) expect(h[j * 193 + i]).toBe(h0[j * 193 + i]);
  });
});

describe('water', () => {
  const n = 96, at = (i: number, j: number) => j * n + i;
  const pools = (list: [number, number, number, number, number][]) => { const w = new Float32Array(n * n).fill(-99); for (const [i0, j0, i1, j1, y] of list) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) w[at(i, j)] = y; return w; };
  const level = (w: Float32Array, ground: number, sea = false) => { const out = new Float32Array(n * n); levelWater(w, new Float32Array(97 * 97).fill(ground), n, sea, out); return out; };
  it('has no cliff where a pool was dug inside a lake', () => { const o = level(pools([[20, 20, 60, 60, .1], [30, 30, 40, 40, -1.5]]), -3); expect(o[at(35, 35)]).toBeCloseTo(.1); expect(o[at(21, 21)]).toBeCloseTo(.1); });
  it('joins a pool open to the sea with the sea', () => { expect(level(pools([[20, 20, 40, 40, .1]]), -3, true)[at(30, 30)]).toBe(-99); });
  it('keeps the steps of a river, and lakes apart', () => {
    const o = level(pools([[10, 40, 25, 46, 3], [25, 40, 40, 46, 2.5], [40, 40, 55, 46, 2], [70, 10, 80, 20, 5]]), 1); expect([o[at(12, 42)], o[at(30, 42)], o[at(50, 42)], o[at(75, 15)]]).toEqual([3, 2.5, 2, 5]);
  });
});
