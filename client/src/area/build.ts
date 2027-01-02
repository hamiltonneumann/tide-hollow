// Builds the area in AREA.doc: its ground and water, everything placed on it, its people, doors and chests.
// The maker changes the document and calls syncArea, which only rebuilds what's different.
import { salIn } from '../core/races';
import { dropChar, slimChar } from '../entities/slim';
import * as THREE from 'three';
import { game } from '../core/state';
import { mulberry, hash } from '../core/util';
import { GN, GO } from '../world/ground';
import { groundY, landY } from '../world/terrain';
import { islandG, setDockPose, water, WU } from '../world/island';
import { NIGHT, WATER_FN, waterLight } from '../render/night';
import { makeGrid, makeTerrain, tree, palm, areaGrid, areaHeights, gPaint } from '../world/grid';
import { OBJS, objMesh, objPrep, objCS } from '../world/objects';
import { renderFence } from '../world/fence';
import { FB, FC, fPut } from '../render/furniture';
import { feltify } from '../render/felt';
import { addOutline } from '../render/materials';
import { OAK, BEECH, PINE, BIRCH, CHERRY } from '../flora/trees';
import { placeBushes } from '../flora/bushes';
import { floraReset } from '../flora/flora';
import { buildChar } from '../entities/character';
import { jobOf } from '../entities/tools';
import { handThem } from './working';
import { randomApp, fixApp } from '../entities/appearance';
import { scene } from '../render/scene';
import { AREA, NO_WATER, waterAt, type Deck, type Live, type LiveNpc } from './state';
import { noise, levelWater, unpackHeights, unpackKinds, unpackWater, type AreaObj, type AreaNpc, type AreaDoor, type AreaChest, type AreaZone } from './doc';
import type { Lock } from '../core/locks';
import { clearBatches } from './batch';
import { BOATS } from './boatkinds';
import { catalogue, propMesh, type Prop } from './props';
import { BARRIER } from './joins';
import { isShop } from './indoors';
import { roomSpot } from './shoproom';
import { GATES, frontOf, hasDoor, haze, lockMesh } from './ways';

export const live = new Map<string, Live>();
/** Those that do something: people, doors, chests, and what has a door, a lock or a moving part. The other thousands only stand there, so nothing asks them every frame. */
let doers: Live[] | null = null;
export const doing = (): Live[] => doers ||= [...live.values()].filter(L => L.kind !== 'obj' || L.way || L.tick || L.lock);
export const npcs: LiveNpc[] = [];
/** Trees use the island's own meshes, numbered by kind. */
const TREES: Record<string, any> = { oak: OAK, beech: BEECH, pine: PINE, birch: BIRCH, cherry: CHERRY };
/** These sit on water instead of the bed under it. */
const FLOATS = new Set(['lily', 'boat', 'dock', 'pirateship', 'dockhut', 'rowboat', 'sailboat', 'motorboat', 'buoy', 'fishdock']);
/** How far above (or below) the water's surface they sit. */
const RIDE: Record<string, number> = { dock: .45, dockhut: .3, pirateship: -.55, fishdock: .45 };
const drop = <T>(list: T[], v: T) => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); };

/** The height a placed thing's base rests at. */
export function restY(k: string, x: number, z: number, up = 0): number {
  const l = landY(x, z), w = FLOATS.has(k) ? waterAt(x, z) : NO_WATER;
  return Math.max(l, w > l ? w + (RIDE[k] || 0) : l) + up;
}

