// Arrows for the bow (hamilton 2026-12-29): packs of 6, each in a place of its own in your bag, and as many of them as you have room
// for. Every merchant sells them (forSale in area/jobs.ts). You shoot from one pack at a time: P.shot is how many are gone from the
// open one, and it's the last pack you'd drop, sell or put away. Plain rules, shared with the tests; the shooting is entities/combat.ts.
export const ARROWS = 'arrows', PACK_OF = 6, ARROWS_P = 8;
/** How many packs one merchant has for you each day. */
export const ARROWS_DAY = 5;
/** The first bow you hold on an island comes with this many packs, so nobody who had one before arrows is left without. */
export const FIRST_PACKS = 2;
type Bag = readonly (string | null | undefined)[];
const packs = (bag: Bag): number => bag.filter(k => k === ARROWS).length;
/** What was saved: 0 to 5 gone from the open pack. */
export const tidyShot = (v: unknown): number => Math.max(0, Math.min(PACK_OF - 1, Math.round(Number(v)) || 0));
/** How many arrows are in there. */
export const arrowsIn = (bag: Bag, shot: unknown): number => { const n = packs(bag); return n ? n * PACK_OF - tidyShot(shot) : 0; };
/** One arrow shot: how many are gone from the open pack now, and whether that emptied it. null: there was none to shoot. */
export function shootOne(bag: Bag, shot: unknown): { shot: number; empty: boolean } | null { if (!packs(bag)) return null; const s = tidyShot(shot) + 1; return s >= PACK_OF ? { shot: 0, empty: true } : { shot: s, empty: false }; }
/** A pack with some gone comes into your bag: its arrows fill up the open one. full: they all fit in there, so it needs no place of its own. */
export function pourIn(had: boolean, shot: unknown, gone: unknown): { shot: number; full: boolean } { const s = (had ? tidyShot(shot) : 0) + tidyShot(gone); return s >= PACK_OF ? { shot: s - PACK_OF, full: true } : { shot: s, full: false }; }
