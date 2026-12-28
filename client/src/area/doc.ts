// An area as it's saved: one JSON document, and the code that packs, unpacks and tidies it. Everything that comes from
// the server goes through tidyDoc, so a damaged or older document can never break the game for players.
import { tidyLv } from '../core/worldlocks';
import { BEASTS, type BeastKind } from '../core/beasts';
import { MAX_AT, isFindKind, type FindSpot } from '../core/finds';
import { tidyKeys, tidyLock, tidyLoot, type Key, type Lock, type Loot } from '../core/locks';
import { THEMES, type Theme } from './plans';
import { hasDoor } from './doorways';
import { tidyWork, tidyRoute, type Work, type Route } from './jobs';

/** How big an area can be: cells (metres) along a side, and how much it can hold. Everything is measured from the middle, so a bigger size only adds land around the edge. */
export const SIZES = [
  { n: 96, name: 'Small', d: 'About the size of an island', max: { objs: 1200, foes: 40, spawns: 40, npcs: 24, doors: 16, chests: 40, zones: 40, finds: 40, fence: 1500 } },
  { n: 192, name: 'Medium', d: '4 times the space', max: { objs: 2200, foes: 60, spawns: 60, npcs: 36, doors: 24, chests: 60, zones: 60, finds: 60, fence: 2500 } },
  { n: 288, name: 'Large', d: '9 times the space', max: { objs: 3200, foes: 80, spawns: 80, npcs: 48, doors: 32, chests: 80, zones: 80, finds: 80, fence: 3500 } },
  { n: 384, name: 'Huge', d: '16 times the space', max: { objs: 4000, foes: 100, spawns: 100, npcs: 60, doors: 40, chests: 100, zones: 100, finds: 100, fence: 4500 } },
] as const;
export const sizeOf = (n: unknown) => SIZES.find(s => s.n === n) || SIZES[0];

/** Ground kinds an area can be painted with, by their letter. The number is the G_ code (world/terrain.ts). */
export const KINDS = [
  { c: 'g', t: 2, n: 'Grass', col: '#7fd86a' }, { c: 's', t: 1, n: 'Sand', col: '#ffe1a0' }, { c: 'p', t: 3, n: 'Dirt path', col: '#c9a070' },
  { c: 'c', t: 4, n: 'Cobblestone', col: '#b9b3ab' }, { c: 'r', t: 5, n: 'Rock', col: '#94877f' }, { c: 'n', t: 6, n: 'Snow', col: '#f4f8ff' },
  { c: 'm', t: 7, n: 'Dark earth', col: '#7a5640' },
] as const;
const T_OF: Record<string, number> = Object.fromEntries(KINDS.map(k => [k.c, k.t])), C_OF: Record<number, string> = Object.fromEntries(KINDS.map(k => [k.t, k.c]));

export type EnemyKind = 'sword' | 'katana' | 'greatsword' | 'cutlass' | 'dual' | 'dagger' | 'bow' | 'random' | BeastKind;
export const ENEMIES: { k: EnemyKind; n: string; d: string }[] = [
  { k: 'sword', n: 'Sword ninja', d: 'An all-rounder' }, { k: 'dual', n: 'Twin-blade ninja', d: 'Fast combos' }, { k: 'katana', n: 'Samurai', d: 'Armoured, slow and hits hard' },
  { k: 'greatsword', n: 'Knight', d: 'Slow, huge hits, hard to stop' }, { k: 'cutlass', n: 'Pirate', d: 'Swings often, hard to pin down' }, { k: 'dagger', n: 'Dagger ninja', d: 'Quick, dodges a lot' }, { k: 'bow', n: 'Archer ninja', d: 'Keeps away and shoots' }, { k: 'random', n: 'Surprise me', d: 'A mix of ninjas' },
  ...(Object.keys(BEASTS) as BeastKind[]).map(k => ({ k, n: BEASTS[k].n, d: BEASTS[k].d })),
];

