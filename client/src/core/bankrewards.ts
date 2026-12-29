// What the bank gives for each medal (hamilton 2026-12-27): every achievement has three tiers, and pressing a finished one at
// the counter unlocks something to wear or use. They're yours on every island, like the achievements. Plain data and rules,
// shared with the tests. A new reward only needs a line here, plus its model if it's a new piece of clothing.
import { DEEDS, MEDALS, medals, type Deed, type Life } from './deeds';

type Cols = [string, string, string];
export type Reward =
  | { kind: 'wear'; n: string; /** wardrobe pieces, [slot, id] (WEAR in entities/appearance.ts) */ wear: [string, string][] }
  | { kind: 'cloth' | 'coat' | 'shovel' | 'pole'; id: string };
/** Outfit colours: top, bottoms, shoes. */
export const CLOTHS: Record<string, { n: string; c: Cols }> = {
  copper: { n: 'Copper penny', c: ['#c8743c', '#6b3f2a', '#f2c9a0'] }, silver: { n: 'Silver coin', c: ['#c3ccd8', '#5a6270', '#fffaf0'] },
  ember: { n: 'Ember', c: ['#3a2a30', '#e8503a', '#ffb347'] }, sunrise: { n: 'Sunrise', c: ['#ff9f7a', '#8f6bb8', '#ffe08a'] },
  oldmap: { n: 'Treasure map', c: ['#e3c78f', '#7a4a28', '#c8323c'] }, jewels: { n: 'Royal jewels', c: ['#8f2f6b', '#1f7a5a', '#ffc93c'] },
  reef: { n: 'Coral reef', c: ['#ff7f6b', '#1fa6a8', '#ffe9c9'] }, picnic: { n: 'Picnic', c: ['#e8424e', '#fffaf0', '#6fae4a'] },
  opensea: { n: 'Open sea', c: ['#1f4e8c', '#fbf6ec', '#e8b04a'] },
  regatta: { n: 'Regatta', c: ['#fffaf0', '#e8424e', '#2f6fd0'] }, blossom: { n: 'Cherry blossom', c: ['#ffb3d1', '#6b3f4a', '#fff0f6'] },
};
/** Fur, feather and skin colours for any animal (main, markings, accent), and the hair colour a human gets instead. The order is
    saved with a look (as COAT0 plus the place in this list), so only ever add to the end. */
export const COATS: { id: string; n: string; c: Cols; hair: string }[] = [
  { id: 'gold', n: 'Solid gold', c: ['#f5b82e', '#fff0b8', '#c8642f'], hair: '#e0a21a' }, { id: 'blueberry', n: 'Blueberry', c: ['#5b7fe0', '#dfe8ff', '#ff8fc2'], hair: '#3d5fd0' },
  { id: 'galaxy', n: 'Galaxy', c: ['#3f3078', '#b79bff', '#ff7ac6'], hair: '#3f3078' }, { id: 'candy', n: 'Cotton candy', c: ['#ffa6cf', '#bfeaff', '#ff6fa8'], hair: '#ffb3d6' },
  { id: 'aurora', n: 'Northern lights', c: ['#1f7a78', '#9df5c0', '#c79bff'], hair: '#2fb8a0' },
  { id: 'lagoon', n: 'Blue lagoon', c: ['#2fb5d6', '#e9fbff', '#ffd45e'], hair: '#1fa6c8' }, { id: 'sunset', n: 'Sunset', c: ['#ff7a5c', '#ffd98a', '#b04fc0'], hair: '#ff6a4d' },
];
export const COAT0 = 50;
/** Looks for the shovels you dig with, and for any fishing pole. They change nothing but the colours. */
export const SHOVELS: Record<string, { n: string; wood: string; metal: string }> = {
  copper: { n: 'Copper shovel', wood: '#6b3f2a', metal: '#e0824a' }, crystal: { n: 'Crystal shovel', wood: '#8f6bff', metal: '#8fe9ff' }, gold: { n: 'Golden shovel', wood: '#fffaf0', metal: '#ffc93c' },
  blossom: { n: 'Blossom shovel', wood: '#6b3f4a', metal: '#ff9ccb' },
};
export const RODS: Record<string, { n: string; grip: string; a: string; b: string }> = {
  candy: { n: 'Candy cane pole', grip: '#2f8f6a', a: '#fffaf0', b: '#e8424e' }, gold: { n: 'Golden pole', grip: '#8f2f6b', a: '#ffc93c', b: '#ffc93c' },
  signal: { n: 'Signal flag pole', grip: '#1f4e8c', a: '#ffd84a', b: '#2f6fd0' },
};

