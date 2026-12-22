// An area as it's saved: one JSON document, and the code that packs, unpacks and tidies it. Everything that comes from
// the server goes through tidyDoc, so a damaged or older document can never break the game for players.
import { tidyWork, tidyRoute, type Work, type Route } from './jobs';
import { GN } from '../world/ground';

/** Ground kinds an area can be painted with, by their letter. The number is the G_ code (world/terrain.ts). */
export const KINDS = [
  { c: 'g', t: 2, n: 'Grass', col: '#7fd86a' }, { c: 's', t: 1, n: 'Sand', col: '#ffe1a0' }, { c: 'p', t: 3, n: 'Dirt path', col: '#c9a070' },
  { c: 'c', t: 4, n: 'Cobblestone', col: '#b9b3ab' }, { c: 'r', t: 5, n: 'Rock', col: '#94877f' }, { c: 'n', t: 6, n: 'Snow', col: '#f4f8ff' },
  { c: 'm', t: 7, n: 'Dark earth', col: '#7a5640' },
] as const;
const T_OF: Record<string, number> = Object.fromEntries(KINDS.map(k => [k.c, k.t])), C_OF: Record<number, string> = Object.fromEntries(KINDS.map(k => [k.t, k.c]));

export type EnemyKind = 'sword' | 'katana' | 'greatsword' | 'dual' | 'dagger' | 'bow' | 'random';
export const ENEMIES: { k: EnemyKind; n: string; d: string }[] = [
  { k: 'sword', n: 'Sword ninja', d: 'An all-rounder' }, { k: 'dual', n: 'Twin-blade ninja', d: 'Fast combos' }, { k: 'katana', n: 'Samurai', d: 'Armoured, slow and hits hard' },
  { k: 'greatsword', n: 'Knight', d: 'Slow, huge hits, hard to stop' }, { k: 'dagger', n: 'Dagger ninja', d: 'Quick, dodges a lot' }, { k: 'bow', n: 'Archer ninja', d: 'Keeps away and shoots' }, { k: 'random', n: 'Surprise me', d: 'A mix' },
];

/** Something placed: a tree, a rock, a building, a bench... k names it in the catalogue (area/props.ts). */
export interface AreaObj { i: string; k: string; x: number; z: number; y?: number; r?: number; s?: number; c?: string; t?: string }
/** Where enemies appear. rs = seconds until a beaten one comes back, 0 = never. */
export interface AreaFoe extends Route { i: string; x: number; z: number; k: EnemyKind; n: number; rad: number; rs: number; hp: number; dmg: number; spd: number; see: number; walk: number; xp: number; coin: number; size: number; race: string; col: string; name: string; /** outfit, '' = what goes with its weapon */ fit?: string }
export interface AreaNpc extends Route { /** what they do for a living (jobs.ts) */ work?: Work; i: string; x: number; z: number; r: number; name: string; app: any; say: string[]; act: 'stand' | 'walk' | 'sit' | 'dance' | 'wave'; rad: number; gift: string; size: number }
/** A doorway to another area ('' = nowhere yet, 'home' = back to the island). */
export interface AreaDoor { i: string; x: number; z: number; r: number; to: string; name: string; look: 'arch' | 'cave' | 'none'; col: string }
/** A treasure chest: each player opens it once. */
export interface AreaChest { i: string; x: number; z: number; r: number; coins: number; item: string }
/** Something that happens when you walk in: a title on screen, or a place that heals you. */
export interface AreaZone { i: string; x: number; z: number; rad: number; k: 'title' | 'heal'; text: string }

export interface AreaDoc {
  v: 1; name: string; blurb: string; listed: boolean; sea: boolean; rocky: boolean;
  /** Time of day in minutes (-1 = the real clock) and weather ('' = the real weather). */
  time: number; sky: string;
  /** Packed heights, ground and water: see packHeights, packKinds and packWater. */
  h: string; g: string; w: number[];
  start: { x: number; z: number; r: number };
  objs: AreaObj[]; foes: AreaFoe[]; npcs: AreaNpc[]; doors: AreaDoor[]; chests: AreaChest[]; zones: AreaZone[];
  /** Fences: "x,z" -> colour * 2 + direction, like the islands'. */
  fence: Record<string, number>;
}
export const MAX = { objs: 1200, foes: 40, spawns: 40, npcs: 24, doors: 16, chests: 40, zones: 40, fence: 1500, lines: 12 };
export const MAX_H = 30, MIN_H = -6;

