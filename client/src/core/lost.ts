// What you drop when you're knocked out (hamilton): some of your coins, and the XP you'd built toward your next level. It waits
// where you went down until you come back for it, and there's only ever one: go down again first, and what was there is gone.
// Plain rules, shared with the tests. How it looks is in render/lostmodels.ts; dropping and picking up is in entities/combat.ts.

export const LOST = {
  /** The share of your coins that falls out of your purse. All of it is there to pick up. */
  coins: .5,
  /** The share of your progress to the next level that's left to pick up. The rest is gone, but you never drop a level. */
  xp: .5,
  /** How close you have to come, in metres, and how far above or below you it may be. */
  reach: 1.3, high: 2.5,
};
/** What's lying there, and where: `at` is the area it's in, or 'home'. Saved with everything else you carry on an island. */
export interface Lost { at: string; x: number; y: number; z: number; xp: number; coins: number }

export const spill = (xp: number, coins: number): { xp: number; coins: number } => ({ xp: Math.floor(Math.max(0, xp) * LOST.xp), coins: Math.floor(Math.max(0, coins) * LOST.coins) });
export const canGrab = (l: Lost, p: { x: number; y: number; z: number }): boolean => Math.hypot(p.x - l.x, p.z - l.z) < LOST.reach && Math.abs(p.y - l.y) < LOST.high;
/** "120 coins and 45 XP", leaving out whichever there's none of. */
export const lostSays = (l: { xp: number; coins: number }): string => [l.coins && `${l.coins.toLocaleString('en-US')} coin${l.coins === 1 ? '' : 's'}`, l.xp && `${l.xp} XP`].filter(Boolean).join(' and ');
