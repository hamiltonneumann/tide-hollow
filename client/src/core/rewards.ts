// Level rewards (hamilton 2026-12-27): every fifth level gives you something to do, wear, show off or put on your island. They
// are yours to keep: levels start over on a new island, but what you earned comes along (save/profile.ts bestLv). Plain data and rules, shared with the tests and the server.
export const REWARD_EVERY = 5;
export interface Reward { /** the level, as shown on screen */ at: number; k: 'emotes' | 'cape' | 'trail' | 'fireworks' | 'plate' | 'statue'; n: string; /** what it is, in a line */ d: string; /** once it's yours: where to find it */ how: string }
export const REWARDS: Reward[] = [
  { at: 5, k: 'emotes', n: 'New emotes', d: 'Cheer, spin and take a bow', how: 'They\'re in the chat window' },
  { at: 10, k: 'cape', n: 'Cape', d: 'It sways behind you as you run', how: 'Pick a color to wear it' },
  { at: 15, k: 'trail', n: 'Weapon trail', d: 'Your swings leave a trail in your color', how: 'Pick a color to turn it on' },
  { at: 20, k: 'fireworks', n: 'Fireworks', d: 'Set them off for everyone to see', how: 'They\'re in the chat window' },
  { at: 25, k: 'plate', n: 'Gold name', d: 'Your name turns gold for everyone', how: 'Turn it on or off here' },
  { at: 30, k: 'statue', n: 'Statue of you', d: 'A golden you to put on your island', how: 'Pick it from a construction permit\'s list' },
];
export const rewardOf = (k: string): Reward => REWARDS.find(r => r.k === k)!;
/** Is this one yours at this level (as shown on screen)? */
export const hasReward = (k: string, lv: number): boolean => lv >= rewardOf(k).at;
/** The next one to come, or null when you have them all. */
export const nextReward = (lv: number): Reward | null => REWARDS.find(r => r.at > lv) || null;
/** What you got going from one level to another. */
export const rewardsBetween = (from: number, to: number): Reward[] => REWARDS.filter(r => r.at > from && r.at <= to);
/** The colors a cape or a trail comes in. */
export const REWARD_COLS = ['#e8505b', '#ff9f43', '#ffd84a', '#5fd068', '#4d9bff', '#b06cff'];
/** The parts of a look a statue is made from: small plain values only. What's carried and the rewards worn stay out, bar the cape. */
export function statueLook(app: any): Record<string, string | number> {
  const r: Record<string, string | number> = {}, skip = ['pack', 'sword', 'dual', 'kat', 'rk', 'rn', 'trail', 'plate', 'bg', 'username']; let n = 0;
  for (const k in app || {}) { const v = app[k]; if (skip.includes(k) || k.length > 12 || n >= 32) continue; if (typeof v === 'number' && Number.isFinite(v) || typeof v === 'string' && v.length <= 16) { r[k] = v; n++; } }
  return r;
}
