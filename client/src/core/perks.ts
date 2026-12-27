// Perks (hamilton 2026-12-27): every fifth point in a trait gives it something new to do in a fight. The first one unlocks the
// perk, and the tenth and fifteenth make it stronger. Points from your class count too. Plain data and rules, shared with the tests.
export const PERK_EVERY = 5;
export interface Perk { /** the trait it belongs to */ k: string; n: string; /** what it does at ranks 1, 2 and 3 */ d: [string, string, string]; v: [number, number, number] }
const pct = (n: number) => Math.round(n * 100) + '%';
const per = (v: [number, number, number], say: (n: number) => string): Pick<Perk, 'd' | 'v'> => ({ v, d: [say(v[0]), say(v[1]), say(v[2])] });
export const PERKS: Perk[] = [
  { k: 'hp', n: 'Second wind', ...per([.25, .4, .6], v => `Survive one knockout per fight, with ${pct(v)} health`) },
  { k: 'str', n: 'Heavy finish', ...per([1.2, 1.6, 2], v => `Your third swing knocks enemies down for ${v} seconds`) },
  { k: 'dex', n: 'Dodge roll', ...per([25, 18, 12], v => `Roll clean through an attack for ${v} energy`) },
  { k: 'acc', n: 'First strike', ...per([1.75, 2.25, 2.75], v => `Your first hit on an enemy does ${v} times the damage`) },
  { k: 'luck', n: 'Lucky find', ...per([.15, .25, .35], v => `${pct(v)} of enemies you beat drop a treasure`) },
];
export const perkOf = (k: string): Perk => PERKS.find(p => p.k === k)!;
/** 0 before it's unlocked, then 1 to 3. */
export const rankAt = (points: number): number => Math.max(0, Math.min(3, Math.floor(points / PERK_EVERY)));
/** What a perk is worth at this many points: 0 until it's unlocked. */
export const perkAt = (k: string, points: number): number => { const r = rankAt(points); return r ? perkOf(k).v[r - 1] : 0; };
/** The next step: which rank, the points it takes, and how many of the five toward it you have. Null once it's as strong as it gets. */
export function nextPerk(points: number): { rank: number; at: number; have: number } | null {
  const r = rankAt(points); return r >= 3 ? null : { rank: r + 1, at: (r + 1) * PERK_EVERY, have: Math.max(0, points) % PERK_EVERY };
}
/** Seconds after getting up before the same enemy can be knocked down again, so nobody is pinned to the ground. */
export const FLOOR_REST = 3;
