// Shops you walk into (hamilton 2026-12-24: "it's obvious you're in a blacksmith shop"): which building goes with which
// trade, what's written over the door, and how people with a trade are given one. Plain data and no scene, so the
// ready-made worlds, the maker and the tests can all use it. The buildings are drawn in shopprops.ts, the rooms in shoproom.ts.
import type { AreaNpc, AreaObj } from './doc';
import type { Job } from './jobs';
import { boxOf, overlaps, ROOM, type PlanObj, type Theme } from './plans';

export type Trade = Exclude<Job, ''>;
/** One building for each trade: its place in the catalogue, what it says over the door if nothing else is written, and the word after its owner's name. */
export const SHOPS: Record<Trade, { k: string; n: string; sign: string; of: string }> = {
  smith: { k: 'shop_smith', n: 'Blacksmith\'s forge', sign: 'Blacksmith', of: 'Forge' },
  cook: { k: 'shop_cook', n: 'Cook\'s kitchen', sign: 'Kitchen', of: 'Kitchen' },
  shop: { k: 'shop_goods', n: 'Merchant\'s shop', sign: 'General Goods', of: 'Goods' },
  heal: { k: 'shop_heal', n: 'Healer\'s house', sign: 'Healer', of: 'Remedies' },
  merc: { k: 'shop_merc', n: 'Mercenary hall', sign: 'Swords for Hire', of: 'Blades' },
};
const TRADE: Record<string, Trade> = Object.fromEntries(Object.entries(SHOPS).map(([t, s]) => [s.k, t as Trade]));
/** The trade a building was made for, if it's a shop. */
export const tradeOf = (k: string): Trade | undefined => TRADE[k];
/** "Smith Garrick" keeps "Garrick's Forge". */
export const signFor = (t: Trade, name = ''): string => { const who = name.trim().split(/\s+/).pop() || ''; return who && who !== 'Islander' ? `${who}'s ${SHOPS[t].of}` : SHOPS[t].sign; };

/** Homes that can turn into a shop where they stand. The rest are landmarks, or stand on water. */
const HOMES = new Set(['house', 'dojo', 'saloon', 'store', 'sheriff', 'beachhut', 'baitshop']);
const REACH = 34, r2 = (v: number) => Math.round(v * 100) / 100;

export interface Opening {
  style: Theme; id: () => string;
  /** Whether a new building, half as wide and deep as given, could stand here. */
  free: (x: number, z: number, r: number, hw: number, hd: number) => boolean;
  /** How many more objects the area can hold. */
  spare: number;
}
/** Gives everyone with a trade and no shop one of their own: the nearest ordinary home becomes it, or a new one goes up beside them.
 *  Answers with whoever there was no room for; they stay standing where they are. */
export function openShops(objs: AreaObj[], npcs: Partial<AreaNpc>[], o: Opening): Partial<AreaNpc>[] {
  const used = new Set(npcs.map(n => n.in).filter(Boolean)), left: Partial<AreaNpc>[] = []; let spare = o.spare;
  for (const n of npcs) {
    const t = n.work?.job; if (!t || n.in) continue; const x = n.x!, z = n.z!, k = SHOPS[t].k, sign = signFor(t, n.name);
    const home = objs.filter(q => HOMES.has(q.k) && !q.to && !q.l && !(q.y! > 0) && !used.has(q.i)).map(q => ({ q, d: Math.hypot(q.x - x, q.z - z) })).filter(q => q.d < REACH).sort((a, b) => a.d - b.d)[0]?.q;
    if (home) {
      const [w, d] = ROOM[home.k], was = home.s || 1, [W, D] = ROOM[k], s = r2(Math.min(1.35, Math.max(.9, Math.min(w / W, d / D))) * was), on = d * was - D * s; // its front stays in line with the street
      if (on > 0) { home.x = r2(home.x + Math.sin(home.r || 0) * on); home.z = r2(home.z + Math.cos(home.r || 0) * on); }
      if (home.k !== 'house') delete home.c; delete home.w; delete home.s; Object.assign(home, { k, ...(s !== 1 ? { s } : {}), t: sign, v: o.style }); used.add(home.i); n.in = home.i; continue;
    }
    const at = spare > 0 ? site(n, k, o) : null; if (!at) { left.push(n); continue; }
    const q: AreaObj = { i: o.id(), k, ...at, t: sign, v: o.style }; if (!q.r) delete q.r; objs.push(q); used.add(q.i); n.in = q.i; spare--;
  }
  return left;
}
/** Room for a new shop near someone, with its door the way they were looking. */
function site(n: Partial<AreaNpc>, k: string, o: Opening): { x: number; z: number; r: number } | null {
  const [W, D] = ROOM[k], r = n.r || 0; for (let q = 0; q < 160; q++) { const a = q * 2.4, d = Math.sqrt(q) * .9, x = r2(n.x! - Math.sin(r) * 1.5 + Math.cos(a) * d), z = r2(n.z! - Math.cos(r) * 1.5 + Math.sin(a) * d); if (o.free(x, z, r, W, D)) return { x, z, r }; }
  return null;
}
/** The usual test for a new building's spot: nothing placed there already. */
export const clearOf = (objs: AreaObj[], x: number, z: number, r: number, hw: number, hd: number): boolean => { const b = { x, z, r, hw, hd: hd + .6 }; return !objs.some(q => Math.hypot(q.x - x, q.z - z) < 14 && overlaps(boxOf(q as PlanObj), b, .3)); };
