// Painted shapes (core/look.ts): branches, leaves and fronds with ragged, hand-cut edges and colour painted into them instead of
// texture, and the simple round shapes that cast their shadows. The sky, flowers and rocks are in paint.ts.
import * as THREE from 'three';
import { GeoBuilder, addTube, lin } from './geometry';
import { mulberry } from '../core/util';
import { smoothstep } from './random';

const V3 = THREE.Vector3;
export interface FrondLook { deep: THREE.Color; mid: THREE.Color; light: THREE.Color }
export const PINE_LOOK: FrondLook = { deep: lin(0x17363f), mid: lin(0x426749), light: lin(0x86ab4a) }, PALM_LOOK: FrondLook = { deep: lin(0x3d7a44), mid: lin(0x5f9c42), light: lin(0xa9cf55) };
const T = new THREE.Color();
/** One drooping branch: a ridge with a sheet falling away on both sides, its lower edge cut into ragged teeth.
 *  The shade is painted, never cast: a cool, nearly flat body that clears a little toward the tip, and light only as a thin line along the ridge.
 *  lit: how much of that light this branch gets, 0 to 1. */
export function frond(b: GeoBuilder, from: THREE.Vector3, ang: number, L: number, W: number, rise: number, droop: number, n: number, k: FrondLook, r: () => number, lit = 1): void {
  const c = Math.cos(ang), s = Math.sin(ang), pt = (t: number) => new V3(from.x + c * L * t, from.y + rise * L * t - droop * L * Math.pow(t, 1.7) + .1 * L * smoothstep(.75, 1, t), from.z + s * L * t), tone = r() * r() * .6;
  const col = (t: number, e: number) => T.copy(k.deep).lerp(k.mid, Math.min(1, smoothstep(.1, 1, t) * .6 + tone)).lerp(k.light, e < .01 ? smoothstep(.12, .5, t) * lit : 0);
  const put = (p: THREE.Vector3, t: number, e: number) => b.vertex(p.x, p.y, p.z, 0, 1, 0, col(t, e));
  const wide = (t: number) => W * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + t * .84)), .8), rim = n > 6 && lit > .1;
  for (const side of [-1, 1]) {
    const edge = (t: number, w: number, on: number) => { const p = pt(Math.min(1.04, t + on)); return p.add(new V3(-s * side * w, -w * .62, c * side * w)); };
    const quad = (a: number, a2: number, d: number, d2: number) => { if (side > 0) { b.tri(a, a2, d); b.tri(a2, d2, d); } else { b.tri(a, d, a2); b.tri(a2, d, d2); } };
    let a = -1, m = -1, d = -1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = wide(t), a2 = put(pt(t), t, rim ? 0 : .5), m2 = rim ? put(edge(t, w * .17, .005), t, .3) : a2, d2 = put(edge(t, w * .72, .02), t, .75);
      if (i) { if (rim) quad(a, a2, m, m2); quad(m, m2, d, d2);
        const tt = (i - .35) / n, tip = put(edge(tt, wide(tt) * (1.05 + r() * .55), .05 + r() * .05), tt, 1); if (side > 0) b.tri(d, d2, tip); else b.tri(d, tip, d2); }
      a = a2; m = m2; d = d2;
    }
  }
}
/** A fir: a dark trunk showing through tiers of long, drooping, ragged branches. */
export function fir(near: boolean, seed: number, H: number, R: number, k: number) {
  const r = mulberry(seed), trunk = new GeoBuilder(), leaves = new GeoBuilder(), bark = lin(0x4a2a26), dk = lin(0x2a1a20), segs = near ? 7 : 3, pts: THREE.Vector3[] = [], rad: number[] = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs; pts.push(new V3(Math.sin(t * 2.4) * .12, -.3 + t * H * .97, Math.cos(t * 2) * .1)); rad.push(.42 * (1 - t * .93) * (1 + .5 * Math.pow(1 - smoothstep(0, .14, t), 2))); }
  addTube(trunk, pts, rad, near ? 8 : 5, (t, a) => T.copy(dk).lerp(bark, .35 + .5 * smoothstep(-.4, .9, Math.cos(a - .6)) - t * .2));
  const tiers = near ? 11 : 7; let turn = r() * 6;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = H * (.2 + .76 * Math.pow(t, .92)), L = R * (1 - t * .84) * (.85 + r() * .3), m = near ? (t > .8 ? 5 : 6) : 5; turn += 2.4;
    for (let j = 0; j < m; j++) frond(leaves, new V3(0, y + (r() - .5) * .5, 0), turn + j / m * 6.283 + (r() - .5) * .5, L * (.85 + r() * .3), L * .33, .12, .6 + r() * .22, near ? 10 : 5, PINE_LOOK, r, Math.max(0, Math.cos(turn + j / m * 6.283 - .7)) * (.6 + r() * .4));
  }
  frond(leaves, new V3(0, H * 1.03, 0), 0, .5, .3, -.9, 1, 4, PINE_LOOK, r); frond(leaves, new V3(0, H * 1.03, 0), 3.1, .5, .3, -.9, 1, 4, PINE_LOOK, r);
  return { trunk: trunk.build(k), leaves: leaves.build(k) };
}
/** Little leaves all over a lump of a crown. Lit and coloured like the lump under them, so they vanish into it and only its outline looks leafy. */
export function tufts(b: GeoBuilder, g: THREE.BufferGeometry, R: number, count: number, seed: number, colour: (x: number, y: number, z: number, ny: number) => THREE.Color): void {
  const r = mulberry(seed), p = g.attributes.position, n = g.attributes.normal, ix = g.index!, f = ix.count / 3, N = new V3(), P = new V3(), A = new V3(), B = new V3();
  g.computeBoundingSphere(); const mid = g.boundingSphere!.center;
  for (let i = 0; i < count; i++) {
    const q = Math.floor(r() * f) * 3; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, [a, c, d] = [ix.getX(q), ix.getX(q + 1), ix.getX(q + 2)];
    P.set(p.getX(a) * w + p.getX(c) * u + p.getX(d) * v, p.getY(a) * w + p.getY(c) * u + p.getY(d) * v, p.getZ(a) * w + p.getZ(c) * u + p.getZ(d) * v); N.set(n.getX(a), n.getY(a), n.getZ(a));
    const out = P.clone().sub(mid).normalize(); A.set(r() - .5, r() - .5, r() - .5).cross(out).normalize(); B.copy(out).multiplyScalar(.75).addScaledVector(A.clone().cross(out), .7 * (r() < .5 ? 1 : -1)).normalize();
    const s = R * (.1 + r() * .09), c0 = colour(P.x, P.y, P.z, N.y).clone(), at = P.clone().addScaledVector(out, -s * .3), V = (x: number, y: number) => { const e = at.clone().addScaledVector(A, x * s).addScaledVector(B, y * s); return b.vertex(e.x, e.y, e.z, N.x, N.y, N.z, c0); };
    const v0 = V(0, 0), v1 = V(.42, .8), v2 = V(0, 1.7), v3 = V(-.42, .8); b.tri(v0, v1, v2); b.tri(v0, v2, v3);
  }
}
let palmN = 0;
export function palmLeaves(): THREE.BufferGeometry { const r = mulberry(77 + palmN++ % 5), b = new GeoBuilder(); for (let i = 0; i < 9; i++) frond(b, new V3(0, .05, 0), i / 9 * 6.283 + (r() - .5) * .3, 2 + r() * .5, .42, .42, .95 + r() * .3, 11, PALM_LOOK, r, .8); return b.build(); }