/* ---------- packing ---------- */
const NH = (GN + 1) * (GN + 1), NC = GN * GN;
const clampN = (v: unknown, lo: number, hi: number, d: number) => { const n = typeof v === 'number' || typeof v === 'string' && v !== '' ? +v : NaN; return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Corner heights as centimetres, two bytes each, in base64 (about 25 KB). */
export function packHeights(h: Float32Array): string {
  const b = new Uint8Array(NH * 2); let s = '';
  for (let i = 0; i < NH; i++) { const v = Math.round(Math.max(MIN_H, Math.min(MAX_H, h[i])) * 100) + 32768; b[i * 2] = v & 255; b[i * 2 + 1] = v >> 8; }
  for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096));
  return btoa(s);
}
export function unpackHeights(str: unknown, out: Float32Array): void {
  let s = ''; try { s = atob(String(str || '')); } catch { /* damaged: flat ground */ }
  for (let i = 0; i < NH; i++) out[i] = s.length >= i * 2 + 2 ? Math.max(MIN_H, Math.min(MAX_H, (s.charCodeAt(i * 2) + s.charCodeAt(i * 2 + 1) * 256 - 32768) / 100)) : 0;
}
/** Ground kinds, run-length encoded: "812g40p". */
export function packKinds(g: Uint8Array): string {
  let out = '', run = 1;
  for (let i = 1; i <= NC; i++) if (i < NC && g[i] === g[i - 1]) run++; else { out += run + (C_OF[g[i - 1]] || 'g'); run = 1; }
  return out;
}
export function unpackKinds(str: unknown, out: Uint8Array): void {
  out.fill(2); let i = 0;
  for (const m of String(str || '').matchAll(/(\d+)([a-z])/g)) { const n = Math.min(+m[1], NC - i); out.fill(T_OF[m[2]] || 2, i, i + n); i += n; if (i >= NC) return; }
}
/** Lake surfaces as pairs of run length and height in centimetres (-9900 = no water). */
export function packWater(w: Float32Array): number[] {
  const out: number[] = []; let run = 1; const q = (i: number) => Math.round(w[i] * 100);
  for (let i = 1; i <= NC; i++) if (i < NC && q(i) === q(i - 1)) run++; else { out.push(run, q(i - 1)); run = 1; }
  return out;
}
export function unpackWater(a: unknown, out: Float32Array): void {
  out.fill(-99); if (!Array.isArray(a)) return;
  for (let k = 0, i = 0; k + 1 < a.length && i < NC; k += 2) { const n = Math.max(0, Math.min(NC - i, a[k] | 0)), y = clampN(a[k + 1], -9900, MAX_H * 100, -9900) / 100; out.fill(y < MIN_H ? -99 : y, i, i + n); i += n; }
}

/* ---------- tidying ---------- */
export const newId = (): string => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
const text = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, n);
const colour = (v: unknown, d: string) => /^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : d;
const one = <T extends string>(v: unknown, list: readonly T[], d: T): T => list.includes(v as T) ? v as T : d;
const list = <T>(v: unknown, max: number, f: (o: any) => T | null): T[] => { const out: T[] = [], ids = new Set<string>(); for (const o of Array.isArray(v) ? v : []) { if (out.length >= max) break; if (!o || typeof o !== 'object') continue; const q = f(o) as any; if (!q) continue; if (ids.has(q.i)) q.i = newId(); ids.add(q.i); out.push(q); } return out; };
const id = (v: unknown) => /^[a-z0-9]{3,16}$/.test(String(v)) ? String(v) : newId();
const at = (o: any) => ({ i: id(o.i), x: r2(clampN(o.x, -47.5, 47.5, 0)), z: r2(clampN(o.z, -47.5, 47.5, 0)) });
const turn = (v: unknown) => r2(clampN(v, -100, 100, 0) % (Math.PI * 2));

export const tidyFoe = (o: any): AreaFoe => ({ ...at(o), k: one(o.k, ENEMIES.map(e => e.k), 'sword'), n: Math.round(clampN(o.n, 1, 8, 1)), rad: r2(clampN(o.rad, 0, 12, 2)), rs: Math.round(clampN(o.rs, 0, 86400, 40)),
  hp: Math.round(clampN(o.hp, 1, 5000, 60)), dmg: r2(clampN(o.dmg, 0, 10, 1)), spd: r2(clampN(o.spd, .3, 2, 1)), see: r2(clampN(o.see, 2, 30, 9)), walk: r2(clampN(o.walk, 0, 15, 3.5)),
  xp: Math.round(clampN(o.xp, 0, 1000, 15)), coin: Math.round(clampN(o.coin, 0, 50, 3)), size: r2(clampN(o.size, .6, 3, 1)), race: text(o.race || 'human', 12), col: colour(o.col, '#2a2630'), name: text(o.name, 24), ...(o.fit ? { fit: text(o.fit, 12) } : {}), ...tidyRoute(o) });
export const tidyNpc = (o: any): AreaNpc => ({ ...at(o), r: turn(o.r), name: text(o.name, 20) || 'Islander', app: o.app && typeof o.app === 'object' && !Array.isArray(o.app) ? o.app : {}, say: (Array.isArray(o.say) ? o.say : []).map((t: unknown) => text(t, 180)).filter(Boolean).slice(0, MAX.lines),
  act: one(o.act, ['stand', 'walk', 'sit', 'dance', 'wave'] as const, 'stand'), rad: r2(clampN(o.rad, 1, 15, 4)), gift: text(o.gift, 16), size: r2(clampN(o.size, .5, 3, 1)), ...tidyRoute(o), ...(tidyWork(o.work) ? { work: tidyWork(o.work) } : {}) });

