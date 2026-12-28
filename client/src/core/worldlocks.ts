// Worlds that open at a level (hamilton 2026-12-28). A ready-made world has its level here; the world maker can give any area
// its own (AreaDoc.lv), which then counts instead. Plain data and rules, shared with the room server and the tests.
import { madeFrom } from './recast';

/** The level each ready-made world opens at, as shown on screen: easiest first. Two are open before the blacksmith and the
 *  mercenary hall ask for world bosses (NEEDS in unlocks.ts), and each has at least two. */
export const WORLD_LV: Record<string, number> = { samurai: 0, pirate: 3, castle: 6, cowboy: 9, fishing: 12 };
export const MAX_WORLD_LV = 30;
/** A level the maker chose, or undefined when it says nothing. */
export const tidyLv = (v: unknown): number | undefined => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(MAX_WORLD_LV, Math.round(v))) : undefined;
/** The level an area opens at: what the maker chose, else its ready-made world's, else open to everyone. */
export const worldLv = (d: unknown): number => { const own = tidyLv((d as { lv?: unknown } | null)?.lv); if (own !== undefined) return own; const w = madeFrom(d as Parameters<typeof madeFrom>[0]); return w ? WORLD_LV[w.k] ?? 0 : 0; };
/** Which ready-made world an area came from ('samurai', 'pirate'...), or '' for one of the maker's own. */
export const worldKind = (d: unknown): string => madeFrom(d as Parameters<typeof madeFrom>[0])?.k || '';
/** Can someone at this level (as shown on screen) call a trip there? */
export const worldOpen = (a: { lv?: number }, lv: number): boolean => lv >= (a.lv || 0);
/** The worlds that open on the way from one level to another, for the level-up moment. */
export const worldsOpened = <T extends { lv?: number }>(list: readonly T[], from: number, to: number): T[] => list.filter(a => !worldOpen(a, from) && worldOpen(a, to));
