// Fish and fishing poles (hamilton 2026-12-21): what can be caught, where, and with what. Plain data and arithmetic, shared
// by the fishing itself (entities/fishing.ts), the shops and the world maker.
// Fish live in a basket of their own (P.fish), not in your pockets. Raw ones are 'f:<id>', cooked ones 'c:<id>',
// meals made at a campfire 'm:<id>' (core/meals.ts), and dishes bought from a cook 'b:<id>' (core/dishes.ts).
import { mealArt, mealOf } from './meals';
import { dishArt, dishOf } from './dishes';
import { TONE, soft, toneOf } from './softart';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export interface Fish {
  k: string; n: string; rar: Rarity;
  /** Only in the sea, only in lakes and ponds, or anywhere. */
  w: 'sea' | 'fresh' | 'any';
  /** Only bites after dark. */
  night?: boolean;
  /** Body, belly and fin colours, and how long and tall it is in the picture and in your hand. */
  c: [string, string, string]; len: number; fat: number;
  /** What a cooked one gives back: health, and seconds without tiring. */
  hp: number; en: number;
  /** A fair price for a raw one. */
  p: number;
}
export const FISH: Fish[] = [
  { k: 'sardine', n: 'Sardine', rar: 'common', w: 'sea', c: ['#8fb4d9', '#eef6ff', '#6a8fb8'], len: .8, fat: .7, hp: 25, en: 0, p: 3 },
  { k: 'mackerel', n: 'Mackerel', rar: 'common', w: 'sea', c: ['#3fa7a0', '#e9fbf2', '#2b7a78'], len: 1, fat: .75, hp: 30, en: 0, p: 4 },
  { k: 'perch', n: 'Perch', rar: 'common', w: 'fresh', c: ['#8fbf4a', '#f6f3c2', '#ff8a3c'], len: .85, fat: .95, hp: 25, en: 0, p: 3 },
  { k: 'trout', n: 'Trout', rar: 'common', w: 'fresh', c: ['#b58a5a', '#ffe3cc', '#e8705b'], len: 1, fat: .8, hp: 30, en: 0, p: 4 },
  { k: 'bass', n: 'Bass', rar: 'uncommon', w: 'any', c: ['#4f8f5a', '#e6f4c8', '#35683f'], len: 1.05, fat: 1, hp: 45, en: 5, p: 8 },
  { k: 'salmon', n: 'Salmon', rar: 'uncommon', w: 'any', c: ['#ff8a7a', '#ffe6df', '#d95f5a'], len: 1.15, fat: .85, hp: 50, en: 10, p: 9 },
  { k: 'puffer', n: 'Pufferfish', rar: 'uncommon', w: 'sea', c: ['#ffd45e', '#fffaf0', '#e09a2a'], len: .8, fat: 1.7, hp: 40, en: 15, p: 10 },
  { k: 'koi', n: 'Koi', rar: 'rare', w: 'fresh', c: ['#ff7a3c', '#fffaf0', '#fffaf0'], len: 1.05, fat: .95, hp: 60, en: 20, p: 22 },
  { k: 'tuna', n: 'Tuna', rar: 'rare', w: 'sea', c: ['#3d5a98', '#dfe9f7', '#ffc93c'], len: 1.35, fat: 1.05, hp: 80, en: 15, p: 24 },
  { k: 'angler', n: 'Anglerfish', rar: 'rare', w: 'any', night: true, c: ['#5a3f7a', '#8f6bb0', '#3e2a58'], len: .95, fat: 1.45, hp: 70, en: 30, p: 30 },
  { k: 'swordfish', n: 'Swordfish', rar: 'epic', w: 'sea', c: ['#4d6fd9', '#eaf0ff', '#2f4aa0'], len: 1.6, fat: .8, hp: 100, en: 40, p: 60 },
  { k: 'goldcarp', n: 'Golden carp', rar: 'legendary', w: 'any', c: ['#ffc93c', '#fff3b8', '#ff9f2e'], len: 1.2, fat: 1.1, hp: 200, en: 90, p: 150 },
];
export const FISH_BY: Record<string, Fish> = Object.fromEntries(FISH.map(f => [f.k, f]));
/** How often each rarity bites, how fast it pulls back while you reel, and its colour. */
export const RARE: Record<Rarity, { n: string; odds: number; pull: number; col: string }> = {
  common: { n: 'Common', odds: 100, pull: .16, col: '#9fb4c8' }, uncommon: { n: 'Uncommon', odds: 42, pull: .24, col: '#6bd968' }, rare: { n: 'Rare', odds: 12, pull: .34, col: '#4d9bff' },
  epic: { n: 'Epic', odds: 3.2, pull: .44, col: '#a86bff' }, legendary: { n: 'Legendary', odds: .8, pull: .52, col: '#ffc93c' },
};
export interface Pole { k: string; n: string; p: number; /** 0 to 2: better poles find rarer fish, wait less and reel harder */ luck: number; c: string; grip: string }
export const POLES: Pole[] = [
  { k: 'pole', n: 'Bamboo pole', p: 15, luck: 0, c: '#d9b35a', grip: '#8b5a3c' },
  { k: 'finepole', n: 'Fine fishing pole', p: 60, luck: 1, c: '#4d9bff', grip: '#3a2c34' },
  { k: 'masterpole', n: 'Master fishing pole', p: 200, luck: 2, c: '#ffc93c', grip: '#7a2f3a' },
];
export const poleOf = (k: string | null | undefined): Pole | undefined => POLES.find(p => p.k === k);
/** The most fish you can carry. */
export const BASKET = 30;