/* ---------- locks ---------- */
/** Hangs a lock on something. It starts shut; showLock opens it for a player who has been through before. */
function addLock(L: Live, l: Lock, what: { k?: string; door?: boolean }, x: number, z: number, r: number, s: number): void {
  const m = lockMesh(l, AREA.doc?.keys || [], what), c = Math.cos(r), n = Math.sin(r); L.g.add(m.g);
  const cols = m.cols.map(([u, v, q]) => ({ x: x + (u * c + v * n) * s, z: z + (-u * n + v * c) * s, r: q * s, prop: true })); L.lock = { g: m.g, cols, high: m.high, shut: true, k: 0 }; game.colliders.push(...cols);
}
/** Shuts or opens a lock: the padlock goes, and a gate's bars sink into the ground (slowly, if you just opened it). */
export function showLock(L: Live, shut: boolean, slowly = false): void {
  const q = L.lock; if (!q) return; if (q.shut !== shut) { q.shut = shut; if (shut) game.colliders.push(...q.cols); else for (const c of q.cols) drop(game.colliders, c); }
  q.k = shut ? 0 : slowly && q.high ? q.k : 1; q.g.position.y = -q.high * q.k; q.g.visible = q.k < 1;
}
export function lockTick(L: Live, dt: number): void { const q = L.lock!; if (q.shut || q.k >= 1) return; q.k = Math.min(1, q.k + dt * .8); q.g.position.y = -q.high * q.k; q.g.visible = q.k < 1; }

