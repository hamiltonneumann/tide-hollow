// Farming (hamilton 2027-01-02): plant, water, then sell or cook the harvest. Plain data and rules, shared with the room server
// and the tests. What you see and press is entities/farm.ts.
// A garden bed is an island object ('plot' in world/objects.ts) and what grows in it is its crop: civic.objs[i].crop.
// A harvested crop lives in the food basket (core/fish.ts) as 'v:<id>'. Nothing ever withers: a dry bed just waits.
import { TONE, soft } from './softart';
import type { Fish } from './fish';

export interface Veg extends Fish {
  /** What a few are called. */
  many: string;
  /** What its seeds cost, how often it has to be watered, how many minutes it grows after each time, and how many you pick. */
  seed: number; waters: number; mins: number; gives: number;
}
const veg = { rar: 'common' as const, w: 'any' as const, len: 1, fat: 1, en: 0, veg: true as const };
export const CROPS: Veg[] = [
  { ...veg, k: 'carrot', n: 'Carrot', many: 'carrots', c: ['#ff9a3c', '#ffd9a8', '#5fbf52'], seed: 2, waters: 2, mins: 1.5, gives: 3, hp: 12, p: 3 },
  { ...veg, k: 'tomato', n: 'Tomato', many: 'tomatoes', c: ['#ee4f45', '#ffc4bd', '#4fae4a'], seed: 4, waters: 2, mins: 4, gives: 4, hp: 15, p: 4 },
  { ...veg, k: 'corn', n: 'Corn', many: 'corn', c: ['#ffd23f', '#fff3b8', '#6cc24a'], seed: 6, waters: 3, mins: 5, gives: 3, hp: 20, p: 8 },
  { ...veg, k: 'pumpkin', n: 'Pumpkin', many: 'pumpkins', c: ['#ff8b2e', '#ffd0a0', '#4f9a45'], seed: 12, waters: 3, mins: 10, gives: 2, hp: 35, p: 25 },
];
export const CROP_BY: Record<string, Veg> = Object.fromEntries(CROPS.map(q => [q.k, q]));
/** The crop behind 'v:carrot'. */
export const cropOf = (ware: string): Veg | undefined => ware.startsWith('v:') && Object.hasOwn(CROP_BY, ware.slice(2)) ? CROP_BY[ware.slice(2)] : undefined;
/** The most garden beds on one island, and XP for each harvest. */
export const PLOT_MAX = 12, XP_HARVEST = 8;

/** What's in a bed. n: how often it's been watered. at: when it was last watered, or planted (ms). */
export interface Crop { k: string; n: number; at: number }
export interface Growth { /** 0 to 1, all the way to ripe */ grown: number; thirsty: boolean; ripe: boolean; /** ms until it's thirsty or ripe */ left: number }
export function growth(c: Crop, now: number): Growth {
  const q = CROP_BY[c.k]; if (!q) return { grown: 0, thirsty: false, ripe: false, left: 0 }; const ms = q.mins * 6e4, done = c.n ? Math.max(0, Math.min(1, (now - c.at) / ms)) : 1, full = done >= 1, ripe = full && c.n >= q.waters;
  return { grown: c.n ? (c.n - 1 + done) / q.waters : 0, thirsty: full && !ripe, ripe, left: full ? 0 : Math.ceil((1 - done) * ms) };
}

interface Bed { id: string; k: string; crop?: Crop }
/** What everyone on the island hears: what's in the bed now, and who did what. */
export interface FarmNews { t: 'farm'; id: string; crop: Crop | null; op: 'plant' | 'water' | 'pick'; by: string; k: string }
/** Somebody plants, waters or picks. Anyone may water; the rest is for islanders. Changes the bed, or gives null if it can't be done. */
export function farmAct(objs: Bed[], m: { op?: unknown; id?: unknown; k?: unknown }, who: { pid: string; islander: boolean; now: number }): FarmNews | null {
  const o = objs.find(q => q.id === m.id && q.k === 'plot'); if (!o) return null; const g = o.crop && growth(o.crop, who.now), news = (op: FarmNews['op'], k: string): FarmNews => ({ t: 'farm', id: o.id, crop: o.crop || null, op, by: who.pid, k });
  if (m.op === 'water') { if (!g?.thirsty) return null; o.crop = { ...o.crop!, n: o.crop!.n + 1, at: who.now }; return news('water', o.crop.k); }
  if (!who.islander) return null;
  if (m.op === 'plant') { if (o.crop || !cropOf('v:' + m.k)) return null; o.crop = { k: String(m.k), n: 0, at: who.now }; return news('plant', o.crop.k); }
  if (m.op === 'pick') { if (!g?.ripe) return null; const k = o.crop!.k; delete o.crop; return news('pick', k); }
  return null;
}
/** "3 min", or "40 s" near the end. */
export const waitSays = (ms: number): string => ms > 6e4 ? Math.ceil(ms / 6e4) + ' min' : Math.max(1, Math.ceil(ms / 1e3)) + ' s';

const LEAF = `fill="${TONE.green[0]}" stroke="${TONE.green[1]}"`;
const ART: Record<string, string> = {
  carrot: soft(TONE.orange, `<path d="M21 11c-1-5 1-7.500 4-8.500.500 3 0 5-1.500 7 2.500-1.500 4.500-1.500 6.500-.5-1.500 3-4 4.500-8.500 4z" ${LEAF}/><path d="M12 10.500c4-3 12 4 9.500 9C18 25 10 28.500 3.500 29 4 22 7 14 12 10.500z"/><path d="M12 16l3 3M8.500 21.500l2.500 2.500" stroke="#fff"/>`),
  tomato: soft(TONE.coral, `<circle cx="16" cy="18.500" r="10.500"/><path d="M16 11.500V5M16 11c-3-3-5.500-3-8-1.500 2 3 5 4 8 1.500zM16 11c3-3 5.500-3 8-1.500-2 3-5 4-8 1.500z" ${LEAF}/><path d="M9.500 19c0-1.500.5-2.500 1.500-3.500" fill="none" stroke="#fff"/>`),
  corn: soft(TONE.amber, `<path d="M16 2.500c5 3 7 9 6 17-1 6-3 8-6 8s-5-2-6-8c-1-8 1-14 6-17z"/><path d="M14 9v.1M18 9v.1M13 13.500v.1M19 13.500v.1M16 11.500v.1M16 16v.1" stroke="#fff" stroke-width="2.800"/><path d="M16 29.500c-7 0-10-5-9.500-13 5 2 8.500 6 9.500 13zM16 29.500c7 0 10-5 9.500-13-5 2-8.500 6-9.500 13z" ${LEAF}/>`),
  pumpkin: soft(TONE.orange, `<path d="M16 10c0-3 .5-5 3-6.500" ${LEAF} stroke-width="3.600"/><ellipse cx="9.500" cy="19" rx="6.500" ry="8.500"/><ellipse cx="22.500" cy="19" rx="6.500" ry="8.500"/><ellipse cx="16" cy="19" rx="6" ry="9.500"/><path d="M14 15c-.7 1.500-.7 3-.5 5" fill="none" stroke="#fff"/>`),
};
export const cropArt = (q: Veg): string => ART[q.k];
