// Trees, rocks, crates and everything else an area repeats, drawn together: a hundred of the same thing go to the graphics
// chip as one. Whatever is close to you, moves, or has something hanging on it is still drawn by itself.
import * as THREE from 'three';
import { scene, sun } from '../render/scene';
import { extras } from '../render/extras';
import { live } from './build';
import { ballCovered, cover, covering } from './cover';
import type { Live } from './state';

interface Part { key: string; geo: THREE.BufferGeometry; mat: THREE.Material; cast: boolean; take: boolean; m: THREE.Matrix4; /** the ball it fits in */ at: THREE.Sphere }
interface Batch { mesh: THREE.InstancedMesh; src: THREE.Material; room: number; parts: Part[]; /** which part is in which place, as last sent */ order: Int32Array; sent: number; /** how many of them you can see, and how many throw a shadow near you */ seen: number; shade: number }
const batches = new Map<string, Batch>(), group = new THREE.Group(); group.matrixAutoUpdate = false;
const ids = new WeakMap<object, number>(); let nextId = 1, lastSig = '';
const idOf = (o: object): number => { let n = ids.get(o); if (!n) ids.set(o, n = nextId++); return n; };

/** A batch needs its own copy of a material, because three.js builds a different shader for it. The copy keeps the same patches. */
const copies = new Map<THREE.Material, THREE.Material>();
function copyOf(m: THREE.Material): THREE.Material {
  let c = copies.get(m); if (c) return c;
  c = new (m.constructor as any)() as THREE.Material; c.copy(m); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
  const x = m as any; if (x.extensions) (c as any).extensions = x.extensions; if (x.isShaderMaterial) (c as any).uniforms = x.uniforms; // shared, so the outline's width follows the screen
  copies.set(m, c); return c;
}

/** Where a part is and how far it reaches, with a bit to spare for leaves in the wind and the outline. */
function ballOf(m: THREE.Mesh): THREE.Sphere { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const b = m.geometry.boundingSphere!.clone().applyMatrix4(m.matrixWorld); b.radius += .8; return b; }
const sigs = new WeakMap<Live, string>(), parts = new WeakMap<Live, Part[] | null>();
/** What a thing is made of and where each part stands, worked out again only when it moved or changed shape. Null when it can't be shared. */
export function partsOf(L: Live): Part[] | null {
  const g = L.g, t = (L as any).tree, sig = [g.position.x, g.position.y, g.position.z, g.rotation.y, g.scale.x, g.children.length, t ? t.near : ''].join();
  if (sigs.get(L) === sig) return parts.get(L)!;
  sigs.set(L, sig); let out: Part[] | null = [];
  g.updateWorldMatrix(true, true);
  g.traverse(o => {
    const m = o as THREE.Mesh; if (!out) return; if (!m.isMesh) { if ((o as any).isLight || (o as any).isSprite || (o as any).isPoints || (o as any).isLine) out = null; return; }
    if (Array.isArray(m.material) || (m.material.transparent && !(m.material as any).isShaderMaterial)) { out = null; return; }
    out.push({ key: idOf(m.geometry) + '/' + idOf(m.material) + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : ''), geo: m.geometry, mat: m.material, cast: m.castShadow, take: m.receiveShadow, m: m.matrixWorld.clone(), at: ballOf(m) });
  });
  parts.set(L, out && out.length ? out : null); return parts.get(L)!;
}