/** Fishing from the shore (hamilton 2026-12-29). reach: how far out the float can land. slack: how much further than that you
 *  can walk away from it before the line snaps. */
export const LINE = { reach: 12, slack: 6 };
/** The further from land the float is, the better the fish. near: up to here it's plain shore fishing. deep: from here on it's
 *  as good as it gets. pier: fishing off a dock counts as this much further out. All in metres. */
export const OFFSHORE = { near: 6, deep: 60, pier: 10 };
/** 0 by the shore to 1 out on the deep sea. */
export const deepness = (far: number, pier = false): number => Math.max(0, Math.min(1, (far + (pier ? OFFSHORE.pier : 0) - OFFSHORE.near) / (OFFSHORE.deep - OFFSHORE.near)));
/** What a spot is called as the line lands there; nothing by the shore. */
export const waterName = (deep: number): string => deep >= .8 ? 'Deep sea!' : deep >= .45 ? 'Deep water!' : deep >= .22 ? 'Good spot!' : '';
/** How likely each fish is to take the bait here. A better pole lifts the rarer ones, and so does deeper water (0 to 1). */
export function odds(luck: number, sea: boolean, night: boolean, deep = 0): { f: Fish; w: number }[] {
  const lift: Record<Rarity, number> = { common: 1 - deep * .75, uncommon: (1 + luck * .5) * (1 + deep * .6), rare: (1 + luck * 1.2) * (1 + deep * 3), epic: (1 + luck * 2) * (1 + deep * 6), legendary: (1 + luck * 2.5) * (1 + deep * 6) };
  return FISH.filter(f => (f.w === 'any' || (f.w === 'sea') === sea) && (!f.night || night)).map(f => ({ f, w: RARE[f.rar].odds * lift[f.rar] }));
}
export function pickFish(luck: number, sea: boolean, night: boolean, r = Math.random, deep = 0): Fish {
  const all = odds(luck, sea, night, deep); let u = r() * all.reduce((s, q) => s + q.w, 0);
  for (const q of all) if ((u -= q.w) < 0) return q.f; return all[0].f;
}
/** Made from more than a fish: it has a name and a price of its own. */
const madeOf = (ware: string): Fish | undefined => mealOf(ware) || dishOf(ware);
/** 'f:salmon' is a raw salmon and 'c:salmon' a cooked one. A meal ('m:chowder') and a cook's dish ('b:soup') count as something cooked. Anything else isn't from the basket. */
export function fishOf(ware: string): { f: Fish; cooked: boolean } | null {
  const m = madeOf(ware); if (m) return { f: m, cooked: true }; const [t, k] = ware.split(':'); return (t === 'f' || t === 'c') && FISH_BY[k] ? { f: FISH_BY[k], cooked: t === 'c' } : null;
}
export const fishName = (ware: string): string => { const q = fishOf(ware); return q ? (q.cooked && !madeOf(ware) ? 'Cooked ' + q.f.n.toLowerCase() : q.f.n) : ware; };
/** What eating one gives back. Raw fish does a little. */
export const fishFood = (ware: string): { hp: number; en: number } => { const q = fishOf(ware); return !q ? { hp: 0, en: 0 } : q.cooked ? { hp: q.f.hp, en: q.f.en } : { hp: Math.max(5, Math.round(q.f.hp / 5)), en: 0 }; };
export const fishPrice = (ware: string): number => { const q = fishOf(ware); return !q ? 0 : q.cooked && !madeOf(ware) ? Math.round(q.f.p * 1.5) : q.f.p; };
/** Every raw fish, then every cooked one. */
export const FISH_WARES: string[] = [...FISH.map(f => 'f:' + f.k), ...FISH.map(f => 'c:' + f.k)];
/** Keeps only real fish and sensible counts from a saved basket. */
export function tidyBasket(v: unknown): Record<string, number> {
  const out: Record<string, number> = {}; let left = BASKET;
  if (v && typeof v === 'object') for (const [k, n] of Object.entries(v as Record<string, unknown>)) { const c = Math.min(left, Math.floor(Number(n)) || 0); if (fishOf(k) && c > 0) { out[k] = c; left -= c; } }
  return out;
}
export const countOf = (b: Record<string, number> | null | undefined): number => Object.values(b || {}).reduce((s, n) => s + n, 0);

