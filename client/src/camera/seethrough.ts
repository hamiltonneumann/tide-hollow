// Whatever stands between the camera and you turns see-through (hamilton: always, gradual, intentional): each thing slowly
// dissolves to a sprinkle of dots, and back once you're out from behind it.
// - In an area its neighbours thin out with it, less the further they are from the line of sight, so a hedge opens softly
//   around you instead of losing one bamboo.
// - Only what really covers you fades (hamilton): it goes by a thing's real shape (sightgrid.ts), so a house you walk up to
//   stays solid until you go behind it, and so does a gate you can see through.
// - Bushes are drawn all at once, so they thin out in their shader instead (SIGHT in flora/shader.ts).
// - What you're standing on stays: only the part of it above your feet fades, so a deck or a floor never goes.
import * as THREE from 'three';
import { game } from '../core/state';
import { stage } from '../render/stage';
import { DOTS, SIGHT } from '../flora/shader';
import { MOOR, shipY } from '../world/moor';
import { allHomes } from '../town/roles';
import { AREA, type Live } from '../area/state';
import { live } from '../area/build';
import { view } from './view';
import { talkingTo } from './talkcam';
import { ahead, body, gridBits, gridOf, meets, workAhead, type SightGrid } from './sightgrid';

/** How much of a thing is left once it's out of the way, and how many seconds that takes: for what hides you, and for its neighbours and coming back. */
const LO = .28, TIME = .65, SOFT = 1.1;
/** How far to each side of you the neighbours thin out too (metres), and how far each ring of them goes, against 1 for what hides you. */
const RINGS: [number, number][] = [[1.1, .75], [2.1, .5], [3.2, .28]];
/** Bigger than this (half its longer side) and it's a building, which only goes when it hides you itself. */
const NEIGHBOUR = 2.6;

/* ---------- materials that dissolve in dots ---------- */
const DROP = 'if(opacity<.995&&vFadeY>uFrom&&flB2(.5*gl_FragCoord.xy)*.25+flB2(gl_FragCoord.xy)+.03125>opacity)discard;';
/** A copy of a material that can dissolve. Dots instead of blending, so the inside of a building never shows through its
    walls and ten bamboos in a row fade as well as one. Only what's above `from` goes. */
export function dotted(m: any, from: { value: number }): any {
  if (m.isShaderMaterial) { // the ink outline
    const f = m.clone(); f.userData.dither = true; f.uniforms = { ...m.uniforms, opacity: { value: 1 }, uFrom: from };
    f.vertexShader = 'varying float vFadeY;\n' + m.vertexShader.replace(/}\s*$/, 'vFadeY=(modelMatrix*vec4(position,1.)).y;}');
    f.fragmentShader = 'uniform float opacity,uFrom;varying float vFadeY;\n' + DOTS + m.fragmentShader.replace('void main(){', 'void main(){' + DROP); return f;
  }
  const f = m.clone(); if (f.userData.dither) return f; // plants bring their own (flora/shader.ts)
  if (m.transparent) { f.depthWrite = false; return f; } // glass, water and glows are see-through already: they just get fainter
  f.userData.dither = true; const was = m.onBeforeCompile;
  f.customProgramCacheKey = () => m.customProgramCacheKey() + '|dots';
  f.onBeforeCompile = (sh: any, r: any) => {
    was.call(m, sh, r); sh.uniforms.uFrom = from;
    sh.vertexShader = 'varying float vFadeY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFadeY=(modelMatrix*vec4(transformed,1.)).y;');
    sh.fragmentShader = 'uniform float uFrom;varying float vFadeY;\n' + DOTS + sh.fragmentShader.replace('#include <clipping_planes_fragment>', DROP).replace('vec4( diffuse, opacity )', 'vec4( diffuse, 1. )');
  };
  return f;
}