/** Draws these together. Things with nothing like them nearby aren't worth it, and come back in the answer to be drawn by themselves. */
export function drawTogether(list: Live[]): Set<Live> {
  const count = new Map<string, number>(), alone = new Set<Live>(), sets = new Map<string, Part[]>(); let sig = '';
  for (const L of list) for (const p of partsOf(L) || []) count.set(p.key, (count.get(p.key) || 0) + 1);
  for (const L of list) { const ps = partsOf(L); if (!ps || ps.some(p => count.get(p.key)! < 3)) { alone.add(L); continue; } sig += L.id + sigs.get(L); for (const p of ps) { const s = sets.get(p.key); if (s) s.push(p); else sets.set(p.key, [p]); } }
  if (sig === lastSig) return alone; lastSig = sig; if (!group.parent) scene.add(group);
  for (const [k, b] of batches) if (!sets.has(k)) { b.parts = []; b.mesh.visible = false; }
  for (const [k, s] of sets) {
    let b = batches.get(k);
    if (!b || b.room < s.length) {
      if (b) { group.remove(b.mesh); b.mesh.dispose(); }
      const room = Math.ceil(s.length * 1.5 / 16) * 16, mesh = new THREE.InstancedMesh(s[0].geo, copyOf(s[0].mat) as any, room);
      mesh.frustumCulled = false; mesh.castShadow = s[0].cast; mesh.receiveShadow = s[0].take; mesh.matrixAutoUpdate = false; group.add(mesh); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const q: Batch = b = { mesh, src: s[0].mat, room, parts: s, order: new Int32Array(room), sent: 0, seen: 0, shade: 0 }; batches.set(k, q);
      mesh.onBeforeRender = () => { mesh.count = q.seen; }; mesh.onAfterRender = () => { mesh.count = q.shade; }; // the shadows are drawn first, without asking
    }
    b.parts = s; b.sent = 0; b.mesh.visible = true;
  }
  return alone;
}
const EYE = new THREE.Frustum(), PV = new THREE.Matrix4(), both: number[] = [], far: number[] = [], side: number[] = [];
/** Just before a picture is drawn: only what's in it goes to the graphics chip, and only what's in the sun's square of ground (render/stage.ts)
 *  goes into the shadows. What's in both comes first, so each of the two draws a run from the start, with as few extra as can be. */
function pickOut(cam: THREE.Camera): void {
  if (!batches.size) return void cover(cam);
  EYE.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); sun.shadow.updateMatrices(sun); const box = sun.shadow.getFrustum() as unknown as THREE.Frustum; cover(cam);
  for (const b of batches.values()) {
    if (!b.parts.length) continue; both.length = far.length = side.length = 0;
    b.parts.forEach((p, i) => { const see = EYE.intersectsSphere(p.at) && !(covering && ballCovered(p.at)), dark = p.cast && box.intersectsSphere(p.at); if (see) (dark ? both : far).push(i); else if (dark) side.push(i); });
    const n = both.length, all = n + far.length + side.length, near = far.length < side.length; b.seen = near ? n + far.length : far.length ? all : n; b.shade = near ? (side.length ? all : n) : n + side.length;
    b.mesh.visible = all > 0; b.mesh.count = b.shade; let same = b.sent === all && all > 0, i = 0; const to = b.mesh.instanceMatrix.array as unknown as number[];
    for (const list of near ? [both, far, side] : [both, side, far]) for (const j of list) { if (!same || b.order[i] !== j) { if (same) same = false; b.order[i] = j; b.parts[j].m.toArray(to, i * 16); } i++; }
    if (!same && all) { b.sent = all; b.mesh.instanceMatrix.updateRange.count = all * 16; b.mesh.instanceMatrix.needsUpdate = true; }
  }
}
{ const was = scene.onBeforeRender; scene.onBeforeRender = (...a) => { was.apply(scene, a); pickOut(a[2]); }; }
/** Colours that change with the hour (lamps, lit windows) change in the batches too. */
export function batchTick(): void { for (const b of batches.values()) if (b.mesh.visible) { const a = b.mesh.material as any, s = b.src as any; if (s.color) a.color.copy(s.color); if (s.emissive) a.emissive.copy(s.emissive); } }
/** One of everything that could be drawn together here, for warm.ts. */
const warmed = new Set<string>();
extras.push(() => {
  const n = new Map<string, number>(), list: THREE.InstancedMesh[] = [];
  for (const L of live.values()) if (L.batch) for (const p of partsOf(L) || []) {
    const c = (n.get(p.key) || 0) + 1; n.set(p.key, c); if (c !== 3 || warmed.has(p.key)) continue; warmed.add(p.key);
    const m = new THREE.InstancedMesh(p.geo, copyOf(p.mat) as any, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.castShadow = p.cast; m.receiveShadow = p.take; list.push(m);
  }
  return { list, done: () => { for (const m of list) m.dispose(); } };
});
/** Leaving the area: nothing of it stays behind. */
export function clearBatches(): void { for (const b of batches.values()) { group.remove(b.mesh); b.mesh.dispose(); } batches.clear(); warmed.clear(); lastSig = ''; for (const c of copies.values()) c.dispose(); copies.clear(); }
