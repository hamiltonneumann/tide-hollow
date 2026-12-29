// The courses, and the sums that decide who's ahead.
import { describe, expect, it } from 'vitest';
import { chase, clockOf, nth, RACES, standings, Track, salIn } from '../src/core/races';
import { wareOf } from '../src/core/homewares';
import { findOf } from '../src/core/finds';
import { wears } from '../src/core/wear';
import { readyDoc, READY } from '../src/maker/worlds';

describe('a course', () => {
  const round = new Track([[0, 0], [20, 0], [20, 20], [0, 20]], true), out = new Track([[0, 0], [0, 20], [2, 20], [2, 0]], false);
  it('goes through its points and comes back to the start', () => { const a = round.at(0), b = round.at(round.len); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(.01); expect(round.near(20, 20, round.len / 2).off).toBeLessThan(.3); });
  it('can be followed all the way round, lap after lap', () => { let s = 0; for (let d = 0; d < round.len * 2.5; d += .3) { const p = round.at(d); s = round.near(p.x, p.z, s).s; } expect(s).toBeGreaterThan(round.len * 2.5 - 1); });
  it('gives nothing for cutting across', () => { const p = round.at(round.len / 2); expect(round.near(p.x, p.z, 1).s).toBeLessThan(12); });
  it('tells the way out from the way back on the same road', () => { expect(out.near(1, 10, 9).s).toBeLessThan(20); expect(out.near(1, 10, out.len - 9).s).toBeGreaterThan(out.len - 20); });
  it('has its right-hand side on the right', () => { const p = out.at(5, 1); expect(p.x).toBeLessThan(0); });
});
describe('who is ahead', () => {
  it('puts finishers first by time, then the furthest along', () => { const r = (s: number, done: number) => ({ s, done }); expect(standings([r(50, 0), r(100, 31), r(80, 0), r(100, 30)]).map(q => q.done || q.s)).toEqual([30, 31, 80, 50]); });
  it('keeps the pack together', () => { expect(chase(50)).toBeLessThan(.9); expect(chase(-50)).toBeGreaterThan(1.05); expect(chase(0)).toBe(1); });
  it('writes places and times', () => { expect([1, 2, 3, 4].map(nth)).toEqual(['1st', '2nd', '3rd', '4th']); expect(clockOf(64.27)).toBe('1:04.2'); });
});
describe('every race', () => {
  it('is started by Speedy Sal, who can\'t be hurt or befriended', () => { for (const r of RACES) { const [sal] = salIn(r.world); expect(sal).toMatchObject({ name: 'Speedy Sal', talk: 'none', safe: true, x: r.host.x, z: r.host.z }); } expect(salIn('Wild West')).toEqual([]); });
  it('has prizes that exist', () => { for (const r of RACES) { expect(wareOf(r.prize.ware)?.need).toEqual({ by: 'race', k: r.id }); expect(wears(r.prize.k)).toBe(true); expect(findOf(r.luck)).toBeTruthy(); } });
  it('is in a world we have, against people who live there', async () => { for (const r of RACES) { const w = READY.find(q => q.n === r.world); expect(w, r.world).toBeTruthy(); const d = await readyDoc(w!.k); for (const q of r.rivals) expect(d!.npcs.some(n => n.name === q.who), q.who).toBe(true); } }, 60_000);
});
