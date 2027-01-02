// What you've found in The Shifting Dungeon (hamilton 2027-01-02): none of it goes in your bag down there. It all waits in the chest beside
// the cave, where you can take things out but never put any in. Each player has their own. Plain rules, shared with the tests; what sends things
// here is area/hauling.ts, and the window is ui/haul.ts.
import { ARROWS } from './arrows';
import { tidyChest, type Stored } from './chest';
import { POUCH, tidyFinds } from './finds';

export interface Haul { coins: number; /** little treasures, how many of each: 't:ruby' */ finds: Record<string, number>; items: Stored[] }
/** The most weapons and the like it holds. What's found after that is left where it is. */
export const HAUL_MOST = 80;
/** Reads whatever was saved. */
export function tidyHaul(v: unknown, real: (k: string) => boolean): Haul {
  const q = (v && typeof v === 'object' ? v : {}) as Partial<Haul>;
  return { coins: Math.max(0, Math.floor(Number(q.coins)) || 0), finds: tidyFinds(q.finds), items: tidyChest(q.items, real).filter((s): s is Stored => !!s).slice(0, HAUL_MOST) };
}
/** One more thing in it. False when it's full. Unopened packs of arrows share a place. */
export function addItem(h: Haul, s: Stored): boolean {
  const pack = s.k === ARROWS && !s.u ? h.items.find(q => q.k === ARROWS && !q.u && (q.n || 1) < 99) : undefined; if (pack) { pack.n = (pack.n || 1) + 1; return true; }
  if (h.items.length >= HAUL_MOST) return false; h.items.push(s); return true;
}
export function addTreasure(h: Haul, code: string): boolean { if ((h.finds[code] || 0) >= POUCH) return false; h.finds[code] = (h.finds[code] || 0) + 1; return true; }
/** How many things are in there. All the coins are one. */
export const haulCount = (h: Haul | null | undefined): number => h ? h.items.reduce((n, s) => n + (s.n || 1), 0) + Object.values(h.finds).reduce((n, q) => n + q, 0) + (h.coins ? 1 : 0) : 0;