/** Something placed: a tree, a rock, a building, a bench... k names it in the catalogue (area/props.ts). */
export interface AreaObj { i: string; k: string; x: number; z: number; y?: number; r?: number; s?: number; c?: string; t?: string; /** its paint is peeling */ w?: boolean; /** the build it belongs to: everything with the same mark moves as one */ g?: string; /** the area its door leads to ('home' = the island), for buildings */ to?: string; /** what it takes to get in, or through a gate */ l?: Lock; /** the look of a shop: the pack it goes with */ v?: Theme }
/** Where enemies appear. rs = seconds until a beaten one comes back, 0 = never. */
export interface AreaFoe extends Route { /** metres off the ground */ y?: number; i: string; x: number; z: number; k: EnemyKind; n: number; rad: number; rs: number; hp: number; dmg: number; spd: number; see: number; walk: number; xp: number; coin: number; size: number; race: string; col: string; name: string; /** outfit, '' = what goes with its weapon */ fit?: string; /** what a beaten one can leave, besides its weapon */ drops?: Loot[]; /** how good its weapon is, 0 common to 3 legendary (core/rarity.ts); unset, the tougher it is the better */ lv?: number }
export interface AreaNpc extends Route { /** metres off the ground */ y?: number; /** what they do for a living (jobs.ts) */ work?: Work; /** the building they work inside */ in?: string; i: string; x: number; z: number; r: number; name: string; app: any; say: string[]; act: 'stand' | 'walk' | 'sit' | 'dance' | 'wave' | 'fish' | 'cook' | 'smith' | 'chop' | 'dig' | 'sweep' | 'read' | 'drink' | 'guard'; /** what's in their hand: unset, whatever suits what they do */ hold?: string; /** how they talk (talk.ts); unset, the lines in say */ talk?: 'chat' | 'none'; /** each player hears their lines just once */ once?: boolean; /** what they say after that, or once they've handed over their gift */ after?: string[]; /** may stroll into water */ wet?: boolean; rad: number; gift: string; size: number; /** can't be hurt */ safe?: boolean; /** health, FOLK_HP unless set */ hp?: number }
/** A doorway to another area ('' = nowhere yet, 'home' = back to the island). */
export interface AreaDoor { i: string; x: number; z: number; r: number; to: string; name: string; look: 'arch' | 'cave' | 'none'; /** the colour of its haze */ col: string; l?: Lock }
/** A treasure chest: each player opens it once. */
export interface AreaChest { i: string; x: number; z: number; r: number; coins: number; item: string }
/** Something that happens when you walk in: a title on screen, or a place that heals you. */
export interface AreaZone { i: string; x: number; z: number; rad: number; k: 'title' | 'heal' | /** no weapons, and nobody gets hurt */ 'peace'; text: string }

export interface AreaDoc {
  /** Cells along a side: one of SIZES. Areas from before there were sizes have none, and are small. */
  n: number;
  v: 1; name: string; blurb: string; listed: boolean; sea: boolean; rocky: boolean;
  /** Time of day in minutes (-1 = the real clock) and weather ('' = the real weather). */
  time: number; sky: string;
  /** The level it opens at (core/worldlocks.ts). Without: its ready-made world's, or open to everyone. */
  lv?: number;
  /** Its water glows at night. */
  glow?: boolean;
  /** Mountains stand all around it, just past the edge. Without: the sea if there is one, or open country. */
  peaks?: boolean;
  /** Packed heights, ground and water: see packHeights, packKinds and packWater. */
  h: string; g: string; w: number[];
  start: { x: number; z: number; r: number };
  objs: AreaObj[]; foes: AreaFoe[]; npcs: AreaNpc[]; doors: AreaDoor[]; chests: AreaChest[]; zones: AreaZone[]; /** where little treasures turn up (core/finds.ts) */ finds: FindSpot[];
  /** Fences: "x,z" -> colour * 2 + direction, like the islands'. */
  fence: Record<string, number>;
  /** The keys this area hands out or asks for. The same key can be in many areas. */
  keys?: Key[];
}
/** How wide a zone can be, in metres from its middle. */
export const zoneMax = (k: string): number => k === 'peace' ? 60 : 20;
/** Lines one person can say. */
export const MAX_LINES = 12;
export const MAX_H = 30, MIN_H = -6;

