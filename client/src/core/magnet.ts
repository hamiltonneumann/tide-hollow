// Coins and XP flying to you: when they let go of the ground, how long the flight takes and the path it follows. Plain
// arithmetic, in one place to tune. A flight always lasts as long as it was given, however fast you run from it, so
// nothing ever trails along behind you.

export const MAGNET = {
  /** How close you have to be, in metres. Once something is on its way it reaches you from any distance. */
  reach: 7,
  /** Seconds they hop about before they can be pulled, and how much later each one of a handful follows the one before. */
  wait: .32, gap: .035,
  /** Seconds in the air: from right beside you, more for each metre, and at most. */
  time: .26, perM: .035, most: .5,
  /** How high the path bows, as a share of the distance, and at most (metres). */
  bow: .14, bowMost: .7,
  /** Coins or XP caught within this many seconds of each other count as one run: the notes climb and the numbers add up. */
  run: .45,
};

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
