// Boats and land (hamilton 2026-12-29). Brush a bank and the boat is turned gently along it and keeps going. Run at land flat
// out, head on, and it flies up and is stuck there, until whoever steers shoves it back: a hop at a time, the way they point.
// The sums are here, on their own so they can be tested; boats.ts knows where the water and the land are.
import { clamp } from '../core/util';
import type { BoatKind } from './boatkinds';

export type Way = [x: number, z: number];
export const AGROUND = {
  /** How hard a boat in the air is pulled down. */
  fall: 14,
  /** Ramming: this much of its top speed, the stick pushed this far, and this square to the land (1 is head on). In a river you're
   *  always close to a bank, so there it has to be squarer. */
  fast: .8, push: .85, square: .72, squareRiver: .9,
  /** The leap: so much of its speed is kept, up to a limit, and it goes up this fast, plus this much for every metre a second. */
  keep: .85, most: 7.5, up: 4.8, upBy: .22,
  /** A bank higher than this above the water is a wall: no leaping onto it. */
  wall: 1.9,
  /** A shove: how fast up, how far it goes (metres), and how far at most when that gets it into the water. */
  shoveUp: 4.6, shove: 2.4, shoveMost: 4.6,
  /** Sliding over the ground after it lands: how quickly that stops. */
  drag: 9,
};
/** The shorter way round from one heading to another. */
export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Seconds in the air after leaving the ground this fast. */
export const airtime = (up: number): number => 2 * up / AGROUND.fall;

/** Was that on purpose? `off` points away from the land. */
export function rams(k: BoatKind, v: number, r: number, off: Way, push: number, want: number, river: boolean): boolean {
  const square = -(Math.sin(r) * off[0] + Math.cos(r) * off[1]);
  return v >= k.speed * AGROUND.fast && push >= AGROUND.push && Math.abs(turnTo(r, want)) < .6 && square >= (river ? AGROUND.squareRiver : AGROUND.square);
}
/** How fast a boat goes on and up as it leaps onto land. */
export const leap = (v: number): { on: number; up: number } => ({ on: Math.min(AGROUND.most, v * AGROUND.keep), up: AGROUND.up + v * AGROUND.upBy });

/** Which way along the bank, for a boat moving `go` (and a stick pushed towards `want`, if it is). */
export function along(go: Way, off: Way, want: Way | null): Way {
  const t: Way = [off[1], -off[0]]; let d = go[0] * t[0] + go[1] * t[1]; if (Math.abs(d) < .12 && want) d = want[0] * t[0] + want[1] * t[1] || d;
  return d < 0 ? [-t[0], -t[1]] : t;
}
/** Where the stick asks to go, without the part that runs into the bank. */
export function besides(want: Way, off: Way): Way {
  const into = want[0] * off[0] + want[1] * off[1]; return into >= 0 ? want : [want[0] - off[0] * into, want[1] - off[1] * into];
}

export interface Flier { lift: number; up: number; /** The height it would rest at where it was last. */ floor: number }
/** One step of a boat in the air, over ground (or water) at `floor`. True as it comes down. */
export function fly(b: Flier, floor: number, dt: number): boolean {
  b.lift += b.floor - floor; b.floor = floor; b.up -= AGROUND.fall * dt; b.lift += b.up * dt;
  if (b.lift > 0 || b.up > 0) { b.lift = Math.max(b.lift, .001); return false; }
  b.lift = 0; return true;
}
/** Sliding to a stop on the ground. */
export const skid = (v: number, dt: number): number => Math.sign(v) * Math.max(0, Math.abs(v) - AGROUND.drag * dt);
/** How far a shove goes: the usual hop, or a bit further when that's what gets it afloat. */
export function shoveFar(floats: (d: number) => boolean): number { for (let d = AGROUND.shove; d <= AGROUND.shoveMost; d += .2) if (floats(d)) return d; return AGROUND.shove; }
/** How fast to spin, to face that way by the time it lands. */
export const spinFor = (r: number, want: number, up: number): number => clamp(turnTo(r, want) / airtime(up), -7, 7);