/* ---------- packing ---------- */
const clampN = (v: unknown, lo: number, hi: number, d: number) => { const n = typeof v === 'number' || typeof v === 'string' && v !== '' ? +v : NaN; return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Corner heights as centimetres, two bytes each, in base64 (25 KB for a small area, 400 KB for a huge one). */
export function packHeights(h: Float32Array): string {
  const b = new Uint8Array(h.length * 2); let s = '';
  for (let i = 0; i < h.length; i++) { const v = Math.round(Math.max(MIN_H, Math.min(MAX_H, h[i])) * 100) + 32768; b[i * 2] = v & 255; b[i * 2 + 1] = v >> 8; }
  for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096));
  return btoa(s);
}
export function unpackHeights(str: unknown, out: Float32Array): void {
  let s = ''; try { s = atob(String(str || '')); } catch { /* damaged: flat ground */ }
  for (let i = 0; i < out.length; i++) out[i] = s.length >= i * 2 + 2 ? Math.max(MIN_H, Math.min(MAX_H, (s.charCodeAt(i * 2) + s.charCodeAt(i * 2 + 1) * 256 - 32768) / 100)) : 0;
}
/** Ground kinds, run-length encoded: "812g40p". */
export function packKinds(g: Uint8Array): string {
  let out = '', run = 1; const NC = g.length;
  for (let i = 1; i <= NC; i++) if (i < NC && g[i] === g[i - 1]) run++; else { out += run + (C_OF[g[i - 1]] || 'g'); run = 1; }
  return out;
}
export function unpackKinds(str: unknown, out: Uint8Array): void {
  out.fill(2); let i = 0; const NC = out.length;
  for (const m of String(str || '').matchAll(/(\d+)([a-z])/g)) { const n = Math.min(+m[1], NC - i); out.fill(T_OF[m[2]] || 2, i, i + n); i += n; if (i >= NC) return; }
}
/** Lake surfaces as pairs of run length and height in centimetres (-9900 = no water). */
export function packWater(w: Float32Array): number[] {
  const out: number[] = []; let run = 1; const NC = w.length, q = (i: number) => Math.round(w[i] * 100);
  for (let i = 1; i <= NC; i++) if (i < NC && q(i) === q(i - 1)) run++; else { out.push(run, q(i - 1)); run = 1; }
  return out;
}
export function unpackWater(a: unknown, out: Float32Array): void {
  out.fill(-99); if (!Array.isArray(a)) return; const NC = out.length;
  for (let k = 0, i = 0; k + 1 < a.length && i < NC; k += 2) { const n = Math.max(0, Math.min(NC - i, a[k] | 0)), y = clampN(a[k + 1], -9900, MAX_H * 100, -9900) / 100; out.fill(y < MIN_H ? -99 : y, i, i + n); i += n; }
}

/* ---------- tidying ---------- */
export const newId = (): string => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
const text = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, n);
const colour = (v: unknown, d: string) => /^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : d;
const one = <T extends string>(v: unknown, list: readonly T[], d: T): T => list.includes(v as T) ? v as T : d;
const list = <T>(v: unknown, max: number, f: (o: any) => T | null): T[] => { const out: T[] = [], ids = new Set<string>(); for (const o of Array.isArray(v) ? v : []) { if (out.length >= max) break; if (!o || typeof o !== 'object') continue; const q = f(o) as any; if (!q) continue; if (ids.has(q.i)) q.i = newId(); ids.add(q.i); out.push(q); } return out; };
const id = (v: unknown) => /^[a-z0-9]{3,16}$/.test(String(v)) ? String(v) : newId();
/** The furthest from the middle anything can stand, in an area n across. */
export const reach = (n: number): number => n / 2 - .5;
const BIG: number = SIZES[SIZES.length - 1].n;
const at = (o: any, n = BIG) => ({ i: id(o.i), x: r2(clampN(o.x, -reach(n), reach(n), 0)), z: r2(clampN(o.z, -reach(n), reach(n), 0)) });
/** Where a way in leads: an area's id, 'home', or '' for nowhere yet. */
const goes = (v: unknown): string => /^[a-z0-9-]{0,20}$/.test(String(v ?? '')) ? String(v ?? '') : '';
const turn = (v: unknown) => r2(clampN(v, -100, 100, 0) % (Math.PI * 2));

