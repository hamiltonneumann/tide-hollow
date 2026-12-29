// What people in an area do for a living (hamilton 2026-12-21): merchant, cook, mercenary, healer, blacksmith; and how
// anyone, friend or enemy, moves about: on their own, inside a circle, or along a path. Plain data, shared by the game
// (shop.ts, merc.ts, play.ts), the world maker and the code that tidies saved areas (doc.ts).
import { UP_GEM, UP_MOST } from '../core/rarity';
import { wareRune } from '../core/runes';
import { storeRank } from '../core/trade';
import { SPADE_P } from '../core/wild';
import { ARROWS, ARROWS_P } from '../core/arrows';

export type Job = '' | 'shop' | 'cook' | 'merc' | 'heal' | 'smith';
export const JOBS: { k: Job; n: string; d: string }[] = [
  { k: '', n: 'Normal', d: 'Just talks' }, { k: 'shop', n: 'Merchant', d: 'Sells items, and can buy them from players' }, { k: 'cook', n: 'Cook', d: 'Sells food that heals or gives energy' },
  { k: 'merc', n: 'Mercenary', d: 'Can be hired to fight alongside a player' }, { k: 'heal', n: 'Healer', d: 'Heals players' }, { k: 'smith', n: 'Blacksmith', d: 'Mends weapons, makes them stronger, and buys and sells them' },
];
/** Something for sale: an item (or o:outfit, w:slot:piece) and its price. A dish also has the health it gives back and the seconds you can fight without tiring. */
export interface Ware { k: string; p: number; hp?: number; en?: number }
export interface Work {
  job: Job; wares: Ware[];
  /** What they'll buy from players, and for how much. */
  buying: boolean; buys: Ware[];
  /** Every merchant buys the little treasures players find, and their gear and fish, and every blacksmith buys what belongs in a smithy (buysFrom), unless this is false. */
  finds?: false;
  /** The healer's price, or what hiring costs. */
  fee: number;
  /** The mercenary: blade, health, damage per hit, and how many minutes they stay (0 = until sent home). */
  wk: string; hp: number; dmg: number; mins: number;
  /** How many upgrades the blacksmith gives a weapon (0 = none, UP_MOST at most). What they cost is the same everywhere: UP_COST in core/rarity.ts. */
  upMax: number;
  /** How rare a villager's smithy is, 0 to 3: their stars. */
  rank?: number;
  /** A healer's extra: seconds you can fight without tiring afterwards. */
  en?: number;
  /** Their specialty in its box, beside their name (skillBox). */
  tag?: string;
  /** What mending a fully broken weapon costs (0 = free). One that's only a bit worn costs less. */
  fix: number;
}
export const MAX_WARES = 40, UP_STEP = .15;
export const MERC_WK = ['sword', 'katana', 'greatsword', 'cutlass', 'dual', 'dagger'];
export const DISHES: Record<string, { n: string; p: number; hp: number; en: number }> = {
  bread: { n: 'Fresh bread', p: 3, hp: 20, en: 0 }, soup: { n: 'Hot soup', p: 6, hp: 40, en: 0 }, stew: { n: 'Hearty stew', p: 12, hp: 80, en: 0 }, roast: { n: 'Roast dinner', p: 20, hp: 100, en: 20 },
  sushi: { n: 'Sushi', p: 10, hp: 50, en: 10 }, ramen: { n: 'Ramen', p: 12, hp: 60, en: 15 }, tea: { n: 'Green tea', p: 5, hp: 10, en: 20 }, chowder: { n: 'Fish chowder', p: 11, hp: 60, en: 10 }, beans: { n: 'Cowboy beans', p: 8, hp: 45, en: 10 }, pie: { n: 'Berry pie', p: 9, hp: 35, en: 15 }, cake: { n: 'Honey cake', p: 8, hp: 25, en: 20 }, feast: { n: 'Island feast', p: 35, hp: 250, en: 60 },
};

/** How someone moves: on their own (a small wander), anywhere in a circle, or along a path. */
export type Move = 'auto' | 'area' | 'path';
/** A stop on a path, and how many seconds they wait there. */
export interface Stop { x: number; z: number; w: number }
export interface Route { mv?: Move; path?: Stop[]; /** at the end: walk back the way they came, instead of round to the start */ back?: boolean }
export const MAX_STOPS = 20;