const w = (n: string, ...wear: [string, string][]): Reward => ({ kind: 'wear', n, wear }), r = (kind: 'cloth' | 'coat' | 'shovel' | 'pole', id: string): Reward => ({ kind, id });
/** By achievement: bronze, silver, gold. */
export const REWARDS: Record<string, [Reward, Reward, Reward]> = {
  spent: [r('cloth', 'copper'), r('cloth', 'silver'), r('coat', 'gold')],
  earned: [w('Banker\'s trousers and spats', ['pants', 'banker'], ['shoes', 'spats']), w('Banker\'s waistcoat', ['shirt', 'banker']), w('Top hat', ['hat', 'tophat'])],
  foes: [w('Fighter\'s headband', ['hat', 'headband']), r('cloth', 'ember'), w('Golden laurels', ['hat', 'laurel'])],
  levels: [r('cloth', 'sunrise'), r('coat', 'blueberry'), r('coat', 'galaxy')],
  chests: [r('cloth', 'oldmap'), w('Explorer\'s helmet', ['hat', 'explorer']), r('cloth', 'jewels')],
  finds: [r('shovel', 'copper'), r('shovel', 'crystal'), r('shovel', 'gold')],
  fish: [r('cloth', 'reef'), r('pole', 'candy'), r('pole', 'gold')],
  friends: [w('Flower crown', ['hat', 'flowers']), r('cloth', 'picnic'), r('coat', 'candy')],
  trips: [w('Sailor cap', ['hat', 'sailorcap']), r('cloth', 'opensea'), r('coat', 'aurora')],
  boatwins: [r('cloth', 'regatta'), r('pole', 'signal'), r('coat', 'lagoon')],
  footwins: [r('cloth', 'blossom'), r('shovel', 'blossom'), r('coat', 'sunset')],
};
/** Clothes that only the bank gives, as slot:id, so nobody can put them on sale. */
export const BANK_ONLY = new Set(Object.values(REWARDS).flat().flatMap(x => x.kind === 'wear' ? x.wear.map(([s, id]) => s + ':' + id) : []));
export const rewardName = (x: Reward): string => x.kind === 'wear' ? x.n : x.kind === 'cloth' ? CLOTHS[x.id].n : x.kind === 'coat' ? COATS.find(c => c.id === x.id)!.n : x.kind === 'shovel' ? SHOVELS[x.id].n : RODS[x.id].n;

/** One tier: 0 bronze, 1 silver, 2 gold. Saved as "fish:1". */
export const tierKey = (deed: string, t: number): string => deed + ':' + t;
export type TierState = 'locked' | 'ready' | 'won';
export function tierState(d: Deed, t: number, life: Life, won: readonly string[]): TierState { return won.includes(tierKey(d.k, t)) ? 'won' : medals(d, life[d.k] || 0) > t ? 'ready' : 'locked'; }
/** How many rewards are waiting to be pressed. */
export const waiting = (life: Life, won: readonly string[]): number => DEEDS.reduce((s, d) => s + (REWARDS[d.k] || []).filter((_, t) => tierState(d, t, life, won) === 'ready').length, 0);
/** Medals reached by a total going from a to b, by name. */
export const reached = (k: string, a: number, b: number): string[] => { const d = DEEDS.find(q => q.k === k); return d && b > a ? MEDALS.slice(medals(d, a), medals(d, b)) : []; };
/** Everything unlocked so far, in the bank's order. */
export const unlocked = (won: readonly string[]): Reward[] => Object.entries(REWARDS).flatMap(([k, l]) => l.filter((_, t) => won.includes(tierKey(k, t))));
export const unlockedIds = (won: readonly string[], kind: 'cloth' | 'coat' | 'shovel' | 'pole'): string[] => unlocked(won).flatMap(x => x.kind === kind ? [x.id] : []);
/** Clothes for one slot that you have from the bank. */
export const bankWear = (won: readonly string[], slot: string): string[] => unlocked(won).flatMap(x => x.kind === 'wear' ? x.wear.filter(([s]) => s === slot).map(([, id]) => id) : []);
/** Reads whatever was saved. */
export const tidyWon = (v: unknown): string[] => Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string' && Object.entries(REWARDS).some(([d, l]) => l.some((_, t) => tierKey(d, t) === k))))] : [];