const high = (o: any): { y?: number } => { const y = r2(clampN(o.y, 0, HIGHEST, 0)); return y ? { y } : {}; };
/** As far off the ground as anyone can be put. */
export const HIGHEST = 30;
export const tidyFoe = (o: any, n?: number): AreaFoe => ({ ...at(o, n), ...high(o), ...(o && [0, 1, 2, 3].includes(o.lv) ? { lv: o.lv } : {}), k: one(o.k, ENEMIES.map(e => e.k), 'sword'), n: Math.round(clampN(o.n, 1, 8, 1)), rad: r2(clampN(o.rad, 0, 12, 2)), rs: Math.round(clampN(o.rs, 0, 86400, 40)),
  hp: Math.round(clampN(o.hp, 1, 5000, 60)), dmg: r2(clampN(o.dmg, 0, 10, 1)), spd: r2(clampN(o.spd, .3, 2, 1)), see: r2(clampN(o.see, 2, 30, 9)), walk: r2(clampN(o.walk, 0, 15, 3.5)),
  xp: Math.round(clampN(o.xp, 0, 1000, 15)), coin: Math.round(clampN(o.coin, 0, 200, 3)), size: r2(clampN(o.size, .6, 3, 1)), race: text(o.race || 'human', 12), col: colour(o.col, '#2a2630'), name: text(o.name, 24), ...(o.fit ? { fit: text(o.fit, 12) } : {}), ...(tidyLoot(o.drops).length ? { drops: tidyLoot(o.drops) } : {}), ...tidyRoute(o, reach(n || BIG)) });
/** How much a person can take before they're beaten: about five swings. */
export const FOLK_HP = 60;
const NPC_ACTS = ['stand', 'walk', 'sit', 'dance', 'wave', 'fish', 'cook', 'smith', 'chop', 'dig', 'sweep', 'read', 'drink', 'guard'] as const;
const pages = (v: unknown): string[] => (Array.isArray(v) ? v : []).map((t: unknown) => text(t, 180)).filter(Boolean).slice(0, MAX_LINES);
export const tidyNpc = (o: any, n?: number): AreaNpc => ({ ...at(o, n), ...high(o), r: turn(o.r), name: text(o.name, 20) || 'Islander', app: o.app && typeof o.app === 'object' && !Array.isArray(o.app) ? o.app : {}, say: pages(o.say),
  act: one(o.act, NPC_ACTS, 'stand'), rad: r2(clampN(o.rad, 1, 15, 4)), gift: text(o.gift, 16), size: r2(clampN(o.size, .5, 3, 1)), ...(o.safe ? { safe: true } : {}), ...(/^[a-z]{2,16}$/.test(String(o.hold ?? '')) ? { hold: String(o.hold) } : {}), ...(o.talk === 'chat' || o.talk === 'none' ? { talk: o.talk } : {}), ...(o.once ? { once: true } : {}), ...(pages(o.after).length ? { after: pages(o.after) } : {}), ...(o.wet ? { wet: true } : {}), ...(o.hp ? { hp: Math.round(clampN(o.hp, 10, 1000, FOLK_HP)) } : {}), ...tidyRoute(o, reach(n || BIG)), ...(tidyWork(o.work) ? { work: tidyWork(o.work) } : {}), ...(tidyWork(o.work) && /^[a-z0-9]{3,16}$/.test(String(o.in ?? '')) ? { in: String(o.in) } : {}) });

/** One placed thing, or null if it names nothing. */
export const tidyObj = (o: any, n?: number): AreaObj | null => { const q: AreaObj = { ...at(o, n), k: text(o.k, 24) }; if (!q.k) return null; const y = r2(clampN(o.y, -5, 20, 0)), r = turn(o.r), sc = r2(clampN(o.s, .3, 4, 1)); if (y) q.y = y; if (r) q.r = r; if (sc !== 1) q.s = sc; if (o.c && colour(o.c, '')) q.c = o.c; if (o.t) q.t = text(o.t, 80); if (o.w) q.w = true; if (/^[a-z0-9]{3,16}$/.test(String(o.g ?? ''))) q.g = String(o.g); if (o.to && goes(o.to)) q.to = goes(o.to); const l = tidyLock(o.l); if (l) q.l = l; if (THEMES.some(t => t.k === o.v)) q.v = o.v; return q; };

