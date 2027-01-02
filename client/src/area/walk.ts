// Getting about on hills: what you can walk up, what you have to climb, sliding, ledges and falling.
import { groundY, landY } from '../world/terrain';
import { AREA, MAX_SLOPE, SEA_Y, STEP_UP, TOPS, waterAt } from './state';

/** What holds you up at a spot: the ground or something on it, or the water when that's higher (you float with your head out). */
export const footing = (x: number, z: number): number => Math.max(groundY(x, z), waterAt(x, z) - .6);

/** In the air you just step onto what's this far above your feet; jumping at an edge no higher than PULL, you catch it and pull yourself up. */
export const LIP = .4, PULL = 1.25, /** the biggest step up while walking about on top of things, so a steep roof holds you even at a run */ ROOF = .8;
/** What holds a player up. In the air, or already up on something, that can be the top of an object just below their feet. */
export function holdY(o: any, x: number, z: number, slack = o.up && !(o.jy > 0) ? ROOF : LIP): number {
  const off = o.jy > 0 || o.vy > 0 || o.up, g = AREA.on ? footing(x, z) : off ? Math.max(groundY(x, z), SEA_Y - .6) : groundY(x, z); if (!off) return g;
  return Math.max(g, TOPS.at(x, z, (o.by === undefined ? g : o.by) + Math.max(0, o.jy || 0) + slack));
}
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

/** Climbing and falling, in one place to tune. */
export const CLIMB = {
  /** Metres a second up a wall, and sideways along it. */
  up: 1.8, side: 1.4,
  /** Energy a second while climbing, and while just hanging on. A full bar is 100. */
  cost: 15, hang: 3,
  /** Jumping up the wall: metres up, how fast, and seconds before the next one. Each metre costs what climbing it would. */
  leap: 1.5, leapUp: 6, leapRest: .15,
  /** Falling faster than this, you can't grab hold. */
  grab: 13,
  /** Top speed sliding down a slope. */
  slide: 16,
};
export const FALL = { /** Metres you can drop unharmed (a double jump is under 3). */ safe: 5, /** The drop that takes all your health. */ deadly: 20 };
/** The share of your full health a drop costs, 0 to 1. */
export const fallHurts = (m: number): number => m <= FALL.safe ? 0 : Math.min(1, .05 + .95 * (m - FALL.safe) / (FALL.deadly - FALL.safe));

/** Is it the land itself that holds you up here, and not a platform, steps or water? */
const bare = (x: number, z: number): boolean => footing(x, z) <= landY(x, z) + .02;
/** Land too steep to stand on. */
export const wall = (x: number, z: number, f = fall(x, z)): boolean => f.s > MAX_SLOPE * 1.08 && bare(x, z);

/** Your move this frame, after walls and trees have had their say. Gentle ground you walk; anything steeper has to be climbed (me.cl),
 *  and if you can't hold on you slide back down (me.slide), with no jumping until your feet find level ground. */
