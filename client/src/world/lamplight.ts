// Finds what shines around you after dark, for render/lamplight.ts: street lamps, windows, lanterns, fires, the ship, and
// people carrying a lantern. Looks a few times a second, and only repaints when something is new or has moved.
import * as THREE from 'three';
import type { Glow } from '../core/lamplight';
import { glowsOf, lampStrength, lampsIn, paintLamps } from '../render/lamplight';
import { cam, scene } from '../render/scene';
import { holdOf } from '../entities/tools';
import { npcs } from '../area/build';
import { game } from '../core/state';
import { islandG } from './island';
import { TOD } from './sky';

lampsIn(scene);
/** How far from the middle of the picture a lamp can stand and still count. The middle moves along in steps. */
const NEAR = 56, STEP = 8, EVERY = .2;
const known = new WeakMap<THREE.Object3D, { n: number; glows: Glow[] }>(), P = new THREE.Vector3(), V = new THREE.Vector3();
let wait = 0, key = '', count = 0;

function add(o: THREE.Object3D, x: number, z: number, out: Glow[]): void {
  if (Math.abs(o.position.x - x) > NEAR || Math.abs(o.position.z - z) > NEAR) return;
  let k = known.get(o); if (!k || k.n !== o.children.length) known.set(o, k = { n: o.children.length, glows: glowsOf(o) });
  if (!k.glows.length) return;
  o.updateMatrix(); const s = Math.min(1.3, Math.max(.6, o.scale.x));
  for (const g of k.glows) { P.set(g.x, g.y, g.z).applyMatrix4(o.matrix); out.push({ ...g, x: P.x, y: P.y, z: P.z, r: g.r * s }); }
}
export function lampTick(dt: number): void {
  const n = game.indoor ? 0 : TOD.n || 0; lampStrength(n); wait -= dt; if (n <= 0 || wait > 0) return; wait = EVERY;
  // around you, or around what the camera looks at when you're not playing
  if (game.me && game.mode === 'play') V.copy(game.me.pos); else cam.getWorldDirection(V).setY(0).normalize().multiplyScalar(14).add(cam.position);
  const x = Math.round(V.x / STEP) * STEP, z = Math.round(V.z / STEP) * STEP, all: Glow[] = [];
  for (const o of islandG.children) add(o, x, z, all); // hidden or not: what's drawn in a batch is hidden here
  for (const o of scene.children) if (o.userData.shines && o.visible) add(o, x, z, all);
  for (const p of npcs) if (p.c.g.visible && holdOf(p.d) === 'handlamp') all.push({ x: p.pos.x + Math.sin(p.yaw) * .4, y: p.pos.y + 1, z: p.pos.z + Math.cos(p.yaw) * .4, r: 5, i: .6, c: [1, .76, .42] });
  const k = x + ',' + z + all.map(g => `|${g.x.toFixed(1)},${g.y.toFixed(1)},${g.z.toFixed(1)},${g.r.toFixed(1)}`).join(''); if (k === key) return;
  key = k; count = all.length; paintLamps(all, x, z);
}
/** For the browser test: how many lamps are lighting things near you. */
export const lampsLit = (): number => TOD.n && !game.indoor ? count : 0;