/** Fills in what's missing, drops what makes no sense, and keeps everything inside its limits. */
export function tidyDoc(d: any): AreaDoc {
  d = d && typeof d === 'object' ? d : {};
  const { n, max } = sizeOf(d.n), s = d.start || {}, S = n / 2 - 3, fence: Record<string, number> = {}; let nf = 0;
  for (const [k, v] of Object.entries(d.fence && typeof d.fence === 'object' ? d.fence : {})) if (/^-?\d{1,3},-?\d{1,3}$/.test(k) && nf++ < max.fence) fence[k] = clampN(v, 0, 99, 0) | 0;
  const objs = list(d.objs, max.objs, o => tidyObj(o, n)), doors = new Set(objs.filter(o => hasDoor(o.k)).map(o => o.i));
  return {
    n, v: 1, name: text(d.name, 28) || 'New area', blurb: text(d.blurb, 90), listed: d.listed !== false, sea: d.sea !== false, rocky: d.rocky !== false,
    time: Math.round(clampN(d.time, -1, 1439, -1)), sky: one(d.sky, ['', 'sunny', 'cloudy', 'rain', 'storm', 'fog'] as const, ''), ...(tidyLv(d.lv) !== undefined ? { lv: tidyLv(d.lv) } : {}), ...(d.glow ? { glow: true } : {}), ...(d.peaks ? { peaks: true } : {}),
    h: typeof d.h === 'string' ? d.h : '', g: typeof d.g === 'string' ? d.g : '', w: Array.isArray(d.w) ? d.w : [],
    start: { x: r2(clampN(s.x, -S, S, 0)), z: r2(clampN(s.z, -S, S, 0)), r: turn(s.r) },
    objs,
    foes: list(d.foes, max.spawns, o => tidyFoe(o, n)), npcs: list(d.npcs, max.npcs, o => { const p = tidyNpc(o, n); if (p.in && !doors.has(p.in)) delete p.in; return p; }), // their shop is gone: they're back outside
    doors: list(d.doors, max.doors, o => ({ ...at(o, n), r: turn(o.r), to: goes(o.to), name: text(o.name, 28), look: one(o.look, ['arch', 'cave', 'none'] as const, 'arch'), col: colour(o.col, '#dfe6ff'), ...(tidyLock(o.l) ? { l: tidyLock(o.l) } : {}) })),
    chests: list(d.chests, max.chests, o => ({ ...at(o, n), r: turn(o.r), coins: Math.round(clampN(o.coins, 0, 500, 10)), item: text(o.item, 16) })),
    zones: list(d.zones, max.zones, o => ({ ...at(o, n), k: one(o.k, ['title', 'heal', 'peace'] as const, 'title'), rad: r2(clampN(o.rad, 1, zoneMax(o.k), 4)), text: text(o.text, 60) })),
    finds: list(d.finds, max.finds, o => ({ ...at(o, n), rad: r2(clampN(o.rad, 0, 40, 6)), n: Math.round(clampN(o.n, 1, MAX_AT, 3)), k: isFindKind(text(o.k, 16)) ? text(o.k, 16) : '', back: Math.round(clampN(o.back, 1, 1440, 20)) })),
    fence, ...(tidyKeys(d.keys).length ? { keys: tidyKeys(d.keys) } : {}),
  };
}

