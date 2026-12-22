// What the hills hide: nothing behind a hill needs drawing.
import { AREA } from './state';
import { cam } from '../render/scene';
import { landY } from '../world/terrain';

/** Is the straight line from the camera to this point cut off by the ground? Only areas have hills high enough to matter. */
export function behindHill(x: number, y: number, z: number): boolean {
  if (!AREA.on) return false;
  const c = cam.position, dx = x - c.x, dy = y - c.y, dz = z - c.z, d = Math.hypot(dx, dz), n = Math.min(40, Math.ceil(d / 1.5));
  if (d < 6) return false;
  for (let i = 1; i < n; i++) { const t = i / n; if (d * (1 - t) < 1.2) break; if (landY(c.x + dx * t, c.z + dz * t) > c.y + dy * t + .15) return true; }
  return false;
}
/** The same for something with a size: its top and both sides (seen from the camera) must all be out of sight. The spare metre stops things popping in at a hilltop. */
export function hiddenByHill(x: number, base: number, z: number, height: number, r: number): boolean {
  if (!behindHill(x, base + height + 1, z)) return false;
  const c = cam.position, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1, sx = -dz / d * (r + 1), sz = dx / d * (r + 1);
  return behindHill(x + sx, base + height + 1, z + sz) && behindHill(x - sx, base + height + 1, z - sz);
}