const num = (v: unknown, lo: number, hi: number, d: number) => { const n = v === '' || v == null ? NaN : +(v as number); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const wares = (v: unknown): Ware[] => { const out: Ware[] = []; for (const o of Array.isArray(v) ? v : []) { if (out.length >= MAX_WARES) break; const k = String(o?.k ?? '').slice(0, 24); if (!/^[a-zA-Z0-9:]{2,24}$/.test(k) || out.some(q => q.k === k)) continue; const q: Ware = { k, p: Math.round(num(o.p, 0, 99999, 10)) }; if (o.hp != null) q.hp = Math.round(num(o.hp, 0, 1000, 0)); if (o.en != null) q.en = Math.round(num(o.en, 0, 600, 0)); out.push(q); } return out; };
export const newWork = (job: Job): Work => ({ job, wares: job === 'cook' ? ['bread', 'soup', 'stew'].map(k => ({ k, p: DISHES[k].p, hp: DISHES[k].hp, en: DISHES[k].en })) : job === 'smith' ? [{ k: 'sword', p: 40 }] : job === 'shop' ? [{ k: 'backpack', p: 30 }] : [], buying: false, buys: [], fee: job === 'merc' ? 50 : 10, wk: 'sword', hp: 120, dmg: 12, mins: 15, upMax: UP_MOST, fix: 20 });
/** What someone sells. Every shop has arrows and a treasure shovel, at the usual price unless it's been given one of its own. */
const ALWAYS: Ware[] = [{ k: ARROWS, p: ARROWS_P }, { k: 'spade', p: SPADE_P }];
export const forSale = (w: Work): Ware[] => w.job !== 'shop' ? w.wares : [...w.wares, ...ALWAYS.filter(a => !w.wares.some(q => q.k === a.k))];
export const buysFinds = (w: Work): boolean => (w.job === 'shop' || w.job === 'smith') && w.finds !== false;
/** Whether this is something they'd buy at the usual price (hamilton 2026-12-29: each trade buys what belongs to it). A merchant buys nearly anything; a blacksmith weapons, arrows, shovels, crystals and runes. The others only sell. */
export const buysFrom = (w: Work, k: string): boolean => buysFinds(w) && (w.job === 'shop' || MERC_WK.includes(k) || k === 'bow' || k === ARROWS || k === 'spade' || k === UP_GEM || !!wareRune(k));
/** The rarest things they'll take, 0 to 3. A merchant goes by what's on their shelves. A blacksmith goes by their stars, or else by how far they can upgrade a weapon. */
export const buyRank = (w: Work): number => w.job === 'smith' ? w.rank ?? w.upMax : storeRank(w.wares);
export function tidyWork(o: any): Work | undefined {
  if (!o || typeof o !== 'object' || !o.job || !JOBS.some(j => j.k === o.job)) return undefined;
  const d = newWork(o.job);
  return { job: o.job, wares: wares(o.wares), buying: !!o.buying, buys: wares(o.buys), ...(o.finds === false ? { finds: false as const } : {}), fee: Math.round(num(o.fee, 0, 99999, d.fee)), wk: MERC_WK.includes(o.wk) ? o.wk : 'sword', hp: Math.round(num(o.hp, 10, 5000, d.hp)), dmg: Math.round(num(o.dmg, 1, 500, d.dmg)), mins: Math.round(num(o.mins, 0, 240, d.mins)), upMax: Math.round(num(o.upMax, 0, UP_MOST, d.upMax)), fix: Math.round(num(o.fix, 0, 99999, d.fix)) };
}
export function tidyRoute(o: any, lim = 47.5): Route {
  const out: Route = {}, path = (Array.isArray(o.path) ? o.path : []).slice(0, MAX_STOPS).filter((p: any) => p && Number.isFinite(+p.x) && Number.isFinite(+p.z)).map((p: any) => ({ x: Math.round(num(p.x, -lim, lim, 0) * 100) / 100, z: Math.round(num(p.z, -lim, lim, 0) * 100) / 100, w: Math.round(num(p.w, 0, 120, 0) * 10) / 10 }));
  if (o.mv === 'auto' || o.mv === 'area' || o.mv === 'path') out.mv = o.mv; if (path.length) out.path = path; if (o.back) out.back = true; return out;
}
/** The stops in the order they're walked, starting from where the person or enemy was put. */
export function legs(d: { x: number; z: number } & Route): Stop[] { const a = [{ x: d.x, z: d.z, w: 0 }, ...(d.path || [])]; return d.back && a.length > 2 ? [...a, ...a.slice(1, -1).reverse()] : a; }
/** Where someone on a path is at a moment of the shared clock, so every player sees them in the same place. */
export function along(pts: Stop[], speed: number, t: number): { x: number; z: number; yaw: number; moving: boolean } {
  const n = pts.length, len = pts.map((p, i) => Math.hypot(pts[(i + 1) % n].x - p.x, pts[(i + 1) % n].z - p.z)), total = len.reduce((s, l, i) => s + l / speed + pts[i].w, 0);
  if (n < 2 || total < .01) return { x: pts[0].x, z: pts[0].z, yaw: 0, moving: false };
  let u = ((t % total) + total) % total;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], T = len[i] / speed, yaw = Math.atan2(b.x - a.x, b.z - a.z);
    if (u < a.w) return { x: a.x, z: a.z, yaw, moving: false }; u -= a.w;
    if (u < T) { const k = u / T; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw, moving: true }; } u -= T;
  }
  return { x: pts[0].x, z: pts[0].z, yaw: 0, moving: false };
}
