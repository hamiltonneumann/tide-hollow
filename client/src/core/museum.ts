// The museum (hamilton 2027-01-02): donate fish and treasure, and watch the rooms fill up. Plain data and rules, shared with the
// room server and the tests. The building is world/museum.ts, its rooms world/museumroom.ts, and the desk ui/museum.ts.
// The whole island fills it together: one of each kind, kept as civic.museum under the item's code ('f:salmon', 't:shell').
// Every fish and treasure there is has a place here by itself, so a new one needs nothing but its line in core/fish.ts or core/finds.ts.
import { FISH, fishOf } from './fish';
import { FINDS, findOf, findPrice } from './finds';
import { XP_FISH, xpFind } from './xp';

/** Who gave it. */
export interface Gift { by: string; n: string }
export type Gifts = Record<string, Gift>;
export interface Wing { k: string; n: string; /** its walls, its carpet, and the trim */ c: [string, string, string]; items: string[] }
/** Treasures that grew or were washed up; the others were made by somebody. */
const WILD = ['shell', 'seastar', 'pearl', 'feather', 'acorn', 'clover', 'crystal', 'nugget', 'ruby', 'star'];
/** From left to right as you come in. The entrance hall is in the middle. */
export const WINGS: Wing[] = [
  { k: 'relics', n: 'Lost and found', c: ['#d98a7a', '#a8434a', '#ffc93c'], items: FINDS.filter(f => !WILD.includes(f.k)).map(f => 't:' + f.k) },
  { k: 'nature', n: 'Wonders of nature', c: ['#9ccf8a', '#4f9a5a', '#fff2c9'], items: FINDS.filter(f => WILD.includes(f.k)).map(f => 't:' + f.k) },
  { k: 'rivers', n: 'Lakes and rivers', c: ['#8fd8cd', '#2f8f86', '#fff6e2'], items: FISH.filter(f => f.w !== 'sea').map(f => 'f:' + f.k) },
  { k: 'ocean', n: 'The big blue sea', c: ['#8db4ea', '#3a5fa8', '#ffe1a0'], items: FISH.filter(f => f.w === 'sea').map(f => 'f:' + f.k) },
];
export const EXHIBITS: string[] = WINGS.flatMap(w => w.items);
/** What everyone on the island gets when a room is full, and when the last one is. */
export const ROOM_COINS = 150, ALL_COINS = 500;
const IN = new Set(EXHIBITS);
export const isExhibit = (k: unknown): k is string => typeof k === 'string' && IN.has(k);
export const has = (g: Gifts | undefined, k: string): boolean => !!g && Object.hasOwn(g, k);
export const wingOf = (k: string): Wing => WINGS.find(w => w.items.includes(k))!;
export const countIn = (g: Gifts | undefined, items: string[] = EXHIBITS): number => items.filter(k => has(g, k)).length;
/** XP for giving something: the same again as for finding it. */
export const xpGift = (k: string): number => { const f = fishOf(k); return f ? XP_FISH[f.f.rar] : findOf(k) ? xpFind(findPrice(k)) : 0; };

const nameOf = (v: unknown): string => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 20) || 'Someone';
/** Keeps only real exhibits from a saved museum. */
export function tidyMuseum(v: unknown): Gifts {
  const out: Gifts = {}; if (v && typeof v === 'object') for (const k of EXHIBITS) if (Object.hasOwn(v, k)) { const g = (v as Record<string, any>)[k]; out[k] = { by: String(g?.by ?? '').slice(0, 24), n: nameOf(g?.n) }; } return out;
}
/** What everyone on the island hears. coins: for all of them, when this was the last one of its room. */
export interface MuseumNews { t: 'museum'; k: string; by: string; n: string; full?: string; coins?: number }
/** Somebody gives something. Changes the collection, or gives null if there's one already or it doesn't belong in a museum. */
export function donate(g: Gifts, k: unknown, who: { pid: string; name: string }): MuseumNews | null {
  if (!isExhibit(k) || has(g, k)) return null; const n = nameOf(who.name), w = wingOf(k); g[k] = { by: who.pid, n };
  const full = countIn(g, w.items) === w.items.length, all = full && countIn(g) === EXHIBITS.length;
  return { t: 'museum', k, by: who.pid, n, ...(full ? { full: w.k, coins: ROOM_COINS + (all ? ALL_COINS : 0) } : {}) };
}
