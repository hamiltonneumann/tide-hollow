// Little treasures (hamilton 2026-12-24): things lying about the areas, to pick up and sell for some spare coin. Plain
// data and arithmetic, shared by the areas (area/finds.ts), the shops, the ready-made worlds and the world maker.
// They live in a pouch of their own (P.finds), not in your pockets. Each is 't:<id>' wherever an item has a name.
import { TONE, soft } from './softart';
export type FindTheme = 'sea' | 'wild' | 'samurai' | 'castle' | 'cowboy' | 'pirate';
export const FIND_THEMES: [FindTheme, string][] = [['wild', 'Woods and fields'], ['sea', 'Seaside'], ['samurai', 'Samurai'], ['castle', 'Castle'], ['cowboy', 'Cowboy'], ['pirate', 'Pirate']];
/** Where in a world: sand beside water, under trees, open grass, bare ground (rock, desert, earth, snow), or a road or town square. */
export type Place = 'beach' | 'trees' | 'grass' | 'bare' | 'road';
export const PLACES: Place[] = ['beach', 'trees', 'grass', 'bare', 'road'];
export interface Find {
  k: string; n: string;
  /** What a merchant pays for one, unless they've been given a price of their own. */
  p: number;
  /** How often it turns up, next to the others it's mixed with. */
  w: number;
  /** The worlds it belongs to. */
  t: FindTheme[];
  /** The kinds of ground it lies on: seashells on beaches, acorns under trees. */
  on: Place[];
  /** Its main colour. */
  c: string;
  /** The soft colours its picture is drawn in (core/softart.ts). */
  tone: keyof typeof TONE;
  /** Its picture for the menus, in a 32 by 32 box. The thing itself, as it lies in the world, is in area/findmodels.ts. */
  art: string;
}
export const FINDS: Find[] = [
  { k: 'shell', n: 'Seashell', p: 3, w: 10, t: ['sea', 'pirate'], on: ['beach'], c: '#ff9fb2', tone: 'pink', art: '<path d="M12.500 25 6 19.500C1.500 11 7 4 16 4s14.500 7 10 15.500L19.500 25z"/><path d="M16 9.500V19M10.500 11.500l2.500 8M21.500 11.500 19 19.500" stroke="#fff"/><rect x="10" y="23.500" width="12" height="5" rx="2.500"/>' },
  { k: 'seastar', n: 'Sea star', p: 4, w: 8, t: ['sea', 'pirate'], on: ['beach'], c: '#ff8a3c', tone: 'orange', art: '<path d="M16 3.500c1.500 0 3.300 7 4.300 7.800s8.200.2 8.700 1.700-5.500 5-6 6.500 2.500 8 1.200 9S17.500 25 16 25s-7 4.400-8.200 3.500S9.500 21 9 19.500 2.500 14.500 3 13s7.700-.9 8.700-1.700S14.500 3.500 16 3.500z"/><path d="M16 12v.1M12 16v.1M20 16v.1M16 20.500v.1" stroke="#fff" stroke-width="3"/>' },
  { k: 'float', n: 'Fishing float', p: 5, w: 6, t: ['sea'], on: ['beach'], c: '#e8505b', tone: 'coral', art: '<path d="M16 3v5M16 24v5" stroke-width="2.800"/><circle cx="16" cy="16" r="10" fill="#fff"/><path d="M6 16a10 10 0 0 1 20 0z"/>' },
  { k: 'bottle', n: 'Message in a bottle', p: 12, w: 3, t: ['sea', 'pirate'], on: ['beach'], c: '#7fe0c8', tone: 'mint', art: '<path d="M13 6h6v4c4 1.500 6 4 6 8v7a3.500 3.500 0 0 1-3.500 3.500h-11A3.500 3.500 0 0 1 7 25v-7c0-4 2-6.500 6-8z"/><rect x="11.500" y="2.500" width="9" height="4.500" rx="1.800"/><rect x="11" y="17" width="10" height="7" rx="1.800" fill="#fff" stroke="none"/>' },
  { k: 'pearl', n: 'Pearl', p: 35, w: .7, t: ['sea', 'pirate'], on: ['beach'], c: '#fff5ff', tone: 'purple', art: '<path d="M7.500 15C2.500 9 7 3 16 3s13.500 6 8.500 12z"/><path d="M12 7l1 4M20 7l-1 4" stroke="#fff"/><path d="M3.500 17.500h25c0 7-5.500 11-12.500 11s-12.500-4-12.500-11z"/><circle cx="16" cy="16.500" r="5" fill="#fff"/>' },
  { k: 'feather', n: 'Bright feather', p: 3, w: 10, t: ['wild', 'samurai', 'cowboy'], on: ['trees', 'grass', 'bare'], c: '#4db8ff', tone: 'sky', art: '<path d="M7 24.500C4.500 13 12 4 27.500 4c.2 4-.4 7.500-1.700 10.500l-4.300.5 2.500 3c-1.300 2-3 3.600-5 4.700l-3.500-.7 1 2.300c-2.800.7-6 .8-9.500.2z"/><path d="M4 28.500 14 18" stroke-width="2.800"/><path d="M14 18l7-7.500" stroke="#fff" stroke-width="2.400"/>' },
  { k: 'acorn', n: 'Golden acorn', p: 4, w: 9, t: ['wild', 'castle'], on: ['trees'], c: '#ffc93c', tone: 'amber', art: '<path d="M7 14h18c0 8-4 12-9 14.500C11 26 7 22 7 14z"/><path d="M16 6V3" stroke="#a5713f" stroke-width="3"/><path d="M4.500 13C5 8 10 5.500 16 5.500S27 8 27.500 13a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 13z" fill="#e0ad78" stroke="#a5713f"/>' },
  { k: 'clover', n: 'Four-leaf clover', p: 10, w: 3, t: ['wild'], on: ['grass'], c: '#5fd35a', tone: 'green', art: '<path d="M16 16c1.500 5.500.5 9.500-3 13" fill="none" stroke-width="2.800"/><path d="M16 15.500C12.500 12 9.500 9.500 11.500 5.800c1.300-2.200 3.600-1.800 4.500.2.900-2 3.200-2.400 4.500-.2 2 3.700-1 6.200-4.500 9.700z" transform="rotate(45 16 15.500)"/><path d="M16 15.500C12.500 12 9.500 9.500 11.500 5.800c1.300-2.200 3.600-1.800 4.500.2.900-2 3.200-2.400 4.500-.2 2 3.700-1 6.200-4.500 9.700z" transform="rotate(135 16 15.500)"/><path d="M16 15.500C12.500 12 9.500 9.500 11.500 5.800c1.300-2.200 3.600-1.800 4.500.2.900-2 3.200-2.400 4.500-.2 2 3.700-1 6.200-4.500 9.700z" transform="rotate(225 16 15.500)"/><path d="M16 15.500C12.500 12 9.500 9.500 11.500 5.800c1.300-2.200 3.600-1.800 4.500.2.900-2 3.200-2.400 4.500-.2 2 3.700-1 6.200-4.500 9.700z" transform="rotate(315 16 15.500)"/>' },
  { k: 'crystal', n: 'Crystal', p: 15, w: 2, t: ['wild', 'castle', 'cowboy'], on: ['bare'], c: '#b58bff', tone: 'blue', art: '<path d="M11 28 4.500 25 6 15.500l5-2.500z"/><path d="m21 28 6.500-3-1-7-5.500-3z"/><path d="M11.500 28.500 10 11l6-8 6 8-1.500 17.500z"/><path d="M16 9v13" stroke="#fff"/>' },
  { k: 'fan', n: 'Paper fan', p: 5, w: 8, t: ['samurai'], on: ['road', 'grass'], c: '#ff5d6c', tone: 'pink', art: '<path d="M16 26 3.500 13.500C10 4.500 22 4.500 28.500 13.500z"/><path d="M16 21l-5-9.500M16 21V9.500M16 21l5-9.500" stroke="#fff"/><path d="M16 26v2.500" stroke-width="4"/>' },
  { k: 'teacup', n: 'Painted teacup', p: 8, w: 5, t: ['samurai'], on: ['road', 'grass'], c: '#4d9bff', tone: 'sky', art: '<path d="M5.500 9h21l-2 14.500a4 4 0 0 1-4 3.500h-9a4 4 0 0 1-4-3.500z" fill="#fff"/><ellipse cx="16" cy="9" rx="10.500" ry="3.800" fill="#a6e08f" stroke="#55a344"/><path d="M9.500 18.500c2.500-2.500 4 2 6.500 0s4 2 6.500 0" fill="none"/>' },
  { k: 'jade', n: 'Jade charm', p: 30, w: .8, t: ['samurai'], on: ['trees', 'bare'], c: '#3fc98a', tone: 'mint', art: '<path d="M16 2.500v7" stroke="#d9604f" stroke-width="2.800"/><circle cx="16" cy="18.500" r="10"/><circle cx="16" cy="18.500" r="3.700" fill="#fff"/>' },
  { k: 'seal', n: 'Royal wax seal', p: 5, w: 8, t: ['castle'], on: ['road', 'grass'], c: '#d8374a', tone: 'coral', art: '<path d="M10.500 18 6.500 28.500l5-1 3 2L16 22l1.500 7.500 3-2 5 1L21.500 18z" fill="#ffd977" stroke="#d39a2a"/><path d="M16 2.500l3.300 2 3.800.2 1.500 3.500 2.600 2.800-1.200 3.600.2 3.800-3.500 1.500L19.800 22 16 21.500 12.200 22 9.300 19.900l-3.500-1.500.2-3.800L4.800 11l2.600-2.800 1.500-3.500 3.800-.2z"/><path d="M11.500 15.500V9.500l2.500 2 2-3 2 3 2.500-2v6z" fill="#fff" stroke="none"/>' },
  { k: 'goblet', n: 'Silver goblet', p: 14, w: 3, t: ['castle'], on: ['road', 'grass'], c: '#c3d2e6', tone: 'steel', art: '<path d="M16 17v8" stroke-width="4.500"/><path d="M7 4h18c.5 9-3.500 14-9 14S6.500 13 7 4z"/><rect x="9" y="24.500" width="14" height="4.500" rx="2"/><path d="M11.500 8c0 2.500.7 4.300 2 5.500" fill="none" stroke="#fff"/>' },
  { k: 'ruby', n: 'Lost ruby', p: 35, w: .7, t: ['castle'], on: ['bare'], c: '#ff3d5c', tone: 'coral', art: '<path d="M9 5h14l6 8-13 15.500L3 13z"/><path d="M4 13h24M11.500 13 16 26l4.500-13L16 5.500z" fill="none"  stroke="#fff"/><path d="M9 5h14l6 8-13 15.500L3 13z" fill="none"/>' },
  { k: 'arrowhead', n: 'Stone arrowhead', p: 4, w: 9, t: ['cowboy'], on: ['grass', 'bare'], c: '#a8b3c4', tone: 'stone', art: '<path d="M16 2.500c4 5 7 10.500 8.500 16l-4 2.500 3.500 6-5-1-3 3-3-3-5 1 3.500-6-4-2.500C9 13 12 7.500 16 2.500z"/><path d="M16 9v4M13 16.500l3 2.500 3-2.500" fill="none" stroke="#fff"/>' },
  { k: 'horseshoe', n: 'Lucky horseshoe', p: 7, w: 6, t: ['cowboy'], on: ['road', 'grass'], c: '#8fa3bd', tone: 'blue', art: '<path d="M7.500 28C1 17 4 4 16 4s15 13 8.500 24l-6-2.500c4-6.500 3-13.500-2.500-13.500s-6.500 7-2.500 13.500z"/><path d="M8 13.500v.1M8 19.500v.1M24 13.500v.1M24 19.500v.1M12.300 8.500v.1M19.700 8.500v.1" stroke="#fff" stroke-width="2.800"/>' },
  { k: 'nugget', n: 'Gold nugget', p: 32, w: .8, t: ['cowboy'], on: ['bare'], c: '#ffc93c', tone: 'amber', art: '<path d="M4 20.500 7.500 11l8-5.500 8 3L28.500 17l-2 8.500-9.500 3-10-2z"/><path d="M10.500 14.500l5-3.500M15.500 11l5.500 2.500M20 20l3-1.500" fill="none" stroke="#fff"/>' },
  { k: 'coin', n: 'Old coin', p: 8, w: 6, t: ['pirate', 'castle', 'samurai', 'wild'], on: ['road', 'beach', 'bare'], c: '#e0a83a', tone: 'orange', art: '<circle cx="16" cy="16" r="12.500"/><rect x="12" y="12" width="8" height="8" rx="1.800" fill="#fff"/><path d="M16 6.800v.1M16 25.100v.1M6.800 16v.1M25.100 16v.1" stroke="#fff" stroke-width="2.800"/>' },
  { k: 'spyglass', n: 'Little spyglass', p: 16, w: 2, t: ['pirate'], on: ['beach', 'bare'], c: '#c98d3a', tone: 'brown', art: '<g transform="translate(16 16) rotate(45) scale(.86) translate(-16 -15)"><rect x="12.500" y="14" width="7" height="19" rx="2"/><rect x="10.500" y="3" width="11" height="13" rx="2"/><rect x="9" y="-3" width="14" height="6.500" rx="2" fill="#ffd977" stroke="#d39a2a"/><path d="M14 9.500h4M15 22h2" stroke="#fff" stroke-width="2.600"/></g>' },
  // from a meteor shower (world/visits.ts): w is 0, so it only ever falls from the sky
  { k: 'star', n: 'Fallen star', p: 15, w: 0, t: [], on: [], c: '#ffe27a', tone: 'amber', art: '<path d="M16 3l3.900 8.200 9 1.200-6.600 6.200 1.700 8.900-8-4.400-8 4.400 1.700-8.900-6.600-6.200 9-1.200z"/><path d="M16 10v6M12.500 19.500h.1M19.500 19.500h.1" stroke="#fff" stroke-width="2.600"/>' },
  // runes (core/runes.ts): w is 0, so they're never picked with the others. area/finds.ts turns one up now and then
  { k: 'runefire', n: 'Fire rune', p: 120, w: 0, t: [], on: [], c: '#ff7a2f', tone: 'orange', art: '<path d="M9 4.500 16 2.500l7 2 4 8-1.500 11.500-6 5H12L6 24.500 4.500 13z"/><path d="M16 8c.5 3.500 5 5.500 5 10a5 5 0 0 1-10 .500c0-2 1-3 2-4 .3 1.300 1 2 1.700 2C14.500 13.500 14.500 10.500 16 8z" fill="#fff" stroke="none"/>' },
  { k: 'runeice', n: 'Ice rune', p: 120, w: 0, t: [], on: [], c: '#7fdcff', tone: 'sky', art: '<path d="M9 4.500 16 2.500l7 2 4 8-1.500 11.500-6 5H12L6 24.500 4.500 13z"/><path d="M16 8.500v15M9.500 12.200l13 7.600M22.500 12.200l-13 7.600" stroke="#fff" stroke-width="2.600"/>' },
  { k: 'runewind', n: 'Wind rune', p: 120, w: 0, t: [], on: [], c: '#9ff0c8', tone: 'mint', art: '<path d="M9 4.500 16 2.500l7 2 4 8-1.500 11.500-6 5H12L6 24.500 4.500 13z"/><path d="M9 14h9a2.800 2.800 0 1 0-2.600-3.800M9 18.500h12a2.800 2.800 0 1 1-2.600 3.800" fill="none" stroke="#fff" stroke-width="2.600"/>' },
  { k: 'runeearth', n: 'Earth rune', p: 120, w: 0, t: [], on: [], c: '#e0a24a', tone: 'amber', art: '<path d="M9 4.500 16 2.500l7 2 4 8-1.500 11.500-6 5H12L6 24.500 4.500 13z"/><path d="M8.500 21.500 14 12l3 4.500 1.800-2.500 4.700 7.500z" fill="#fff" stroke="none"/>' },
];
export const FIND_BY: Record<string, Find> = Object.fromEntries(FINDS.map(f => [f.k, f]));
export const FIND_WARES: string[] = FINDS.map(f => 't:' + f.k);
/** The treasure an item code stands for, if it is one. */
export const findOf = (ware: string): Find | undefined => ware.startsWith('t:') ? FIND_BY[ware.slice(2)] : undefined;
export const findName = (ware: string): string => findOf(ware)?.n || ware;
export const findPrice = (ware: string): number => findOf(ware)?.p || 0;
export const findIcon = (ware: string): string => { const f = findOf(ware); return f ? soft(TONE[f.tone], f.art) : ''; };
/** The most of one kind you can carry. */
export const POUCH = 99;
/** The treasures in a pouch, by item code. */
export const findsOf = (pouch: Record<string, number> | undefined): string[] => Object.keys(pouch || {}).filter(k => findOf(k));
/** Keeps only real treasures and sensible counts from a saved pouch. */
export function tidyFinds(v: unknown): Record<string, number> {
  const out: Record<string, number> = {}; if (v && typeof v === 'object') for (const [k, n] of Object.entries(v as Record<string, unknown>)) { const c = Math.min(POUCH, Math.floor(Number(n)) || 0); if (findOf(k) && c > 0) out[k] = c; } return out;
}

