// A breather after a talk (hamilton 2026-12-28): once it's over, whoever it was won't talk again for a moment, so clicking
// through what they say never rolls straight into the same talk from the top.
export const REST = 3;
let ended = -1e9;
const until = new WeakMap<object, number>();
/** Their talk has just ended. c: their character. */
export const restNow = (c: object): void => { ended = performance.now(); until.set(c, ended + REST * 1000); };
export const resting = (c: object): boolean => (until.get(c) || 0) > performance.now();
/** One tap too many at the end of a talk does nothing, rather than eat the fruit or swing the sword you're holding. */
export const justTalked = (): boolean => performance.now() - ended < 700;
