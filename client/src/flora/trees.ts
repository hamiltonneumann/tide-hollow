// The four kinds of tree (oak, beech, pine, birch) from Christian Reed's Forest walk (src/world/trees.js): a trunk with
// roots and branches under a canopy of soft lumps, close up and as a lighter model for further away. They're built at
// Forest walk's size and scaled down to suit an island of small homes.
import { PAINT } from '../core/look';
import { fir, tufts } from './leaves';
import * as THREE from 'three';
import { GeoBuilder, addTube, blobGeometry, lin } from './geometry';
import { fbm2, hash2, noise2, smoothstep } from './random';
import { mulberry } from '../core/util';
import { floraMat, type FloraOpts } from './shader';

const V3 = THREE.Vector3;
const BARK = { oak: lin(PAINT ? 0x7a4f34 : 0x5b4634), dark: lin(0x3a2c21), birch: lin(0xd8d2c2), mark: lin(0x3b3530), pine: lin(0x5a3f2e), moss: lin(0x4d6a2c) };

interface Species { name: string; leaf: number; warm: number; trunkH: number; trunkR: number; crownR: number; crownH: number; blobs: number; branches: number; conifer?: boolean; birch?: boolean; /** Size on the island, against Forest walk's. */ k: number }
export const OAK = 0, BEECH = 1, PINE = 2, BIRCH = 3, CHERRY = 4;
export const SPECIES: Species[] = [
  { name: 'oak', leaf: PAINT ? 0x3a7233 : 0x5a9638, warm: PAINT ? 0x74a83c : 0x8db545, trunkH: 3.4, trunkR: .36, crownR: 3.1, crownH: 2.6, blobs: 11, branches: 5, k: .54 },
  { name: 'beech', leaf: PAINT ? 0x437c34 : 0x6ba23a, warm: PAINT ? 0x86b544 : 0xa0be4c, trunkH: 5.2, trunkR: .3, crownR: 2.5, crownH: 3.6, blobs: 10, branches: 4, k: .46 },
  { name: 'pine', leaf: 0x3d7040, warm: 0x5f9044, trunkH: 2, trunkR: .28, crownR: 2.4, crownH: 8.5, blobs: 6, branches: 0, conifer: true, k: .46 },
  { name: 'birch', leaf: PAINT ? 0x568c3a : 0x8ab243, warm: PAINT ? 0x9cc24c : 0xbcc654, trunkH: 4.6, trunkR: .17, crownR: 1.8, crownH: 3.2, blobs: 7, branches: 3, birch: true, k: .52 },
  { name: 'cherry', leaf: 0xf590b8, warm: 0xffd0e0, trunkH: 2.7, trunkR: .32, crownR: 3.2, crownH: 2.3, blobs: 12, branches: 6, k: .56 }, // only where it's placed: never grows wild
];

const T = new THREE.Color();