/* ---------- starting points ---------- */
export const STARTS = [
  { k: 'meadow', n: 'Island meadow', d: 'Flat grass with a sandy shore' }, { k: 'hills', n: 'Rolling hills', d: 'Gentle ups and downs' },
  { k: 'valley', n: 'Mountain valley', d: 'A green floor walled in by peaks' }, { k: 'peak', n: 'Snowy peak', d: 'One big mountain to climb' }, { k: 'flat', n: 'Blank', d: 'Flat grass, edge to edge' },
] as const;
const vh = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
/** Soft value noise, 0 to 1. */
export function noise(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = (p: number, q: number, t: number) => p + (q - p) * t;
  return m(m(vh(i, j), vh(i + 1, j), a), m(vh(i, j + 1), vh(i + 1, j + 1), a), b);
}
const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function startDoc(kind: string, name: string, size = 96): AreaDoc {
  const GN = size, R = GN / 2, K = R / 48, h = new Float32Array((GN + 1) * (GN + 1)), g = new Uint8Array(GN * GN), w = new Float32Array(GN * GN).fill(-99), half = R, seed = Math.random() * 500;
  const n = (x: number, z: number, f: number) => noise(x * f + seed, z * f + seed * .7);
  const height = (x: number, z: number): number => {
    const d = Math.hypot(x, z), shore = R - 8 + (n(x, z, .09) - .5) * 7 - (K - 1) * n(x, z, .022) * 14 /* a bigger coast has bigger bays */, land = .3 - 2.2 * ease(shore - 5, shore + 3, d);
    if (kind === 'flat') return .3;
    if (kind === 'hills') return land + ease(6, 16 + (K - 1) * 13, d) * (1 - ease(shore - 12, shore - 3, d)) * (n(x, z, .085) * 5 + (K - 1) * n(x, z, .024) * 3);
    if (kind === 'peak') { const up = ease(30 * K, 2, d); return land + up * (13 + (K - 1) * 3.5) * (.75 + .25 * n(x, z, .2)) + (n(x, z, .25) - .5) * 1.4 * ease(32 * K, 22 * K, d); }
    if (kind === 'valley') { const wall = ease(R - 22, R - 7, d + (n(x, z, .12) - .5) * 9); return .3 + wall * (9 + n(x, z, .16) * 9) + n(x, z, .1) * .5; }
    return land + n(x, z, .07) * .5 * (1 - ease(shore - 9, shore - 5, d));
  };
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) h[j * (GN + 1) + i] = height(i - half, j - half);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const y = height(i - half + .5, j - half + .5); g[j * GN + i] = y < .12 ? 1 : (kind === 'peak' && y > 9.5 + (K - 1) * 2.5) || (kind === 'valley' && y > 12) ? 6 : 2; }
  const z = kind === 'peak' ? 31 * K : 0;
  return tidyDoc({ n: GN, name, sea: kind !== 'flat' && kind !== 'valley', h: packHeights(h), g: packKinds(g), w: packWater(w), start: { x: 0, z, r: kind === 'peak' ? Math.PI : 0 } });
}

/* ---------- a bigger size ---------- */
/** The same area with more room around it: everything stays exactly where it is. The new part is open sea or flat grass; where the
 *  old edge was, the land eases into it. Smaller isn't offered, as it would cut things off. */
export function enlarge(d: AreaDoc, n: number, land: boolean): AreaDoc {
  const o = sizeOf(d.n).n; if (n <= o) return d;
  const h0 = new Float32Array((o + 1) * (o + 1)), g0 = new Uint8Array(o * o), w0 = new Float32Array(o * o); unpackHeights(d.h, h0); unpackKinds(d.g, g0); unpackWater(d.w, w0);
  const W = n + 1, off = (n - o) / 2, h = new Float32Array(W * W), g = new Uint8Array(n * n), w = new Float32Array(n * n).fill(-99), far = land ? .3 : -1.9, blend = land ? 14 : 8;
  const near = (v: number, top: number) => Math.max(0, Math.min(top, v));
  if (land && d.sea) { // the sea around the old coast would be left as a moat: it fills in, and the old beach grows over
    const seen = new Uint8Array(h0.length), q: number[] = []; for (let i = 0; i <= o; i++) q.push(i, o * (o + 1) + i, i * (o + 1), i * (o + 1) + o);
    while (q.length) { const k = q.pop()!; if (seen[k] || h0[k] > .05) continue; seen[k] = 1; h0[k] = .3; const i = k % (o + 1), j = (k - i) / (o + 1); if (i) q.push(k - 1); if (i < o) q.push(k + 1); if (j) q.push(k - o - 1); if (j < o) q.push(k + o + 1); }
    for (let j = 0; j < o; j++) for (let i = 0; i < o; i++) { const k = j * (o + 1) + i; if (g0[j * o + i] === 1 && Math.min(h0[k], h0[k + 1], h0[k + o + 1], h0[k + o + 2]) < .32) g0[j * o + i] = 2; }
  }
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const a = i - off, b = j - off, p = near(a, o), q = near(b, o), e = Math.hypot(a - p, b - q), y = h0[q * (o + 1) + p];
    let v = y + (far - y) * ease(0, blend, e); if (land && d.sea) v += (-1.9 - v) * ease(n / 2 - 9, n / 2 - 4, Math.max(Math.abs(i - n / 2), Math.abs(j - n / 2))); // and a new shore at the new edge
    h[j * W + i] = v;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = i - off, b = j - off, inside = a >= 0 && b >= 0 && a < o && b < o, k = j * n + i;
    if (inside) { g[k] = g0[b * o + a]; w[k] = w0[b * o + a]; } else g[k] = h[j * W + i] < .12 ? 1 : 2;
  }
  return tidyDoc({ ...d, n, h: packHeights(h), g: packKinds(g), w: packWater(w) });
}

