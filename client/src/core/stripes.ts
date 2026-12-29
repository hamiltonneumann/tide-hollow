// Color stripes: the sets of three outfit colors you unlock (hamilton 2026-12-28: "more color stripe unlocks, and sometimes purchasable at
// stores"). Some come with a level, one from each world boss, and some only turn up in a store now and then. The bank gives more
// (CLOTHS in bankrewards.ts). They're yours on every island. Plain data and rules, shared with the tests: a new one only needs a line here.
import { CLOTHS, REWARDS, unlockedIds } from './bankrewards';
import { DEEDS, MEDALS } from './deeds';
import { stockDay, type Stock } from './trade';
import { BOSSES } from './unlocks';

/** Top, bottoms and shoes, and how it's unlocked: a level (as shown on screen), a world boss, or a price in stores. */
export interface Stripe { n: string; c: [string, string, string]; lv?: number; boss?: string; p?: number }
export const STRIPES: Record<string, Stripe> = {
  meadow: { n: 'Meadow', c: ['#7cc96b', '#f7e6b0', '#8a5a34'], lv: 2 }, lemonade: { n: 'Lemonade', c: ['#ffe14d', '#ff8fb8', '#fffaf0'], lv: 4 },
  grape: { n: 'Grape soda', c: ['#8f6bff', '#3a3a4a', '#ffffff'], lv: 7 }, campfire: { n: 'Campfire', c: ['#ff9f43', '#2b4a6b', '#ffd93d'], lv: 12 },
  frost: { n: 'First frost', c: ['#d8f1ff', '#5b8fc9', '#26406b'], lv: 17 }, peacock: { n: 'Peacock', c: ['#0f8a8f', '#3b2f8f', '#c6e84a'], lv: 22 },
  midnight: { n: 'Midnight gold', c: ['#1d2140', '#2f3566', '#ffc93c'], lv: 27 },
  shogun: { n: 'Shogun', c: ['#b3202e', '#23202b', '#e8b84a'], boss: 'takeda' }, blackflag: { n: 'Black flag', c: ['#24222c', '#f4efe2', '#b8323a'], boss: 'blackfin' },
  checkmate: { n: 'Black King', c: ['#3b3947', '#7d2fa3', '#d5d9e2'], boss: 'king' }, desperado: { n: 'Desperado', c: ['#c96a32', '#4a2c20', '#2fb5a6'], boss: 'diablo' },
  brine: { n: 'Old brine', c: ['#4f8f86', '#d9cda8', '#5a3b2a'], boss: 'saltbeard' }, silk: { n: 'Spider silk', c: ['#efe9f7', '#4b2a5e', '#e0457b'], boss: 'silkmaw' },
  hollow: { n: 'The Hollow', c: ['#22303a', '#59f0c2', '#7a5cff'], boss: 'hollow' }, festival: { n: 'Festival lantern', c: ['#e5392f', '#ffc93c', '#ff7a3c'], boss: 'lantern' },
  inkblot: { n: 'Inkbeard', c: ['#1f9e9b', '#3a2342', '#ffb6a0'], boss: 'inkbeard' }, knotwood: { n: 'Knotroot', c: ['#6d4629', '#6cc84f', '#e8433f'], boss: 'knotroot' },
  clockwork: { n: 'Mark Two', c: ['#7f8da6', '#ffb03a', '#ff5b4a'], boss: 'marktwo' },
  mint: { n: 'Mint chip', c: ['#a9ecd0', '#5a3a2c', '#fffaf0'], p: 40 }, melon: { n: 'Watermelon', c: ['#ff5f73', '#2f9e55', '#1f3b2b'], p: 40 },
  honey: { n: 'Honeybee', c: ['#ffc52e', '#2c2630', '#fff3c4'], p: 50 }, denim: { n: 'Blue jeans', c: ['#f3efe6', '#3f6fb0', '#b5723f'], p: 50 },
  lavender: { n: 'Lavender', c: ['#c4a8f0', '#6f8f5e', '#f6efff'], p: 60 }, toffee: { n: 'Toffee apple', c: ['#c42f3a', '#d99a52', '#6b9e3f'], p: 60 },
  bubblegum: { n: 'Bubblegum', c: ['#ff7ec2', '#58c8f2', '#fff06b'], p: 80 }, matcha: { n: 'Matcha', c: ['#9db86a', '#efe6cf', '#4d5b34'], p: 80 },
  popstar: { n: 'Pop star', c: ['#ff3fa0', '#2a1f4a', '#4fe3ff'], p: 110 }, tropics: { n: 'Tropics', c: ['#ff7a3d', '#12b5a5', '#ffe066'], p: 110 },
  rosegold: { n: 'Rose gold', c: ['#e9a99a', '#7a3f4c', '#ffe3cf'], p: 160 }, royal: { n: 'Royal blue', c: ['#2743c9', '#f6f2ff', '#f0b52e'], p: 160 },
};
/** Any set you can unlock, from here or from the bank. */
export const stripeOf = (id: string): Pick<Stripe, 'n' | 'c'> | undefined => (Object.hasOwn(STRIPES, id) ? STRIPES[id] : Object.hasOwn(CLOTHS, id) ? CLOTHS[id] : undefined);
export const STORE_STRIPES = Object.keys(STRIPES).filter(k => STRIPES[k].p);
export const bossStripe = (boss: string): string | undefined => Object.keys(STRIPES).find(k => STRIPES[k].boss === boss);
/** The ones that come with going from one level to another. */
export const levelStripes = (from: number, to: number): string[] => Object.keys(STRIPES).filter(k => (STRIPES[k].lv || 0) > from && STRIPES[k].lv! <= to);