/* ---------- fading one thing ---------- */
interface Part { o: any; m0: any; ms: { m: any; m0: any; op: number }[] }
interface Fade { k: number; /** how far it's going: 0 is solid, 1 all the way */ to: number; rest: number; /** it fades from this height up */ from: { value: number }; parts: Part[] }
const fades = new Map<THREE.Object3D, Fade>();
/** Is it fading, or faded? Then it's drawn by itself, not in a batch with others like it (area/play.ts). */
export const isFading = (g: THREE.Object3D): boolean => fades.has(g);
export const fadingNow = (): Iterable<THREE.Object3D> => fades.keys();
/** What a piece of something is made of when it isn't fading. */
export const solidOf = (g: THREE.Object3D, o: THREE.Mesh): THREE.Material | THREE.Material[] => fades.get(g)?.parts.find(p => p.o === o)?.m0 ?? o.material;
function begin(g: THREE.Object3D): Fade {
  const parts: Part[] = [], from = { value: -1e9 };
  g.traverse((o: any) => {
    if (!o.isMesh || !o.userData.isOl && o.material.isShaderMaterial) return; // a doorway's haze stays: it's mist already
    const m0 = o.material, ms = [m0].flat().map((m: any) => ({ m: dotted(m, from), m0: m, op: m.opacity ?? 1 })); o.material = Array.isArray(m0) ? ms.map(q => q.m) : ms[0].m; parts.push({ o, m0, ms });
  });
  return { k: 0, to: 1, rest: 0, from, parts };
}
const held = new Set<any>();
/** three.js throws a program away with the last material that uses it, and making it again for the next tree stops the game for a
    frame or two. This keeps the ones a see-through copy was drawn with: there are only a few dozen, and every copy shares them. */
export function holdPrograms(m: THREE.Material): void {
  const all: Map<string, any> | undefined = (stage.R as any).properties.get(m).programs;
  if (all) for (const p of all.values()) if (!held.has(p)) { held.add(p); p.usedTimes++; }
}
function end(f: Fade): void { for (const p of f.parts) { for (const q of p.ms) { holdPrograms(q.m); q.m.dispose(); } p.o.material = p.m0; } }
function apply(f: Fade): void {
  const a = 1 - (1 - LO) * f.k * f.k * (3 - 2 * f.k);
  for (const p of f.parts) for (const { m, m0, op } of p.ms) { m.opacity = op * a; if (m.uniforms) m.uniforms.opacity.value = a; else if (m0.color) m.color.copy(m0.color); } // lamps and windows keep changing with the hour
}

