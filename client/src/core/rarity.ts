// How rare a weapon is (hamilton 2026-12-25): every blacksmith upgrade takes it one step up, and its colour shows wherever you
// see it: in your bag, on the bag button, by its name, at the blacksmith and lying on the ground. Of each kind you carry one
// is the upgraded one: the first in your bag. Dropped, it takes its upgrades along to whoever picks it up.
export type Ups = Record<string, number>;
export const RARITY = [{ n: 'Common', c: '#ffffff' }, { n: 'Uncommon', c: '#5fb0ff' }, { n: 'Rare', c: '#b98aff' }, { n: 'Legendary', c: '#ffc93c' }];
/** The most upgrades anything can have (an area's blacksmith can go past Legendary; it stays gold). */
export const UP_TOP = 10;
/** How many times your weapon of this kind has been upgraded. */
export const upsOf = (up: Ups | undefined, k: string): number => Math.max(0, Math.min(UP_TOP, (up?.[k] ?? 0) | 0));
/** Where that many upgrades puts it: 0 common, 1 uncommon, 2 rare, 3 legendary. */
export const rankOf = (n: number): number => Math.max(0, Math.min(RARITY.length - 1, n | 0));
export const rarityOf = (n: number) => RARITY[rankOf(n)];
const set = (up: Ups | undefined, k: string, n: number): Ups => { const out = { ...(up || {}) }; if (n > 0) out[k] = n; else delete out[k]; return out; };
/** One comes into your bag with n upgrades. had: you already carry one of these, and the better of the two counts. */
export const upIn = (up: Ups | undefined, k: string, n: unknown, had: boolean): Ups => { const v = upsOf({ [k]: Math.round(+(n as number) || 0) }, k); return set(up, k, had ? Math.max(upsOf(up, k), v) : v); };
/** One leaves your bag. The first of its kind takes the upgrades along; the others are common. */
export const upOut = (up: Ups | undefined, k: string, nth: number): { up: Ups; lv: number } => nth ? { up: up || {}, lv: 0 } : { up: set(up, k, 0), lv: upsOf(up, k) };
/** The blade's colour in your hand. Its own gold, so it's never mistaken for the guard's. */
export const BLADE_C = ['#e9eef5', '#6db5ff', '#b98aff', '#ffd23f'];
/** What an enemy carries: the tougher it is, the better its weapon tends to be. Odds of each rarity by its health. */
const FOE_ODDS: [number, number[]][] = [[50, [.92, .08, 0, 0]], [120, [.7, .22, .07, .01]], [400, [.4, .35, .2, .05]], [Infinity, [0, .35, .4, .25]]];
/** u: a random number, 0 to 1. */
export function foeRank(hp: number, u: number): number { const o = FOE_ODDS.find(([top]) => hp < top)![1]; let r = 0; while (r < 3 && (u -= o[r]) >= 0) r++; return r; }
/** How often a beaten enemy leaves its weapon: the rarer, the less often (hamilton). */
export const DROP_ODDS = [.12, .08, .05, .02];