/* ---------- rounded shadows: plants cast the shadow of a smooth simple shape, never of their ragged leaves ---------- */
const SHADE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), BALL = new THREE.SphereGeometry(1, 14, 9), shades = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
/** Something you can't see that only casts a shadow. */
export function shadeMesh(g: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(g, SHADE); m.castShadow = true; m.receiveShadow = false; m.userData.noFelt = true; return m; }
/** The one round shape that stands in for a crown of leaves. */
export function crownShade(leaves: THREE.BufferGeometry, wide = .84): THREE.BufferGeometry {
  let g = shades.get(leaves); if (g) return g; leaves.computeBoundingBox(); const b = leaves.boundingBox!, c = b.getCenter(new V3()), h = b.getSize(new V3()).multiplyScalar(.5), r = (h.x + h.z) / 2 * wide;
  g = BALL.clone(); g.scale(r, h.y * .92, r); g.translate(c.x, c.y, c.z); shades.set(leaves, g); return g;
}
/** A palm's: fat, soft petals. */
let petals: THREE.BufferGeometry | null = null;
export function palmShade(): THREE.BufferGeometry {
  if (petals) return petals; const b = new GeoBuilder(), M = new THREE.Matrix4(); T.set(0);
  for (let i = 0; i < 7; i++) { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(.92, .1, .42); g.translate(.95, 0, 0); g.applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(0, i / 7 * 6.283, -.3, 'YXZ'))); b.addGeometry(g, () => T); }
  return petals = b.build();
}