/* ---------- what's in the way ---------- */
/** Is something r wide, standing at x, z, on the line from C to T (seen from above)? */
function beside(C: THREE.Vector3, T: THREE.Vector3, x: number, z: number, r: number): boolean {
  const dx = T.x - C.x, dz = T.z - C.z, L = dx * dx + dz * dz || 1, t = ((x - C.x) * dx + (z - C.z) * dz) / L;
  return t > 0 && t < .97 && Math.hypot(C.x + dx * t - x, C.z + dz * t - z) < r;
}
const grids = new WeakMap<THREE.BufferGeometry, SightGrid>(), INV = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), BALL = new THREE.Sphere(), UP = new THREE.Vector3();
/** Does this thing cut the lines from the camera to at least `need` of these spots? */
function hides(g: THREE.Object3D, C: THREE.Vector3, spots: THREE.Vector3[], need: number): boolean {
  let cut = 0, n = 0; g.updateWorldMatrix(true, true);
  g.traverse((o: any) => {
    if (n >= need || !o.isMesh || o.userData.isOl || !o.visible) return; const mt = [o.material].flat()[0]; if (mt.isShaderMaterial || mt.transparent && (fades.has(g) ? 1 : mt.opacity) < .4) return; // mist and faint glows hide nobody; falling water does
    const geo = o.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere(); BALL.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld); if (BALL.radius < .3) return; // too small to hide anyone
    let s = grids.get(geo); if (!s) grids.set(geo, s = gridOf(geo)); A.copy(C).applyMatrix4(INV.copy(o.matrixWorld).invert());
    spots.forEach((p, i) => { if (!(cut & 1 << i) && meets(s!, A, B.copy(p).applyMatrix4(INV))) { cut |= 1 << i; n++; } });
  });
  return n >= need;
}
const met = new WeakSet<THREE.Object3D>(); let peek = 0;
/** The shapes of what you're coming up to, before they're needed. */
function* shapesOf(g: THREE.Object3D): Generator<void, void> {
  const list: THREE.BufferGeometry[] = []; g.traverse((o: any) => { if (!o.isMesh || o.userData.isOl || [o.material].flat()[0].isShaderMaterial) return; const geo = o.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere(); if (geo.boundingSphere.radius >= .3) list.push(geo); });
  for (const geo of list) if (!grids.has(geo)) { const w = gridBits(geo); for (;;) { const r = w.next(); if (r.done) { if (!grids.has(geo)) grids.set(geo, r.value); break; } yield; } yield; }
}
function lookAhead(): void {
  const p = game.me!.pos, list: [number, THREE.Object3D][] = [], add = (g: THREE.Object3D | null | undefined, x: number, z: number, r: number) => { if (!g || met.has(g)) return; const d = Math.hypot(x - p.x, z - p.z) - r; if (d < 24) list.push([d, g]); };
  for (const t of game.trees) add(t.g, t.x, t.z, 2);
  if (AREA.on) { for (const L of live.values()) if (L.kind !== 'npc' && L.kind !== 'zone' && !L.tree && L.wide != null && !STAYS.has(L.k!)) add(L.g, L.x, L.z, L.wide); }
  else { for (const h of allHomes()) add(h.g, h.x, h.z, 4); if (game.townhall) add(game.townhall.g, game.townhall.x, game.townhall.z, 6); }
  for (const [, g] of list.sort((a, b) => a[0] - b[0])) { met.add(g); ahead(shapesOf(g), true); }
}
const DOWN = [new THREE.Vector3()];
/** Is there some of it right under these feet? */
const under = (g: THREE.Object3D, p: THREE.Vector3): boolean => { DOWN[0].set(p.x, p.y - .5, p.z); return hides(g, UP.set(p.x, p.y + .4, p.z), DOWN, 1); };
/** Never see-through: they lie flat or are walked over, or are nothing but specks. */
const STAYS = new Set(['o_bridge', 'petals', 'dock', 'fishdock', 'drawbridge']);
const spotList = (n: number) => Array.from({ length: n }, () => new THREE.Vector3()), YOU = spotList(4), THEM = spotList(2), RING = spotList(4);
/** How much of someone has to be covered before anything fades: two of these spots. A wall you stand in front of, or one that only brushes your elbow, stays (hamilton). */
const COVERED = 2;
const want = new Map<THREE.Object3D, number>(); let next = 0;
function look(): void {
  want.clear(); const me = game.me; if (!me || game.mode !== 'play') return;
  const C = stage.cam.position, talk = talkingTo(), p = talk || me.pos; // in a talk it's them the camera is on
  if (!talk && C.distanceTo(p) < 2) return; // through the lens
  body(C, p, YOU); const them = !talk && view.lock && { x: view.lock.x, y: (view.lock as any).y ?? p.y, z: view.lock.z }; if (them) body(C, them, THEM); // and whoever you're fighting
  const blocks = (g: THREE.Object3D) => hides(g, C, YOU, COVERED) || !!them && hides(g, C, THEM, COVERED);
  const round = (g: any, x: number, z: number, r: number, lens = false) => { if (g && (lens && Math.hypot(C.x - x, C.z - z) < r + 2.6 || (beside(C, p, x, z, r) || them && beside(C, them as THREE.Vector3, x, z, r)) && blocks(g))) want.set(g, 1); };
  for (const t of game.trees) if (Math.abs(t.x - p.x) < 30 && Math.abs(t.z - p.z) < 30) round(t.g, t.x, t.z, t.crown || 1.7, !!t.lod); // a big crown right under the lens hides half the picture
  // aboard the ship, or with the camera over its deck, its sails would fill the picture (not in a cutscene, which wants them)
  if (MOOR.rig && !view.film && (shipY(p.x, p.z) != null || Math.hypot(C.x - MOOR.x, C.z - MOOR.z) < 8 || beside(C, p, MOOR.x, MOOR.z, 3))) want.set(MOOR.rig, 1);
  if (!AREA.on) {
    for (const h of allHomes()) round(h.g, h.x, h.z, 3.6);
    if (game.townhall) round(game.townhall.g, game.townhall.x, game.townhall.z, 6);
    for (const o of game.objList) if (o.d.k === 'lamp') round(o.g, o.d.x, o.d.z, .75); else if (o.d.k === 'cave') round(o.g, o.d.x, o.d.z, 3.4); // on an island only tall things fade (hamilton): fountains, bridges and fences stay solid
    return;
  }
  const rest: THREE.Object3D[] = []; let any = false;
  for (const L of live.values()) if (near(L, C, p)) { if (blocks(L.g)) { want.set(L.g, 1); any = true; } else if (L.wide! < NEIGHBOUR) rest.push(L.g); }
  if (!any) return; // nothing hides you: a gate you're standing in stays whole
  const d = Math.hypot(p.x - C.x, p.z - C.z) || 1, sx = (p.z - C.z) / d, sz = -(p.x - C.x) / d;
  for (const [out, k] of RINGS) {
    [-1, 1].forEach((e, i) => { RING[i * 2].set(p.x + sx * out * e, p.y + .6, p.z + sz * out * e); RING[i * 2 + 1].copy(RING[i * 2]).setY(p.y + 1.3); });
    for (const g of rest) if (!want.has(g) && hides(g, C, RING, 1)) want.set(g, k);
  }
}
/** Worth a closer look: a placed thing whose middle is near enough to the line of sight. */
function near(L: Live, C: THREE.Vector3, p: THREE.Vector3): boolean {
  if (L.kind === 'npc' || L.kind === 'zone' || L.tree || L.wide == null || STAYS.has(L.k!)) return false;
  const { x, z } = L.g.position, r = L.wide * 1.5 + 4; // wide is half of the longer side, and a corner sticks out further; the rest is room for neighbours
  if (Math.abs(x - p.x) > 30 + r || Math.abs(z - p.z) > 30 + r) return false;
  return beside(C, p, x, z, r) || Math.hypot(x - p.x, z - p.z) < r || Math.hypot(x - C.x, z - C.z) < r || !!view.lock && beside(C, view.lock as THREE.Vector3, x, z, r);
}

