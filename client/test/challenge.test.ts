import { describe, it, expect } from 'vitest';
import { harder, harderIn, HARDER } from '../src/core/challenge';
import { WORLD_LV } from '../src/core/worldlocks';
import { BEASTS, isBeast } from '../src/core/beasts';
import { readyDoc, READY } from '../src/maker/worlds';
import { startDoc } from '../src/area/doc';

const LV = Object.values(WORLD_LV).sort((a, b) => a - b);
/** Someone who has just opened a world: a point in health for every three levels, as many in strength, and a better sword on the way. */
const player = (lv: number) => ({ hp: 100 + 10 * Math.round(lv / 3), blow: 14 * (1 + .15 * Math.min(2, lv / 6)) + 2 * Math.round(lv / 3) + 1.5 });
/** The hardest an enemy's blow can be, by weapon, as in FOE_W (entities/combat.ts). */
const TOP: Record<string, number> = { sword: 10, katana: 14, greatsword: 18, cutlass: 12, dual: 8, dagger: 7, bow: 12, random: 12 };

describe('harder worlds', () => {
  it('get harder in the order they open, faster than you get stronger', () => {
    const fights = LV.map(lv => { const p = player(lv), h = harder(lv, true, 60); return { blows: 60 * h.hp / p.blow, stands: p.hp / (8.5 * h.dmg) / h.pace }; });
    for (let i = 1; i < fights.length; i++) { expect(fights[i].blows).toBeGreaterThan(fights[i - 1].blows); expect(fights[i].stands).toBeLessThan(fights[i - 1].stands); }
    expect(harder(0, true, 60).hp).toBeGreaterThan(1); expect(harder(0, true, 60).dmg).toBeGreaterThan(1);
  });
  it('never knock you out in two blows from full health, even the bosses', async () => {
    for (const r of READY) { const d = (await readyDoc(r.k))!, lv = WORLD_LV[r.k], h = harderIn(d); for (const f of d.foes) {
      const top = isBeast(f.k) ? BEASTS[f.k].dmg[1] * 1.2 : TOP[f.k] * (1 + .15 * (f.lv ?? (f.hp >= 400 ? 2 : f.hp >= 120 ? 1 : 0))); expect(top * f.dmg * h(f.hp).dmg * 2, `${r.k}: ${f.name || f.k}`).toBeLessThan(player(lv).hp); } }
  }, 60_000);
  it('ask less of the ones that were hard already', () => { const [a, b, c] = [60, 200, 900].map(hp => harder(12, true, hp)); expect(a.hp).toBeGreaterThan(b.hp); expect(b.hp).toBeGreaterThan(c.hp); expect(a.dmg).toBeGreaterThan(b.dmg); expect(b.dmg).toBeGreaterThan(c.dmg); });
  it('leave the maker\'s own areas as they were built, until they get a level', () => {
    const d = startDoc('meadow', 'Mine', 96), same = { hp: 1, dmg: 1, pace: 1, spd: 1, dodge: 1, gang: 0, xp: 1, coin: 1 }; expect(harderIn(d)(60)).toEqual(same); expect(harderIn(null)(60)).toEqual(same);
    expect(harderIn({ ...d, lv: 9 })(60).hp).toBeGreaterThan(1.5); expect(harder(99, false, 60)).toEqual(harder(HARDER.top, false, 60));
  });
});
