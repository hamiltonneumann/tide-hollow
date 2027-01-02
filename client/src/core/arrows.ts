// Arrows for the bow (hamilton 2026-12-29), sold in packs of 6. All your packs share one place in your bag, with a count on it (hamilton
// 2027-01-02): P.bundles is how many packs are in there, and P.shot how many arrows are gone from the open one, which is the last pack
// you'd drop, sell or put away. Every merchant sells them (forSale in area/jobs.ts). Plain rules, shared with the tests; the shooting is
// entities/combat.ts.
export const ARROWS = 'arrows', PACK_OF = 6, ARROWS_P = 8;
/** How many packs one merchant has for you each day. */
export const ARROWS_DAY = 5;
/** The first bow you hold on an island comes with this many packs, so nobody who had one before arrows is left without. */
export const FIRST_PACKS = 2;
/** The most packs you can carry. */
export const BUNDLES_MAX = 99;
type Bag = readonly (string | null | undefined)[];
/** What was saved: 0 to 5 gone from the open pack. */
export const tidyShot = (v: unknown): number => Math.max(0, Math.min(PACK_OF - 1, Math.round(Number(v)) || 0));
/** How many packs are in that bag: none unless the arrows are in it. */
export const bundlesIn = (bag: Bag, n: unknown): number => bag.includes(ARROWS) ? Math.max(1, Math.min(BUNDLES_MAX, Math.round(Number(n)) || 1)) : 0;
/** How many arrows are in there. */
export const arrowsIn = (bag: Bag, shot: unknown, n: unknown): number => { const b = bundlesIn(bag, n); return b ? b * PACK_OF - tidyShot(shot) : 0; };
/** This many arrows, as packs and how many are gone from the open one. */
export const pile = (arrows: number): { bundles: number; shot: number } => { const n = Math.max(0, arrows), bundles = Math.ceil(n / PACK_OF); return { bundles, shot: bundles * PACK_OF - n }; };
/** A pack with some gone comes into your bag: its arrows fill up the open one. more: packs that adds (none if they all fitted in). full: you have arrows already, so it needs no place of its own. */
export function pourIn(had: boolean, shot: unknown, gone: unknown): { shot: number; more: number; full: boolean } { const s = (had ? tidyShot(shot) : 0) + tidyShot(gone); return s >= PACK_OF ? { shot: s - PACK_OF, more: 0, full: had } : { shot: s, more: 1, full: had }; }

interface Quiver { inv?: (string | null)[]; packInv?: (string | null)[] | null; shot?: number | null; bundles?: number | null }
/** Packs that each had a place of their own (before 2027-01-02) go together in the first of them. */
export function stackArrows(P: Quiver): void {
  let n = 0; for (const a of [P.inv, P.packInv]) a?.forEach((k, i) => { if (k === ARROWS && n++) a[i] = null; });
  P.bundles = n ? Math.min(BUNDLES_MAX, Math.max(1, P.bundles || 1) + n - 1) : 0; P.shot = n ? tidyShot(P.shot) : 0;
}