/** Every frame, before the camera moves. */
export function updateFade(dt: number): void {
  dt = Math.min(.1, dt || .016); const me = game.me, on = !!me && game.mode === 'play';
  if ((next -= dt) <= 0 || !on) { next = .08; look(); for (const [g, k] of want) { let f = fades.get(g); if (!f) fades.set(g, f = begin(g)); f.to = k; f.rest = .2; } if (on && AREA.on) for (const [g, f] of fades) f.from.value = under(g, me.pos) ? me.pos.y + .25 : -1e9; }
  if (on && (peek -= dt) <= 0) { peek = .5; lookAhead(); } workAhead();
  if (on) { SIGHT.uEye.value.copy(stage.cam.position); const p = talkingTo() || me.pos; SIGHT.uMe.value.set(p.x, p.y + .8, p.z); } SIGHT.uSeeOn.value = on && !game.indoor ? 1 : 0;
  for (const [g, f] of fades) {
    if (!want.has(g) && (f.rest -= dt) <= 0) f.to = 0; // a moment's patience, so running past a row of posts doesn't flicker
    const step = dt / (f.to === 1 ? TIME : SOFT); if (f.k > f.to) f.k = Math.max(f.to, f.k - step); else if (g.visible) f.k = Math.min(f.to, f.k + step); // still in a batch: it starts once it's drawn by itself
    if (!f.to && f.k <= 0 || !g.parent) { end(f); fades.delete(g); } else apply(f);
  }
}
