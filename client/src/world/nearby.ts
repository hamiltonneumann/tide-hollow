// Which solid things are close to a spot. A big area can hold thousands of trees and walls, so they're filed by 8 m squares
// and only the ones in reach are asked. An island has few enough to ask them all.
import { game } from '../core/state';

const CELL = 8, FEW = 150; let list: any[] = [], count = -1, at = 0;
const files = new Map<number, any[]>(), key = (i: number, j: number) => i * 4096 + j, NONE: any[] = [];
/** Everything solid whose edge or crown comes within about 1.5 m of the spot, and some that's a little further off. */
export function solidsNear(x: number, z: number): any[] {
  if (rocks.length && game.island && !game.indoor) { const r = rocks.filter(o => Math.abs(o.x - x) < 3 && Math.abs(o.z - z) < 3); if (r.length) return [...solids(x, z), ...r]; }
  return solids(x, z);
}
/** Rocks that lie about on an island (flora/paint.ts). They're only in the way of feet: building, planting or painting there clears them. put: somebody placed it with the building permit. */
export const rocks: { x: number; z: number; r: number; put?: boolean; /** how high it is at a spot (tops.ts) */ top: (x: number, z: number) => number | null }[] = [];
/** The island's own rock on a square, or reaching well into it: they're wider than a square. */
export const rockOn = (x: number, z: number) => rocks.find(o => !o.put && Math.floor(o.x) === x && Math.floor(o.z) === z) || rocks.find(o => !o.put && Math.hypot(o.x - x - .5, o.z - z - .5) < o.r + .2);
/** Where each of them was filed, to tell what has moved since. */
let filed: { c: any; x: number; z: number; r: number; in: any[][] }[] = [];
const reach = (c: any): number => Math.max(c.r || 0, c.crown || 1.7) + 1.8;
function file(q: typeof filed[number]): void {
  const { c, x, z, r } = q; q.in.length = 0;
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const k = key(i, j); let f = files.get(k); if (!f) files.set(k, f = []); f.push(c); q.in.push(f); }
}
function solids(x: number, z: number): any[] {
  const all = game.colliders; if (all.length < FEW) return all;
  const t = performance.now(); let fresh = all !== list || all.length !== count;
  if (!fresh && t - at > 400) { // looked over now and then, for anything that moved: only that is filed again
    at = t;
    for (let i = 0; i < all.length; i++) {
      const c = all[i], q = filed[i]; if (q.c !== c) { fresh = true; break; } const r = reach(c); if (q.x === c.x && q.z === c.z && q.r === r) continue;
      for (const f of q.in) f.splice(f.indexOf(c), 1); q.x = c.x; q.z = c.z; q.r = r; file(q);
    }
  }
  if (fresh) { list = all; count = all.length; at = t; files.clear(); filed = all.map(c => ({ c, x: c.x, z: c.z, r: reach(c), in: [] })); filed.forEach(file); }
  return files.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;
}
