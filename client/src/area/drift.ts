// Boats glide as if on ice (hamilton 2026-12-29): let go and they carry on for a while, turn and they swing round but keep sliding
// the way they were going until the bow slowly wins. The sums only; boats.ts moves the boat.
import type { Way } from './aground';

export const DRIFT = {
  /** What it loses a second when nobody pushes, and when someone stands up in it or has a line out. */
  coast: .42, stand: 1.3,
  /** And a little that's always the same, so it does come to rest (metres a second, every second). */
  rub: .14,
  /** How quickly it stops sliding sideways: about one over this many seconds. In a race it holds the course better. */
  grip: .85, raceGrip: 2.2,
  /** The bow comes round this much quicker than the way it's going. */
  swing: 1.35,
  /** Slower than this, pushing backwards backs it up; faster, it swings round first. */
  backs: 1.2,
};
/** How fast it's going the way its bow points. */
export const ahead = (v: Way, r: number): number => v[0] * Math.sin(r) + v[1] * Math.cos(r);
/** One step for a boat that slides at v with its bow at r, pushed to go `go` metres a second ahead (null: not pushed) with this much pull. */
export function drift(v: Way, r: number, go: number | null, pull: number, grip: number, dt: number): Way {
  const n = Math.sin(r), c = Math.cos(r); let f = ahead(v, r), s = v[0] * c - v[1] * n;
  s *= Math.exp(-grip * dt * (go == null ? .5 : 1));
  if (go != null && (go > 0 ? f < go : f > go)) f += (go - f) * (1 - Math.exp(-pull * dt)); else f *= Math.exp(-DRIFT.coast * dt);
  return go == null ? rub([f * n + s * c, f * c - s * n], dt) : [f * n + s * c, f * c - s * n];
}
/** The last bit of way comes off steadily, down to nothing. */
export function rub(v: Way, dt: number): Way { const l = Math.hypot(v[0], v[1]), k = l > 0 ? Math.max(0, l - DRIFT.rub * dt) / l : 0; return [v[0] * k, v[1] * k]; }
