// Doors you can go through open a crack, inward, as you walk up to them, and shut again behind you (hamilton 2026-12-27).
// A locked door stays shut until you've unlocked it, and so does the home of someone who has left the island.
// Buildings are solid boxes with a door on the front, so there's nothing behind the door to see. While it's ajar the door's
// own shape is used as a hole: whatever pixels of it you can see are marked in the stencil and emptied, and a dim room and a
// copy of the door, turned on its hinge, are drawn in there and nowhere else. The real door waits underneath.
// A building says which of its pieces swing by their name: 'leaf' (hinged on its left), or 'leafL' and 'leafR' for a pair.
// 'doorway' is a dark opening behind them that belongs to the hole but doesn't move.
import * as THREE from 'three';
import { game } from '../core/state';
import { inFront } from '../core/plot';
import { scene } from '../render/scene';
import { nightMat } from '../render/night';
import { AREA } from '../area/state';
import { doing } from '../area/build';
import { isOpen } from '../area/keyring';
import { isShop } from '../area/indoors';
import { holdPrograms, solidOf } from '../camera/seethrough';
import { extras } from '../render/extras';
import { allHomes } from '../town/roles';
import { vacantHome } from './houses';

/** It opens when you're this near the spot in front of it, and shuts once you're this far away (metres). */
const NEAR = 4.2, FAR = 5;
/** How far a door swings (radians): one on its own, and each of a pair, which are narrower. */
const ONE = .68, PAIR = .62;
const LEAF = /^leaf[LR]?$/;