/* ---------- placed things ---------- */
/** What isn't being drawn costs nothing: three.js would otherwise work out where every hidden plank of it is, every frame. */
function rest(g: THREE.Object3D): void { const go = g.updateMatrixWorld; g.updateMatrixWorld = function (force?: boolean) { if (this.visible) go.call(this, force); }; }
function makeObj(o: AreaObj, p: Prop): Live | null {
  const s = o.s || 1, rot = o.r || 0, c = Math.cos(rot), sn = Math.sin(rot), up = o.y || 0;
  const L: Live = { id: o.i, sig: '', kind: 'obj', k: o.k, g: null as any, x: o.x, z: o.z, r: 2, seat: () => {}, gone: () => {} };
  if (p.how === 'tree') {
    const r = mulberry(hash(o.i)), t: any = o.k === 'palm' ? palm(o.x, o.z, r) : tree(o.x, o.z, r, TREES[o.k]);
    t.g.scale.multiplyScalar(s); t.g.rotation.y += rot; t.r *= s; if (t.crown) t.crown *= s;
    if (o.k === 'palm') feltify(t.g);
    game.trees.push(t); game.colliders.push(t);
    L.g = t.g; L.tree = t; L.batch = o.k !== 'palm'; rest(t.g); L.r = 9; L.seat = () => { t.g.position.y = restY(o.k, o.x, o.z, up); };
    L.gone = () => { islandG.remove(t.g); drop(game.trees, t); drop(game.colliders, t); };
    return L;
  }
  if (p.how === 'obj') {
    const k = o.k.slice(2), d: any = { id: o.i, k, x: o.x, z: o.z, rot, c: o.c || p.c };
    let e: any = null;
    const put = () => {
      if (k === 'bridge') { objPrep(d); const w = OBJS.bridge.L / 2; d.y0 = landY(o.x - w * c, o.z + w * sn) + up; d.y1 = landY(o.x + w * c, o.z - w * sn) + up; }
      const g = objMesh(d, false), cols: any[] = []; let b: any = null;
      g.position.set(o.x, k === 'bridge' ? 0 : restY(o.k, o.x, o.z, up), o.z); g.rotation.y = rot;
      if (k === 'bridge') {
        const B = OBJS.bridge, q = objCS(d); b = { x: o.x, z: o.z, c: q.c, s: q.s, L: B.L, W: B.W, H: B.H, y0: d.y0, y1: d.y1 }; game.bridges.push(b);
        for (const sd of [-1, 1]) for (let u = -B.L / 2 + .2; u <= B.L / 2 - .2; u += .55) { const v = sd * (B.W / 2 + .05); cols.push({ x: o.x + u * q.c + v * q.s, z: o.z - u * q.s + v * q.c, r: .16, obj: true }); }
      } else { g.scale.setScalar(s); cols.push({ x: o.x, z: o.z, r: (k === 'fountain' ? OBJS.fountain.R + .1 : .3) * s, obj: true, hop: true }); }
      islandG.add(g); game.colliders.push(...cols); e = { d, g, cols, b }; game.objList.push(e); L.g = g;
    };
    const take = () => { islandG.remove(e.g); drop(game.objList, e); if (e.b) drop(game.bridges, e.b); for (const q of e.cols) drop(game.colliders, q); };
    put(); L.r = 9; L.solid = k !== 'bridge'; L.gone = take;
    L.seat = () => { if (k === 'bridge') { const v = L.g.visible; take(); put(); L.g.visible = v; } else L.g.position.y = restY(o.k, o.x, o.z, up); };
    return L;
  }
  const g = propMesh(o); if (!g) return null;
  g.position.set(o.x, 0, o.z); g.rotation.y = rot; g.scale.setScalar(s); islandG.add(g);
  const at = (x: number, z: number) => [o.x + (x * c + z * sn) * s, o.z + (-x * sn + z * c) * s];
  const solid = !!p.cols?.length && !BARRIER(o.k), cols = up > 2 ? [] : (p.cols || []).map(([x, z, r]) => { const [a, b] = at(x, z); return { x: a, z: b, r: r * s, prop: true, hop: solid }; });
  game.colliders.push(...cols);
  const seats = (p.seats || []).map(q => { const [a, b] = at(q.x, q.z); return { x: a, z: b, /* measured from your feet, which are higher on a porch or a platform */ get y() { return up + q.y * s - groundY(a, b) + landY(a, b); }, yaw: rot + q.yaw, room: g, furn: o.k, lie: q.lie }; });
  game.seatSpots.push(...seats);
  const decks = (p.deck ? [p.deck].flat() : []).map(d => { const [a, b] = at(d.x || 0, d.z || 0), t = rot + (d.r || 0), dk: Deck = { x: a, z: b, c: Math.cos(t), s: Math.sin(t), hu: d.hu * s, hv: d.hv * s, y0: 0, y1: 0 }; AREA.decks.push(dk); return { d, dk }; });
  L.g = g; L.solid = solid; g.updateMatrixWorld(true); { const b = new THREE.Box3().setFromObject(g); L.r = b.isEmpty() ? 1 : b.getSize(new THREE.Vector3()).length() / 2; }
  L.seat = () => { const y = restY(o.k, o.x, o.z, up); g.position.y = y; for (const { d, dk } of decks) { dk.y0 = y + d.y0 * s; dk.y1 = y + d.y1 * s; } };
  const gate = !!GATES[o.k] && !!o.l, door = hasDoor(o.k); // where its door leads, or whether anyone works inside, is looked up when someone comes near
  if (gate || door) { const [a, b] = at(0, gate ? 0 : frontOf(o.k).stand); L.way = { o, gate, x: a, z: b }; if (o.l && (gate || o.to || isShop(o))) addLock(L, o.l, { k: o.k }, o.x, o.z, rot, s); }
  if (p.tick) L.tick = t => p.tick!(g, t); L.batch = !p.tick && !p.text && !BOATS[o.k] && !L.lock; rest(g);
  L.gone = () => { islandG.remove(g); for (const q of [...cols, ...(L.lock?.cols || [])]) drop(game.colliders, q); for (const { dk } of decks) drop(AREA.decks, dk); if (seats.length) game.seatSpots = game.seatSpots.filter(q => q.room !== g); };
  return L;
}

