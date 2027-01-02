// Movement with weight, for the camera: nothing here ever jumps, however suddenly the place it's heading for changes.

/** A value on a spring, and how fast it's going. */
export interface Spring { v: number; s: number }
export const spring = (v = 0): Spring => ({ v, s: 0 });
/** Eases it toward `to`, without overshooting from rest: about 4/speed seconds to get there. The same at any frame rate. */
export function ease(q: Spring, to: number, speed: number, dt: number): number {
  const x = q.v - to, c = q.s + speed * x, e = Math.exp(-speed * dt);
  q.v = to + (x + c * dt) * e; q.s = (q.s - speed * c * dt) * e; return q.v;
}
/** There at once, standing still. */
export function put(q: Spring, v: number): void { q.v = v; q.s = 0; }

/** How calmly the camera turns to keep an enemy in front of you. */
export const TURN = { /** turns a second for each radian off */ gain: 2.4, /** at most this fast (radians a second) */ most: 1.7, /** how quickly its speed changes */ grip: 9, /** this far off doesn't matter (radians) */ slack: .1 };
/** How fast the camera should turn toward an enemy `off` radians round and `far` metres away, already turning at `now`.
 *  Right on top of you it hardly turns, since a step there swings the direction right round; behind you it keeps turning the way it was. */
export function turnTo(off: number, far: number, now: number): number {
  if (Math.abs(off) > 2.6 && Math.abs(now) > .2) off = Math.sign(now) * Math.abs(off);
  const d = Math.sign(off) * Math.max(0, Math.abs(off) - TURN.slack), near = Math.min(1, Math.max(.15, (far - .6) / 1.8));
  return Math.min(TURN.most, Math.max(-TURN.most, d * TURN.gain)) * near;
}
