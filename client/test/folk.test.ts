// People who can be hurt: which way they run, what's kept about them, and getting up on things.
import { afterEach, describe, expect, it } from 'vitest';
import { flee } from '../src/area/flee';
import { HIGHEST, tidyFoe, tidyNpc } from '../src/area/doc';
import { TOPS, climb, holdY } from '../src/area/walk';
import { BARRIER } from '../src/area/joins';
import { AREA } from '../src/area/state';
import { setGrid, G, FW } from '../src/world/terrain';

describe('running away', () => {
  const free = () => true;
  it('goes straight away when nothing is in the way', () => { expect(flee(0, 0, 1, free, 0)).toBe(1); });
  it('goes round a wall instead of into it', () => {
    const open = (_a: number, _b: number, x: number) => x < 1, a = flee(.5, 0, Math.PI / 2, open, Math.PI / 2 + .1);
    expect(.5 + Math.sin(a) * 1.5).toBeLessThan(1);
  });
  it('keeps to the side it was going', () => {
    const open = (_a: number, _b: number, x: number) => x < 1;
    expect(Math.cos(flee(.5, 0, Math.PI / 2, open, 0))).toBeGreaterThan(0); expect(Math.cos(flee(.5, 0, Math.PI / 2, open, Math.PI))).toBeLessThan(0);
  });
});
describe('what an area keeps about people and enemies', () => {
  it('leaves old ones as they were', () => { const n = tidyNpc({ i: 'abc', name: 'Mo' }); expect('y' in n || 'safe' in n || 'hp' in n).toBe(false); expect('y' in tidyFoe({ i: 'abc' })).toBe(false); });
  it('keeps heights and health in reason', () => { expect(tidyNpc({ i: 'abc', y: 999, hp: 1, safe: 1 })).toMatchObject({ y: HIGHEST, hp: 10, safe: true }); expect(tidyFoe({ i: 'abc', y: 3.456 }).y).toBeCloseTo(3.46); expect(tidyFoe({ i: 'abc', y: -4 }).y).toBeUndefined(); });
});
describe('up on things', () => {
  const was = TOPS.at; afterEach(() => { TOPS.at = was; });
  const rock = () => { setGrid(96); AREA.on = true; AREA.decks = []; AREA.wd.fill(-99); if (G.hf.length !== FW * FW) G.hf = new Float32Array(FW * FW); G.hf.fill(0); TOPS.at = (x, _z, y) => x > 1 && x < 3 && y >= 1 ? 1 : -1e9; };
  it('only counts for someone in the air or already up', () => { rock(); expect(holdY({ jy: 0, vy: 0, by: 0 }, 2, 0)).toBe(0); expect(holdY({ jy: 1.2, vy: 0, by: 0 }, 2, 0)).toBe(1); expect(holdY({ jy: .2, vy: 0, by: 0 }, 2, 0)).toBe(0); expect(holdY({ jy: 0, vy: 0, by: 1, up: true }, 2, 0)).toBe(1); });
  it('lets you walk about on top and drop off the edge', () => {
    rock(); const m: any = { pos: { x: 2, y: 1, z: 0 }, jy: 0, vy: 0, by: 1, up: true, c: { swim: false } };
    expect(climb(m, 2.2, 0, 1 / 60, true, true)[0]).toBeCloseTo(2.2); expect(m.jy).toBe(0); m.pos.x = 2.95; climb(m, 3.05, 0, 1 / 60, true, true); expect(m.jy).toBeCloseTo(1);
  });
  it('pulls you up onto an edge at chest height, but not onto one too high', () => {
    rock(); const jump = (h: number): any => { TOPS.at = (x, _z, y) => x > 1 && y >= h ? h : -1e9; const m: any = { pos: { x: .95, y: 2, z: 0 }, jy: 2, vy: 0, by: 0, c: { swim: false } }; climb(m, 1.05, 0, 1 / 60, true, true); return m; };
    expect(jump(3).hang).toBe(3); expect(jump(4).hang == null).toBe(true);
  });
  it('keeps walls, gates and towers as barriers', () => { for (const k of ['castlewall', 'castlegate', 'castletower', 'wall', 'gate', 'netfence']) expect(BARRIER(k)).toBe(true); for (const k of ['house', 'rock', 'block', 'dock']) expect(BARRIER(k)).toBe(false); });
});
