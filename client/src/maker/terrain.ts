// The world maker's ground tools: finding the spot under the pointer, and every brush that shapes, paints and floods the land.
import * as THREE from 'three';
import { GN, GO } from '../world/ground';
import { landY } from '../world/terrain';
import { AREA, NO_WATER, SEA_Y, MAX_SLOPE, waterAt } from '../area/state';
import { MAX_H, MIN_H, noise } from '../area/doc';
import { reshape, settleLakes, repaint, seatAll, drawRim } from '../area/build';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export type LandTool = 'raise' | 'lower' | 'smooth' | 'flat' | 'level' | 'rough' | 'ramp';
export type WaterTool = 'dig' | 'river' | 'fill' | 'dry';
export interface Brush { size: number; power: number; hard: boolean }

/** Where a ray from the camera meets the ground, or null if it misses the area. */
export function groundUnder(o: THREE.Vector3, d: THREE.Vector3): THREE.Vector3 | null {
  const p = new THREE.Vector3(); let last = 0;
  for (let t = 0; t < 320 + GN * 2; t += .5) {
    p.copy(o).addScaledVector(d, t);
    if (Math.abs(p.x) > GO + 40 || Math.abs(p.z) > GO + 40) { if (t > 60) return null; last = t; continue; }
    if (p.y < landY(p.x, p.z)) {
      let a = last, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; p.copy(o).addScaledVector(d, m); if (p.y < landY(p.x, p.z)) b = m; else a = m; }
      p.copy(o).addScaledVector(d, b); return Math.max(Math.abs(p.x), Math.abs(p.z)) < GO - .5 ? p : null;
    }
    last = t;
  }
  return null;
}

/** Calls f for every corner under the brush with how strongly it counts, 0 to 1. */
function corners(x: number, z: number, b: Brush, f: (k: number, w: number, cx: number, cz: number) => void): void {
  const W = GN + 1;
  const r = b.size, i0 = Math.max(0, Math.floor(x - r + GO)), i1 = Math.min(GN, Math.ceil(x + r + GO)), j0 = Math.max(0, Math.floor(z - r + GO)), j1 = Math.min(GN, Math.ceil(z + r + GO));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const d = Math.hypot(i - GO - x, j - GO - z) / r; if (d >= 1) continue;
    f(j * W + i, b.hard ? 1 : .5 + .5 * Math.cos(d * Math.PI), i - GO, j - GO);
  }
}
/** The same for cells, by their middles. */
function cells(x: number, z: number, r: number, f: (k: number) => void): void {
  const R = Math.max(r, .72); // the smallest brush still covers the cell you point at
  for (let j = Math.max(0, Math.floor(z - R + GO)); j <= Math.min(GN - 1, Math.floor(z + R + GO)); j++) for (let i = Math.max(0, Math.floor(x - R + GO)); i <= Math.min(GN - 1, Math.floor(x + R + GO)); i++)
    if (Math.hypot(i + .5 - GO - x, j + .5 - GO - z) < R) f(j * GN + i);
}

let anyWater = false, seatT = 0, touched = false;
/** Shows an edit around x,z straight away; the slower follow-up work waits for settle(). */
function show(x: number, z: number, r: number): void {
  touched = true; reshape(Math.floor(x - r + GO) - 1, Math.floor(z - r + GO) - 1, Math.ceil(x + r + GO) + 1, Math.ceil(z + r + GO) + 1);
  const n = performance.now(), due = n - seatT > 160; if (anyWater && (due || GN <= 96)) settleLakes();
  if (due) { seatT = n; seatAll(x, z, r + 2); }
}
/** A stroke ended: everything catches up with the new ground. */
export function settle(): void { if (!touched) return; touched = false; settleLakes(); repaint(); seatAll(); drawRim(); steepness(steepOn); }
/** The whole ground at once (undo, opening an area). */
export function showAll(): void { reshape(); touched = true; settle(); }

let level = 0;
const start = new THREE.Vector3();
/** A stroke begins: some brushes remember the height they started at. */
export function begin(x: number, z: number): void { const w = waterAt(x, z); wetY = w > landY(x, z) + .05 ? w : NO_WATER; level = landY(x, z); start.set(x, level, z); anyWater = AREA.w.some(v => v > NO_WATER + 1); riverY = 99; }

