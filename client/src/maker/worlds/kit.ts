// The tools the ready-made worlds are built with (hamilton 2026-12-22): a high, rocky land with areas carved out of it.
// Areas are joined only by narrow passes, so a gate in a pass really does shut off what's behind it. Plain numbers and
// a seed, no scene: the same world comes out every time, and the tests can look at it without a browser.
import { recast } from '../../core/recast';
import type { FindSpot, FindTheme } from '../../core/finds';
import { noise, packHeights, packKinds, packWater, tidyDoc, type AreaDoc, type AreaFoe, type AreaNpc, type AreaObj, type AreaZone } from '../../area/doc';
import { boxOf as planBox, makePlan, onMap, overlaps, ROOM, type Layout, type PlanObj, type Theme } from '../../area/plans';
import { OUTFITS } from '../../entities/appearance';
import { openShops, SHOPS, signFor, type Trade } from '../../area/shops';
import { newWork, type Stop, type Ware, type Work } from '../../area/jobs';
import type { Key, Lock, Loot } from '../../core/locks';

export const N = 384, HALF = N / 2, SEA = -.45, BED = -1.9;
const W = N + 1, TAU = Math.PI * 2;
export type P2 = [number, number];
/** Ground kinds, by number (world/terrain.ts). */
export const SAND = 1, GRASS = 2, DIRT = 3, COBBLE = 4, ROCK = 5, SNOW = 6, MUD = 7;
const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r2 = (v: number) => Math.round(v * 100) / 100;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Distance to a line of points, and how far along it (0 to 1) the closest spot is. */
function toLine(x: number, z: number, pts: P2[]): [number, number] {
  let best = 1e9, at = 0, run = 0, all = 0; for (let i = 1; i < pts.length; i++) all += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (pts.length === 1) return [Math.hypot(x - pts[0][0], z - pts[0][1]), 0];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-6, t = clamp(((x - ax) * dx + (z - az) * dz) / (L * L), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; at = (run + L * t) / (all || 1); } run += L;
  }
  return [best, at];
}

/** For every corner, the closest one that's marked (its number), by sweeping outwards from the marks. */
function nearest(mark: Uint8Array): Int32Array {
  const out = new Int32Array(W * W).fill(-1), far = new Float32Array(W * W).fill(1e9); for (let k = 0; k < mark.length; k++) if (mark[k]) { out[k] = k; far[k] = 0; }
  const look = (k: number, i: number, j: number, m: number) => { const n = out[m]; if (n < 0) return; const d = Math.hypot(n % W - i, Math.floor(n / W) - j); if (d < far[k]) { far[k] = d; out[k] = n; } };
  for (let round = 0; round < 2; round++) for (const e of [1, -1]) for (let p = 0; p <= N; p++) for (let q = 0; q <= N; q++) { const j = e > 0 ? p : N - p, i = e > 0 ? q : N - q, k = j * W + i; for (const [a, b] of [[-e, 0], [0, -e], [-e, -e], [e, -e]]) { const c = i + a, d = j + b; if (c >= 0 && d >= 0 && c <= N && d <= N) look(k, i, j, d * W + c); } }
  return out;
}

/** The room the bigger rocks and wrecks take up, which the plans never use. */
const BULK: Record<string, [number, number]> = { boulder: [1.5, 1.5], cliff: [2.3, 1.3], spire: [1, 1], arch: [2.8, .9], crystal: [.75, .75], shipwreck: [3, 1.5], lookout: [1.1, 1.1], treasure: [.8, .8], pirateship: [5, 2.5], statue: [.8, .8] };
const boxOf = (o: { k: string; x: number; z: number; r?: number; s?: number }) => { const b = planBox(o as PlanObj), q = BULK[o.k], s = o.s || 1; return q ? { ...b, hw: q[0] * s, hd: q[1] * s } : b; };

/** An area you can stand in: round or oval, with a floor at one height. */
export interface Region { x: number; z: number; rx: number; rz: number; y: number; ground: number; name: string }
interface Carve { sd: (x: number, z: number) => number; floor: (x: number, z: number) => number; ground: number; pass?: boolean }
export type Tier = 'easy' | 'normal' | 'tough' | 'elite' | 'boss';
const TIERS: Record<Tier, Partial<AreaFoe>> = {
  easy: { hp: 35, dmg: .6, spd: .85, xp: 8, coin: 3, size: 1, see: 8, rs: 180 }, normal: { hp: 60, dmg: 1, spd: 1, xp: 15, coin: 6, size: 1, see: 9, rs: 180 },
  tough: { hp: 130, dmg: 1.3, spd: 1.05, xp: 35, coin: 15, size: 1.2, see: 10, rs: 300 }, elite: { hp: 280, dmg: 1.5, spd: 1.05, xp: 90, coin: 40, size: 1.5, see: 11, rs: 600 }, boss: { hp: 600, dmg: 1.8, spd: 1, xp: 220, coin: 120, size: 2, see: 14, rs: 900 },
};
export interface Folk { /** the building they work in */ in?: string; fit?: string; col?: string; race?: string; app?: Record<string, unknown>; say?: string[]; after?: string[]; act?: AreaNpc['act']; r?: number; face?: P2; work?: Partial<Work> & { job: Work['job'] }; gift?: string; hold?: string; chat?: boolean; once?: boolean; rad?: number; path?: P2[]; size?: number; safe?: boolean }
export interface Put { r?: number; s?: number; c?: string; t?: string; y?: number; l?: Lock; w?: boolean; g?: string }
export interface Town { x: number; z: number; r: number; hw: number; hd: number; /** where its roads end */ ends: P2[]; g: string }