/** Fills in what's missing, drops what makes no sense, and keeps everything inside its limits. */
export function tidyDoc(d: any): AreaDoc {
  d = d && typeof d === 'object' ? d : {};
  const s = d.start || {}, fence: Record<string, number> = {}; let nf = 0;
  for (const [k, v] of Object.entries(d.fence && typeof d.fence === 'object' ? d.fence : {})) if (/^-?\d{1,2},-?\d{1,2}$/.test(k) && nf++ < MAX.fence) fence[k] = clampN(v, 0, 99, 0) | 0;
  return {
    v: 1, name: text(d.name, 28) || 'New area', blurb: text(d.blurb, 90), listed: d.listed !== false, sea: d.sea !== false, rocky: d.rocky !== false,
    time: Math.round(clampN(d.time, -1, 1439, -1)), sky: one(d.sky, ['', 'sunny', 'cloudy', 'rain', 'storm', 'fog'] as const, ''),
    h: typeof d.h === 'string' ? d.h : '', g: typeof d.g === 'string' ? d.g : '', w: Array.isArray(d.w) ? d.w : [],
    start: { x: r2(clampN(s.x, -45, 45, 0)), z: r2(clampN(s.z, -45, 45, 0)), r: turn(s.r) },
    objs: list(d.objs, MAX.objs, o => { const q: AreaObj = { ...at(o), k: text(o.k, 24) }; if (!q.k) return null; const y = r2(clampN(o.y, -5, 20, 0)), r = turn(o.r), sc = r2(clampN(o.s, .3, 4, 1)); if (y) q.y = y; if (r) q.r = r; if (sc !== 1) q.s = sc; if (o.c && colour(o.c, '')) q.c = o.c; if (o.t) q.t = text(o.t, 80); return q; }),
    foes: list(d.foes, MAX.spawns, tidyFoe), npcs: list(d.npcs, MAX.npcs, tidyNpc),
    doors: list(d.doors, MAX.doors, o => ({ ...at(o), r: turn(o.r), to: /^[a-z0-9-]{0,20}$/.test(String(o.to ?? '')) ? String(o.to ?? '') : '', name: text(o.name, 28), look: one(o.look, ['arch', 'cave', 'none'] as const, 'arch'), col: colour(o.col, '#8f6bff') })),
    chests: list(d.chests, MAX.chests, o => ({ ...at(o), r: turn(o.r), coins: Math.round(clampN(o.coins, 0, 500, 10)), item: text(o.item, 16) })),
    zones: list(d.zones, MAX.zones, o => ({ ...at(o), rad: r2(clampN(o.rad, 1, 20, 4)), k: one(o.k, ['title', 'heal'] as const, 'title'), text: text(o.text, 60) })),
    fence,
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
export function startDoc(kind: string, name: string): AreaDoc {
  const h = new Float32Array(NH), g = new Uint8Array(NC), w = new Float32Array(NC).fill(-99), half = GN / 2, seed = Math.random() * 500;
  const n = (x: number, z: number, f: number) => noise(x * f + seed, z * f + seed * .7);
  const height = (x: number, z: number): number => {
    const d = Math.hypot(x, z), shore = 40 + (n(x, z, .09) - .5) * 7, land = .3 - 2.2 * ease(shore - 5, shore + 3, d);
    if (kind === 'flat') return .3;
    if (kind === 'hills') return land + ease(6, 16, d) * (1 - ease(shore - 12, shore - 3, d)) * n(x, z, .085) * 5;
    if (kind === 'peak') { const up = ease(30, 2, d); return land + up * 13 * (.75 + .25 * n(x, z, .2)) + (n(x, z, .25) - .5) * 1.4 * ease(32, 22, d); }
    if (kind === 'valley') { const wall = ease(26, 41, d + (n(x, z, .12) - .5) * 9); return .3 + wall * (9 + n(x, z, .16) * 9) + n(x, z, .1) * .5; }
    return land + n(x, z, .07) * .5 * (1 - ease(shore - 9, shore - 5, d));
  };
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) h[j * (GN + 1) + i] = height(i - half, j - half);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const y = height(i - half + .5, j - half + .5); g[j * GN + i] = y < .12 ? 1 : (kind === 'peak' && y > 9.5) || (kind === 'valley' && y > 12) ? 6 : 2; }
  const z = kind === 'peak' ? 31 : 0;
  return tidyDoc({ name, sea: kind !== 'flat' && kind !== 'valley', h: packHeights(h), g: packKinds(g), w: packWater(w), start: { x: 0, z, r: kind === 'peak' ? Math.PI : 0 } });
}