export function climb(me: any, nx: number, nz: number, dt: number, pushing: boolean, canHold: boolean): [number, number] {
  const x = me.pos.x, z = me.pos.z;
  if (!AREA.on) return hop(me, nx, nz, pushing);
  if (me.hang != null) return [x, z]; // pulling yourself up
  const here = holdY(me, x, z), wet = !!me.c.swim, f = fall(x, z), L = me.last;
  // knocked or dashed over an edge: the ground is suddenly far below
  if (!(me.jy > 0) && !me.slide && !wet && me.by - here > 1.3 && L && Math.hypot(x - L.x, z - L.z) < 1.5) { me.jy = me.by - here; me.by = here; me.vy = 0; me.dbl = true; }
  const air = me.jy > 0 || me.vy > 0, top = (me.by === undefined ? here : me.by) + me.jy, mx = nx - x, mz = nz - z, m = Math.hypot(mx, mz);
  me.regrab = Math.max(0, (me.regrab || 0) - dt); me.rise = 0; if (!(me.leap > 0)) me.leapT = Math.max(0, (me.leapT || 0) - dt);
  const ax = m > 1e-5 ? x + mx / m * .4 : x, az = m > 1e-5 ? z + mz / m * .4 : z, a = fall(ax, az), into = m > 1e-5 && pushing && !me.up;
  // facing a wall: steep ground here or just ahead, and you're heading up it
  const st = f.s > a.s ? f : a, ahead = into && bare(ax, az) && st.s > .6 && (wall(ax, az, a) || !air && !passable(x, z, nx, nz)) && -(mx * st.x + mz * st.z) > .35 * m, on = !me.up && wall(x, z, f);
  if (!me.cl && canHold && !wet && !me.regrab && ahead && bare(x, z) && (!air || me.vy > -CLIMB.grab && landY(ax, az) > top - .15)) { me.cl = true; me.sl = 0; }
  if (me.cl && (!canHold || wet || !on && !ahead)) { me.cl = false; if (!canHold) me.regrab = .3; }
  if (!me.cl) me.leap = 0;
  if (me.cl) {
    if (air) { me.by = here; me.jy = Math.max(0, top - here); me.jy = me.jy > .05 ? Math.max(0, me.jy - dt * 6) : 0; me.vy = 0; } // you catch the wall and settle onto it
    me.slide = false; me.dbl = false; const g = on && f.s >= a.s || !ahead ? f : a; me.wallX = -g.x; me.wallZ = -g.z; me.wallS = g.s; me.clM = false;
    if (me.leap > 0) { // a jump up the wall: straight up it, whatever the stick does
      const k = CLIMB.leapUp * dt / Math.hypot(1, g.s); let dx = -g.x * k, dz = -g.z * k, up = landY(x + dx, z + dz) - landY(x, z);
      const most = Math.min(me.leap, CLIMB.leapUp * dt * 1.3); if (up > most) { dx *= most / up; dz *= most / up; up = landY(x + dx, z + dz) - landY(x, z); }
      if (footing(x + dx, z + dz) - here > STEP_UP) { me.leap = 0; return [x, z]; }
      me.leap -= Math.max(up, CLIMB.leapUp * dt * .5); if (me.leap < .01) me.leap = 0; me.rise = Math.max(0, up); me.clM = true; return [x + dx, z + dz];
    }
    if (!into) return [x, z];
    const u = -(mx * g.x + mz * g.z) / m, v = (mx * -g.z + mz * g.x) / m, k = CLIMB.up * dt / Math.hypot(1, g.s);
    let dx = -g.x * u * k - g.z * v * CLIMB.side * dt, dz = -g.z * u * k + g.x * v * CLIMB.side * dt;
    const rise = Math.abs(landY(x + dx, z + dz) - landY(x, z)), most = CLIMB.up * dt * 1.3; if (rise > most) { dx *= most / rise; dz *= most / rise; }
    if (footing(x + dx, z + dz) - here > STEP_UP) return [x, z]; // the underside of something
    me.clM = true; return [x + dx, z + dz];
  }
  me.slide = !air && on && !wet;
  if (me.slide) { // no footing: gravity has you, and pushing uphill does nothing
    const sin = f.s / Math.hypot(1, f.s), h = (me.sl = Math.min(CLIMB.slide, Math.max(2.5, me.sl || 0) + 22 * sin * dt)) / Math.hypot(1, f.s), up = Math.min(0, mx * f.x + mz * f.z);
    nx = x + (mx - f.x * up) * .4 + f.x * h * dt; nz = z + (mz - f.z * up) * .4 + f.z * h * dt;
  } else if (!air) me.sl = 0;
  // in the air you clear what's below your feet: a small lip lifts you over, a steep face never does
  const ok = air ? (p: number, q: number) => { const y = holdY(me, p, q); return y <= top || y <= top + LIP && y > footing(p, q) + .02 || y <= top + .12 && (me.up || !wall(p, q)); } : me.up ? (p: number, q: number) => holdY(me, p, q) - here <= ROOF : (p: number, q: number) => passable(x, z, p, q);
  if (!ok(nx, nz)) { if (ok(nx, z)) nz = z; else if (ok(x, nz)) nx = x; else { nx = x; nz = z; } }
  if (air && pushing && !wet && me.vy < 6) { // an edge in front of you at chest height or below: catch it (not from underneath it)
    const edge = TOPS.at(nx, nz, top + PULL); if (edge > top + LIP && edge > footing(nx, nz) + .3 && TOPS.at(x, z, top + PULL) <= top + LIP) { me.hang = edge; me.by = top; me.jy = 0; me.vy = 0; me.dbl = false; me.up = true; me.drop = 0; return [nx, nz]; }
  }
  const there = holdY(me, nx, nz);
  if (air) { me.by = there; me.jy = Math.max(.001, top - there); } // the ground rises and falls under you; your height in the air doesn't
  else if (here - there > STEP_UP && !wet) { me.by = there; me.jy = here - there; me.vy = me.slide ? -me.sl * .5 : 0; me.dbl = false; me.slide = false; } // off a ledge
  return [nx, nz];
}