/* ---------- a coast ---------- */
/** Does the land run right up to the edge anywhere? Then the sea needs a coast to meet it. */
export function landlocked(h: Float32Array, n: number): boolean {
  const W = n + 1; for (let i = 0; i <= n; i++) for (const k of [i, n * W + i, i * W, i * W + n]) if (h[k] > -.6) return true;
  return false;
}
/** The same area as an island: its outer strip dips under the sea in a wavy, sandy shore. The middle isn't touched. */
export function coast(d: AreaDoc): AreaDoc {
  const n = sizeOf(d.n).n, W = n + 1, h = new Float32Array(W * W), g = new Uint8Array(n * n), w = new Float32Array(n * n); unpackHeights(d.h, h); unpackKinds(d.g, g); unpackWater(d.w, w);
  const wide = 10 + n / 48, keep = (i: number, j: number) => ease(3, 3 + wide, Math.min(i, j, n - i, n - j) + 1.5 - noise(i * .09, j * .09) * 5); // 0 at the edge, 1 where the land is left alone
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = j * W + i, a = keep(i, j); if (a < 1) h[k] = Math.min(h[k], -1.9 + (h[k] + 1.9) * a); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (keep(i + .5, j + .5) >= 1) continue; w[k] = -99; if (Math.min(h[j * W + i], h[j * W + i + 1], h[(j + 1) * W + i], h[(j + 1) * W + i + 1]) < .12) g[k] = 1; }
  const S = n / 2 - wide - 5, s = d.start; const { peaks: _, ...rest } = d;
  return tidyDoc({ ...rest, sea: true, h: packHeights(h), g: packKinds(g), w: packWater(w), start: { ...s, x: Math.max(-S, Math.min(S, s.x)), z: Math.max(-S, Math.min(S, s.z)) } });
}

/* ---------- one surface ---------- */
/** Copies the lakes in `w` to `out`, minus the cliffs in open water: a pool lying inside another takes its height, and one open to the
 *  sea becomes sea. A river stepping down a hill mostly has banks beside it, not water, so it keeps its steps. */
export function levelWater(w: Float32Array, h: Float32Array, n: number, sea: boolean, out: Float32Array): void {
  out.set(w); const W = n + 1, SEA = -.45, wet = (k: number) => out[k] > -98, q = (v: number) => Math.round(v * 100);
  if (!w.some(v => v > -98)) return;
  const open = (k: number) => { const i = k % n, a = (k - i) / n * W + i; return sea && !wet(k) && Math.max(h[a], h[a + 1], h[a + W], h[a + W + 1]) < SEA; };
  for (let round = 0; round < 6; round++) {
    const seen = new Uint8Array(n * n); let moved = false;
    for (let s = 0; s < n * n; s++) {
      if (seen[s] || !wet(s)) continue;
      const y = out[s], pool = [s], sides = new Map<number, number>(); let edge = 0; seen[s] = 1;
      for (let p = 0; p < pool.length; p++) {
        const k = pool[p], i = k % n, j = (k - i) / n;
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const c = i + a, d = j + b; if (c < 0 || d < 0 || c >= n || d >= n) { edge++; continue; } const m = d * n + c;
          if (wet(m) && q(out[m]) === q(y)) { if (!seen[m]) { seen[m] = 1; pool.push(m); } continue; }
          edge++; const o = wet(m) ? q(out[m]) : open(m) ? q(SEA) : null; if (o !== null) sides.set(o, (sides.get(o) || 0) + 1);
        }
      }
      let to: number | null = null, most = 0; for (const [o, c] of sides) if (c > most) { most = c; to = o; }
      if (to === null) continue; const gap = Math.abs(y * 100 - to), sea0 = sea && to === q(SEA);
      if (gap > 400 || !(most > edge * .5 || sea0 && (gap <= 50 || most > edge * .3))) continue;
      for (const k of pool) out[k] = sea0 ? -99 : to / 100; moved = true;
    }
    if (!moved) return;
  }
}
