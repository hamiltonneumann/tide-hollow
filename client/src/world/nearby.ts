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
/** Rocks that lie about on an island (flora/paint.ts). They're only in the way of feet: building, planting or painting there clears them. */
export const rocks: { x: number; z: number; r: number }[] = [];
function solids(x: number, z: number): any[] {
  const all = game.colliders; if (all.length < FEW) return all;
  const t = performance.now();
  if (all !== list || all.length !== count || t - at > 400) { // looked over again now and then, for anything that moved
    list = all; count = all.length; at = t; files.clear();
    for (const c of all) { const r = Math.max(c.r || 0, c.crown || 1.7) + 1.8; for (let i = Math.floor((c.x - r) / CELL); i <= Math.floor((c.x + r) / CELL); i++) for (let j = Math.floor((c.z - r) / CELL); j <= Math.floor((c.z + r) / CELL); j++) { const k = key(i, j), f = files.get(k); if (f) f.push(c); else files.set(k, [c]); } }
  }
  return files.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;
}
