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
/* ---------- a blacksmith's upgrades (hamilton 2026-12-29: each costs far more than the last, a Rare is hard to come by, and no store makes a Legendary) ---------- */
/** The treasure a blacksmith works into the blade, besides your coins. */
export const UP_GEM = 't:crystal';
/** What each step up costs: to Uncommon, then to Rare. That's as far as any blacksmith goes. */
export const UP_COST: { coins: number; gems: number }[] = [{ coins: 400, gems: 2 }, { coins: 2500, gems: 8 }];
export const UP_MOST = UP_COST.length;

/** What an enemy carries: the tougher it is, the better its weapon tends to be. Odds of each rarity by its health. Never Legendary by chance: only one placed with it has one. */
const FOE_ODDS: [number, number[]][] = [[50, [.92, .08, 0, 0]], [120, [.7, .22, .08, 0]], [400, [.4, .35, .25, 0]], [Infinity, [0, .35, .65, 0]]];
/** u: a random number, 0 to 1. */
export function foeRank(hp: number, u: number): number { const o = FOE_ODDS.find(([top]) => hp < top)![1]; let r = 0; while (r < 3 && (u -= o[r]) >= 0) r++; return r; }
/** How often a beaten enemy leaves its weapon: the rarer, the less often (hamilton). Legendary ones only ever come from a boss. */
export const DROP_ODDS = [.12, .08, .01];
/** How often a boss leaves a Legendary weapon. */
export const LEGEND_ODDS = .03;
/** An enemy counts as a boss from this much health, if it stands alone: the world maker's Boss button gives it 600. */
export const BOSS_HP = 600;
/** The rarity of the weapon a beaten enemy leaves, or -1 for none. lv: what it carried; u: a random number, 0 to 1. */
export function leftBehind(lv: number, boss: boolean, u: number): number {
  if (boss && (u -= LEGEND_ODDS) < 0) return 3; const r = rankOf(lv); return r < 3 ? u < DROP_ODDS[r] ? r : -1 : boss && u < DROP_ODDS[2] ? 2 : -1;
}