/* ---------- which are yours ---------- */
/** lv: the best level you've had. beat: world bosses beaten on any island. got: bought, or won from a boss. won: tiers pressed at the bank. */
export interface Mine { lv: number; beat: readonly string[]; got: readonly string[]; won: readonly string[] }
export const hasStripe = (id: string, m: Mine): boolean => { const s = STRIPES[id]; return m.got.includes(id) || (!!s?.lv && m.lv >= s.lv) || (!!s?.boss && m.beat.includes(s.boss)) || unlockedIds(m.won, 'cloth').includes(id); };
/** Every set, those from the bank last. */
export const ALL_STRIPES = [...Object.keys(STRIPES), ...Object.values(REWARDS).flat().flatMap(r => r.kind === 'cloth' ? [r.id] : [])];
/** How to get one, in a few words. */
export function stripeHow(id: string): string {
  const s = STRIPES[id]; if (s?.lv) return `Reach level ${s.lv}`; if (s?.boss) return `Beat ${BOSSES.find(b => b.k === s.boss)!.n}`; if (s) return 'Sometimes for sale in stores';
  for (const [k, l] of Object.entries(REWARDS)) { const t = l.findIndex(r => r.kind === 'cloth' && r.id === id), d = DEEDS.find(q => q.k === k); if (t >= 0 && d) return `From the bank: ${d.n.toLowerCase()}, ${MEDALS[t].toLowerCase()} tier`; }
  return '';
}
/** Reads whatever was saved. */
export const tidyStripes = (v: unknown): string[] => Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string' && Object.hasOwn(STRIPES, k)))] : [];

/* ---------- in stores ---------- */
/** How they're written among the things for sale. */
export const stripeKey = (id: string): string => 'd:' + id;
export const stripeId = (k: string): string => k.startsWith('d:') && Object.hasOwn(STRIPES, k.slice(2)) ? k.slice(2) : '';
/** On how many days out of a hundred a store has one. */
export const STRIPE_DAYS = 35;
const roll = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h ^ h >>> 16) >>> 0; };
/** The set this store has today, if any: one you don't have yet, or the one you bought here today. The same all day, however often you look. */
export function stripeToday(store: string, t: Date, has: (id: string) => boolean, stock?: Stock | null): string {
  const day = stockDay(t), got = stock?.d === day ? Object.keys(stock.got?.[store] || {}).map(stripeId).find(Boolean) : ''; if (got) return got;
  const h = roll(store + '/' + day); if (h % 100 >= STRIPE_DAYS) return ''; const from = Math.floor(h / 100) % STORE_STRIPES.length;
  return [...STORE_STRIPES.slice(from), ...STORE_STRIPES.slice(0, from)].find(id => !has(id)) || '';
}