/* ---------- where they lie ---------- */
/** A place where treasures turn up: some of them, spread about a circle, coming back a while after they're taken. */
export interface FindSpot { i: string; x: number; z: number; rad: number; /** how many lie here at once */ n: number; /** '' for anything at all, a theme, or 't:<id>' for just that one */ k: string; /** minutes until another turns up */ back: number }
export const MAX_AT = 12;
export const isFindKind = (k: string): boolean => !k || !!findOf(k) || FIND_THEMES.some(([t]) => t === k);
/** What could turn up at a spot. */
export const mixOf = (k: string): Find[] => { const one = findOf(k); return one ? [one] : k ? FINDS.filter(f => f.t.includes(k as FindTheme)) : FINDS; };
/** The same numbers every time for the same words, from 0 up to 1, so a treasure is where it was when you come back. */
export function dice(s: string): () => number {
  let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
/** What could turn up at a spot, on this kind of ground. A beach always has the sea's things; where a theme has nothing of its own for a place, the woods' and fields' are there instead. */
export function mixAt(k: string, on: Place): Find[] {
  if (findOf(k)) return mixOf(k); const here = (q: string) => mixOf(q).filter(f => f.on.includes(on)), own = here(k), out = on === 'beach' ? [...new Set([...own, ...here('sea')])] : own; return out.length ? out : here('wild');
}
/** One of them, u from 0 up to 1. Without a place, anything the spot can hold. */
export function pickFind(k: string, u: number, on?: Place): Find { const all = on ? mixAt(k, on) : mixOf(k); let r = u * all.reduce((s, f) => s + f.w, 0); for (const f of all) if ((r -= f.w) < 0) return f; return all[0]; }
/** What one treasure at a spot is worth, on the whole. */
export const worth = (k: string): number => { const all = mixOf(k); return all.reduce((s, f) => s + f.w * f.p, 0) / all.reduce((s, f) => s + f.w, 0); };
/** Forgets the ones that have long since come back. */
export function tidyPicked(v: unknown, now = Date.now()): Record<string, number> {
  const out: Record<string, number> = {}; if (v && typeof v === 'object') for (const [k, t] of Object.entries(v as Record<string, unknown>).slice(-1500)) if (typeof t === 'number' && t > now && t < now + 25 * 3600e3) out[k] = t; return out;
}
