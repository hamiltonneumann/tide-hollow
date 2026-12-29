// What you drop when you're knocked out (hamilton): some of your coins, and the XP you'd built toward your next level. A little
// ghost holds on to it where you went down. It never fights back: hit it three times and it lets go of everything. There's
// only ever one: go down again first, and what it had is gone.
// Plain rules, shared with the tests. How it looks is in render/lostghost.ts; dropping and hitting is in entities/combat.ts.

export const LOST = {
  /** The share of your coins that falls out of your purse. All of it is there to pick up. */
  coins: .5,
  /** The share of your progress to the next level that's left to pick up. The rest is gone, but you never drop a level. */
  xp: .5,
  /** Hits it takes, and how far above or below you it may be (metres). */
  hits: 3, high: 2.5,
};
/** What's lying there, and where: `at` is the area it's in, or 'home'. Saved with everything else you carry on an island. */
export interface Lost { at: string; x: number; y: number; z: number; xp: number; coins: number; /** hits it has taken */ hits?: number }

export const spill = (xp: number, coins: number): { xp: number; coins: number } => ({ xp: Math.floor(Math.max(0, xp) * LOST.xp), coins: Math.floor(Math.max(0, coins) * LOST.coins) });
/** One hit. Nothing comes back until the last one, and then all of it does. */
export function hitLost(l: Lost): { xp: number; coins: number; done: boolean } {
  l.hits = (l.hits || 0) + 1; return l.hits < LOST.hits ? { xp: 0, coins: 0, done: false } : { xp: l.xp, coins: l.coins, done: true };
}
/** "120 coins and 45 XP", leaving out whichever there's none of. */
export const lostSays = (l: { xp: number; coins: number }): string => [l.coins && `${l.coins.toLocaleString('en-US')} coin${l.coins === 1 ? '' : 's'}`, l.xp && `${l.xp} XP`].filter(Boolean).join(' and ');
