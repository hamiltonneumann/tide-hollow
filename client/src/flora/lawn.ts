// What the plants ask about the ground: where the lawn is, what colour it is, and what already stands there.
import { PAINT } from '../core/look';
import { inFront } from '../core/plot';
import * as THREE from 'three';
import { game } from '../core/state';
import { GN, GO } from '../world/ground';
import { G, G_COBBLE, G_PATH } from '../world/terrain';
import { lin } from './geometry';
import { fbm2, smoothstep } from './random';

/** Reads a per-cell value at x,z, blended between cell middles the way the ground's own shader reads them. */
function blend(x: number, z: number, at: (k: number) => number): number {
  const fx = Math.max(0, Math.min(GN - 1.001, x + GO - .5)), fz = Math.max(0, Math.min(GN - 1.001, z + GO - .5));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * GN + i;
  return (at(k) * (1 - u) + at(k + 1) * u) * (1 - v) + (at(k + GN) * (1 - u) + at(k + GN + 1) * u) * v;
}
const paved = (k: number) => G.t[k] === G_PATH || G.t[k] === G_COBBLE ? 1 : 0;
/** How paved a spot is, 0 to 1 (a dirt or cobbled path). */
export const pathAt = (x: number, z: number): number => blend(x, z, paved);
/** How much lawn there is at a spot, 0 to 1: none on sand, paths, in ponds or in the sea. */
export function lawnAt(x: number, z: number): number {
  const g = smoothstep(.52, .8, blend(x, z, k => G.gs[k]));
  return g && g * (1 - smoothstep(.06, .3, pathAt(x, z))) * (1 - smoothstep(.04, .2, blend(x, z, k => G.pd[k] / 255)));
}

const MEADOW = lin(PAINT ? 0x8fbe54 : 0x8fc748), DRY = lin(PAINT ? 0xa6c95c : 0xbfc451), SHADE = lin(PAINT ? 0x74ab4f : 0x66ad49), c2 = new THREE.Color();
/** The lawn's colour at a spot, in linear light: sunny meadow drifting into drier and shadier patches (Forest walk's groundColor). */
function mixColour(x: number, z: number, out: THREE.Color): THREE.Color {
  const dry = fbm2(x * .05, z * .05, 3, 101) * .5 + .5, shade = fbm2(x * .09, z * .09, 2, 103) * .5 + .5;
  return out.copy(SHADE).lerp(c2.copy(MEADOW).lerp(DRY, smoothstep(.45, .8, dry) * .6), smoothstep(.3, .62, shade));
}
let tex: THREE.DataTexture | null = null;
let COL = new Float32Array(0);
/** Works the colours out once, one per cell: a blade then only has to look its own up. */
function bake(): void {
  if (COL.length === GN * GN * 3) return; COL = new Float32Array(GN * GN * 3); tex?.dispose(); tex = null; // another size of place
  const c = new THREE.Color();
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) mixColour(i + .5 - GO, j + .5 - GO, c).toArray(COL, (j * GN + i) * 3);
}
export function lawnColour(x: number, z: number, out: THREE.Color): THREE.Color {
  bake();
  return out.setRGB(blend(x, z, k => COL[k * 3]), blend(x, z, k => COL[k * 3 + 1]), blend(x, z, k => COL[k * 3 + 2]));
}
/** The same colours as a picture for the ground's shader, so the blades and the ground under them always agree. */
export function lawnTexture(): THREE.DataTexture {
  bake();
  if (tex) return tex;
  const n = GN, d = new Uint8Array(n * n * 4), c = new THREE.Color();
  for (let k = 0; k < n * n; k++) { c.fromArray(COL, k * 3).convertLinearToSRGB(); d.set([c.r * 255, c.g * 255, c.b * 255, 255], k * 4); }
  tex = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

/** Something plants don't grow through: a circle, or a box turned by c, s. */
export interface Block { x: number; z: number; r: number; hw?: number; hd?: number; c?: number; s?: number }
const box = (x: number, z: number, hw: number, hd: number, rot = 0): Block => ({ x, z, r: Math.hypot(hw, hd), hw, hd, c: Math.cos(rot), s: Math.sin(rot) });
/** Everything built or standing on the island right now. */
export function blocks(): Block[] {
  const out: Block[] = [];
  for (const o of game.colliders) {
    if (o.cat || o.house || o.townhall || o.x > 900) continue;
    out.push({ x: o.x, z: o.z, r: o.g && (o.palm || o.leafy) ? .16 : o.fence || o.sign ? .1 : o.mail ? .2 : o.r || 0 });
  }
  for (const h of [...Object.values(game.houses), ...Object.values(game.npcHouses)] as any[]) out.push(box(h.x, h.z, 2.1, 2.2, h.rot || 0));
  if (game.townhall) { const p = inFront(game.townhall, .4); out.push(box(p.x, p.z, 4, 2.7, game.townhall.rot || 0)); }
  for (const b of game.bridges) out.push({ x: b.x, z: b.z, r: Math.hypot(b.L, b.W) / 2, hw: b.L / 2, hd: b.W / 2, c: b.c, s: b.s });
  if (game.dock) out.push({ x: game.dock.x, z: game.dock.z, r: 1.9, hw: 1.5, hd: 1.4, c: game.dock.c, s: game.dock.s });
  return out;
}
/** Is x,z on (or within `pad` of) one of these? */
export function blocked(list: Block[], x: number, z: number, pad = 0): boolean {
  for (const b of list) {
    const dx = x - b.x, dz = z - b.z, r = b.r + pad;
    if (dx * dx + dz * dz > r * r) continue;
    if (b.hw === undefined) return true;
    if (Math.abs(dx * b.c! - dz * b.s!) < b.hw + pad && Math.abs(dx * b.s! + dz * b.c!) < b.hd! + pad) return true;
  }
  return false;
}