export class World {
  h = new Float32Array(W * W); g = new Uint8Array(N * N).fill(GRASS); w = new Float32Array(N * N).fill(-99);
  /** How far each corner is from open ground: below 0 inside an area. */
  sd = new Float32Array(W * W).fill(99);
  /** Kept clear: 1 a road, 2 a spot that has to stay open. */
  keep = new Uint8Array(N * N);
  /** Decks over water: bridges and piers. */
  deck = new Uint8Array(N * N);
  objs: AreaObj[] = []; foes: Partial<AreaFoe>[] = []; npcs: Partial<AreaNpc>[] = []; chests: object[] = []; zones: Partial<AreaZone>[] = []; keys: Key[] = []; regions: Region[] = []; finds: FindSpot[] = [];
  private calm: { x: number; z: number; rad: number }[] = [];
  private towns: { x: number; z: number; hw: number; hd: number }[] = [];
  /** The sort of treasure that belongs in this world. */
  private get treasure(): FindTheme { const { style } = this.look; return style === 'fishing' ? 'sea' : style === 'cosy' ? 'wild' : style; }
  start = { x: 0, z: 0, r: 0 }; /** the way out to sea, for the tests */
  private carves: Carve[] = []; private seas: Carve[] = []; private count = 0; private grid = new Map<number, { x: number; z: number; r: number; hw: number; hd: number }[]>(); private a: number;
  constructor(public id: string, public name: string, public blurb: string, public look: { /** the pack its shops are built from */ style: Theme; top: number; topG: number; road: number; sky?: AreaDoc['sky']; time?: number; glow?: boolean }, seed: number) { this.a = seed >>> 0; }
  rnd = (): number => { this.a = (this.a + 0x6d2b79f5) >>> 0; let t = this.a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  pick = <T>(l: readonly T[]): T => l[Math.floor(this.rnd() * l.length)];
  jit = (v: number): number => (this.rnd() - .5) * 2 * v;
  /** A new id. They start with the world's own letter and its edition, so what a player has opened in one world, or in an older version of it, never counts here. */
  nid = (): string => this.id + (this.count++).toString(36).padStart(3, '0');

  /* ---------- the land ---------- */
  /** Carves out an area. wob is how ragged its edge is. */
  area(name: string, x: number, z: number, rx: number, rz: number, y: number, ground = GRASS, wob = 5): Region {
    const s = this.carves.length * 17.3, R = Math.min(rx, rz);
    this.carves.push({ sd: (px, pz) => { const u = (px - x) / rx, v = (pz - z) / rz; return (Math.hypot(u, v) - 1) * R + (noise(px * .09 + s, pz * .09 - s) - .5) * 2 * wob; }, floor: (px, pz) => y + (noise(px * .06 + s, pz * .06) - .5) * .5, ground });
    const r = { x, z, rx, rz, y, ground, name }; this.regions.push(r); return r;
  }
  /** A pass between two areas, w to each side, rising evenly from y0 to y1. Its walls are smooth, so a gate closes it properly. */
  pass(pts: P2[], w: number, y0: number, y1: number, ground = this.look.road): void { this.carves.push({ sd: (x, z) => toLine(x, z, pts)[0] - w, floor: (x, z) => lerp(y0, y1, ease(.08, .92, toLine(x, z, pts)[1])), ground, pass: true }); }
  /** Open water down to the sea's bed: along a line, w to each side. */
  sea(pts: P2[], w: number, wob = 4): void { this.seas.push({ sd: (x, z) => toLine(x, z, pts)[0] - w + (noise(x * .1, z * .1 + 9) - .5) * 2 * wob, floor: () => BED, ground: SAND }); }
  /** Shapes the land from everything carved so far. Everything below works on the result. */
  shape(): void {
    const { top } = this.look, inside = new Uint8Array(W * W), floor = new Float32Array(W * W);
    // inside the areas and the sea's inlets: each one's own floor, with a wall where a lower one is cut into a higher one
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = i - HALF, z = j - HALF, k = j * W + i; let y = 99, near = 99; for (const c of this.carves) { const d = c.sd(x, z); if (d < near) near = d; if (d < 5) { const f = c.floor(x, z); y = Math.min(y, f + 16 * ease(-.6, 4.4, d)); } }
      let sea = 99; for (const c of this.seas) sea = Math.min(sea, c.sd(x, z)); if (near < 0) y = Math.min(y, lerp(BED, y, ease(-1, 9, sea))); else if (sea < 0) y = BED;
      this.sd[k] = Math.min(near, sea); if (this.sd[k] < 0) { inside[k] = 1; floor[k] = y; }
    }
    // outside them: how far it really is to the nearest open ground, so that every wall is sheer from its foot to its top and can't be climbed
    // (corners of rock are rounded off first, as a sharp one is a ramp up its own edge)
    const gap = (k: number, n: number) => n < 0 ? 1e9 : Math.hypot(n % W - k % W, Math.floor(n / W) - Math.floor(k / W)), R = 5.5, first = nearest(inside), core = nearest(inside.map((_, k) => gap(k, first[k]) >= R ? 1 : 0));
    for (let k = 0; k < W * W; k++) if (!inside[k] && gap(k, core[k]) > R) { inside[k] = 1; floor[k] = floor[first[k]]; this.sd[k] = -.2; }
    const next = nearest(inside);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = i - HALF, z = j - HALF, k = j * W + i, high = clamp(top + (noise(x * .035 + 3, z * .035) - .5) * 7 + (noise(x * .13, z * .13 + 5) - .5) * 2.4, 0, 29.5); let y = floor[k];
      if (!inside[k]) { const n = next[k], d = gap(k, n), f = floor[n]; let up = Math.max(high, f + 18.5); if (d < 24) for (const c of this.carves) if (c.sd(x, z) < 26) up = Math.max(up, c.floor(x, z) + 18.5); up = Math.min(29.5, up); this.sd[k] = d; y = f + (lerp(up, high, ease(7, 24, d)) - f) * clamp(d / 4.6, 0, 1); }
      // the outside: cliffs down to the sea all the way round
      const out = Math.max(Math.abs(x), Math.abs(z)) + (noise(x * .05 + 8, z * .05) - .5) * 9 - 184; if (out > -4) y = Math.min(y, lerp(y, BED, ease(-3, 2.5, out)));
      this.h[k] = y;
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = i - HALF + .5, z = j - HALF + .5; let near = 99, kind = this.look.topG; for (const c of this.carves) { const d = c.sd(x, z); if (d < near) { near = d; if (d < 5) kind = c.ground; } if (c.pass && d < -.9) this.keep[k] = 2; }
      this.g[k] = kind;
    }
  }
  /** Steep cells turn to rock, high ones to snow if the world has any, and the water's edge to sand. Called last. */
  private dress(): void {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, a = j * W + i, H = [this.h[a], this.h[a + 1], this.h[a + W], this.h[a + W + 1]], lo = Math.min(...H), hi = Math.max(...H);
      if (hi - lo > 1.05) this.g[k] = ROCK; else if (lo < .12 && this.g[k] !== ROCK && this.w[k] < -90) this.g[k] = SAND; else if (this.w[k] > -90 && lo < this.w[k] && this.g[k] === GRASS) this.g[k] = SAND;
    }
  }
  y(x: number, z: number): number { const fx = clamp(x + HALF, 0, N - .001), fz = clamp(z + HALF, 0, N - .001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = this.h; return lerp(lerp(h[j * W + i], h[j * W + i + 1], u), lerp(h[(j + 1) * W + i], h[(j + 1) * W + i + 1], u), v); }
  cell = (x: number, z: number): number => { const i = Math.floor(x) + HALF, j = Math.floor(z) + HALF; return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  /** The water's surface here, or -99. */
  wet(x: number, z: number): number { const k = this.cell(x, z), y = this.y(x, z); return k >= 0 && this.w[k] > y ? this.w[k] : y < SEA ? SEA : -99; }
  dry(x: number, z: number, by = .3): boolean { return this.wet(x, z) < -90 && this.y(x, z) > SEA + by; }
  steep(x: number, z: number, e = 1): number { return Math.hypot(this.y(x + e, z) - this.y(x - e, z), this.y(x, z + e) - this.y(x, z - e)) / (2 * e); }
  private each(x: number, z: number, r: number, f: (k: number, x: number, z: number) => void): void { for (let j = Math.max(0, Math.floor(z - r) + HALF); j <= Math.min(N, Math.ceil(z + r) + HALF); j++) for (let i = Math.max(0, Math.floor(x - r) + HALF); i <= Math.min(N, Math.ceil(x + r) + HALF); i++) f(j * W + i, i - HALF, j - HALF); }
  /** A round hill, flat for the first flat metres. */
  hill(x: number, z: number, r: number, up: number, flat = 0): void { this.each(x, z, r, (k, a, b) => { const d = Math.hypot(a - x, b - z) + (noise(a * .2, b * .2) - .5) * 1.5; this.h[k] += up * ease(r, flat, d); }); }
  /** A flat-topped rock with sheer sides: something to climb, or to drop off. */
  mesa(x: number, z: number, r: number, up: number, wall = 1.8): void { this.each(x, z, r + 5, (k, a, b) => { const d = Math.hypot(a - x, b - z) + (noise(a * .25, b * .25) - .5) * 2.2; this.h[k] += up * ease(r + wall, r, d); }); }
  /** Brings a patch of ground to one height, easing back over edge metres. */
  level(x: number, z: number, hw: number, hd: number, r: number, y: number, edge = 5): void {
    const c = Math.cos(r), s = Math.sin(r); this.each(x, z, Math.hypot(hw, hd) + edge, (k, a, b) => { const dx = a - x, dz = b - z, u = Math.max(0, Math.abs(dx * c - dz * s) - hw), v = Math.max(0, Math.abs(dx * s + dz * c) - hd), t = ease(edge, 0, Math.hypot(u, v)); if (t > 0 && this.sd[k] < 0) this.h[k] = lerp(this.h[k], y, t); });
  }
  /** A pool with its surface at y (left out: sea level, for low ground). Its bank is brought up to hold it. */
  pond(x: number, z: number, rx: number, rz: number, deep = 1.6, y?: number, wob = .16): void {
    const R = Math.min(rx, rz), at = y ?? SEA, d0 = (a: number, b: number) => (Math.hypot((a - x) / rx, (b - z) / rz) - 1 + (noise(a * .12 + x, b * .12) - .5) * 2 * wob) * R;
    this.each(x, z, Math.max(rx, rz) * 1.3 + 4, (k, a, b) => { const d = d0(a, b); if (y !== undefined && d >= 0 && d < 2.6) this.h[k] = Math.max(this.h[k], y + .25); if (d < 3) this.h[k] = Math.min(this.h[k], lerp(at - deep, Math.max(this.h[k], at + .3), ease(-R * .55, y === undefined ? 3 : .8, d))); });
    if (y !== undefined) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i - HALF + .5, b = j - HALF + .5; if (Math.abs(a - x) < rx * 1.4 && Math.abs(b - z) < rz * 1.4 && d0(a, b) < .3) this.w[j * N + i] = r2(y); }
  }
  /** Dry land in a pond: an islet with a flat top. */
  islet(x: number, z: number, r: number, y = .5): void { this.each(x, z, r + 4, (k, a, b) => { const d = Math.hypot(a - x, b - z) + (noise(a * .3, b * .3) - .5) * 1.2; this.h[k] = Math.max(this.h[k], lerp(this.h[k], y, ease(r + 3, r - .5, d))); }); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (Math.hypot(i - HALF + .5 - x, j - HALF + .5 - z) < r) this.w[j * N + i] = -99; }
  paint(kind: number, x: number, z: number, r: number, wob = 1.2): void { for (let j = Math.floor(z - r - 2); j <= z + r + 2; j++) for (let i = Math.floor(x - r - 2); i <= x + r + 2; i++) { const k = this.cell(i + .5, j + .5); if (k >= 0 && Math.hypot(i + .5 - x, j + .5 - z) + (noise(i * .35, j * .35) - .5) * 2 * wob < r) this.g[k] = kind; } }

  /* ---------- what's in the way ---------- */
  private box(b: { x: number; z: number; r: number; hw: number; hd: number }): void { const m = Math.hypot(b.hw, b.hd) + 1; for (let j = Math.floor((b.z - m) / 8); j <= (b.z + m) / 8; j++) for (let i = Math.floor((b.x - m) / 8); i <= (b.x + m) / 8; i++) { const q = j * 1000 + i, l = this.grid.get(q); if (l) l.push(b); else this.grid.set(q, [b]); } }
  free(x: number, z: number, rad: number, gap = 0): boolean { return this.fits({ x, z, r: 0, hw: rad, hd: rad }, gap); }
  private fits(b: { x: number; z: number; r: number; hw: number; hd: number }, gap: number): boolean { const m = Math.hypot(b.hw, b.hd) + gap; for (let j = Math.floor((b.z - m) / 8); j <= (b.z + m) / 8; j++) for (let i = Math.floor((b.x - m) / 8); i <= (b.x + m) / 8; i++) if (this.grid.get(j * 1000 + i)?.some(q => overlaps(q, b, gap))) return false; return true; }
  /** Keeps a spot open. */
  clear(x: number, z: number, r: number): void { for (let j = Math.floor(z - r); j <= z + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) { const k = this.cell(i + .5, j + .5); if (k >= 0 && Math.hypot(i + .5 - x, j + .5 - z) < r) this.keep[k] = Math.max(this.keep[k], 2); } }
  private onKeep(x: number, z: number, m: number): boolean { for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) { const k = this.cell(x + a, z + b); if (k < 0 || this.keep[k]) return true; } return false; }
  /** The nearest open, level, dry spot to one that was asked for. */
  spot(x: number, z: number, rad = .6, road = true): P2 {
    for (let q = 0; q < 400; q++) { const a = q * 2.4, d = Math.sqrt(q) * .55, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (this.dry(X, Z) && this.sd[(Math.floor(Z) + HALF) * W + Math.floor(X) + HALF] < -.5 && this.steep(X, Z) < .6 && this.free(X, Z, rad, .15) && (road || !this.onKeep(X, Z, rad))) return [r2(X), r2(Z)]; }
    throw new Error(`${this.name}: no room at ${x}, ${z}`);
  }

  /* ---------- objects ---------- */
  /** Puts something down exactly here. */
  put(k: string, x: number, z: number, o: Put = {}): AreaObj {
    const { r = 0, ...rest } = o, q: AreaObj = { i: this.nid(), k, x: r2(x), z: r2(z), ...rest }, t = r2(((r % TAU) + TAU) % TAU); if (t) q.r = t; if (q.s) q.s = r2(q.s); this.objs.push(q); this.box(boxOf(q)); return q;
  }
  /** Puts something down if there's room for it. */
  fit(k: string, x: number, z: number, o: Put = {}, gap = .3, onRoad = false): AreaObj | null {
    const b = boxOf({ k, x, z, r: o.r, s: o.s }), m = Math.max(b.hw, b.hd); if (!this.dry(x, z) || this.steep(x, z) > .75 || !this.fits(b, gap) || (!onRoad && this.onKeep(x, z, m))) return null; return this.put(k, x, z, o);
  }
  /** Scatters things over an area, or wherever where() says. Returns how many found room. */
  scatter(kinds: string[], n: number, at: { x: number; z: number; rx: number; rz: number }, o: { gap?: number; big?: number; where?: (x: number, z: number) => boolean; c?: string[]; tries?: number } = {}): number {
    let got = 0; for (let t = 0; t < n * (o.tries || 14) && got < n; t++) {
      const a = this.rnd() * TAU, d = Math.sqrt(this.rnd()), x = at.x + Math.cos(a) * d * at.rx, z = at.z + Math.sin(a) * d * at.rz, c = this.cell(x, z); if (c < 0 || (o.where && !o.where(x, z))) continue;
      const s = r2(.8 + this.rnd() * .5 * (o.big || 1)); if (this.fit(this.pick(kinds), x, z, { r: this.rnd() * TAU, s, ...(o.c ? { c: this.pick(o.c) } : {}) }, o.gap ?? .5)) got++;
    } return got;
  }
  /** Rocks, bushes and trees along the foot of an area's cliffs, so its edge looks grown rather than cut. */
  foot(kinds: string[], n: number, a: Region): void { this.scatter(kinds, n, { x: a.x, z: a.z, rx: a.rx + 6, rz: a.rz + 6 }, { gap: .2, tries: 60, where: (x, z) => { const d = this.sd[(Math.floor(z) + HALF) * W + Math.floor(x) + HALF]; return d < -1.2 && d > -6; } }); }
  /** Trees up on the high ground, close enough to the edge to be seen from below. Out of reach, so they only frame the view. */
  skyline(kinds: string[], n: number): void { for (let t = 0, got = 0; t < n * 60 && got < n; t++) { const x = this.jit(174), z = this.jit(174), d = this.sd[(Math.floor(z) + HALF) * W + Math.floor(x) + HALF]; if (d < 6 || d > 13 || this.y(x, z) < 12 || this.steep(x, z) > .7 || !this.free(x, z, 1.4, .8)) continue; this.put(this.pick(kinds), x, z, { r: this.rnd() * TAU, s: .95 + this.rnd() * .5 }); got++; } }
  /** A row of the same thing, gap metres apart. */
  row(k: string, a: P2, b: P2, gap: number, o: Put = {}): void { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / gap)); for (let i = 0; i <= n; i++) this.put(k, lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), o); }
  ring(k: string, x: number, z: number, r: number, n: number, o: Put = {}, from = 0): void { for (let i = 0; i < n; i++) { const a = from + i / n * TAU, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; this.put(k, X, Z, { r: a + Math.PI, ...o }); } }
  /** One of the maker's own ready-made builds, with the ground under it made ready. It stays one piece until it's ungrouped. */
  town(theme: Theme, layout: Layout, size: 0 | 1 | 2, seed: number, x: number, z: number, r = 0, y?: number): Town {
    const p = makePlan(theme, layout, size, seed), at = { x, z, r }, g = this.nid(), base = y ?? this.y(x, z); this.level(x, z, p.hw, p.hd, r, base, 6);
    const c = Math.cos(r), s = Math.sin(r), kinds = new Set(['oak', 'beech', 'birch', 'pine', 'palm', 'cherry', 'bamboo', 'bush', 'flowers', 'pebbles', 'reeds', 'cactus', 'roundcactus', 'tumbleweed', 'skull', 'bones']);
    for (const o of p.objs) { const q = onMap(o.x, o.z, at); if (kinds.has(o.k) && (!this.dry(q.x, q.z) || this.steep(q.x, q.z) > .7 || !this.free(q.x, q.z, .5))) continue; const { x: _x, z: _z, k: _k, ...more } = o as PlanObj; this.put(o.k, q.x, q.z, { ...more, r: (o.r || 0) + r, g } as Put); }
    for (let j = Math.floor(z) - 60; j <= z + 60; j++) for (let i = Math.floor(x) - 60; i <= x + 60; i++) {
      const dx = i + .5 - x, dz = j + .5 - z, lx = dx * c - dz * s, lz = dx * s + dz * c, k = this.cell(i + .5, j + .5); if (k < 0) continue;
      for (const q of p.paths) { const vx = q.x1 - q.x0, vz = q.z1 - q.z0, L2 = vx * vx + vz * vz, t = L2 ? ((lx - q.x0) * vx + (lz - q.z0) * vz) / L2 : 0; if (q.field && (t < 0 || t > 1)) continue; const e = clamp(t, 0, 1); if (Math.hypot(lx - q.x0 - vx * e, lz - q.z0 - vz * e) < Math.max(.6, q.w + (q.field ? 0 : (noise(i * .7, j * .7) - .5) * .7))) { this.g[k] = q.field ? MUD : p.path; if (!q.field) this.keep[k] = 1; break; } }
    }
    this.towns.push({ x, z, hw: p.hw, hd: p.hd });
    return { x, z, r, hw: p.hw, hd: p.hd, g, ends: p.paths.filter(q => q.w >= 1 && Math.hypot(q.x1 - q.x0, q.z1 - q.z0) > 6).map(q => { const e = onMap(q.x1, q.z1, at); return [e.x, e.z] as P2; }) };
  }
  /** A square of castle walls with a tower on each corner and a way in at the front. nx, nz: walls along each side. */
  walls(x: number, z: number, nx: number, nz: number, r: number, o: { gate: 'castlegate' | 'torii' | 'gate'; lock?: Lock; c?: string; roof?: string; back?: boolean }): { front: P2; hx: number; hz: number } {
    const X = 1.2 + nx * 2, Z = 1.2 + nz * 2, at = { x, z, r }, g = this.nid(), y = this.y(x, z); this.level(x, z, X + 3, Z + 3, r, y, 5);
    const p = (k: string, a: number, b: number, t: number, q: Put = {}) => { const m = onMap(a, b, at); this.put(k, m.x, m.z, { ...q, r: t + r, g }); }, wc = o.c ? { c: o.c } : {}, tc = o.roof ? { c: o.roof } : {};
    const side = (zz: number, t: number, gate: boolean) => { for (let i = 0; i < nx; i++) { const a = -X + 3.2 + i * 4; if (!gate || Math.abs(a) > 4) p('castlewall', a, zz, t, wc); } };
    const m = onMap(0, Z, at); this.put(o.gate, m.x, m.z, { r, s: r2(4.1 / { castlegate: 3.05, torii: 1.85, gate: 2 }[o.gate]), ...(o.lock ? { l: o.lock } : {}), ...(o.gate === 'castlegate' ? wc : {}) });
    side(Z, 0, true); if (o.back) { const b = onMap(0, -Z, at); this.put(o.gate, b.x, b.z, { r, s: r2(4.1 / { castlegate: 3.05, torii: 1.85, gate: 2 }[o.gate]), ...(o.gate === 'castlegate' ? wc : {}) }); } side(-Z, Math.PI, !!o.back);
    for (let i = 0; i < nz; i++) for (const e of [-1, 1]) p('castlewall', e * X, -Z + 3.2 + i * 4, e * Math.PI / 2, wc); for (const a of [-X, X]) for (const b of [-Z, Z]) p('castletower', a, b, 0, tc);
    const f = onMap(0, Z + 5, at); return { front: [f.x, f.z], hx: X, hz: Z };
  }
  /** A gate filling a pass that's 3.6 wide to each side. r is the way it faces. Rocks up on the cliffs keep climbers from going round it. */
  gate(k: 'torii' | 'gate' | 'castlegate', x: number, z: number, r: number, lock?: Lock, c?: string): AreaObj {
    const s = r2(4.1 / { castlegate: 3.05, torii: 1.85, gate: 2 }[k]), q = this.put(k, x, z, { r, s, ...(lock ? { l: lock } : {}), ...(c ? { c } : {}) });
    if (lock) for (const e of [-1, 1]) this.put('cliff', x + e * Math.cos(r) * 6.5, z - e * Math.sin(r) * 6.5, { r }); this.clear(x, z, 4); return q;
  }
  /** An arched bridge over a channel it digs to fit. r is the way you walk over it. Gives both ends. */
  bridge(x: number, z: number, r: number, c = '#d9443b', y = .5, sealevel = true): [P2, P2] {
    const u: P2 = [Math.sin(r), Math.cos(r)]; this.each(x, z, 12, (k, a, b) => { const dx = a - x, dz = b - z, t = dx * u[0] + dz * u[1], v = Math.abs(dx * u[1] - dz * u[0]); if (v > 7 || Math.abs(t) > 9) return; const want = Math.abs(t) > 2.9 ? y : sealevel ? BED + .5 : this.h[k], m = ease(7, 2.6, v) * ease(9, 6.5, Math.abs(t)); this.h[k] = lerp(this.h[k], want, m); });
    this.put('o_bridge', x, z, { r: r - Math.PI / 2, c }); this.decks(x, z, r, 1.2, 4.2); const e = 5.2; return [[x - u[0] * e, z - u[1] * e], [x + u[0] * e, z + u[1] * e]];
  }
  private decks(x: number, z: number, r: number, hw: number, hl: number): void { for (let t = -hl; t <= hl; t += .4) for (let v = -hw; v <= hw; v += .4) { const k = this.cell(x + Math.sin(r) * t + Math.cos(r) * v, z + Math.cos(r) * t - Math.sin(r) * v); if (k >= 0) { this.deck[k] = 1; this.keep[k] = 1; } } }
  /** A wooden pier or boardwalk from one spot to another, laid from 16 m docks. */
  pier(a: P2, b: P2): void { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil((L - .2) / 15.9)); for (let i = 0; i < n; i++) { const t = n === 1 ? .5 : (8 + i * (L - 16) / (n - 1)) / L, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); this.put('dock', x, z, { r: r - Math.PI / 2 }); this.decks(x, z, r, 1.5, 8); } }
  /** A gate part of the way (t, 0 to 1) from one spot to another, facing along the line. */
  gateOn(a: P2, b: P2, t: number, k: 'torii' | 'gate' | 'castlegate', lock?: Lock, c?: string): P2 { const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); this.gate(k, x, z, Math.atan2(a[0] - b[0], a[1] - b[1]), lock, c); return [x, z]; }
  /** A circle of the same thing standing shoulder to shoulder, with gaps to walk through. Gaps are angles; 0 is south, a quarter turn is east. */
  hedge(k: string, x: number, z: number, r: number, gap: number, holes: number[], wide = 4.5, o: Put = {}): void { const n = Math.round(TAU * r / gap); for (let i = 0; i < n; i++) { const a = i / n * TAU; if (holes.some(q => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * r < wide / 2 + .8)) continue; const X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (this.dry(X, Z)) this.put(k, X, Z, { r: this.rnd() * TAU, s: 1.85 + this.rnd() * .3, ...o }); } }
  /** The end of a town's roads closest to a spot. */
  from(t: Town, p: P2): P2 { return [...t.ends].sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]))[0]; }
  /** A waterfall against the cliff that's found by heading r from a spot. */
  cascade(x: number, z: number, r: number, s = 2): void { for (let q = 0; q < 60; q++) { const X = x + Math.sin(r) * q, Z = z + Math.cos(r) * q; if (this.sd[(Math.round(Z) + HALF) * W + Math.round(X) + HALF] > -.6) { this.put('waterfall', X, Z, { r: r + Math.PI, s }); return; } } }
  /** Puts something on the water, where it floats. */
  float(k: string, x: number, z: number, o: Put = {}): void { this.put(k, x, z, o); }

  /* ---------- roads ---------- */
  /** A road from one spot to another that finds its own way round cliffs, water and buildings, with an even slope. */
  road(from: P2, to: P2, wide = 1.5, kind = this.look.road, bare = false): P2[] {
    const C = 2, M = N / C, at = (p: P2) => clamp(Math.floor((p[1] + HALF) / C), 0, M - 1) * M + clamp(Math.floor((p[0] + HALF) / C), 0, M - 1), mid = (k: number): P2 => [(k % M + .5) * C - HALF, (Math.floor(k / M) + .5) * C - HALF];
    const s = at(from), t = at(to), cost = new Float32Array(M * M).fill(1e9), prev = new Int32Array(M * M).fill(-1), heap: [number, number][] = [[0, s]], T = mid(t); cost[s] = 0;
    const push = (e: [number, number]) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const o = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; for (let i = 0; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return o; };
    const memo = new Float32Array(M * M).fill(-1), toll = (k: number): number => { if (memo[k] >= 0) return memo[k]; const [x, z] = mid(k), c = this.cell(x, z); let v = 1; if (this.sd[(Math.floor(z) + HALF) * W + Math.floor(x) + HALF] > 0) v = 1e6; else if (this.deck[c]) v = .8; else if (!this.dry(x, z, .1)) v = 1e6; else { const e = this.steep(x, z); v = e > 1 ? 1e6 : 1 + e * 7; if (!this.free(x, z, .7)) v += 60; else if (!this.free(x, z, 1.6)) v += 3; if (this.keep[c] === 1) v *= .45; v += noise(x * .11, z * .11) * 1.4; } return memo[k] = v; };
    while (heap.length) {
      const [, k] = pop(); if (k === t) break; const i = k % M, j = Math.floor(k / M);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = i + a, q = j + b; if (p < 1 || q < 1 || p >= M - 1 || q >= M - 1) continue; const n = q * M + p, w = toll(n); if (w > 1e5 && n !== t) continue; const c = cost[k] + w * Math.hypot(a, b); if (c < cost[n]) { cost[n] = c; prev[n] = k; const m = mid(n); push([c + Math.hypot(m[0] - T[0], m[1] - T[1]) / C * .45, n]); } }
    }
    if (prev[t] < 0 && s !== t) throw new Error(`${this.name}: no way from ${from} to ${to}`);
    let pts: P2[] = [to]; for (let k = prev[t]; k >= 0 && k !== s; k = prev[k]) pts.push(mid(k)); pts.push(from); pts.reverse();
    pts = pts.filter((_, i) => i === 0 || i === pts.length - 1 || i % 2 === 0); for (let n = 0; n < 2; n++) { const q: P2[] = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; q.push([lerp(a[0], b[0], .25), lerp(a[1], b[1], .25)], [lerp(a[0], b[0], .75), lerp(a[1], b[1], .75)]); } q.push(pts[pts.length - 1]); pts = q; }
    const way: P2[] = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L)); for (let q = 0; q < n; q++) way.push([lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)]); } way.push(to);
    if (!bare) this.lay(way, wide, kind); return way;
  }
  /** Grades and paints a road along a line of close points. */
  private lay(way: P2[], wide: number, kind: number): void {
    let ys = way.map(p => this.y(p[0], p[1])); for (let n = 0; n < 12; n++) ys = ys.map((v, i) => i < 1 || i > ys.length - 2 ? v : (ys[i - 1] + v * 2 + ys[i + 1]) / 4);
    const near = new Map<number, [number, number]>(); way.forEach((p, i) => { const wet = !this.dry(p[0], p[1], .1); if (wet) return; this.each(p[0], p[1], wide + 3.5, (k, a, b) => { const d = Math.hypot(a - p[0], b - p[1]), o = near.get(k); if (!o || d < o[0]) near.set(k, [d, ys[i]]); }); });
    for (const [k, [d, y]] of near) if (this.sd[k] < 1 && this.h[k] > 0) this.h[k] = lerp(this.h[k], y, ease(wide + 3.2, wide + .3, d));
    for (const p of way) for (let j = Math.floor(p[1] - wide - 1); j <= p[1] + wide + 1; j++) for (let i = Math.floor(p[0] - wide - 1); i <= p[0] + wide + 1; i++) { const k = this.cell(i + .5, j + .5), d = Math.hypot(i + .5 - p[0], j + .5 - p[1]); if (k < 0 || !this.dry(i + .5, j + .5, .1)) continue; if (d < wide + .7) this.keep[k] = Math.max(this.keep[k], 1); if (d < wide + (noise(i * .6, j * .6) - .5) * .9) this.g[k] = kind; }
  }
  /** Things down both sides of a road, every so many metres, turned to face it. */
  along(way: P2[], kinds: string[], every: number, off: number, o: Put & { one?: boolean } = {}): void {
    const { one, ...q } = o; let run = every * .6, e = 1; for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1], way[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; run += L; if (run < every) continue; run = 0; const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, k = this.pick(kinds); e = -e; for (const s of one ? [e] : [1, -1]) { const x = b[0] + nx * off * s, z = b[1] + nz * off * s; this.fit(k, x, z, { ...q, r: Math.atan2(b[0] - x, b[1] - z) }, .1, true); } }
  }

  /* ---------- people, enemies, chests ---------- */
  key(id: string, n: string, c: string): string { this.keys.push({ i: this.id + id, n, c }); return this.id + id; }
  person(name: string, x: number, z: number, o: Folk = {}): void {
    const [X, Z] = this.spot(x, z, .55), fit = o.fit ? OUTFITS[o.fit] : null, act = o.act || (o.path ? 'walk' : 'stand'), r = o.face ? Math.atan2(o.face[0] - X, o.face[1] - Z) : o.r ?? 0;
    const app: Record<string, unknown> = { race: o.race || 'human', ...(fit ? { ...fit.wear, ...fit.cols } : {}), ...(o.col ? { topC: o.col } : {}), ...o.app };
    this.npcs.push({ i: this.nid(), x: X, z: Z, r: r2(r), name, app, say: o.say || [], act, ...(o.after ? { after: o.after } : {}), ...(o.gift ? { gift: o.gift } : {}), ...(o.hold ? { hold: o.hold } : {}), ...(o.chat ? { talk: 'chat' as const } : {}), ...(o.once ? { once: true } : {}), ...(o.in ? { in: o.in } : {}), ...(o.safe || o.work || o.gift ? { safe: true } : {}), rad: o.rad || 4, size: o.size || 1, ...(o.path ? { mv: 'path' as const, back: true, path: o.path.map(([a, b]): Stop => { const q = this.spot(a, b, .5); return { x: q[0], z: q[1], w: 3 }; }) } : act === 'walk' ? { mv: 'area' as const } : {}), ...(o.work ? { work: { ...newWork(o.work.job), ...o.work } as Work } : {}) });
    if (act !== 'walk') { this.box({ x: X, z: Z, r: 0, hw: .5, hd: .5 }); this.clear(X, Z, 1.3); }
  }
  foe(tier: Tier, k: AreaFoe['k'], x: number, z: number, o: Partial<AreaFoe> & { drops?: Loot[] } = {}): void {
    const n = o.n || 1, [X, Z] = this.spot(x, z, n > 1 ? 1.6 : .9); this.foes.push({ i: this.nid(), k, n, rad: n > 1 ? 2.2 : 0, walk: tier === 'boss' ? 2 : 3.5, race: 'human', col: '#2a2630', name: '', ...TIERS[tier], ...(o.name ? { lv: tier === 'boss' ? 3 : (o.hp || TIERS[tier].hp!) >= 300 ? 2 : 1 } : {}), ...o, x: X, z: Z }); // named ones carry a better weapon the further in they are: uncommon, then rare, then the boss's legendary
    if (tier === 'boss' || tier === 'elite') this.clear(X, Z, tier === 'boss' ? 8 : 6); // room to fight in
  }
  chest(x: number, z: number, coins: number, item = '', face?: P2): P2 { const [X, Z] = this.spot(x, z, .8), r = face ? Math.atan2(face[0] - X, face[1] - Z) : 0; this.chests.push({ i: this.nid(), x: X, z: Z, r: r2(r), coins, item }); this.box({ x: X, z: Z, r: 0, hw: .7, hd: .6 }); this.clear(X, Z, 1.6); return [X, Z]; }
  title(text: string, x: number, z: number, rad: number): void { this.zones.push({ i: this.nid(), x, z, rad: Math.min(20, rad), k: 'title', text }); }
  /** One thing standing in a little open ground. */
  glade(k: string, x: number, z: number, rad = 2.4): void { const [X, Z] = this.spot(x, z, 1); this.put(k, X, Z); this.clear(X, Z, rad); }
  sign(t: string, x: number, z: number, face: P2): void { const [X, Z] = this.spot(x, z, .5, true); this.put('sign', X, Z, { t, r: Math.atan2(face[0] - X, face[1] - Z) }); }

  /** A shop put exactly here with its keeper inside, for places too wild to find a home to turn into one. */
  shop(name: string, x: number, z: number, r: number, o: Folk & { work: NonNullable<Folk['work']> }): void {
    const t = o.work.job as Trade, [, D] = ROOM[SHOPS[t].k]; this.level(x, z, 2.6, 3.6, r, this.y(x, z), 3);
    const q = this.put(SHOPS[t].k, x, z, { r, t: signFor(t, name) }); q.v = this.look.style; const d = D + 1.3, front: P2 = [x + Math.sin(r) * d, z + Math.cos(r) * d]; this.clear(front[0], front[1], 1.6); this.person(name, front[0], front[1], { ...o, r, in: q.i });
  }
  /** No weapons here. Enemies have to be a good way off. */
  peace(x: number, z: number, rad: number): void { this.calm.push({ x, z, rad }); }
  /** What makes a pier a harbour: lamps and goods on the shore, small boats beside it, and nothing where the ship comes in.
   *  a is the pier's landward end, b its seaward one. */
  harbour(a: P2, b: P2, o: { lamp: string; goods: string[]; boats: string[]; flag: string }): void {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), sx = (b[0] - a[0]) / L, sz = (b[1] - a[1]) / L, at = (u: number, v: number): P2 => [a[0] + sx * u - sz * v, a[1] + sz * u + sx * v], r = Math.atan2(sx, sz);
    this.pier(a, b); for (const e of [-1, 1]) { this.fit(o.lamp, ...at(-2.8, e * 3.2), { r }, .1, true); this.fit(o.flag, ...at(-4.5, e * 4.4), { r: r + Math.PI }, .1, true); }
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) this.fit(this.pick(o.goods), ...at(-2.5 - this.rnd() * 3.5, e * (5.5 + i * 1.9)), { r: this.rnd() * TAU }, .15);
    o.boats.forEach((k, i) => { const [x, z] = at(6.5 + (i >> 1) * 3.5, (i % 2 ? 1 : -1) * (6.5 + (i >> 1) * 3)); if (!this.dry(x, z) && this.y(x, z) < SEA - .3) this.float(k, x, z, { r }); });
    for (const e of [-1, 1]) { const [x, z] = at(L + 1, e * 11); if (this.y(x, z) < SEA - .5) this.float('buoy', x, z); }
  }
  /** Rows of trees that can bear fruit, for eating and for making friends with. */
  orchard(k: string, x: number, z: number, nx: number, nz: number, gap = 3.6): void { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) this.fit(k, x + (i - (nx - 1) / 2) * gap, z + (j - (nz - 1) / 2) * gap, { r: this.rnd() * TAU, s: 1 }, .2); }
  /** One rare treasure in a hidden corner. It takes most of a day to come back. */
  gem(k: string, x: number, z: number): void { const [X, Z] = this.spot(x, z, .8); this.finds.push({ i: this.nid(), x: X, z: Z, rad: .5, n: 1, k: 't:' + k, back: 720 }); this.clear(X, Z, 1.2); }

  /** Everyone with a trade gets a shop: a home nearby becomes it, or one goes up beside them. */
  private shops(): void {
    const left = openShops(this.objs, this.npcs, { style: this.look.style, id: this.nid, spare: 40, free: (x, z, r, hw, hd) => {
      const c = Math.cos(r), s = Math.sin(r), front: P2 = [x + s * (hd + 1.2), z + c * (hd + 1.2)]; if (!this.fits({ x, z, r, hw, hd }, .4) || !this.free(front[0], front[1], .7) || !this.dry(front[0], front[1])) return false;
      const y = this.y(x, z); return [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, hd + 1.2]].every(([a, b]) => { const X = x + a * c + b * s, Z = z - a * s + b * c; return this.dry(X, Z) && Math.abs(this.y(X, Z) - y) < .45 && !this.deck[this.cell(X, Z)]; });
    } }); if (left.length) throw new Error(`${this.name}: no shop for ${left.map(n => n.name).join(', ')}`);
  }
  /** Little treasures in every area: some beside its roads, and as many off them, for whoever paints in the whole map. */
  private scatterFinds(): void {
    const at: P2[] = []; for (const q of this.regions) {
      const want = clamp(Math.round(q.rx * q.rz / 330), 3, 8); for (let t = 0, got = 0; t < 900 && got < want; t++) {
        const a = this.rnd() * TAU, d = Math.sqrt(this.rnd()), x = r2(q.x + Math.cos(a) * d * q.rx), z = r2(q.z + Math.sin(a) * d * q.rz), k = this.cell(x, z); if (k < 0 || this.sd[(Math.floor(z) + HALF) * W + Math.floor(x) + HALF] > -3.5 || !this.dry(x, z, .2) || this.steep(x, z) > .5 || !this.free(x, z, .8)) continue;
        if (t < 600 && (this.keep[k] === 1) !== (got % 2 === 0)) continue; if (at.some(p => Math.hypot(p[0] - x, p[1] - z) < 15)) continue;
        at.push([x, z]); got++; this.finds.push({ i: this.nid(), x, z, rad: 6, n: this.rnd() < .7 ? 1 : 2, k: this.rnd() < .25 ? 'wild' : this.treasure, back: 30 });
      }
    }
  }
  /** Weapons stay away in every town with people in it, as far out as the nearest enemy allows. */
  private calmTowns(): void {
    for (const c of this.calm) { const f = this.foes.find(f => Math.hypot(f.x! - c.x, f.z! - c.z) < c.rad + (f.rad || 0) + 5); if (f) throw new Error(`${this.name}: an enemy at ${f.x}, ${f.z} is too close to a place of peace`); this.zones.push({ i: this.nid(), ...c, k: 'peace', text: '' }); }
    for (const t of this.towns) {
      let rad = Math.min(60, Math.max(t.hw, t.hd) + 3); for (const f of this.foes) rad = Math.min(rad, Math.hypot(f.x! - t.x, f.z! - t.z) - (f.rad || 0) - 6);
      if (rad < 9 || !this.npcs.some(p => Math.hypot(p.x! - t.x, p.z! - t.z) < rad)) continue;
      this.zones.push({ i: this.nid(), x: t.x, z: t.z, rad: Math.floor(rad * 2) / 2, k: 'peace', text: '' });
    }
  }
  /** With plain, before any creatures moved in: how the maker's older copies look. */
  doc(plain = false): AreaDoc {
    this.shops(); this.dress(); this.scatterFinds(); this.calmTowns(); const { sky = '', time = -1, glow } = this.look;
    const d = tidyDoc({ n: N, name: this.name, blurb: this.blurb, listed: true, sea: true, rocky: true, sky, time, ...(glow ? { glow } : {}), h: packHeights(this.h), g: packKinds(this.g), w: packWater(this.w), start: this.start, objs: this.objs, foes: this.foes, npcs: this.npcs, doors: [], chests: this.chests, zones: this.zones, finds: this.finds, fence: {}, keys: this.keys });
    return plain ? d : (recast(d) ?? d) as AreaDoc; // creatures take the place of some of the fighters
  }
}
export const need = (key: string): Lock => ({ k: 'key', n: 1, key });
export const pay = (n: number): Lock => ({ k: 'coin', n, key: '', pay: true });
export const level = (n: number): Lock => ({ k: 'lv', n, key: '' });
export const drop = (key: string): Loot => ({ k: 'k:' + key, p: 100 });
export const sells = (...l: [string, number][]): Ware[] => l.map(([k, p]) => ({ k, p }));
export { ROOM };