/** The same on your own island, where there's nothing to climb: you jump up onto things, catch an edge that's a little too high, and drop off again. */
function hop(me: any, nx: number, nz: number, pushing: boolean): [number, number] {
  const x = me.pos.x, z = me.pos.z; me.cl = me.slide = false; if (me.hang != null) return [x, z]; if (me.c.swim) return [nx, nz];
  const air = me.jy > 0 || me.vy > 0, here = holdY(me, x, z), top = (me.by === undefined ? here : me.by) + me.jy;
  if (air && pushing && me.vy < 6) { const edge = TOPS.at(nx, nz, top + PULL); if (edge > top + LIP && edge > groundY(nx, nz) + .3 && TOPS.at(x, z, top + PULL) <= top + LIP) { me.hang = edge; me.by = top; me.jy = 0; me.vy = 0; me.dbl = false; me.up = true; return [nx, nz]; } }
  const there = holdY(me, nx, nz);
  if (air) { if (there <= top + LIP) { me.by = there; me.jy = Math.max(.001, top - there); } } // stepping up onto the dock or the ship is eased by baseY
  else if (me.up && here - there > STEP_UP) { me.by = there; me.jy = here - there; me.vy = 0; me.dbl = false; }
  return [nx, nz];
}

/** Jumping while you hold on to a wall: up it you go. False if the last one isn't over yet. */
export function leapUp(me: any): boolean { if (!me.cl || me.leap > 0 || me.leapT > 0) return false; me.leap = CLIMB.leap; me.leapT = CLIMB.leapRest; return true; }

/** Keeps count of how far you've dropped. Returns the metres once you're down on solid footing, otherwise 0. Water, or grabbing the wall, breaks the fall. */
export function dropped(me: any): number {
  const x = me.pos.x, z = me.pos.z, L = me.last, y = holdY(me, x, z) + Math.max(0, me.jy || 0); me.last = { x, y, z };
  if (!AREA.on || !L || Math.hypot(x - L.x, z - L.z) > 1.5 || me.c.swim || me.cl) { me.drop = 0; return 0; }
  const d = L.y - y, falling = me.jy > 0 || me.slide;
  if (falling) { const s = me.jy > 0 ? 1 : Math.max(0, Math.min(1, (fall(x, z).s - 1.4) / 1.6)); me.drop = Math.max(0, (me.drop || 0) + (d > 0 ? d * s : d)); return 0; } // sliding down a gentler slope is a softer way down
  const all = (me.drop || 0) + (me.drop ? Math.max(0, d) : 0); me.drop = 0; return all;
}