export function sculpt(t: LandTool, x: number, z: number, b: Brush, target: number, dt: number): void {
  const { h } = AREA, W = GN + 1, P = b.power, put = (k: number, v: number) => { h[k] = clamp(v, MIN_H, MAX_H); };
  if (t === 'ramp') return;
  if (t === 'smooth') {
    const old = h.slice();
    corners(x, z, b, (k, w) => { const i = k % W, j = (k - i) / W; let s = 0, n = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) if (i + p >= 0 && i + p < W && j + q >= 0 && j + q < W) { s += old[(j + q) * W + i + p]; n++; } put(k, h[k] + (s / n - h[k]) * Math.min(1, w * P * dt * 5)); });
  } else corners(x, z, b, (k, w, cx, cz) => {
    if (t === 'raise') put(k, h[k] + w * P * dt * 5);
    else if (t === 'lower') put(k, h[k] - w * P * dt * 5);
    else if (t === 'flat') put(k, h[k] + (level - h[k]) * Math.min(1, w * P * dt * 9));
    else if (t === 'level') put(k, b.hard ? target : h[k] + (target - h[k]) * Math.min(1, w * P * dt * 9));
    else put(k, h[k] + (noise(cx * .45 + 7, cz * .45 + 3) + noise(cx * 1.1, cz * 1.1) * .5 - .75) * w * P * dt * 6);
  });
  show(x, z, b.size);
}
/** A straight slope from where the stroke began to where it ended, as wide as the brush. */
export function ramp(x: number, z: number, b: Brush): void {
  const W = GN + 1;
  const dx = x - start.x, dz = z - start.z, L = Math.hypot(dx, dz); if (L < 1) return;
  const y1 = landY(x, z), ux = dx / L, uz = dz / L, r = Math.max(1, b.size * .6);
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) {
    const px = i - GO - start.x, pz = j - GO - start.z, u = px * ux + pz * uz, v = Math.abs(px * uz - pz * ux); if (u < -.6 || u > L + .6 || v > r + 1.5) continue;
    const k = j * W + i, y = start.y + (y1 - start.y) * clamp(u / L, 0, 1), w = b.hard ? (v <= r ? 1 : 0) : clamp((r + 1.5 - v) / 1.5, 0, 1); AREA.h[k] += (y - AREA.h[k]) * w;
  }
  const g = (v: number) => Math.floor(v + GO), m = r + 3;
  reshape(g(Math.min(x, start.x) - m), g(Math.min(z, start.z) - m), g(Math.max(x, start.x) + m), g(Math.max(z, start.z) + m)); touched = true;
}
export function paintCells(t: number, x: number, z: number, r: number): void { let hit = false; cells(x, z, r, k => { if (AREA.g[k] !== t) { AREA.g[k] = t; hit = true; } }); if (hit) repaint(); }
export function paintAll(t: number): void { AREA.g.fill(t); repaint(); }

/* ---------- under a ready-made build ---------- */
interface Spot { x: number; z: number; r: number }
/** How far a point is outside a turned box, 0 inside it. */
const outside = (x: number, z: number, at: Spot, hw: number, hd: number) => { const c = Math.cos(at.r), s = Math.sin(at.r), dx = x - at.x, dz = z - at.z, u = Math.abs(dx * c - dz * s) - hw, v = Math.abs(dx * s + dz * c) - hd; return Math.hypot(Math.max(0, u), Math.max(0, v)); };
/** The height a build's ground is levelled to: the middle one of what's there, and never under water. */
export function levelFor(at: Spot, hw: number, hd: number): number {
  const c = Math.cos(at.r), s = Math.sin(at.r), ys: number[] = []; let wet = AREA.doc!.sea ? SEA_Y + .75 : -99;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const u = i / 4 * hw, v = j / 4 * hd, x = at.x + u * c + v * s, z = at.z - u * s + v * c; if (Math.abs(x) > GO - 1 || Math.abs(z) > GO - 1) continue; ys.push(landY(x, z)); const w = waterAt(x, z); if (w > landY(x, z) + .05) wet = Math.max(wet, w + .4); }
  ys.sort((a, b) => a - b); return Math.max(ys[ys.length >> 1] ?? .3, wet);
}
/** Levels the ground under a build. Around it the land eases back to how it was, over a longer way where there's more to make up. */
export function levelUnder(at: Spot, hw: number, hd: number, y: number): void {
  const W = GN + 1; let most = 0; const near: [number, number][] = [];
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const d = outside(i - GO, j - GO, at, hw, hd); if (d > 16) continue; const k = j * W + i; near.push([k, d]); if (d < 5) most = Math.max(most, Math.abs(AREA.h[k] - y)); }
  const m = clamp(most * 2.2, 4, 16); for (const [k, d] of near) { const t = clamp(1 - d / m, 0, 1), w = t * t * (3 - 2 * t); AREA.h[k] = clamp(AREA.h[k] + (y - AREA.h[k]) * w, MIN_H, MAX_H); }
  touched = true;
}
/** Paints a build's paths, a little ragged at the edges. */
export function paintPaths(paths: { x0: number; z0: number; x1: number; z1: number; w: number; field?: boolean }[], kind: number, at: Spot): void {
  const c = Math.cos(at.r), s = Math.sin(at.r);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const dx = i + .5 - GO - at.x, dz = j + .5 - GO - at.z; if (Math.hypot(dx, dz) > 90) continue; const x = dx * c - dz * s, z = dx * s + dz * c;
    for (const p of paths) {
      const lx = p.x1 - p.x0, lz = p.z1 - p.z0, L2 = lx * lx + lz * lz, t = L2 ? ((x - p.x0) * lx + (z - p.z0) * lz) / L2 : 0; if (p.field && (t < 0 || t > 1)) continue;
      const q = clamp(t, 0, 1), d = Math.hypot(x - p.x0 - lx * q, z - p.z0 - lz * q); if (d < Math.max(.6, p.w + (p.field ? 0 : (noise(i * .7, j * .7) - .5) * .7))) { AREA.g[j * GN + i] = p.field ? 7 : kind; break; }
    }
  }
  touched = true;
}

