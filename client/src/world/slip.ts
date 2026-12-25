// How the pirate ship leaves its berth and comes in to it. Plain numbers, so the tests can check there's no jump in it:
// it gathers way from a standstill, turns only once it's clear of the dock, and coming in is the same thing backwards.

/** How fast it gathers way, and its speed at sea. */
const PULL = 1.7, CRUISE = 9;
/** It starts to turn this far from the berth, and points out to sea after this much more. */
const CLEAR = 1, TURN = 14;
const ease = (k: number): number => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

/** How far out it is, t seconds after casting off. */
export function wayOut(t: number): number { const T = CRUISE / PULL; return t <= 0 ? 0 : t < T ? PULL * t * t / 2 : CRUISE * (t - T / 2); }
/** How long it takes to get that far. */
export function timeOut(u: number): number { const T = CRUISE / PULL, near = CRUISE * T / 2; return u <= 0 ? 0 : u < near ? Math.sqrt(2 * u / PULL) : u / CRUISE + T / 2; }
/** How far round it has turned, that far out: 0 along the end of the dock, 1 in line with the way out. */
export const turned = (u: number): number => ease((u - CLEAR) / TURN);

/** Evens out the time between frames for something the eye follows. Each frame's time wobbles, and now and then one takes
 *  much longer; moving by exactly that much looks like a stutter. This keeps the total right and spreads the wobble out. */
export class Even {
  private avg = 1 / 60;
  private owed = 0;
  /** real: seconds since the last frame. Returns how much to move by. */
  step(real: number): number {
    const r = Math.min(real, Math.max(.1, this.avg * 3)); // one long hitch isn't made up for; a device that's always slow is
    this.avg += (r - this.avg) * .15; this.owed += r; const d = Math.min(this.owed, Math.max(0, this.avg + (this.owed - this.avg) * .1)); this.owed -= d; return d;
  }
}
