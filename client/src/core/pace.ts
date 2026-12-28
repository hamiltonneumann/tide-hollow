// Running and swimming, in one place to tune: how a run builds up, and what the water takes out of you.

export const RUN = {
  /** Full speed, metres a second (holding Shift goes half again as fast). */
  top: 6.6,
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

/** Flat out: at full speed you lean into the run, with a puff of smoke at your heels as you hit it (character.ts). Shares of full speed:
 *  where it begins, and where it ends once you slow down (lower, so a wobble in speed doesn't make you bob or puff again). */
export const DASH = { on: .94, off: .82, /** how far forward you lean, in radians, on top of the slight lean of any run */ lean: .3 };
export const flatOut = (was: boolean, v: number): boolean => v > RUN.top * (was ? DASH.off : DASH.on);

/** How the legs move at a speed (metres a second), for legs this long: the share of a stride each foot spends on the ground, how far the legs
 *  swing, and the metres two steps cover. Steps get longer before they get quicker, and as long as the legs can manage at a jog, so the
 *  feet hold the ground and only hit their full beat at full speed. `reach` goes from 0 at a walk to 1 at a jog, `run` from a jog to a full run. */
export function stride(v: number, leg: number): { down: number; swing: number; len: number; reach: number; run: number } {
  const to = (a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a))), mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const reach = to(1, 2.4), run = to(2.4, 5.2), down = mix(.62, .42, reach), swing = mix(.6, .95, reach), hold = 2 * leg * Math.sin(swing) / down;
  return { down, swing, len: mix(hold, Math.max(hold, 1.7), run), reach, run }; // a full run gets a little flight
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
