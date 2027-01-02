// The boats for sale at the stand on a fishing dock (hamilton 2026-12-29): each opens at a level, and the nicer the boat, the better the fish.
// Plain data and rules, shared with the room server and the tests. How a boat sails is in area/boatkinds.ts; the shop is
// ui/boatyard.ts. One of each kind per player: once bought it stays yours, wherever it's moored.
export interface BoatWare { k: string; /** the level it opens at, as shown on screen */ lv: number; p: number; /** what it adds to your pole's luck when you fish from it */ luck: number; about: string }
export const BOAT_WARES: BoatWare[] = [
  { k: 'rowboat', lv: 3, p: 80, luck: .4, about: 'Room for 2. Slow, but it gets you to the deep sea. Finds a few more rare fish' },
  { k: 'sailboat', lv: 8, p: 300, luck: 1, about: 'Room for 3. Faster, and finds better fish than a rowboat' },
  { k: 'motorboat', lv: 14, p: 800, luck: 1.8, about: 'Room for 4. The fastest there is, and finds the best fish' },
];
export const boatWare = (k: unknown): BoatWare | undefined => BOAT_WARES.find(b => b.k === k);
export const boatLuck = (k: string | undefined): number => boatWare(k)?.luck || 0;
/** The boats that open on the way from one level to another. */
export const boatsOpened = (from: number, to: number): BoatWare[] => BOAT_WARES.filter(b => b.lv > from && b.lv <= to);

/** Who owns which kinds, by player: kept with the island as civic.own. */
export type Owned = Record<string, string[]>;
export const tidyOwn = (v: unknown): Owned => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, l]) => Array.isArray(l)).map(([id, l]) => [id, BOAT_WARES.map(b => b.k).filter(k => (l as unknown[]).includes(k))])) : {};
interface Placed { k: string; by?: string }
/** Is one yours already? Boats built from the construction permit, before they were for sale, count. */
export const ownsBoat = (own: Owned | undefined, objs: readonly Placed[] | undefined, id: string, k: string): boolean => !!own?.[id]?.includes(k) || moored(objs, id, k);
/** Is yours in the water now? */
export const moored = (objs: readonly Placed[] | undefined, id: string, k: string): boolean => !!objs?.some(o => o.k === k && o.by === id);
export const withBoat = (own: Owned | undefined, id: string, k: string): Owned => ({ ...own, [id]: [...new Set([...(own?.[id] || []), k])] });
/** What happens when a player asks for one: null when it's no, or the island's new list of owners. buy: they've paid. lv: as shown on screen. */
export function takeBoat(own: Owned | undefined, objs: readonly Placed[] | undefined, id: string, k: string, lv: number, buy: boolean): Owned | null {
  const w = boatWare(k); if (!w || moored(objs, id, k)) return null; return ownsBoat(own, objs, id, k) ? own || {} : buy && lv >= w.lv ? withBoat(own, id, k) : null;
}
