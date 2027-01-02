// What happens far away from you, where a friend is off on their own in a big area: it still has to happen, because friends and
// their fights go on there, but nobody on this screen sees it. So it's kept up with and hardly anything is spent on it.

/** Metres. off: an enemy this far from you isn't drawn. tell: an enemy this far from every other player is only told to them now and then.
 *  bits: no sparks, dust or numbers beyond this. friend and back: a friend further off than this isn't drawn, until they're this close again. */
export const AFAR = { off: 38, tell: 60, bits: 70, friend: 80, back: 74 };
/** Seconds between two steps of somebody moving out of sight. */
export const SLOW = .125;

/** How much time somebody's pose moves on by this frame. In sight: every frame as it comes. Out of sight: saved up, and handed over in one
 *  go now and then (0 in between, so leave them as they are), so a swing or a fall still ends when it should. */
export function saveUp(who: { late?: number }, dt: number, away: boolean): number {
  if (!away) { who.late = undefined; return dt; }
  const t = (who.late ?? Math.random() * SLOW) + dt; // not all of them in the same frame
  if (t < SLOW) { who.late = t; return 0; }
  who.late = 0; return t;
}
/** Is a friend this far off too far to draw? was: the answer a moment ago, so it doesn't go back and forth at the edge. */
export const outOfSight = (d: number, was: boolean): boolean => d > (was ? AFAR.back : AFAR.friend);