/* ---------- drawn only inside the hole ---------- */
const inHole = <T extends THREE.Material>(m: T): T => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; return m; };
/** Marks the door's visible pixels. A touch nearer than the door itself, so it always wins against it. */
const MARK = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
MARK.stencilWrite = true; MARK.stencilRef = 1; MARK.stencilZPass = THREE.ReplaceStencilOp;
/** Empties them: as far away as can be, so anything drawn next is in front. */
const CLEAR = inHole(new THREE.ShaderMaterial({ depthFunc: THREE.AlwaysDepth, vertexShader: 'void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);p.z=p.w*.99999;gl_Position=p;}', fragmentShader: 'void main(){gl_FragColor=vec4(.16,.09,.08,1.);}' }));
const WARM = nightMat('#ffc873', '#ffd98a'), DARK = new THREE.Color('#2a1a1e');
/** The room behind: lamplight that's brightest on the floor. */
function roomMesh(w: number, h: number, d: number): THREE.Mesh {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, c: number[] = []; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) > 0 ? .62 : 1) * (p.getZ(i) > 0 ? 1 : .86); c.push(k, k * (.8 + k * .2), k * (.6 + k * .4)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return new THREE.Mesh(g, inHole(new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
}

/** The hole's own copy of each material a door is made of. Their colours follow the real ones, which change with the hour. */
const copies = new Map<THREE.Material, THREE.Material>();
function copyOf(m: THREE.Material): THREE.Material {
  let c = copies.get(m); if (c) return c; c = inHole(m.clone()); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
  if ((m as any).isShaderMaterial) (c as any).uniforms = (m as any).uniforms; // the ink outline's width follows the screen
  copies.set(m, c); return c;
}

/* ---------- one door ---------- */
interface Rig { rig: THREE.Group; /** the real door's knobs, put away while it's ajar: they stick out of the hole */ knobs: THREE.Mesh[]; room: THREE.Mesh; hinges: { p: THREE.Group; to: number }[] }
interface Ajar extends Rig { g: THREE.Object3D; k: number }
const doors = new Map<THREE.Object3D, Ajar>();
/** Null when it has no door to open: a tent, or a cave. */
export function buildAjar(g: THREE.Object3D): Rig | null {
  const hole = g.children.filter(o => LEAF.test(o.name) || o.name === 'doorway') as THREE.Mesh[], rig = new THREE.Group(), all = new THREE.Box3(), sides = new Map<string, THREE.Mesh[]>(), knobs: THREE.Mesh[] = [];
  const size = (o: THREE.Mesh) => { o.updateMatrix(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return o.geometry.boundingBox!.clone().applyMatrix4(o.matrix); };
  for (const o of hole) {
    all.union(size(o)); if (o.name !== 'doorway') sides.set(o.name, [...(sides.get(o.name) || []), o]);
    if (size(o).getSize(new THREE.Vector3()).length() < .3) { knobs.push(o); continue; }
    for (const [m, order] of [[MARK, 5], [CLEAR, 6]] as const) { const h = new THREE.Mesh(o.geometry, m); h.position.copy(o.position); h.quaternion.copy(o.quaternion); h.scale.copy(o.scale); h.renderOrder = order; rig.add(h); }
  }
  if (!sides.size) return null;
  // a room wider than the door, so its edge has somewhere to go
  const D = 1.6, w = all.max.x - all.min.x + 1.2, h = all.max.y - all.min.y + .4, room = roomMesh(w, h, D);
  room.position.set((all.min.x + all.max.x) / 2, all.min.y + h / 2, all.max.z + .02 - D / 2); room.renderOrder = 7; rig.add(room);
  const hinges = [...sides].map(([name, parts]) => {
    const b = new THREE.Box3(); for (const o of parts) b.union(size(o)); const right = name === 'leafR', p = new THREE.Group(); p.position.set(right ? b.max.x : b.min.x, 0, size(parts[0]).max.z); // its front edge, so a thick door turns clear of its neighbour
    for (const o of parts) { const c = o.clone(), from: THREE.Object3D[] = []; o.traverse(q => { from.push(q); }); c.position.sub(p.position); let i = 0; c.traverse(q => { const m = q as THREE.Mesh, was = from[i++] as THREE.Mesh; if (!m.isMesh) return; const s = solidOf(g, was); m.material = Array.isArray(s) ? s.map(copyOf) : copyOf(s); m.castShadow = false; m.renderOrder = 8; }); p.add(c); }
    rig.add(p); return { p, to: name === 'leaf' ? ONE : right ? -PAIR : PAIR };
  });
  rig.matrixAutoUpdate = false; return { rig, room, hinges, knobs };
}
function drop(a: Ajar): void { scene.remove(a.rig); doors.delete(a.g); a.rig.traverse(o => { if ((o as THREE.Mesh).isMesh) for (const m of [(o as THREE.Mesh).material].flat()) holdPrograms(m); }); /* or the next door you walk up to stops the game while they're made again */ for (const o of a.knobs) o.visible = true; a.room.geometry.dispose(); (a.room.material as THREE.Material).dispose(); if (!doors.size) { for (const c of copies.values()) c.dispose(); copies.clear(); } }

/** One door of each kind there is here, for warm.ts. */
const seen = new Set<string>();
extras.push(() => {
  const list: THREE.Object3D[] = [], was = new Set(copies.keys()), rooms: THREE.Mesh[] = [];
  const add = (k: string, g: THREE.Object3D) => { if (seen.has(k)) return; seen.add(k); const b = buildAjar(g); if (!b) return; rooms.push(b.room); list.push(b.rig); b.rig.traverse(o => { o.frustumCulled = false; }); };
  if (AREA.on) { for (const L of doing()) if (L.way && !L.way.gate && (L.way.o.to || isShop(L.way.o))) add(L.k!, L.g); }
  else { for (const h of allHomes()) add('home' + (h as any).look, h.g); if (game.townhall) add('hall', game.townhall.g); }
  return { list, done: () => {
    for (const r of rooms) { holdPrograms(r.material as THREE.Material); r.geometry.dispose(); (r.material as THREE.Material).dispose(); }
    for (const [m, c] of copies) if (!was.has(m)) { holdPrograms(c); if (!doors.size) { c.dispose(); copies.delete(m); } }
  } };
});
/** Every building you could go into that you're near the front of, and how far you are from its door. */
function ways(): Map<THREE.Object3D, number> {
  const out = new Map<THREE.Object3D, number>(), me = game.me; if (!me || game.indoor || game.mode !== 'play') return out;
  const add = (g: THREE.Object3D, x: number, z: number) => { // x, z: the spot before its door
    const d = Math.hypot(x - me.pos.x, z - me.pos.z), u = x - g.position.x, v = z - g.position.z; if (d < FAR && (me.pos.x - g.position.x) * u + (me.pos.z - g.position.z) * v > Math.hypot(u, v)) out.set(g, d);
  };
  if (AREA.on) { for (const L of doing()) if (L.way && !L.way.gate && (L.way.o.to || isShop(L.way.o)) && isOpen(L.way.o)) add(L.g, L.way.x, L.way.z); return out; }
  const gone = new Set(Object.keys(game.houses).filter(vacantHome).map(id => game.houses[id]));
  for (const h of allHomes()) if (!gone.has(h)) { const p = inFront(h, 2.1); add(h.g, p.x, p.z); }
  if (game.townhall) { const p = inFront(game.townhall, 2.7); add(game.townhall.g, p.x, p.z); } return out;
}
export function ajarTick(dt: number): void {
  const near = ways(); if (!near.size && !doors.size) return;
  for (const [g, d] of near) if (d < NEAR && !doors.has(g)) { const b = buildAjar(g); if (b) { doors.set(g, { g, ...b, k: 0 }); scene.add(b.rig); for (const o of b.knobs) o.visible = false; } }
  for (const a of doors.values()) {
    if (!a.g.parent || game.indoor) { drop(a); continue; } // pulled down, or you've gone in
    const open = near.has(a.g); a.k = open ? Math.min(1, a.k + dt * 2.4) : Math.max(0, a.k - dt * 2.4); if (!open && !a.k) { drop(a); continue; }
    const e = a.k * a.k * (3 - 2 * a.k); for (const h of a.hinges) h.p.rotation.y = h.to * e;
    a.g.updateWorldMatrix(true, false); a.rig.matrix.copy(a.g.matrixWorld); a.rig.matrixWorldNeedsUpdate = true; a.rig.visible = a.g.visible; (a.room.material as THREE.MeshBasicMaterial).color.lerpColors(DARK, WARM.color, e);
  }
  for (const [m, c] of copies) if ((m as any).color) (c as any).color.copy((m as any).color);
}
/** For the browser tests: how far each door near you is open, from 0 to 1. */
export const ajarNow = (): number[] => [...doors.values()].map(a => a.k);