function build(sp: Species, seed: number, near: boolean) {
  if (PAINT && sp.conifer) return fir(near, seed, 13.5, 4.1, .52);
  const rand = mulberry(seed), trunk = new GeoBuilder(), leaves = new GeoBuilder(), segs = near ? 7 : 4;
  const bark = (t: number, a: number) => {
    if (sp.birch) return T.copy(BARK.birch).lerp(BARK.mark, noise2(a * 3, t * 18, 9) > .35 ? .85 : 0).lerp(BARK.dark, (1 - smoothstep(0, .12, t)) * .5);
    T.copy(sp.conifer ? BARK.pine : BARK.oak).lerp(BARK.dark, (1 - smoothstep(0, .35, t)) * .5 + (noise2(a * 2, t * 10, 4) * .5 + .5) * .25);
    return T.lerp(BARK.moss, (1 - smoothstep(0, .3, t)) * smoothstep(-.2, .8, Math.cos(a - 2.2)) * .7); // moss up the shaded side
  };

  // the trunk, leaning and flaring a little
  const totalH = sp.conifer ? sp.trunkH + sp.crownH * .85 : sp.trunkH + sp.crownH * .35;
  const leanX = (rand() - .5) * .6, leanZ = (rand() - .5) * .6, pts: THREE.Vector3[] = [], radii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, bend = Math.sin(t * Math.PI * .9) * (sp.conifer ? .15 : .5);
    pts.push(new V3(leanX * bend + noise2(t * 3, seed, 2) * .08, -.3 + t * totalH, leanZ * bend + noise2(seed, t * 3, 3) * .08));
    radii.push(sp.trunkR * (1 - t * (sp.conifer ? .85 : .6)) * (1 + .55 * Math.pow(1 - smoothstep(0, .18, t), 2)));
  }
  addTube(trunk, pts, radii, near ? 8 : 5, bark, (t, a) => 1 + (1 - smoothstep(0, .15, t)) * .25 * Math.max(0, Math.sin(a * 3 + seed)));
  const top = pts[segs];

  if (near) { // roots spreading into the ground
    const n = sp.birch ? 3 : 4 + Math.floor(rand() * 2);
    for (let r = 0; r < n; r++) {
      const a = (r / n) * Math.PI * 2 + rand() * .6, len = sp.trunkR * (3.2 + rand() * 2), rp: THREE.Vector3[] = [], rr: number[] = [];
      for (let i = 0; i <= 4; i++) {
        const t = i / 4, d = sp.trunkR * .5 + t * len;
        rp.push(new V3(Math.cos(a) * d, .45 * (1 - t) * (1 - t) - .12 * t, Math.sin(a) * d));
        rr.push(sp.trunkR * .42 * (1 - t * .8));
      }
      addTube(trunk, rp, rr, 5, (t) => bark(t * .1, a));
    }
  }

  // the canopy: darker deep inside and underneath, warmer where the sun lands
  const C = new V3(top.x * .8, sp.trunkH + sp.crownH * .5, top.z * .8);
  const base = lin(sp.leaf), warm = lin(sp.warm), dark = PAINT ? lin(sp.leaf).multiplyScalar(.74).lerp(lin(0x1f4a4a), .22) : lin(sp.leaf).multiplyScalar(.42);
  const mass = (cx: number, cy: number, cz: number, r: number, s: number) => {
    const g = blobGeometry(r, near ? 2 : 1, s, .24, .82), p = g.attributes.position, n = g.attributes.normal, v = new V3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx, y = p.getY(i) + cy, z = p.getZ(i) + cz;
      p.setXYZ(i, x, y, z);
      // lit mostly as one round crown, only a little as separate lumps
      v.set(x - C.x, (y - C.y) * .8, z - C.z).normalize().lerp(new V3(n.getX(i), n.getY(i), n.getZ(i)), .4).normalize();
      if (PAINT) n.setXYZ(i, v.x * .25, 1, v.z * .25); else n.setXYZ(i, v.x, v.y, v.z);
    }
    const paintIt = (x: number, y: number, z: number, ny: number) => {
      const rel = (y - (C.y - sp.crownH * .55)) / (sp.crownH * 1.1), out = Math.hypot(x - C.x, z - C.z) / (sp.crownR + .01);
      T.copy(dark).lerp(base, smoothstep(-.1, .9, rel) * .7 + smoothstep(.2, 1, out) * .3);
      if (PAINT) return T.lerp(warm, smoothstep(-.1, .7, noise2(x * .7 + seed, z * .7 + y * .6, seed)) * smoothstep(.3, 1, rel) * .22); // a soft blush of light, not a bright top
      return T.lerp(warm, smoothstep(.3, 1, ny) * smoothstep(.4, 1, rel) * .55);
    };
    leaves.addGeometry(g, paintIt); if (PAINT) tufts(leaves, g, r, near ? 170 : 40, s + 5, paintIt);
  };

  if (sp.conifer) { // tiers of drooping branches, narrowing to the top
    const tiers = near ? 8 : 5;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), y0 = sp.trunkH + Math.pow(t, .9) * sp.crownH * .9;
      const r = sp.crownR * (1 - t * .82) * (.88 + rand() * .24), ch = r * 1.15 + .35, twist = rand() * 6.28;
      const cone = new THREE.ConeGeometry(r, ch, near ? 16 : 9, near ? 3 : 2), p = cone.attributes.position;
      cone.deleteAttribute('uv');
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k), ang = Math.atan2(z, x);
        const down = Math.min(1, Math.max(0, 1 - (y + ch / 2) / ch)), lobe = Math.sin(ang * 7 + twist) * .5 + .5, sag = Math.pow(down, 1.6);
        const w = (1 + noise2(ang * 2.2 + i * 7, y * 2, seed) * .2 + lobe * .16 * down) * (.82 + .18 * Math.pow(down, .6));
        p.setXYZ(k, x * w + top.x * t, y + y0 - (lobe * .22 + .12) * r * sag, z * w + top.z * t);
      }
      const g = cone.toNonIndexed(); g.computeVertexNormals();
      const n = g.attributes.normal, q = g.attributes.position, v = new V3();
      for (let k = 0; k < n.count; k++) {
        v.set(q.getX(k) - top.x * t, .7 * r, q.getZ(k) - top.z * t).normalize().lerp(new V3(n.getX(k), n.getY(k), n.getZ(k)), .3).normalize();
        n.setXYZ(k, v.x, v.y, v.z);
      }
      leaves.addGeometry(g, (_x, y, _z, ny) => {
        T.copy(dark).lerp(base, .3 + smoothstep(0, 1, (y - y0 + ch * .6) / ch) * .7);
        return T.lerp(warm, smoothstep(.3, 1, ny) * .4 * (.4 + t));
      });
    }
  } else {
    const n = near ? sp.blobs : Math.ceil(sp.blobs * .6);
    for (let i = 0; i < n; i++) { // one big lump in the middle, the rest around it on their branches
      const a = (i / n) * Math.PI * 2 + rand() * .8, elev = i ? rand() * 1.6 - .5 : 1, rr = i ? sp.crownR * (.45 + rand() * .45) : 0;
      const cx = C.x + Math.cos(a) * rr * Math.cos(elev * .6), cz = C.z + Math.sin(a) * rr * Math.cos(elev * .6), cy = C.y + elev * sp.crownH * .32 + (i ? 0 : sp.crownH * .1);
      const size = i ? sp.crownR * (.48 + rand() * .25) : sp.crownR * .85;
      mass(cx, cy, cz, size, seed * 13 + i * 7);
      if (near && i > 0 && i <= sp.branches) {
        const s = pts[Math.floor((.6 + rand() * .25) * segs)];
        addTube(trunk, [s.clone(), new V3((s.x + cx) * .5, (s.y + cy) * .5 + .2, (s.z + cz) * .5), new V3(cx * .85 + C.x * .15, cy - size * .3, cz * .85 + C.z * .15)],
          [sp.trunkR * .4, sp.trunkR * .25, sp.trunkR * .1], 5, (t) => bark(.6 + t * .4, a));
      }
    }
  }
  return { trunk: trunk.build(sp.k), leaves: leaves.build(sp.k) };
}

