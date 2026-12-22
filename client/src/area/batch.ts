// Trees, rocks, crates and everything else an area repeats, drawn together: a hundred of the same thing go to the graphics
// chip as one. Whatever is close to you, moves, or has something hanging on it is still drawn by itself.
import * as THREE from 'three';
import { scene } from '../render/scene';
import type { Live } from './state';

interface Part { key: string; geo: THREE.BufferGeometry; mat: THREE.Material; cast: boolean; take: boolean; m: THREE.Matrix4 }
interface Batch { mesh: THREE.InstancedMesh; src: THREE.Material; room: number }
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
    out.push({ key: idOf(m.geometry) + '/' + idOf(m.material) + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : ''), geo: m.geometry, mat: m.material, cast: m.castShadow, take: m.receiveShadow, m: m.matrixWorld.clone() });
  });
  parts.set(L, out && out.length ? out : null); return parts.get(L)!;
}

/** Draws these together. Things with nothing like them nearby aren't worth it, and come back in the answer to be drawn by themselves. */
export function drawTogether(list: Live[]): Set<Live> {
  const count = new Map<string, number>(), alone = new Set<Live>(), sets = new Map<string, Part[]>(); let sig = '';
  for (const L of list) for (const p of partsOf(L) || []) count.set(p.key, (count.get(p.key) || 0) + 1);
  for (const L of list) { const ps = partsOf(L); if (!ps || ps.some(p => count.get(p.key)! < 3)) { alone.add(L); continue; } sig += L.id + sigs.get(L); for (const p of ps) { const s = sets.get(p.key); if (s) s.push(p); else sets.set(p.key, [p]); } }
  if (sig === lastSig) return alone; lastSig = sig; if (!group.parent) scene.add(group);
  for (const [k, b] of batches) if (!sets.has(k)) b.mesh.visible = false;
  for (const [k, s] of sets) {
    let b = batches.get(k);
    if (!b || b.room < s.length) {
      if (b) { group.remove(b.mesh); b.mesh.dispose(); }
      const room = Math.ceil(s.length * 1.5 / 16) * 16, mesh = new THREE.InstancedMesh(s[0].geo, copyOf(s[0].mat) as any, room);
      mesh.frustumCulled = false; mesh.castShadow = s[0].cast; mesh.receiveShadow = s[0].take; mesh.matrixAutoUpdate = false; group.add(mesh); batches.set(k, b = { mesh, src: s[0].mat, room });
    }
    s.forEach((p, i) => p.m.toArray(b!.mesh.instanceMatrix.array as unknown as number[], i * 16)); b.mesh.count = s.length; b.mesh.visible = true; b.mesh.instanceMatrix.needsUpdate = true;
  }
  return alone;
}
/** Colours that change with the hour (lamps, lit windows) change in the batches too. */
export function batchTick(): void { for (const b of batches.values()) if (b.mesh.visible) { const a = b.mesh.material as any, s = b.src as any; if (s.color) a.color.copy(s.color); if (s.emissive) a.emissive.copy(s.emissive); } }
/** Leaving the area: nothing of it stays behind. */
export function clearBatches(): void { for (const b of batches.values()) { group.remove(b.mesh); b.mesh.dispose(); } batches.clear(); lastSig = ''; for (const c of copies.values()) c.dispose(); copies.clear(); }
