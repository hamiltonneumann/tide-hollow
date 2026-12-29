// Round bushes, from Christian Reed's Forest walk (src/world/plants.js). You walk through them, like there. Each island
// grows its own from its code; one goes away when something is built or painted on its spot, or when it's dug up.
import { PAINT } from '../core/look';
import { crownShade, tufts } from './leaves';
import * as THREE from 'three';
import { game } from '../core/state';
import { mulberry } from '../core/util';
import { landY, shapeF } from '../world/terrain';
import { GeoBuilder, blobGeometry, lin } from './geometry';
import { smoothstep } from './random';
import { blocked, lawnAt, type Block } from './lawn';
import { floraMat } from './shader';

function bushGeometry(seed: number): THREE.BufferGeometry {
  const rand = mulberry(seed), b = new GeoBuilder(), T = new THREE.Color(), v = new THREE.Vector3();
  const dark = lin(PAINT ? 0x3f6a3c : 0x2f5426), mid = lin(0x568c36), warm = lin(0x8fb244);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand(), r = i ? .35 + rand() * .2 : 0, cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = .45 + (i ? rand() * .15 : .15);
    const g = blobGeometry(i ? .38 + rand() * .15 : .62, 1, seed + i * 5, .28, .85), p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k) + cx, y = p.getY(k) + cy, z = p.getZ(k) + cz;
      p.setXYZ(k, x, y, z);
      v.set(x, (y - .4) * .8, z).normalize().lerp(new THREE.Vector3(n.getX(k), n.getY(k), n.getZ(k)), .4).normalize();
      if (PAINT) n.setXYZ(k, v.x * .3, 1, v.z * .3); else n.setXYZ(k, v.x, v.y, v.z);
    }
    const paintIt = (_x: number, y: number, _z: number, ny: number) => T.copy(dark).lerp(mid, smoothstep(0, .9, y)).lerp(warm, (PAINT ? .3 : smoothstep(.4, 1, ny)) * smoothstep(.6, 1.1, y) * .5);
    b.addGeometry(g, paintIt); if (PAINT) tufts(b, g, i ? .45 : .62, 36, seed + i, paintIt);
  }
  return b.build();
}

export interface Bush { x: number; z: number; s: number; rot: number; variant: number; tint: number; shown: boolean }
/** The most an island grows, and the most an area can hold. */
const MAX = 34, ROOM_FOR = 400;
/** An area's bushes stand exactly where they were placed. */
let placed = false;
export function placeBushes(list: Omit<Bush, 'shown'>[]): void { placed = true; bushes = list.slice(0, ROOM_FOR).map(b => ({ ...b, shown: false })); }
/** This island's bushes, whether or not they're showing right now. */
export let bushes: Bush[] = [];
export const bushG = new THREE.Group();
const meshes: THREE.InstancedMesh[] = [], shade: THREE.InstancedMesh[] = [];

/** Picks this island's spots: mostly round the edge of the lawn and beside trees, often in twos and threes. */
export function plantBushes(seed: number): void {
  const r = mulberry(seed ^ 0xb05e5), trees = game.trees.filter((t: any) => !t.palm);
  bushes = []; placed = false;
  const add = (x: number, z: number) => {
    if (bushes.length < MAX && lawnAt(x, z) > .9 && !bushes.some(b => Math.hypot(b.x - x, b.z - z) < .8))
      bushes.push({ x, z, s: .6 + r() * .55, rot: r() * 6.28, variant: r() < .5 ? 0 : 1, tint: .92 + r() * .16, shown: false });
  };
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, t = trees[Math.floor(r() * trees.length)], byTree = r() < .45 && t;
    const d = byTree ? 1.3 + r() * 1.2 : (21.5 + r() * 5) * shapeF(a), x = (byTree ? t.x : 0) + Math.cos(a) * d, z = (byTree ? t.z : 0) + Math.sin(a) * d;
    add(x, z);
    for (let n = Math.floor(r() * 2.6); n > 0; n--) { const b = r() * 6.28; add(x + Math.cos(b) * 1.1, z + Math.sin(b) * 1.1); }
  }
}

/** Shows the bushes whose spots are still free. */
export function showBushes(list: Block[]): void {
  if (!meshes.length) {
    const mat = floraMat({ wind: .16, windH: 1.2, leaf: .8, sight: true }, 0xffffff, PAINT ? .86 : 1.15);
    for (const v of [0, 1]) {
      const m = new THREE.InstancedMesh(bushGeometry(700 + v * 31), mat, ROOM_FOR);
      m.setColorAt(0, new THREE.Color()); m.castShadow = m.receiveShadow = !PAINT; if (PAINT) { const s = new THREE.InstancedMesh(crownShade(m.geometry, .92), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), ROOM_FOR); s.instanceMatrix = m.instanceMatrix; s.castShadow = true; s.frustumCulled = false; bushG.add(s); shade.push(s); } m.frustumCulled = false;
      meshes.push(m); bushG.add(m);
    }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), n = [0, 0];
  for (const b of bushes) {
    b.shown = placed || !game.treeEd.rm.includes(Math.floor(b.x) + ',' + Math.floor(b.z)) && lawnAt(b.x, b.z) > .9 && !blocked(list, b.x, b.z, .55 * b.s);
    if (!b.shown) continue;
    const m = meshes[b.variant], i = n[b.variant]++;
    m.setMatrixAt(i, M.compose(new THREE.Vector3(b.x, landY(b.x, b.z) - .08, b.z), Q.setFromAxisAngle(UP, b.rot), new THREE.Vector3(b.s, b.s, b.s)));
    m.setColorAt(i, C.setRGB(b.tint, b.tint * 1.02, b.tint * .95));
  }
  meshes.forEach((m, v) => { m.count = n[v]; if (shade[v]) shade[v].count = n[v]; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; });
}

/** The bush on a grid cell, if one shows there (for the shovel). */
export const bushAt = (x: number, z: number): Bush | undefined => bushes.find(b => b.shown && Math.floor(b.x) === x && Math.floor(b.z) === z);
