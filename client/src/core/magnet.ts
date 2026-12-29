// Coins and XP flying to you (coins and ghost stars sweep in, XP shards dart like needles): when they let go of the ground, how long the flight takes and the path it follows. Plain
// arithmetic, in one place to tune. A flight always lasts as long as it was given, however fast you run from it, so
// nothing ever trails along behind you.

export const MAGNET = {
  /** How close you have to be, in metres. Once something is on its way it reaches you from any distance. */
  reach: 5.25,
  /** Seconds they hop about before they can be pulled, and how much later each one of a handful follows the one before. */
  wait: .32, gap: .035,
  /** Seconds in the air: from right beside you, more for each metre, and at most. */
  time: .26, perM: .035, most: .5,
  /** How high the path bows, as a share of the distance, and at most (metres). */
  bow: .14, bowMost: .7,
  /** Coins or XP caught within this many seconds of each other count as one run: the notes climb and the numbers add up. */
  run: .45,
};

/** XP shards are quicker and sharper than coins: each one stops, turns its point on you, and darts at you in a curve, one after another. */
export const NEEDLE = {
  /** Seconds the shards tumble about before they can be pulled, and how long after one the next lets fly. */
  wait: .7, gap: .06,
  /** Seconds spent lifting off and taking aim, and how high it lifts (metres). */
  aim: .16, lift: .3,
  /** Seconds in the air after that: from right beside you, more for each metre, and at most. */
  time: .14, perM: .03, most: .36,
  /** How far the path swings out sideways and up, as a share of the distance, and at most sideways (metres). */
  swing: .3, swingMost: 1.3, up: .1,
};
/** How a beaten enemy's XP is split up: more shards the more there is, all of it shared out, and none that's worth nothing. */
export function shares(total: number): number[] {
  if (!(total > 0)) return []; const n = Math.min(total, 10, 3 + Math.round(Math.sqrt(total) / 2)), low = Math.floor(total / n), over = total - low * n;
  return Array.from({ length: n }, (_, i) => low + (i < over ? 1 : 0));
}

export interface Vec { x: number; y: number; z: number }
/** One on its way: where it was and how it was moving when you caught it, how long it takes, and how far along it is (seconds). */
export interface Flight { from: Vec; v: Vec; T: number; t: number; bow: number }

export const flight = (from: Vec, v: Vec, dist: number): Flight => ({
  from: { x: from.x, y: from.y, z: from.z }, v: { x: v.x, y: v.y, z: v.z }, t: 0,
  T: Math.min(MAGNET.most, MAGNET.time + MAGNET.perM * dist), bow: Math.min(MAGNET.bowMost, MAGNET.bow * dist),
});

/** Moves it on by `dt` and puts it in `out`. It starts with the speed it already had, so there's no jolt, and gathers pace all the way
 *  to `to`, which is wherever you are now. Returns its size: it shrinks a little as it reaches you, and 0 means it's yours. */
export function fly(f: Flight, to: Vec, dt: number, out: Vec): number {
  f.t += dt;
  const k = Math.min(1, f.t / f.T), e = k * k * k, coast = (1 - Math.exp(-6 * f.t)) / 6, up = f.bow * Math.sin(Math.PI * k) ** 2;
  const go = (a: number, v: number, b: number) => { const p = a + v * coast; return p + (b - p) * e; };
  out.x = go(f.from.x, f.v.x, to.x); out.y = go(f.from.y, f.v.y, to.y) + up; out.z = go(f.from.z, f.v.z, to.z);
  return k >= 1 ? 0 : 1 - .5 * Math.max(0, (k - .7) / .3);
}

/** A shard on its way. out is where it swings to, halfway along. */
export interface Needle { from: Vec; v: Vec; T: number; t: number; out: Vec }
/** side: which way it swings, from -1 to 1. */
export function needle(from: Vec, v: Vec, to: Vec, side: number): Needle {
  const x = to.x - from.x, z = to.z - from.z, d = Math.hypot(x, to.y - from.y, z), flat = Math.hypot(x, z) || 1, s = side * Math.min(NEEDLE.swingMost, NEEDLE.swing * d);
  return { from: { x: from.x, y: from.y, z: from.z }, v: { x: v.x, y: v.y, z: v.z }, t: 0, T: NEEDLE.aim + Math.min(NEEDLE.most, NEEDLE.time + NEEDLE.perM * d), out: { x: -z / flat * s, y: NEEDLE.up * d, z: x / flat * s } };
}
/** Where a shard is `t` seconds in, with you at `to`. It depends on nothing else, so the light behind it is this same path a moment earlier. True once it's yours. */
export function needleAt(n: Needle, to: Vec, t: number, out: Vec): boolean {
  const a = Math.min(1, Math.max(0, t) / NEEDLE.aim), k = Math.min(1, Math.max(0, (t - NEEDLE.aim) / (n.T - NEEDLE.aim)));
  const coast = (1 - Math.exp(-14 * a * NEEDLE.aim)) / 14, e = k * (.45 + .55 * k), w = Math.sin(Math.PI * k), up = NEEDLE.lift * a * (2 - a);
  const go = (p: number, b: number) => p + (b - p) * e;
  out.x = go(n.from.x + n.v.x * coast, to.x) + n.out.x * w; out.y = go(n.from.y + n.v.y * coast + up, to.y) + n.out.y * w; out.z = go(n.from.z + n.v.z * coast, to.z) + n.out.z * w;
  return t >= n.T;
}
/** Which way it points at that moment (not made to length 1): the way it's about to go. */
export function needleWay(n: Needle, to: Vec, t: number, out: Vec): void {
  const at = Math.min(Math.max(t, NEEDLE.aim), n.T - .02), b = { x: 0, y: 0, z: 0 }; needleAt(n, to, at, b); needleAt(n, to, at + .02, out); out.x -= b.x; out.y -= b.y; out.z -= b.z;
}
