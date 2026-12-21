// Getting about on hills: what you can walk up, what stops you, and stepping off a ledge into the air.
import { groundY, landY } from '../world/terrain';
import { AREA, MAX_SLOPE, STEP_UP, waterAt } from './state';

/** What holds you up at a spot: the ground or something on it, or the water when that's higher (you float with your head out). */
export const footing = (x: number, z: number): number => Math.max(groundY(x, z), waterAt(x, z) - .6);

/** Can someone on foot get from one spot to one close by? Down is always fine; up only if it isn't too steep or too tall a step. */
export function passable(x: number, z: number, nx: number, nz: number): boolean {
  const from = footing(x, z), to = footing(nx, nz), up = to - from;
  if (up <= .001) return true;
  if (up > STEP_UP) return false;
  const l0 = landY(x, z), l1 = landY(nx, nz);
  if (to > l1 + .02) return true; // stepping onto a platform, steps or a bridge
  // look a little ahead, so a slope stops you at its foot rather than a pixel at a time
  const d = Math.hypot(nx - x, nz - z) || 1e-4, k = Math.max(1, .35 / d), ax = x + (nx - x) * k, az = z + (nz - z) * k;
  if (from > l0 + .02) return true;
  return (Math.max(landY(ax, az), waterAt(ax, az) - .6) - Math.max(l0, waterAt(x, z) - .6)) / (d * k) <= MAX_SLOPE;
}

/** How steep the ground is at a spot, and which way is down. */
export function fall(x: number, z: number): { s: number; x: number; z: number } {
  const e = .3, gx = (landY(x + e, z) - landY(x - e, z)) / (2 * e), gz = (landY(x, z + e) - landY(x, z - e)) / (2 * e), s = Math.hypot(gx, gz);
  return { s, x: s ? -gx / s : 0, z: s ? -gz / s : 0 };
}

let slideDt = 1 / 60;
export const setSlideDt = (dt: number): void => { slideDt = dt; };
/** Your move this frame, after walls and trees have had their say: slopes and ledges decide what's left of it. */
export function climb(me: any, nx: number, nz: number): [number, number] {
  const x = me.pos.x, z = me.pos.z;
  if (!AREA.on) return [nx, nz];
  const here = footing(x, z), air = me.jy > 0 || me.vy > 0, top = (me.by === undefined ? here : me.by) + me.jy;
  if (!air) {
    const f = fall(x, z);
    if (f.s > MAX_SLOPE * 1.08 && here <= landY(x, z) + .02 && !me.c.swim) { nx += f.x * 5 * slideDt; nz += f.z * 5 * slideDt; } // too steep to stand on: you slide
  }
  const ok = air ? (a: number, b: number) => footing(a, b) <= top + .12 : (a: number, b: number) => passable(x, z, a, b);
  if (!ok(nx, nz)) { if (ok(nx, z)) nz = z; else if (ok(x, nz)) nx = x; else { nx = x; nz = z; } }
  const there = footing(nx, nz);
  if (air) { me.by = there; me.jy = Math.max(.001, top - there); } // the ground rises and falls under you; your height in the air doesn't
  else if (here - there > STEP_UP && !me.c.swim) { me.by = there; me.jy = here - there; me.vy = 0; me.dbl = false; } // off a ledge
  return [nx, nz];
}
