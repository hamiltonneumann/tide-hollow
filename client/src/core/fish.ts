// Fish and fishing poles (hamilton 2026-12-21): what can be caught, where, and with what. Plain data and arithmetic, shared
// by the fishing itself (entities/fishing.ts), the shops and the world maker.
// Fish live in a basket of their own (P.fish), not in your pockets. Raw ones are 'f:<id>', cooked ones 'c:<id>'.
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
  { k: 'sardine', n: 'Sardine', rar: 'common', w: 'sea', c: ['#8fb4d9', '#eef6ff', '#6a8fb8'], len: .8, fat: .7, hp: 25, en: 0, p: 4 },
  { k: 'mackerel', n: 'Mackerel', rar: 'common', w: 'sea', c: ['#3fa7a0', '#e9fbf2', '#2b7a78'], len: 1, fat: .75, hp: 30, en: 0, p: 5 },
  { k: 'perch', n: 'Perch', rar: 'common', w: 'fresh', c: ['#8fbf4a', '#f6f3c2', '#ff8a3c'], len: .85, fat: .95, hp: 25, en: 0, p: 4 },
  { k: 'trout', n: 'Trout', rar: 'common', w: 'fresh', c: ['#b58a5a', '#ffe3cc', '#e8705b'], len: 1, fat: .8, hp: 30, en: 0, p: 5 },
  { k: 'bass', n: 'Bass', rar: 'uncommon', w: 'any', c: ['#4f8f5a', '#e6f4c8', '#35683f'], len: 1.05, fat: 1, hp: 45, en: 5, p: 10 },
  { k: 'salmon', n: 'Salmon', rar: 'uncommon', w: 'any', c: ['#ff8a7a', '#ffe6df', '#d95f5a'], len: 1.15, fat: .85, hp: 50, en: 10, p: 12 },
  { k: 'puffer', n: 'Pufferfish', rar: 'uncommon', w: 'sea', c: ['#ffd45e', '#fffaf0', '#e09a2a'], len: .8, fat: 1.7, hp: 40, en: 15, p: 14 },
  { k: 'koi', n: 'Koi', rar: 'rare', w: 'fresh', c: ['#ff7a3c', '#fffaf0', '#fffaf0'], len: 1.05, fat: .95, hp: 60, en: 20, p: 30 },
  { k: 'tuna', n: 'Tuna', rar: 'rare', w: 'sea', c: ['#3d5a98', '#dfe9f7', '#ffc93c'], len: 1.35, fat: 1.05, hp: 80, en: 15, p: 32 },
  { k: 'angler', n: 'Anglerfish', rar: 'rare', w: 'any', night: true, c: ['#5a3f7a', '#8f6bb0', '#3e2a58'], len: .95, fat: 1.45, hp: 70, en: 30, p: 40 },
  { k: 'swordfish', n: 'Swordfish', rar: 'epic', w: 'sea', c: ['#4d6fd9', '#eaf0ff', '#2f4aa0'], len: 1.6, fat: .8, hp: 100, en: 40, p: 80 },
  { k: 'goldcarp', n: 'Golden carp', rar: 'legendary', w: 'any', c: ['#ffc93c', '#fff3b8', '#ff9f2e'], len: 1.2, fat: 1.1, hp: 200, en: 90, p: 200 },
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

/** How likely each fish is to take the bait here. A better pole lifts the rarer ones. */
export function odds(luck: number, sea: boolean, night: boolean): { f: Fish; w: number }[] {
  const lift: Record<Rarity, number> = { common: 1, uncommon: 1 + luck * .5, rare: 1 + luck * 1.2, epic: 1 + luck * 2, legendary: 1 + luck * 2.5 };
  return FISH.filter(f => (f.w === 'any' || (f.w === 'sea') === sea) && (!f.night || night)).map(f => ({ f, w: RARE[f.rar].odds * lift[f.rar] }));
}
export function pickFish(luck: number, sea: boolean, night: boolean, r = Math.random): Fish {
  const all = odds(luck, sea, night); let u = r() * all.reduce((s, q) => s + q.w, 0);
  for (const q of all) if ((u -= q.w) < 0) return q.f; return all[0].f;
}
/** 'f:salmon' is a raw salmon and 'c:salmon' a cooked one; anything else isn't a fish. */
export function fishOf(ware: string): { f: Fish; cooked: boolean } | null {
  const [t, k] = ware.split(':'); return (t === 'f' || t === 'c') && FISH_BY[k] ? { f: FISH_BY[k], cooked: t === 'c' } : null;
}
export const fishName = (ware: string): string => { const q = fishOf(ware); return q ? (q.cooked ? 'Cooked ' + q.f.n.toLowerCase() : q.f.n) : ware; };
/** What eating one gives back. Raw fish does a little. */
export const fishFood = (ware: string): { hp: number; en: number } => { const q = fishOf(ware); return !q ? { hp: 0, en: 0 } : q.cooked ? { hp: q.f.hp, en: q.f.en } : { hp: Math.max(5, Math.round(q.f.hp / 5)), en: 0 }; };
export const fishPrice = (ware: string): number => { const q = fishOf(ware); return !q ? 0 : q.cooked ? Math.round(q.f.p * 1.5) : q.f.p; };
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
  if (drawn[ware]) return drawn[ware]; const q = fishOf(ware); if (!q) return ''; const { f, cooked } = q;
  const [b, u, fin] = cooked ? ['#c98a4a', '#eec07e', '#9a5f2e'] : f.c, h = Math.min(9.5, 6.4 * f.fat), w = Math.min(11.5, 9.5 * Math.sqrt(f.len)), x = 14.5, y = 16.5;
  const nose = f.k === 'swordfish' ? `<path d="M${x - w + 1} ${y - 1}L1 ${y - 2.5}" fill="none" stroke-width="2.6"/>` : '', lamp = f.k === 'angler' && !cooked ? `<path d="M${x - 3} ${y - h + 1}c-2-5-7-5-8 0" fill="none"/><circle cx="${x - 11}" cy="${y - h + 2}" r="2" fill="#fff3a0"/>` : '';
  const spikes = f.k === 'puffer' ? `<path d="M8 8 7 5M14 6V3M20 8l1-3M8 25l-1 3M14 27v3M20 25l1 3" stroke-width="1.8"/>` : '', spots = f.k === 'koi' && !cooked ? `<circle cx="17" cy="${y - 2}" r="2.6" fill="#fffaf0" stroke="none"/>` : '';
  const grill = cooked ? `<path d="M${x - 3} ${y - 4}l-2 8M${x + 1.5} ${y - 4}l-2 8M${x + 6} ${y - 3.5}l-2 7" stroke="#6b3a1c" stroke-width="1.8" fill="none"/>` : '';
  return drawn[ware] = `<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${nose}${lamp}${spikes}<path d="M${x + w - 3} ${y}l8-6.500c-1 4-1 9 0 13z" fill="${fin}"/><path d="M${x - 2} ${y - h + 1}c3-4 7-3 8 1z" fill="${fin}"/><ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${b}"/><path d="M${x - w + 1.2} ${y + 1.5}c4 ${h * .9} ${w * 1.5} ${h * .9} ${w * 1.8} 0z" fill="${u}" stroke="none"/>${spots}${grill}<circle cx="${x - w * .55}" cy="${y - 1.5}" r="1.500" fill="#3a2342" stroke="none"/></svg>`;
}
