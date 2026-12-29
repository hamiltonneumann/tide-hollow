// How much harder the enemies get from world to world (hamilton 2026-12-29: "I can blast through areas with too much ease"). It goes by
// the level a world opens at (worldlocks.ts), so it follows the "Opens at level" slider in the world maker. The ready-made worlds start a
// little above how their enemies were placed; an area of the maker's own is exactly as built until it's given a level. It's worked out
// as you arrive (spawnArea in entities/combat.ts), so nothing in a published world changes, and everyone there gets the same numbers.
// Your own level doesn't count: coming back stronger to an early world should feel like it.
import { worldKind, worldLv } from './worldlocks';

/** The numbers to play with. start: what the ready-made worlds begin at; lv: what each level a world opens at adds. */
export const HARDER = {
  hp: { start: 1.1, lv: .12 }, dmg: { start: 1.15, lv: .06 },
  /** how much sooner they swing again, how fast they move, and how often they dodge */ pace: .025, spd: .01, dodge: .03,
  /** how likely, each second, a second one of a group is to join in while another is attacking you: times the level squared, so it only shows in the later worlds */ gang: .01,
  /** they pay for the extra trouble */ xp: .07, coin: .04,
  /** past this level it stops growing */ top: 20,
};
/** The tough ones and the bosses were hard already, so they take a smaller share: [placed health below this, share of the health, of the damage]. */
const SHARE: [number, number, number][] = [[120, 1, 1], [400, .75, .7], [Infinity, .5, .4]];
export interface Harder { hp: number; dmg: number; pace: number; spd: number; dodge: number; gang: number; xp: number; coin: number }
/** What an enemy placed with this much health is multiplied by. made: in one of the ready-made worlds. gang: how readily a second one joins an attack. */
export function harder(lv: number, made: boolean, hp: number): Harder {
  const H = HARDER, n = Math.max(0, Math.min(H.top, lv || 0)), [, h, d] = SHARE.find(([top]) => hp < top)!, up = (q: { start: number; lv: number }, share: number) => 1 + ((made ? q.start - 1 : 0) + q.lv * n) * share;
  return { hp: up(H.hp, h), dmg: up(H.dmg, d), pace: 1 + H.pace * n, spd: 1 + H.spd * n, dodge: 1 + H.dodge * n, gang: H.gang * n * n, xp: 1 + H.xp * n, coin: 1 + H.coin * n };
}
/** The same for everyone in this area: ask it for each enemy. */
export function harderIn(doc: unknown): (hp: number) => Harder { const lv = worldLv(doc), made = !!worldKind(doc); return hp => harder(lv, made, hp); }
