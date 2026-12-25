// Running and swimming, in one place to tune: how a run builds up, and what the water takes out of you.

export const RUN = {
  /** Full speed, metres a second (holding Shift goes half again as fast). */
  top: 6,
  /** The pace you set off at, as a share of full speed. Pushing the stick only this far gets you there at once. */
  start: .4,
  /** Pace gained a second just after setting off, and once you're near full speed: slow to get going, then you're flying. */
  gain: [.2, .5],
  /** Pace lost a second when you ease off, and at most when you turn right round. */
  ease: 2.5, turn: 5,
};

/** Your pace after this frame. `want` is how hard you're pushing (0 to 1, more with Shift), `along` how far you're already going that way
 *  (1 straight on, -1 right back the way you came). A gentle bend costs nothing; a sharp one costs you some of your run. */
export function pace(p: number, want: number, along: number, dt: number): number {
  const goal = Math.max(RUN.start, want);
  if (p > goal) p = Math.max(goal, p - RUN.ease * dt);
  else { const k = Math.min(1, (p - RUN.start) / (1 - RUN.start)); p = Math.min(goal, p + (RUN.gain[0] + (RUN.gain[1] - RUN.gain[0]) * k) * dt); }
  if (along < .5) p = Math.max(RUN.start, p - RUN.turn * (.5 - along) / 1.5 * dt);
  return p;
}

export const SWIM = {
  /** Metres a second. */
  speed: 1.65,
  /** Energy a second while swimming, swimming fast (Shift), and treading water. A full bar is 100. */
  cost: 4, fast: 9, tread: 2,
  /** Below this much energy you're told to head for shore. */
  warn: 35,
  /** Seconds you can keep your head up with no energy left. */
  gasp: 5,
};