const drawn: Record<string, string> = {};
/** A picture of a fish, raw or on the grill. */
export function fishIcon(ware: string): string {
  if (drawn[ware]) return drawn[ware]; const m = mealOf(ware); if (m) return drawn[ware] = mealArt(m); const d = dishOf(ware); if (d) return drawn[ware] = dishArt(d); const q = fishOf(ware); if (!q) return ''; const { f, cooked } = q;
  // its own colour, soft (core/softart.ts); a cooked one is golden brown and keeps its own tail, so you can still tell which it was
  const own = toneOf(f.c[0]), [b, l] = cooked ? TONE.brown : own, h = Math.min(10.5, 7.4 * f.fat), sword = f.k === 'swordfish', w = sword ? 9.5 : Math.min(11.8, 9.8 * Math.sqrt(f.len)), x = sword ? 16.5 : 13.5, y = 16.5, n = (v: number) => Math.round(v * 10) / 10;
  const nose = sword ? `<path d="M${n(x - w + 2)} ${y - .5} 1.800 ${y - 2}" stroke-width="3.2"/>` : '', lamp = f.k === 'angler' ? `<path d="M${x - 1} ${n(y - h + 1)}c-1-5-8-5-9 0" fill="none"/><circle cx="${x - 10.5}" cy="${n(y - h + 1.5)}" r="2.2" fill="${TONE.amber[0]}" stroke="${TONE.amber[1]}" stroke-width="1.8"/>` : '';
  const spikes = f.k === 'puffer' ? `<path d="M7.500 8.500 5.500 5.500M13.500 6V2.500M19.500 8.500l2-3M7.500 24.500l-2 3M13.500 27v3.500M19.500 24.500l2 3" stroke-width="2.6"/>` : '', spots = f.k === 'koi' && !cooked ? `<circle cx="16" cy="${y - 2.5}" r="2.8" fill="#fff" stroke="none"/><circle cx="20" cy="${y + 2}" r="1.8" fill="#fff" stroke="none"/>` : '';
  const grill = cooked ? `<path d="M${x - .5} ${y - 3}l-2 6M${x + 4.5} ${y - 3}l-2 6" stroke="#fff" stroke-width="2.4"/>` : '', fin = cooked || f.k === 'koi' ? '' : `<path d="M${x + 1} ${y - .5}c3 0 4 2 3.500 4" fill="none" stroke="#fff"/>`;
  return drawn[ware] = soft([b, l], `${nose}${lamp}${spikes}<path d="M${n(x + w - 2.5)} ${y}c2-4 4-6 7-6.500-1 4.500-1 8.500 0 13-3-.5-5-2.500-7-6.500z" fill="${own[0]}" stroke="${own[1]}"/><path d="M${x - 3} ${n(y - h + 1.5)}c2-4.500 7-4.500 8.500-.5z"/><ellipse cx="${x}" cy="${y}" rx="${n(w)}" ry="${n(h)}"/>${spots}${grill}${fin}<circle cx="${n(x - w * .52)}" cy="${y - 1.5}" r="1.700" fill="${l}" stroke="none"/>`);
}