export interface TreeModel {
  near: { trunk: THREE.BufferGeometry; leaves: THREE.BufferGeometry }; far: { trunk: THREE.BufferGeometry; leaves: THREE.BufferGeometry };
  /** How far the leaves spread from the trunk. */
  crownR: number;
  /** A spot low on the front of the canopy where a fruit can hang. */
  fruit: THREE.Vector3;
  trunkMat: THREE.Material; leafMats: THREE.Material[];
}
const models: TreeModel[] = [];
/** Low on the front of the canopy, in among the leaves of both models: the one for further away has fewer, and a fruit on the
 *  outermost leaf of the near one hung in the air beside it (hamilton 2027-01-02). */
export function fruitSpot(near: THREE.BufferGeometry, far: THREE.BufferGeometry): THREE.Vector3 {
  const dir = new V3(.5, -.45, .74), all = (g: THREE.BufferGeometry) => { const p = g.attributes.position as THREE.BufferAttribute; return Array.from({ length: p.count }, (_, i) => new V3().fromBufferAttribute(p, i)); };
  const a = all(near), b = all(far).sort((p, q) => q.dot(dir) - p.dot(dir)), mid = b.reduce((s, p) => s.add(p), new V3()).divideScalar(b.length);
  for (const r of [.1, .2, .4]) for (const p of b) if (a.some(q => q.distanceToSquared(p) < r * r)) return p.clone().lerp(mid, .05);
  return b[0].clone();
}
/** The shapes and materials of a kind of tree, built the first time one is needed and shared by all of them. */
export function treeModel(k: number): TreeModel {
  if (models[k]) return models[k];
  const sp = SPECIES[k], seed = 1000 + k * 97, near = build(sp, seed, true), far = build(sp, seed, false);
  const fruit = fruitSpot(near.leaves, far.leaves);
  const wood: FloraOpts = { wind: .06 * sp.k, windH: 10 * sp.k, curve: 2 }, leaf: FloraOpts = { wind: (sp.conifer ? .12 : .2) * sp.k, windH: 9 * sp.k, curve: 1.6, leaf: 1 };
  return models[k] = {
    near, far, fruit, crownR: sp.crownR * (sp.conifer ? .9 : 1.15) * sp.k,
    trunkMat: floraMat(wood, 0xffffff, 1.45),
    leafMats: [0xffffff, 0xf0f8ea, 0xfff8e4, 0xe8f2e2].map(c => floraMat(leaf, c, PAINT ? .84 : 1.22)),
  };
}

/** Which kind of tree grows at a spot: groves of pine and of beech, birches near the beach, oaks everywhere else.
    It only depends on the spot, so everyone on an island sees the same trees. */
export function treeKind(x: number, z: number): number {
  const zone = fbm2(x * .06 + 40, z * .06, 2, 61), r = hash2(Math.floor(x), Math.floor(z), 7);
  if (Math.hypot(x, z) > 20 && r < .5) return BIRCH;
  if (zone > .2) return r < .75 ? PINE : BEECH;
  if (zone < -.25) return r < .65 ? BEECH : OAK;
  return r < .5 ? OAK : r < .75 ? BEECH : r < .9 ? BIRCH : PINE;
}
