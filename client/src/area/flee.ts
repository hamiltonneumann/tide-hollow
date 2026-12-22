// Which way someone frightened runs. Kept apart from the rest so it can be tested without a screen.
/** Seconds of running after a fright, how near you must be to keep them going, the longest they'll run, how far away a fright is seen, and their speed. */
export const FLEE = { for: 5, near: 8, max: 14, see: 9, speed: 5.4 };
/** The way (an angle) closest to the wanted one with open ground ahead. Past a wall they keep to the side they were already going, so nobody dithers in a corner. */
export function flee(x: number, z: number, want: number, open: (x0: number, z0: number, x: number, z: number) => boolean, was: number): number {
  const side = Math.sin(was - want) < 0 ? -1 : 1;
  for (const off of [0, .5, -.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6]) { const a = want + off * side, s = Math.sin(a), c = Math.cos(a); if (open(x, z, x + s * .7, z + c * .7) && open(x + s * .7, z + c * .7, x + s * 1.5, z + c * 1.5)) return a; }
  return want;
}