/* ---------- people ---------- */
export const npcApp = (d: AreaNpc): any => fixApp({ ...randomApp(mulberry(hash(d.i))), ...d.app });
function makeNpc(d: AreaNpc): LiveNpc {
  if (d.in) d = roomSpot(d, AREA.doc!);
  const c = slimChar(buildChar(npcApp(d), d.name)), pos = new THREE.Vector3(d.x, 0, d.z);
  c.g.scale.setScalar(d.size); scene.add(c.g);
  // someone sitting takes the chair or bench they were put next to
  const spot = d.act === 'sit' ? game.seatSpots.filter(p => p.room.parent === islandG).map(p => ({ p, d: Math.hypot(p.x - d.x, p.z - d.z) })).sort((a, b) => a.d - b.d)[0] : null, sit = spot && spot.d < 1.2 ? spot.p : null;
  if (sit) pos.set(sit.x, 0, sit.z);
  const col = { x: pos.x, z: pos.z, r: .32 * d.size, cat: true }; if (d.act !== 'walk' && !d.in) game.colliders.push(col); // in a shop you only bump into them once you're in there too
  const pose = () => { if (d.act === 'sit') c.emote = { k: 'sit', t: 0, ...(sit ? { seat: sit.y, lie: !!sit.lie } : {}) }; else if (d.act === 'dance' || d.act === 'wave' || jobOf(d.act)) c.emote = { k: d.act, t: 0 }; }; handThem(c, d); pose();
  const L: LiveNpc = { id: d.i, sig: '', kind: 'npc', g: c.g, x: d.x, z: d.z, r: 9, d, c, pos, yaw: sit ? sit.yaw : d.r, sit, talk: 0, col: d.act === 'walk' ? null : col, pose,
    seat: () => { pos.y = (d.in ? groundY(pos.x, pos.z) : landY(pos.x, pos.z)) + (sit ? 0 : d.y || 0); c.g.position.copy(pos); c.g.rotation.y = L.yaw; },
    gone: () => { dropChar(c); drop(game.colliders, col as any); drop(npcs, L); } };
  npcs.push(L);
  return L;
}

