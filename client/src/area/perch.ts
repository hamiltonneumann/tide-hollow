// People and enemies set above the ground (hamilton 2026-12-21): on a roof, a stump, a castle wall. With something under
// their feet they stand on it; set higher than that, or running off the edge, they fall, and a long fall hurts.
import * as THREE from 'three';
import { live } from './build';
import { solidsNear } from '../world/nearby';
import { groundY, landY } from '../world/terrain';
import { AREA, TOPS, type Up } from './state';
import { clears, islandTop } from '../world/tops';
import { PULL, ROOF } from './walk';

/** The biggest step down that isn't a fall. */
export const LEDGE = .6;
export const upAt = (x: number, z: number, y: number): Up => ({ y: landY(x, z) + y, vy: 0, from: landY(x, z) + y, top: 0, x: NaN, z: NaN, t: 0 });

const ray = new THREE.Raycaster(), O = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
/** The highest thing to stand on at a spot, no higher than y. Players only stand on solid things: no treetops or flowers, and no walls (joins.ts BARRIER). */
export function topAt(x: number, z: number, y: number, solid = false): number {
  const g = groundY(x, z); let top = g <= y ? g : landY(x, z);
  ray.set(O.set(x, y, z), DOWN); ray.far = Math.max(.01, y - top);
  for (const L of live.values()) {
    if ((solid ? !L.solid : L.kind !== 'obj' && L.kind !== 'chest') || Math.hypot(L.x - x, L.z - z) > Math.max(L.r, (L.wide || 0) * 1.5) + 1) continue;
    L.g.updateWorldMatrix(true, true); const h = ray.intersectObject(L.g, true).find(q => !(q.object as any).userData.isOl); if (h && h.point.y > top) top = h.point.y;
  }
  return top;
}
TOPS.at = (x, z, y) => AREA.on ? topAt(x, z, y, true) : islandTop(x, z, y);
/** Walls and rocks for someone jumping or up on something: whatever they're already high enough to step onto lets them by. */
export function resolveHigh(x: number, z: number, r: number, feet: number, air: boolean): [number, number] {
  for (const c of solidsNear(x, z)) {
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d >= m || d < 1e-4) continue;
    if (!AREA.on) { if (clears(c, x, z, feet + (air ? PULL : ROOF), Math.min(d, air ? .4 : .12) / d)) continue; }
    else if (c.hop) { const k = Math.min(d, air ? .4 : .12) / d; if (topAt(x - dx * k, z - dz * k, feet + 60, true) <= feet + (air ? PULL : ROOF)) continue; }
    x = c.x + dx / d * m; z = c.z + dz / d * m;
  }
  return [x, z];
}
/** One frame of it. Answers how many metres they fell when they land, 0 otherwise. */
export function perch(u: Up, x: number, z: number, dt: number): number {
  u.t -= dt; if (!(Math.hypot(x - u.x, z - u.z) < .06) || (u.t <= 0 && !u.vy)) { u.x = x; u.z = z; u.t = 1; u.top = topAt(x, z, u.y + LEDGE); }
  if (!u.vy && u.y - u.top <= LEDGE) { u.y = u.from = u.top; return 0; }
  if (!u.vy) u.from = u.y; u.vy += 24 * dt; u.y -= u.vy * dt; if (u.y > u.top) return 0;
  const fell = u.from - u.top; u.y = u.from = u.top; u.vy = 0; return fell;
}
/** Is there footing at the next step, so they can wander a roof without walking off it? */
export const footing = (u: Up, x: number, z: number): boolean => !u.vy && u.y - topAt(x, z, u.y + LEDGE) <= LEDGE;
/** Back on ordinary ground: nothing left to keep track of. */
export const landed = (u: Up, x: number, z: number): boolean => !u.vy && u.y - groundY(x, z) < .06;
