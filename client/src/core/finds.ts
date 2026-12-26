// Little treasures (hamilton 2026-12-24): things lying about the areas, to pick up and sell for some spare coin. Plain
// data and arithmetic, shared by the areas (area/finds.ts), the shops, the ready-made worlds and the world maker.
// They live in a pouch of their own (P.finds), not in your pockets. Each is 't:<id>' wherever an item has a name.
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
  /** Its picture for the menus, in a 32 by 32 box. The thing itself, as it lies in the world, is in area/findmodels.ts. */
  art: string;
}
export const FINDS: Find[] = [
  { k: 'shell', n: 'Seashell', p: 3, w: 10, t: ['sea', 'pirate'], on: ['beach'], c: '#ff9fb2', art: '<path d="M16 27C8 23 3 17 5 10c3-6 19-6 22 0 2 7-3 13-11 17z" fill="#ff9fb2"/><path d="M16 26V7M15 25 9 8M17 25l6-17" fill="none" stroke="#fff0f3" stroke-width="1.8"/><path d="M12 27h8" stroke-width="3.4"/>' },
  { k: 'seastar', n: 'Sea star', p: 4, w: 8, t: ['sea', 'pirate'], on: ['beach'], c: '#ff8a3c', art: '<path d="M16 3l4 8.500 9 1-6.500 6.500 2 9.500-8.500-5-8.500 5 2-9.500L3 12.500l9-1z" fill="#ff8a3c"/><path d="M16 11v.1M12 16v.1M20 16v.1M16 20v.1" stroke="#ffe0bd" stroke-width="2.8"/>' },
  { k: 'float', n: 'Fishing float', p: 5, w: 6, t: ['sea'], on: ['beach'], c: '#e8505b', art: '<path d="M16 2v5M16 25v5" fill="none"/><circle cx="16" cy="16" r="9.500" fill="#fffaf0"/><path d="M6.500 16a9.500 9.500 0 0 1 19 0z" fill="#e8505b"/>' },
  { k: 'bottle', n: 'Message in a bottle', p: 12, w: 3, t: ['sea', 'pirate'], on: ['beach'], c: '#7fe0c8', art: '<path d="M13 4h6v6c5 2 6 5 6 9v6c0 2-1 3-3 3H10c-2 0-3-1-3-3v-6c0-4 1-7 6-9z" fill="#9fe8d6"/><path d="M12.500 2h7v4h-7z" fill="#b9814f"/><path d="M11 17h10v7H11z" fill="#fff3cf"/><path d="M13 20.500h6" stroke-width="1.6"/>' },
  { k: 'pearl', n: 'Pearl', p: 35, w: .7, t: ['sea', 'pirate'], on: ['beach'], c: '#fff5ff', art: '<path d="M4 19c0 6 6 9 12 9s12-3 12-9z" fill="#a78bd0"/><path d="M4 18C4 9 9 5 16 5s12 4 12 13z" fill="#c9b3ea"/><path d="M7 18h18" stroke-width="3"/><circle cx="16" cy="17" r="5" fill="#fffaff"/><path d="M14.500 15.500v.1" stroke="#fff" stroke-width="2.6"/>' },
  { k: 'feather', n: 'Bright feather', p: 3, w: 10, t: ['wild', 'samurai', 'cowboy'], on: ['trees', 'grass', 'bare'], c: '#4db8ff', art: '<path d="M6 27C5 14 12 5 27 4c1 12-6 21-18 20z" fill="#4db8ff"/><path d="M4 29 21 11" fill="none"/><path d="M14 18l1-7M17 15h7" fill="none" stroke="#d3efff" stroke-width="1.8"/>' },
  { k: 'acorn', n: 'Golden acorn', p: 4, w: 9, t: ['wild', 'castle'], on: ['trees'], c: '#ffc93c', art: '<path d="M7 14h18c0 8-4 12-9 15-5-3-9-7-9-15z" fill="#ffc93c"/><path d="M4.500 14C5 8 10 6 16 6s11 2 11.500 8z" fill="#9a6238"/><path d="M16 6c0-2 1-3 2-4" fill="none"/>' },
  { k: 'clover', n: 'Four-leaf clover', p: 10, w: 3, t: ['wild'], on: ['grass'], c: '#5fd35a', art: '<path d="M16 16c1 6 0 9-3 13" fill="none"/><path d="M16 15C9 15 6 11 8 7s7-2 8 3c1-5 6-7 8-3s-1 8-8 8z" fill="#5fd35a"/><path d="M16 15c-7 0-10 3-8 7s7 2 8-3c1 5 6 7 8 3s-1-7-8-7z" fill="#49b84a"/>' },
  { k: 'crystal', n: 'Crystal', p: 15, w: 2, t: ['wild', 'castle', 'cowboy'], on: ['bare'], c: '#b58bff', art: '<path d="M11 28 5 21l3-9 5 3z" fill="#8f6bff"/><path d="M12 28 11 11l5-8 5 8-1 17z" fill="#b58bff"/><path d="M20 28l1-12 6 4-2 8z" fill="#d6bfff"/><path d="M16 5v20" fill="none" stroke="#efe6ff" stroke-width="1.8"/>' },
  { k: 'fan', n: 'Paper fan', p: 5, w: 8, t: ['samurai'], on: ['road', 'grass'], c: '#ff5d6c', art: '<path d="M16 27 3 13C10 4 22 4 29 13z" fill="#ff5d6c"/><path d="M16 27 9 9M16 27V7M16 27l7-18" fill="none" stroke="#fff0f0" stroke-width="1.8"/><path d="M16 27v2" stroke-width="3.4"/>' },
  { k: 'teacup', n: 'Painted teacup', p: 8, w: 5, t: ['samurai'], on: ['road', 'grass'], c: '#4d9bff', art: '<path d="M6 10h20l-2 13c-1 4-15 4-16 0z" fill="#fffaf0"/><ellipse cx="16" cy="10" rx="10" ry="3.200" fill="#a8d672"/><path d="M8 17c3-3 5 3 8 0s5 3 8 0" fill="none" stroke="#4d9bff"/>' },
  { k: 'jade', n: 'Jade charm', p: 30, w: .8, t: ['samurai'], on: ['trees', 'bare'], c: '#3fc98a', art: '<path d="M16 2v6" fill="none" stroke="#e8505b"/><circle cx="16" cy="18" r="10" fill="#3fc98a"/><circle cx="16" cy="18" r="3.400" fill="#fffaf0"/><path d="M10 14c1-2 3-3 5-3" fill="none" stroke="#c4f5dc"/>' },
  { k: 'seal', n: 'Royal wax seal', p: 5, w: 8, t: ['castle'], on: ['road', 'grass'], c: '#d8374a', art: '<path d="M10 20 6 30l5-1 4 1M22 20l4 10-5-1-4 1" fill="#ffc93c"/><path d="M16 3l4 2 5 1 1 5 2 4-3 4-1 4-5 0-3 2-4-2-5-1-1-5-2-3 3-4 1-5 5 0z" fill="#d8374a"/><path d="M11 16v-5l3 2 2-3 2 3 3-2v5z" fill="#ff8f9b" stroke-width="1.6"/>' },
  { k: 'goblet', n: 'Silver goblet', p: 14, w: 3, t: ['castle'], on: ['road', 'grass'], c: '#c3d2e6', art: '<path d="M7 4h18c0 9-3 13-7 14v6h5v4H9v-4h5v-6C10 17 7 13 7 4z" fill="#c3d2e6"/><path d="M12 8c0 3 1 5 2 6" fill="none" stroke="#fff"/><circle cx="19" cy="9" r="1.900" fill="#e8505b" stroke-width="1.400"/>' },
  { k: 'ruby', n: 'Lost ruby', p: 35, w: .7, t: ['castle'], on: ['bare'], c: '#ff3d5c', art: '<path d="M9 6h14l6 7-13 15L3 13z" fill="#ff3d5c"/><path d="M3 13h26M9 6l3 7 4 15 4-15 3-7" fill="none" stroke-width="1.700"/><path d="M8 11l2-3" stroke="#ffd0d8"/>' },
  { k: 'arrowhead', n: 'Stone arrowhead', p: 4, w: 9, t: ['cowboy'], on: ['grass', 'bare'], c: '#a8b3c4', art: '<path d="M16 3l8 16-5 1 1 8h-8l1-8-5-1z" fill="#a8b3c4"/><path d="M16 7v12M13 15l3-3 3 3" fill="none" stroke="#e6ecf4" stroke-width="1.700"/>' },
  { k: 'horseshoe', n: 'Lucky horseshoe', p: 7, w: 6, t: ['cowboy'], on: ['road', 'grass'], c: '#8fa3bd', art: '<path d="M7 27c-5-9-4-23 9-23s14 14 9 23l-6-2c4-7 3-14-3-14s-7 7-3 14z" fill="#8fa3bd"/><path d="M8 13v.1M8 19v.1M24 13v.1M24 19v.1M12 8v.1M20 8v.1" stroke-width="2.600"/>' },
  { k: 'nugget', n: 'Gold nugget', p: 32, w: .8, t: ['cowboy'], on: ['bare'], c: '#ffc93c', art: '<path d="M4 20l4-9 8-5 7 3 5 8-2 8-9 3-9-2z" fill="#ffc93c"/><path d="M8 11l6 5 9-7M14 16l-2 10M14 16l12 5" fill="none" stroke="#c88a14" stroke-width="1.700"/><path d="M12 11l3-2" stroke="#fff3b8"/>' },
  { k: 'coin', n: 'Old coin', p: 8, w: 6, t: ['pirate', 'castle', 'samurai', 'wild'], on: ['road', 'beach', 'bare'], c: '#e0a83a', art: '<circle cx="16" cy="16" r="12" fill="#e0a83a"/><circle cx="16" cy="16" r="8" fill="#f2c65a" stroke-width="1.600"/><path d="M13 13h6v6h-6z" fill="#a8741c" stroke-width="1.400"/>' },
  { k: 'spyglass', n: 'Little spyglass', p: 16, w: 2, t: ['pirate'], on: ['beach', 'bare'], c: '#c98d3a', art: '<path d="M4 23 17 12l4 5L8 28z" fill="#8b5a3c"/><path d="M16 11l6-5 6 7-6 5z" fill="#e8b04a"/><path d="M21 5l3-2 7 9-3 2z" fill="#ffd978"/><path d="M9 20l3 4" fill="none" stroke="#ffc93c"/>' },
];
export const FIND_BY: Record<string, Find> = Object.fromEntries(FINDS.map(f => [f.k, f]));
export const FIND_WARES: string[] = FINDS.map(f => 't:' + f.k);
/** The treasure an item code stands for, if it is one. */
export const findOf = (ware: string): Find | undefined => ware.startsWith('t:') ? FIND_BY[ware.slice(2)] : undefined;
export const findName = (ware: string): string => findOf(ware)?.n || ware;
export const findPrice = (ware: string): number => findOf(ware)?.p || 0;
export const findIcon = (ware: string): string => { const f = findOf(ware); return f ? `<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${f.art}</svg>` : ''; };
/** The most of one kind you can carry. */
export const POUCH = 99;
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