/* ---------- doors, chests and healing spots ---------- */
function doorMesh(d: AreaDoor): THREE.Group {
  const q = new THREE.Group(); if (d.look === 'none') return q;
  const st = d.look === 'cave' ? '#94877f' : '#cfc4b2', dk = '#' + new THREE.Color(st).multiplyScalar(.82).getHexString();
  if (d.look === 'arch') {
    for (const e of [-1, 1]) { fPut(q, FB(.5, 2, .6), st, e * 1.15, 1, 0); fPut(q, FB(.66, .24, .76), dk, e * 1.15, .12, 0); }
    for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * Math.PI; fPut(q, FB(.56, .5, .6), i % 2 ? st : dk, Math.cos(a) * 1.15, 2 + Math.sin(a) * 1.15, 0, { rz: a - Math.PI / 2 }); }
    fPut(q, FC(1.7, 1.8, .12, 20), dk, 0, .02, 0);
  } else for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, m = fPut(q, new THREE.IcosahedronGeometry(.8, 1), i % 2 ? st : dk, Math.cos(a) * 1.55, .35 + Math.sin(a) * 2.2, -.25); m.rotation.set(i, i * 2, 0); }
  feltify(q); addOutline(q);
  const f = d.look === 'cave' ? haze(d.col, 2.5, 2.7) : haze(d.col, 1.95, 2.95); if (d.look === 'cave') f.position.z = -.15; q.add(f);
  return q;
}
export function chestMesh(): THREE.Group {
  const q = new THREE.Group(), wood = '#b5713c', gold = '#ffc93c', lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0, .5, -.3);
  fPut(q, FB(1, .5, .64), wood, 0, .25, 0); for (const x of [-.44, .44]) fPut(q, FB(.1, .54, .68), gold, x, .26, 0);
  fPut(lid, new THREE.CylinderGeometry(.33, .33, 1, 14, 1, false, 0, Math.PI), wood, 0, 0, .3, { rz: Math.PI / 2 }); for (const x of [-.44, .44]) fPut(lid, new THREE.CylinderGeometry(.36, .36, .1, 14, 1, false, 0, Math.PI), gold, x, 0, .3, { rz: Math.PI / 2 });
  fPut(q, FB(.84, .02, .5), '#4a2c22', 0, .505, 0, { cast: false }); fPut(lid, FB(.98, .03, .64), '#4a2c22', 0, .03, .3); for (const x of [-.44, .44]) fPut(lid, FB(.1, .03, .7), gold, x, .025, .3); // the underside of the lid: without it an open one is hollow
  fPut(lid, FB(.18, .22, .1), gold, 0, -.02, .64); q.add(lid); feltify(q); addOutline(q); return q;
}
/** An opened chest stays open for the player who opened it. */
export function openLid(L: Live, open: boolean): void { const l = L.g.getObjectByName('lid'); if (l) l.rotation.x = open ? -1.9 : 0; }
function healMesh(rad: number): THREE.Group {
  const q = new THREE.Group();
  for (const [r0, r1, o] of [[rad * .9, rad, .7], [0, rad * .9, .16]]) { const m = new THREE.Mesh(r0 ? new THREE.RingGeometry(r0, r1, 48) : new THREE.CircleGeometry(r1, 48), new THREE.MeshBasicMaterial({ color: '#6dffa8', transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = r0 ? .08 : .06; m.name = r0 ? 'ring' : ''; q.add(m); }
  return q;
}
function still(d: { i: string; x: number; z: number; r?: number }, kind: Live['kind'], g: THREE.Object3D, cols: any[], tick?: (t: number) => void): Live {
  g.position.set(d.x, 0, d.z); g.rotation.y = d.r || 0; islandG.add(g); game.colliders.push(...cols);
  return { id: d.i, sig: '', kind, g, x: d.x, z: d.z, r: 9, tick, seat: () => { g.position.y = landY(d.x, d.z); }, gone: () => { islandG.remove(g); for (const c of cols) drop(game.colliders, c); } };
}
function makeDoor(d: AreaDoor): Live {
  const g = doorMesh(d), c = Math.cos(d.r), n = Math.sin(d.r);
  const L = still(d, 'door', g, d.look === 'none' ? [] : [-1.25, 1.25].map(x => ({ x: d.x + x * c, z: d.z - x * n, r: .45, prop: true })));
  if (d.l) addLock(L, d.l, { door: true }, d.x, d.z, d.r, 1);
  return L;
}
const makeChest = (d: AreaChest): Live => ({ ...still(d, 'chest', chestMesh(), [{ x: d.x, z: d.z, r: .55, prop: true, hop: true }]), solid: true });
function makeZone(d: AreaZone): Live {
  const g = d.k === 'heal' ? healMesh(d.rad) : new THREE.Group(), ring = g.getObjectByName('ring') as THREE.Mesh | undefined;
  return still(d, 'zone', g, [], ring ? t => { (ring.material as THREE.MeshBasicMaterial).opacity = .5 + Math.sin(t * 2.5) * .25; } : undefined);
}

/* ---------- keeping the scene and the document the same ---------- */
let bushKey = '', fenceKey = '';
/** Makes the scene match the document, rebuilding only what changed. */
export function syncArea(): void {
  const doc = AREA.doc; if (!doc) return;
  const want = new Set<string>(), cat = catalogue();
  const each = <T extends { i: string }>(list: T[], make: (d: T) => Live | null) => {
    for (const d of list) {
      const sig = JSON.stringify(d), old = live.get(d.i); want.add(d.i);
      if (old && old.sig === sig) continue;
      if (old) { old.gone(); live.delete(d.i); doers = null; }
      const L = make(d); if (!L) continue;
      L.sig = sig; L.seat(); live.set(d.i, L); doers = null;
    }
  };
  each(doc.objs.filter(o => cat[o.k] && cat[o.k].how !== 'bush'), o => makeObj(o, cat[o.k]));
  each(AREA.id || AREA.test ? [...doc.npcs, ...salIn(doc.name)] : doc.npcs, makeNpc); /* Sal is nobody the maker can edit */ each(doc.doors, makeDoor); each(doc.chests, makeChest); each(doc.zones, makeZone);
  for (const [id, L] of live) if (!want.has(id)) { L.gone(); live.delete(id); doers = null; }
  const bk = JSON.stringify(doc.objs.filter(o => o.k === 'bush')); if (bk !== bushKey) { bushKey = bk; plantBushes(); }
  const fk = JSON.stringify(doc.fence); if (fk !== fenceKey) { fenceKey = fk; game.fenceMap = new Map(Object.entries(doc.fence)); renderFence(); }
  game.mapV++;
}
function plantBushes(): void {
  placeBushes(AREA.doc!.objs.filter(o => o.k === 'bush').map(o => { const r = mulberry(hash(o.i)); return { x: o.x, z: o.z, s: (o.s || 1) * (.8 + r() * .3), rot: (o.r || 0) + r() * 6.28, variant: r() < .5 ? 0 : 1, tint: .92 + r() * .16 }; }));
}
/** The ground moved: everything goes back on it. */
export function seatAll(x = 0, z = 0, r = 1e9): void { for (const L of live.values()) if (Math.hypot(L.x - x, L.z - z) < r + L.r) L.seat(); if (game.fenceMap.size) renderFence(); game.mapV++; }

/* ---------- water ---------- */
const lakeMat = new THREE.MeshToonMaterial({ color: 0x26c6da });
lakeMat.color = (water.material as THREE.MeshToonMaterial).color; // it takes the sea's colour, whatever the hour
lakeMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { uT: WU.uT }, NIGHT);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD;varying float vD;varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD;vW=(modelMatrix*vec4(position,1.)).xz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vD;varying vec2 vW;uniform float uT;
float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
${WATER_FN}`).replace('#include <emissivemap_fragment>', waterLight('vD'))
    .replace('#include <color_fragment>', `#include <color_fragment>
  float n1=wn(vW*.18+vec2(uT*.05,uT*.03)),n2=wn(vW*.55-vec2(uT*.11,-uT*.07));float sh=smoothstep(1.1,.0,vD);
  diffuseColor.rgb*=mix(vec3(.9+n1*.12),vec3(1.25,1.2,1.06),sh*.65);
  float gl=sin(vW.x*1.3+uT*1.4+n2*6.)*sin(vW.y*1.1-uT*1.1+n1*7.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),smoothstep(.9,.97,gl)*.45*(1.-sh*.5));
  float fl=.1+.07*sin(uT*1.25+n2*4.);float fo=smoothstep(.05,0.,abs(vD-fl))*.85+smoothstep(.06,.0,vD);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),clamp(fo,0.,1.)*(.6+.4*n2));`);
};
let lake: THREE.Mesh | null = null, rim: THREE.Mesh | null = null;
/** Lets each lake reach its bank (one cell past where it was painted, unless that would hang in the air) and draws the water. */
export function settleLakes(): void {
  const { wd, h } = AREA, W = GN + 1; levelWater(AREA.w, h, GN, !!AREA.doc?.sea, wd); const w = wd.slice();
  const low = (k: number, c: number) => { const i = k % GN, j = (k - i) / GN, a = j * W + i; return [h[a], h[a + 1], h[a + W], h[a + W + 1]].filter(y => y < c).length; };
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const k = j * GN + i; if (w[k] > NO_WATER + 1) continue; let y = NO_WATER;
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < GN && q < GN) y = Math.max(y, w[q * GN + p]); }
    if (y > NO_WATER + 1) { const n = low(k, y); if (n > 0 && n < 4) wd[k] = y; }
  }
  if (lake) { islandG.remove(lake); lake.geometry.dispose(); lake = null; }
  const pos: number[] = [], dep: number[] = [], nor: number[] = [];
  for (let k = 0; k < GN * GN; k++) {
    const y = wd[k]; if (y < NO_WATER + 1 || !low(k, y)) continue;
    const i = k % GN, j = (k - i) / GN, x = i - GO, z = j - GO, a = j * W + i, H = [h[a], h[a + 1], h[a + W], h[a + W + 1]];
    for (const c of [0, 2, 1, 1, 2, 3]) { pos.push(x + (c & 1), y, z + (c >> 1)); dep.push(y - H[c]); nor.push(0, 1, 0); }
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1));
  lake = new THREE.Mesh(g, lakeMat); lake.receiveShadow = true; lake.userData.noFelt = true; islandG.add(lake);
}

/** What stands past the edge you can reach: a ring of mountains, or, with no sea, flat country the land eases down to. */
export function drawRim(): void {
  if (rim) { islandG.remove(rim); rim.geometry.dispose(); rim = null; }
  if (!AREA.doc || AREA.doc.sea && !AREA.doc.peaks) return;
  if (AREA.doc.peaks) { drawPeaks(); return; }
  const pts: [number, number][] = [], m = GN - 1, W = GN + 1;
  for (let i = 1; i < m; i++) pts.push([i, 1]); for (let j = 1; j < m; j++) pts.push([m, j]); for (let i = m; i > 1; i--) pts.push([i, m]); for (let j = m; j > 1; j--) pts.push([1, j]);
  const steps = [0, 2, 6, 14, 30, 70, 150], pos: number[] = [], col: number[] = [], idx: number[] = [], C = new THREE.Color(), n = pts.length;
  const grass = new THREE.Color('#8cc152'), rock = new THREE.Color('#94877f'), snow = new THREE.Color('#eef4ff'), sand = new THREE.Color('#ffe1a0');
  for (const s of steps) for (const [i, j] of pts) {
    const x = i - GO, z = j - GO, d = Math.max(Math.abs(x), Math.abs(z)), k = 1 + s / d, y0 = AREA.h[j * W + i], t = Math.min(1, s / 40), y = y0 + (Math.min(y0, .2) - y0) * t * t * (3 - 2 * t);
    const g = AREA.g[Math.min(j, GN - 1) * GN + Math.min(i, GN - 1)]; C.copy(g === 6 ? snow : g === 5 ? rock : g === 1 ? sand : grass); if (y0 > 3 && s) C.lerp(rock, .7 * (1 - t)); if (g === 1) C.lerp(grass, t);
    pos.push(x * k, y - (s ? .02 : 0), z * k); col.push(C.r, C.g, C.b);
  }
  for (let r = 0; r < steps.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  rim = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide })); rim.userData.noFelt = true; islandG.add(rim);
}

/** Mountains all around, rising from the ground at the edge. Only their inner faces are drawn, so they never block a camera that's behind them. */
function drawPeaks(): void {
  const m = GN - 1, W = GN + 1, step = 2, ring: [number, number][] = [];
  for (let i = 1; i < m; i += step) ring.push([i, 1]); for (let j = 1; j < m; j += step) ring.push([m, j]); for (let i = m; i > 1; i -= step) ring.push([i, m]); for (let j = m; j > 1; j -= step) ring.push([1, j]);
  const out = [0, 1, 2.2, 3.6, 5.2, 7, 9.5, 13, 18, 25, 34, 46], n = ring.length, big = 1 + (GN - 96) / 400, at: THREE.Vector3[] = [], pos: number[] = [], col: number[] = [], C = new THREE.Color(), nv = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const rock = new THREE.Color('#a3958a'), dark = new THREE.Color('#7f726c'), snow = new THREE.Color('#f4f8ff');
  for (const s of out) for (const [i, j] of ring) {
    const x = i - GO, z = j - GO, d = Math.hypot(x, z), ux = x / d, uz = z / d, X = x + ux * s * 1.15 + (s ? (noise(x * .31 + s, z * .31) - .5) * s * .35 : 0), Z = z + uz * s * 1.15 + (s ? (noise(x * .31, z * .31 + s + 40) - .5) * s * .35 : 0);
    const y0 = AREA.h[j * W + i], tall = (15 + noise(x * .045 + 7, z * .045 + 3) * 24) * big, k = s / 46, up = s ? tall * Math.pow(Math.sin(Math.min(1, k * 1.25) * Math.PI / 2), .8) * (.8 + .4 * noise(X * .16, Z * .16)) : 0; // steep from the very foot
    at.push(new THREE.Vector3(X, y0 + up - (s ? 0 : .02), Z));
  }
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    e1.subVectors(b, a); e2.subVectors(c, a); nv.crossVectors(e1, e2).normalize(); const y = (a.y + b.y + c.y) / 3, t = noise(a.x * .2, a.z * .2), layer = Math.floor((y + t * 2.4) / 1.5) & 1;
    C.copy(y > (19 + t * 7) * big ? snow : layer ? rock : dark).multiplyScalar(.93 + noise(a.x * 1.7, a.y * 1.3 + a.z) * .14); for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); col.push(C.r, C.g, C.b); }
  };
  for (let r = 0; r < out.length - 1; r++) for (let i = 0; i < n; i++) { const q = (i + 1) % n, a = at[r * n + i], b = at[r * n + q], c = at[(r + 1) * n + i], d = at[(r + 1) * n + q]; face(a, b, c); face(b, d, c); }
  // the ground carries on under them, for a camera standing where the mountain would be
  for (let i = 0; i < n; i++) {
    const q = (i + 1) % n, a = at[i], b = at[q], [gi, gj] = ring[i], k = AREA.g[Math.min(gj, GN - 1) * GN + Math.min(gi, GN - 1)], f = (p: THREE.Vector3) => { const d = Math.hypot(p.x, p.z), m = 1 + 24 / d; return [p.x * m, p.y - .03, p.z * m]; };
    C.set(k === 6 ? '#eef4ff' : k === 5 ? '#94877f' : k === 1 ? '#ffe1a0' : k === 3 ? '#c9a070' : '#8cc152'); const A = [a.x, a.y - .03, a.z], B = [b.x, b.y - .03, b.z], c = f(a), d = f(b); for (const p of [A, B, c, B, d, c]) { pos.push(...p); col.push(C.r, C.g, C.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  rim = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true })); rim.userData.noFelt = true; islandG.add(rim);
}

/** The ground's cells, heights and paint after an edit. The numbers are the patch of cells that changed. */
export function reshape(i0 = 0, j0 = 0, i1 = GN, j1 = GN): void { areaGrid(i0 - 1, j0 - 1, i1 + 1, j1 + 1); areaHeights(i0, j0, i1, j1); }
export function repaint(): void { areaGrid(); gPaint(); game.mapV++; }

/** Everything, from scratch: called by buildIsland once it has cleared the last place away. */
export function buildArea(): void {
  const doc = AREA.doc!; live.forEach(L => { if (L.kind === 'npc') L.gone(); }); live.clear(); doers = null; npcs.length = 0; clearBatches(); AREA.decks = []; bushKey = fenceKey = '?'; lake = rim = null;
  game.seatSpots = game.seatSpots.filter(p => p.room.parent && p.room.parent !== islandG);
  unpackHeights(doc.h, AREA.h); unpackKinds(doc.g, AREA.g); unpackWater(doc.w, AREA.w);
  game.S = { a: 0, b: 0, c: 0 }; setDockPose(null); game.dockG = null; water.visible = doc.sea; settleLakes();
  makeGrid(); islandG.add(makeTerrain()); areaHeights(); drawRim();
  floraReset(1); syncArea();
}
/** Leaving for an island: the people go (buildIsland clears the rest). */
export function clearArea(): void { for (const n of [...npcs]) n.gone(); live.clear(); doers = null; clearBatches(); AREA.decks = []; AREA.on = false; AREA.doc = null; AREA.id = ''; AREA.test = false; game.seatSpots = game.seatSpots.filter(p => p.room.parent && p.room.parent !== islandG); }
