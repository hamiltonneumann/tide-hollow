// What you can jump up onto on your own island (hamilton 2027-01-02): rocks, fountains, fences and the like. Worlds have area/perch.ts.
// Anything solid says so itself: `rise` is how high its top is over the ground, `stand` how far from its middle that holds you (its `r` if it
// doesn't say), `dip` a lower middle, and `top` measures the real shape where it isn't flat.
import { groundY } from './terrain';
import { solidsNear } from './nearby';

export interface Solid { x: number; z: number; r: number; rise?: number; stand?: number; dip?: { r: number; y: number }; top?: (x: number, z: number) => number | null }
/** How high a solid thing holds you at a spot, or null if it doesn't. */
export function topOf(c: Solid, x: number, z: number): number | null {
  if (c.top) return c.top(x, z); if (c.rise === undefined) return null; const d = Math.hypot(x - c.x, z - c.z); if (d > (c.stand ?? c.r)) return null;
  return groundY(c.x, c.z) + (c.dip && d < c.dip.r ? c.dip.y : c.rise);
}
/** The highest thing to stand on at a spot, no higher than y, or -1e9. */
export function islandTop(x: number, z: number, y: number): number { let t = -1e9; for (const c of solidsNear(x, z) as Solid[]) { const h = topOf(c, x, z); if (h !== null && h <= y && h > t) t = h; } return t; }
/** Is this spot right up against something you can get onto? Landing there you step up onto it, or walk off, instead of being shoved away. */
export const beside = (x: number, z: number): boolean => (solidsNear(x, z) as Solid[]).some(c => (c.top || c.rise !== undefined) && Math.hypot(x - c.x, z - c.z) < c.r + .42);
/** Are feet this high, with this much of a step in them, over the side of it? k: how far in from the spot to measure an uneven one. */
export function clears(c: Solid, x: number, z: number, reach: number, k: number): boolean {
  if (c.top) { const h = c.top(x + (c.x - x) * k, z + (c.z - z) * k); return h === null || h <= reach; }
  return c.rise !== undefined && groundY(c.x, c.z) + c.rise <= reach;
}
