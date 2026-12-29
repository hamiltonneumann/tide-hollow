// What stores have each day and what they buy back (hamilton 2026-12-28). A store has a few of each thing for each player,
// and new stock at midnight, by the player's own clock. A merchant buys nearly everything you own, as long as it's no rarer
// than the rarest thing they sell themselves. Plain rules: the shop window is area/shop.ts.
import { findOf, findPrice } from './finds';
import { fishOf, fishPrice, poleOf, POLES } from './fish';
import { keyId } from './locks';
import { isPack } from './packs';
import { rankOf } from './rarity';
import { SPADE_P } from './wild';
import { ARROWS, ARROWS_DAY, ARROWS_P } from './arrows';

/** What things cost new, where they have a usual price. */
export const NEW_P: Record<string, number> = {
  sword: 40, cutlass: 45, katana: 45, dual: 80, greatsword: 95, dagger: 25, bow: 60, spade: SPADE_P, [ARROWS]: ARROWS_P,
  satchel: 15, backpack: 30, bigpack: 90, trailpack: 160, giantpack: 300, titanpack: 600, ...Object.fromEntries(POLES.map(p => [p.k, p.p])),
};
const WEAPONS = ['sword', 'katana', 'greatsword', 'cutlass', 'dual', 'dagger', 'bow'];

/* ---------- the day's stock ---------- */
/** What you've bought today, by store and thing. d: the day it was. Another day, and it all counts from nothing again. */
export interface Stock { d: number; got: Record<string, Record<string, number>> }
/** Which day it is where the player is. */
export const stockDay = (t: Date): number => Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5);
/** How long until the shelves are full again. */
export function restockIn(t: Date): string { const m = Math.max(1, Math.ceil((+new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) - +t) / 6e4)), h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min'; }
/** How many of something each player can buy at one store in a day. Infinity: clothes, which you only ever need once, and keys, or somebody could be left at a locked door. */
export function perDay(k: string, p: number, dish = false): number {
  if (/^[ow]:/.test(k) || keyId(k)) return Infinity; if (k === ARROWS) return ARROWS_DAY; if (dish) return p <= 9 ? 5 : p <= 20 ? 3 : 1;
  return k.startsWith('d:') /* color stripes (core/stripes.ts) */ || isPack(k) || WEAPONS.includes(k) || poleOf(k) ? 1 : k === 'fruit' ? 5 : 3;
}
const today = (s: Stock | null | undefined, t: Date): Stock => s && s.d === stockDay(t) && s.got ? s : { d: stockDay(t), got: {} };
export const boughtOf = (s: Stock | null | undefined, store: string, k: string, t: Date): number => today(s, t).got[store]?.[k] || 0;
export function noteBought(s: Stock | null | undefined, store: string, k: string, t: Date): Stock { const n = today(s, t); return { d: n.d, got: { ...n.got, [store]: { ...n.got[store], [k]: (n.got[store]?.[k] || 0) + 1 } } }; }

/* ---------- selling your things ---------- */
const PACK_R: Record<string, number> = { trailpack: 1, giantpack: 2, titanpack: 3 }, POLE_R: Record<string, number> = { finepole: 1, masterpole: 3 }, FISH_R = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 3 };
/** How rare something is, 0 to 3 (core/rarity.ts). up: a weapon's upgrades. Clothes and little treasures are common to any store. */
export const rankFor = (k: string, up = 0): number => WEAPONS.includes(k) ? rankOf(up) : PACK_R[k] ?? POLE_R[k] ?? (fishOf(k) ? FISH_R[fishOf(k)!.f.rar] : 0);
/** How rare a store is: as rare as the rarest thing on its shelves. A villager's own shop follows their stars, since each star adds rarer goods (GOODS in town/village.ts). */
export const storeRank = (wares: { k: string }[]): number => wares.reduce((r, q) => Math.max(r, rankFor(q.k)), 0);
const CLOTHES = 7, UP_BACK = 20;
/** What a merchant pays: the full price for fish and treasures, about a third of new for gear, and a little for clothes. own: what they sell the same thing for, so nobody can buy it and sell it straight back for more.
 *  0: not for sale. That's the camera and the map, keys (you could be left at a locked door), permits, and buildings and decorations, which are free at the town hall. */
export function resale(k: string, up = 0, own = Infinity): number {
  if (findOf(k)) return findPrice(k); if (fishOf(k)) return Math.min(fishPrice(k), own); if (k === 'fruit') return Math.min(1, own);
  const p = k.startsWith('w:') ? Math.min(CLOTHES, own) : NEW_P[k] ? Math.floor(Math.min(NEW_P[k], own) / 3) : 0; return p && WEAPONS.includes(k) ? p + up * UP_BACK : p;
}