/* ---------- water ---------- */
let riverY = 99;
/** The surface a stroke began on, when it began in water: it carries on at that height rather than starting a pool on the bed. */
let wetY = NO_WATER;
/** Digs a bed and fills it: a lake stays at the height you began at, a river steps down as the land does. */
export function dig(river: boolean, x: number, z: number, b: Brush, depth: number): void {
  const W = GN + 1;
  const here = landY(x, z); let y: number;
  if (river) {
    if (riverY > 90) riverY = wetY > NO_WATER ? wetY : here - .2;
    let bank = 99; // the lowest dry ground beside it: when that drops away, so does the river
    for (let q = 0; q < 10; q++) { const a = q / 10 * Math.PI * 2, px = x + Math.cos(a) * (b.size + 1.3), pz = z + Math.sin(a) * (b.size + 1.3); if (waterAt(px, pz) < landY(px, pz)) bank = Math.min(bank, landY(px, pz)); }
    if (bank - .2 < riverY - .4) riverY = bank - .2;
    y = riverY;
  } else y = wetY > NO_WATER ? wetY : level - .2;
  if (AREA.doc!.sea && y < SEA_Y + .12) y = NO_WATER; // down at sea level the sea fills it
  anyWater = true;
  corners(x, z, { ...b, size: b.size + .4 }, (k, w) => { const bed = (y > NO_WATER ? y : SEA_Y) - depth * Math.min(1, w * 1.8); if (w > .12 && AREA.h[k] > bed) AREA.h[k] = Math.max(MIN_H, bed); });
  if (y > NO_WATER) cells(x, z, b.size, k => { const i = k % GN, j = (k - i) / GN, a = j * W + i, m = Math.min(AREA.h[a], AREA.h[a + 1], AREA.h[a + W], AREA.h[a + W + 1]); if (m < y && !(river && AREA.w[k] > NO_WATER + 1 && AREA.w[k] <= y)) AREA.w[k] = y; });
  show(x, z, b.size + 1);
}
export function dry(x: number, z: number, r: number): void { cells(x, z, r, k => { AREA.w[k] = NO_WATER; }); touched = true; settleLakes(); }
/** Fills the hollow under a spot with water, up to `up` metres above the ground there. False if it would run off the edge. */
export function flood(x: number, z: number, up: number): boolean {
  const W = GN + 1;
  const y = Math.round((landY(x, z) + up) * 100) / 100, seen = new Set<number>(), q = [(Math.floor(z) + GO) * GN + Math.floor(x) + GO];
  while (q.length) {
    const k = q.pop()!; if (seen.has(k)) continue; const i = k % GN, j = (k - i) / GN, a = j * W + i;
    if (Math.min(AREA.h[a], AREA.h[a + 1], AREA.h[a + W], AREA.h[a + W + 1]) >= y) continue;
    if (i < 2 || j < 2 || i > GN - 3 || j > GN - 3) return false;
    seen.add(k); q.push(k - 1, k + 1, k - GN, k + GN);
  }
  if (!seen.size) return false;
  for (const k of seen) AREA.w[k] = y;
  touched = true; anyWater = true; return true;
}

/* ---------- what's too steep ---------- */
let steepM: THREE.Mesh | null = null, steepOn = false;
/** Red over every slope a player can't walk up. */
export function steepness(on: boolean, scene?: THREE.Object3D): void {
  const W = GN + 1;
  steepOn = on; if (scene && !steepM) { steepM = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ff3b4e', transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); steepM.renderOrder = 3; steepM.frustumCulled = false; scene.add(steepM); }
  if (!steepM) return; steepM.visible = on; if (!on) return;
  const pos: number[] = [], h = AREA.h;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const a = j * W + i, H = [h[a], h[a + 1], h[a + W], h[a + W + 1]], gx = (H[1] + H[3] - H[0] - H[2]) / 2, gz = (H[2] + H[3] - H[0] - H[1]) / 2;
    if (Math.hypot(gx, gz) <= MAX_SLOPE) continue;
    for (const c of [0, 2, 1, 1, 2, 3]) pos.push(i - GO + (c & 1), H[c] + .06, j - GO + (c >> 1));
  }
  steepM.geometry.dispose(); steepM.geometry = new THREE.BufferGeometry(); steepM.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
