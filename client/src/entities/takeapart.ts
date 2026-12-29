// The enemies you take apart, the way you break Queen Silkmaw's legs: knock four parts off (core/beasts.ts, TAKE), it goes
// down with its soft side showing, and then it's whole again. Dustail has quicksand and burrows; Sir Clatter's pieces hop back
// to him, and he leaps and throws his helmet; Duchess Honeysting flies, dives and spills honey; Klonk charges over its own oil. Of the bosses, Knotroot sends spikes, Queen Mark Two repairs herself,
// the Lantern Dragon burns in its own fires, and Old Inkbeard sinks and comes up somewhere else. As with the others, whoever runs the enemies decides (ev), every screen draws it,
// and each player checks the blows against themselves.
import * as THREE from 'three';
import { game } from '../core/state';
import { AIMED, ALL_OFF, BEAM, BEASTS, FIXED, HAZARD, PIECE, PIT, QUAKE, TAKE, TAKE_ACTS, THROWN, TRIP, countOff, isTrip, nextOff, takeAct, type Pool } from '../core/beasts';
import { clamp } from '../core/util';
import { scene } from '../render/scene';
import { addOutline, SPH, tm } from '../render/materials';
import { view } from '../camera/view';
import { groundY, isSwim } from '../world/terrain';
import { walkable } from '../world/grid';
import { mercHit } from '../area/merc';
import { sfx, sfxVol } from '../audio/sound';
import { puff } from './critters';
import { wave } from './beastmagic';
import { cutting, wrapMe, wrapped, wraps } from './bossmagic';
import { mark, unmark } from './beasts';
import { fist, ROUND } from './takebody';
import { combat, ev, hurtMe, isHost, myId, popText, send, visible, type Foe, type Tgt } from './combat';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, ez = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const hear = (x: number, z: number) => Math.max(.3, sfxVol(x, z)), big = (f: Foe) => Math.max(1, f.o.size * .85), ground = (x: number, z: number) => walkable(x, z) && !isSwim(x, z);
const say = (f: Foe, t: string) => popText(t, f.pos.x, f.pos.y + (f.b!.open > 0 ? 1.9 : f.b!.top * f.o.size + .3), f.pos.z, 'alert'), mine = (t: string) => { const m = game.me; if (m) popText(t, m.pos.x, m.pos.y + 2.4, m.pos.z, 'alert'); };

/* ---------- quicksand, honey and oil ---------- */
interface Pit { f: Foe; k: Pool; id: number; x: number; z: number; g: THREE.Object3D; t: number; for: number; sent: number }
export const pits: Pit[] = [];
const flat = (c: string, r: number, order: number) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 30).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: c, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order })); m.renderOrder = order; return m; };
const POOLS: Record<Pool, [c: string, r: number, x: number, z: number][]> = {
  sand: [['#d9a45a', 1, 0, 0], ['#c08a48', .78, 0, 0], ['#a8713a', .54, 0, 0], ['#7d5230', .28, 0, 0]], honey: [['#f2a01f', 1, 0, 0], ['#ffd05a', .74, -.08, .05], ['#fff3c4', .15, -.42, -.28], ['#fff3c4', .07, -.2, -.45]], oil: [['#2c2a3a', 1, 0, 0], ['#6a5fa8', .46, -.28, -.22], ['#5fc7c0', .24, -.32, -.26], ['#d9f6ff', .08, -.42, -.36]],
  ink: [['#2b2350', 1, 0, 0], ['#4c3f86', .5, -.2, -.2], ['#8d80d6', .12, -.4, -.35]], fire: [['#5b3a35', .8, 0, 0], ['#3a2324', .5, 0, 0]], wire: [['#5a6478', .82, 0, 0], ['#3a4252', .74, 0, 0]] };
const pitG: Partial<Record<Pool, THREE.Group>> = {};
function pitShape(k: Pool): THREE.Group { const g = pitG[k]; if (g) return g; const n = pitG[k] = new THREE.Group(); POOLS[k].forEach(([c, r, x, z], i) => { const m = flat(c, r, i + 1); m.position.set(x, i * .004, z); n.add(m); });
  const top = new THREE.Group(); top.name = 'top'; n.add(top); const put = (geo: THREE.BufferGeometry, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); top.add(m); return m; };
  if (k === 'fire') for (const [x, z, s] of [[0, 0, 1], [.34, .12, .62], [-.32, .1, .7], [.05, -.36, .6]]) { put(new THREE.ConeGeometry(.24 * s, .85 * s, 9), '#ff7a2e', x, .42 * s, z); put(new THREE.ConeGeometry(.15 * s, .55 * s, 9), '#ffd24a', x + .02, .28 * s, z + .1 * s); }
  if (k === 'wire') { for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(.62 - i * .14, .035, 6, 26).rotateX(PI / 2), tm(i % 2 ? '#ffb03a' : '#7f8da6')); w.position.set(.05 * i, .03, .03 * i); n.add(w); } for (let i = 0; i < 7; i++) { const a = i * 2.4, q = .15 + i * .09, m = put(new THREE.TorusGeometry(.11, .025, 4, 5), '#6ff3ff', sin(a) * q, .12, cos(a) * q); m.rotation.set(i, i * 2, 0); } }
  return n; }
function addPit(f: Foe, id: number, x: number, z: number, life: number): void {
  if (!ground(x, z) || pits.some(p => p.f === f && p.id === id)) return; const k = TAKE[f.b!.k]!.pool || 'sand', g = pitShape(k).clone(), e = .6; g.position.set(x, groundY(x, z) + .06, z); g.scale.setScalar(.01);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(groundY(x - e, z) - groundY(x + e, z), e * 2, groundY(x, z - e) - groundY(x, z + e)).normalize()); scene.add(g); pits.push({ f, k, id, x, z, g, t: 0, for: life, sent: 0 });
}
function dropPit(p: Pit): void { scene.remove(p.g); pits.splice(pits.indexOf(p), 1); }
/** The pits, honey or oil round where one of them waits: the same on every screen. */
export function layPits(f: Foe): void { if (!f.b || !TAKE[f.b.k]?.pool) return; for (let i = 0; i < PIT.start; i++) { const a = i * 1.7 + f.i, r = 3.4 + i * .8; addPit(f, i + 1, f.home.x + sin(a) * r, f.home.z + cos(a) * r, 0); } }
const inPit = (f: Foe, x: number, z: number) => pits.find(p => p.f === f && Math.hypot(p.x - x, p.z - z) < PIT.wide);
/** When fire or a wire can hurt you again. */
let burnt = 0, told = 0;
function pitTick(dt: number): void {
  const me = game.me, ME = combat.ME; ME.sand = Math.max(0, ME.sand - dt); ME.honey = Math.max(0, ME.honey - dt); ME.oil = Math.max(0, ME.oil - dt);
  const now = performance.now(), live = game.T % (HAZARD.live + HAZARD.dark);
  for (const p of [...pits]) {
    p.t += dt; if (p.for && p.t > p.for) { dropPit(p); continue; } p.g.scale.setScalar(PIT.wide * Math.min(1, p.t * 2.5, p.for ? (p.for - p.t) * 2 + .01 : 1)); if (p.k === 'sand') p.g.children.forEach((m, i) => { const a = game.T * (1 + i * .4); m.position.x = cos(a) * .035 * i; m.position.z = sin(a) * .035 * i; });
    const hot = p.k === 'fire' || p.k === 'wire', on = p.k === 'fire' || (live + p.id * .9) % (HAZARD.live + HAZARD.dark) < HAZARD.live; if (hot) { const top = p.g.getObjectByName('top')!; if (p.k === 'fire') top.scale.set(1, 1 + sin(game.T * 11 + p.id * 2) * .16, 1); else { top.visible = on; top.rotation.y = Math.floor(game.T * 14) * 1.7; } }
    if (hot && me && visible() && p.sent < now && cutting(p.x, p.z, 2.4)) { p.sent = now + 900; puff(p.x, p.z, p.k === 'fire' ? '#8d8390' : '#6ff3ff', 8); if (isHost()) kicked(p.f, 50 + p.id, 0); else send({ h: [p.f.i, 1, 50 + p.id, 0, 0, 0, 'kick'] }); }
    if (!me || !visible() || me.jy > .3 || Math.abs(me.pos.y - p.g.position.y) > 1.6) continue; const dx = p.x - me.pos.x, dz = p.z - me.pos.z, d = Math.hypot(dx, dz); if (d > PIT.wide) continue;
    if (hot) { if (on && d < PIT.wide * .8 && burnt < now && ME.wrap <= 0 && ME.ko <= 0) { burnt = now + HAZARD.every * 1000; if (now > told) { told = now + 4000; mine(p.k === 'fire' ? 'Ow, hot!' : 'Zap!'); } hurtMe(HAZARD.dmg, -dx / (d || 1), -dz / (d || 1)); } continue; }
    if (p.k === 'ink') { if (ME.oil <= 0 && ME.wrap <= 0) mine('Slippery!'); ME.oil = .25; continue; }
    if (p.k === 'honey' || p.k === 'oil') { if (ME[p.k] <= 0 && ME.wrap <= 0) mine(p.k === 'honey' ? 'Sticky honey!' : 'Slippery!'); ME[p.k] = .25; continue; }
    if (ME.sand <= 0) mine('Quicksand!'); ME.sand = .25; if (d > .3 && ME.wrap <= 0) { ME.kb.x += dx / d * PIT.pull * dt; ME.kb.z += dz / d * PIT.pull * dt; }
  }
}

/* ---------- parts that come off ---------- */
interface Piece { f: Foe; i: number; g: THREE.Object3D; /** in the air: from, to, and how long since */ ax: number; ay: number; az: number; x: number; z: number; t: number; /** lies there and hops back, or fades away */ stays: boolean; rest: number; sent: number; s: number }
export const pieces: Piece[] = [];
const AIR = .6;
/** A copy of a part in its own colours, even while it's flashing white from a blow (combat.ts keeps the real material in m0 meanwhile). */
function copy(o: THREE.Object3D): THREE.Object3D {
  const real: THREE.Material[] = []; o.traverse((q: any) => { if (q.isMesh) { real.push(q.userData.m0 || q.material); } });
  const g = o.clone(true); let i = 0; g.traverse((q: any) => { if (q.isMesh) { q.material = real[i++]; delete q.userData.m0; } }); g.visible = true; return g;
}
/** A copy of the part flies off it and lands at this spot. */
function fling(f: Foe, i: number, x: number, z: number): void {
  const T = TAKE[f.b!.k]!, o = f.b!.n[T.off[i][0]]; if (!o) return; f.c.g.updateMatrixWorld(true); const g = copy(o); o.matrixWorld.decompose(g.position, g.quaternion, g.scale); scene.add(g);
  pieces.push({ f, i, g, ax: g.position.x, ay: g.position.y, az: g.position.z, x, z, t: 0, stays: !!T.back, rest: 0, sent: 0, s: g.scale.x });
}
function dropPiece(p: Piece): void { scene.remove(p.g); const i = pieces.indexOf(p); if (i >= 0) pieces.splice(i, 1); }
/** Someone kicked one of his pieces, this way (an angle). Where the enemies are run. */
export function kicked(f: Foe, i: number, a: number): void {
  if (i >= 50) { if (pits.some(p => p.f === f && p.id === i - 50 && (p.k === 'fire' || p.k === 'wire'))) ev('pr', f, [i - 50]); return; } // a fire put out, or a wire cut
  const p = pieces.find(p => p.f === f && p.i === i && p.stays); if (!p || !Number.isFinite(a)) return; let r = PIECE.kick; while (r > .5 && !ground(p.x + sin(a) * r, p.z + cos(a) * r)) r -= .5; ev('kk', f, [i, +(p.x + sin(a) * r).toFixed(2), +(p.z + cos(a) * r).toFixed(2)]);
}
function pieceTick(dt: number): void {
  const me = game.me, now = performance.now();
  for (const p of [...pieces]) {
    p.t += dt; const u = Math.min(1, p.t / AIR), y = groundY(p.x, p.z) + .3;
    if (u < 1) { p.g.position.set(p.ax + (p.x - p.ax) * u, p.ay + (y - p.ay) * u + sin(u * PI) * 1.3, p.az + (p.z - p.az) * u); p.g.rotation.x += dt * 9; p.g.rotation.z += dt * 5; continue; }
    if (!p.stays) { const k = clamp((AIR + 1.4 - p.t) * 2.5, 0, 1); p.g.position.set(p.x, y, p.z); if (k <= 0) dropPiece(p); else p.g.scale.setScalar(p.s * k); continue; }
    p.rest += dt; let hop = 0; const f = p.f, dx = f.pos.x - p.x, dz = f.pos.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (f.b!.open <= 0 && p.rest > PIECE.rest) { const s = Math.min(d, PIECE.run * dt), x = p.x + dx / d * s, z = p.z + dz / d * s; hop = Math.abs(sin(p.rest * 7)) * .35; if (ground(x, z)) { p.x = x; p.z = z; } if (d < PIECE.joins && isHost() && p.sent < now) { p.sent = now + 900; ev('tb', f, [p.i]); continue; } }
    p.g.position.set(p.x, y + hop, p.z); p.g.rotation.z = sin(p.rest * 14) * (hop ? .18 : 0);
    if (!me || !visible() || p.sent > now || combat.ME.wrap > 0) continue; const mx = p.x - me.pos.x, mz = p.z - me.pos.z, m = Math.hypot(mx, mz); if (m > .85 && !cutting(p.x, p.z, 2.2)) continue;
    p.sent = now + 900; const a = +Math.atan2(mx, mz).toFixed(2); if (isHost()) kicked(f, p.i, a); else send({ h: [f.i, 1, p.i, a, 0, 0, 'kick'] });
  }
}

/* ---------- what holds you: a claw, or a helmet over your head ---------- */
/** The helmet on its way to where you stood. */
interface Lob { f: Foe; g: THREE.Object3D; ax: number; ay: number; az: number; x: number; z: number; t: number }
const lobs: Lob[] = [], FLY = .8;
/** What someone caught by one of these is in, standing at their feet. Null for Queen Silkmaw's web. */
export function heldBy(f: Foe): THREE.Object3D | null {
  const g = new THREE.Group(); if (f.b?.k === 'clatter') { const h = copy(f.b.n.helm); h.position.set(0, 1.12, 0); h.quaternion.identity(); h.scale.setScalar(1.12); g.add(h); return g; }
  if (f.b?.k === 'duchess') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.5, .62, 1.05, 6), new THREE.MeshToonMaterial({ color: '#ffb938', transparent: true, opacity: .72, depthWrite: false })); m.position.y = .52; g.add(m); for (const [x, y, z, r] of [[.4, .95, .2, .16], [-.35, 1.02, .1, .2], [.05, 1.05, -.3, .22]]) { const d = new THREE.Mesh(SPH, tm('#ffd05a')); d.position.set(x, y, z); d.scale.set(r, r * .7, r); g.add(d); } return g; }
  if (f.b?.k === 'klonk') { const h = new THREE.Group(); fist(h, 1); h.scale.setScalar(1.25); h.position.set(0, .62, -.5); g.add(h); for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(.46, .12, 8, 16, 2.2), tm('#e0564a')); c.rotation.set(PI / 2, 0, e > 0 ? -1.1 : PI - 1.1); c.position.y = .5 + i * .26; c.castShadow = true; g.add(c); } addOutline(g); return g; }
  const coil = f.b && ({ knotroot: ['#6d4629', '#6cc84f', '#9a6a42'], lantern: ['#e5392f', '#ffc93c', '#ff7a3c'], inkbeard: ['#1f9e9b', '#13706f', '#1f9e9b'], marktwo: ['#e8433f', '#6ff3ff', '#e8433f'] } as Partial<Record<string, string[]>>)[f.b.k];
  if (coil) { coil.forEach((c, i) => { const thick = f.b!.k === 'lantern' ? .19 : f.b!.k === 'inkbeard' ? .16 : .09, m = new THREE.Mesh(new THREE.TorusGeometry(.5 - i * .03, thick, 9, 24), tm(c)); m.position.y = f.b!.k === 'knotroot' ? .16 + i * .2 : .28 + i * .32; m.rotation.set(PI / 2 + (i % 2 ? .22 : -.18), i * .15, 0); m.castShadow = true; g.add(m); }); addOutline(g); return g; }
  if (f.b?.k !== 'dustail') return null;
  for (const e of [-1, 1]) { const c = new THREE.Mesh(new THREE.TorusGeometry(.56, .15, 8, 18, 2.5), tm('#e2873b')); c.rotation.set(PI / 2, 0, e > 0 ? -1.25 : PI - 1.25); c.position.y = .62; c.castShadow = true; g.add(c); } const k = new THREE.Mesh(SPH, tm('#a9532b')); k.scale.set(.3, .26, .3); k.position.set(0, .62, -.66); k.castShadow = true; g.add(k); addOutline(g); return g;
}
/** It lets go of everyone. */
const letGo = (f: Foe) => { for (const [id, w] of [...wraps]) if (w.f === f) wrapped(f, id, false); };
function lobTick(dt: number): void {
  for (let i = lobs.length - 1; i >= 0; i--) {
    const q = lobs[i], u = Math.min(1, (q.t += dt) / FLY), me = game.me; q.g.position.set(q.ax + (q.x - q.ax) * u, q.ay + (groundY(q.x, q.z) + 1 - q.ay) * u + sin(u * PI) * 1.6, q.az + (q.z - q.az) * u); q.g.rotation.x = q.t * 9; if (u < 1) continue;
    scene.remove(q.g); lobs.splice(i, 1); unmark(q.f.b!); puff(q.x, q.z, q.f.b?.k === 'duchess' ? '#ffd05a' : q.f.b?.k === 'inkbeard' ? '#4c3f86' : '#dfe6f2', 8); const ink = q.f.b?.k === 'inkbeard'; if (ink && isHost() && q.f.st !== 'dead') newPit(q.f, q.x, q.z); sfx('whack', hear(q.x, q.z), 1.5); if (me && visible() && q.f.st !== 'dead' && Math.hypot(me.pos.x - q.x, me.pos.z - q.z) < 1.15 && !(me.jy > .35) && Math.abs(me.pos.y - groundY(q.x, q.z)) < 1.6) { if (ink) hurtMe(8, 0, 1); else wrapMe(q.f); }
  }
}
/** What you see from inside the helmet. */
let slits: HTMLElement | null = null;
function slitTick(): void {
  const on = combat.ME.wrap > 0 && wraps.get(myId())?.f.b?.k === 'clatter'; if (!on) { slits?.classList.add('hide'); return; }
  if (!slits) { slits = document.createElement('div'); slits.id = 'helmView'; document.querySelector('#app')!.append(slits); } slits.classList.remove('hide');
}

/* ---------- what happens to them, on every screen ---------- */
/** Something that only these do. True if it was. */
export function takeEv(k: string, f: Foe, a: any[]): boolean {
  const b = f.b!, T = TAKE[b.k]!, here = [f.pos.x, f.pos.z] as const;
  if (k === 'tk') { const off = a[0] | 0, i = a[1] | 0; if (!off) { b.off = 0; b.crack = 0; for (const p of pieces.filter(p => p.f === f)) dropPiece(p); puff(...here, '#ffffff', 14); sfx('whack', hear(...here), 1.6); return true; } // whole again
    b.off = off; if (T.off[i]) { fling(f, i, +a[2] || 0, +a[3] || 0); if (T.off[i][1]) say(f, T.off[i][1]); } sfx('whack', hear(...here), 1.2); puff(...here, f.cols[0], 8); return true; }
  if (k === 'tb') { b.off &= ~(1 << (a[0] | 0)); for (const p of pieces.filter(p => p.f === f && p.i === (a[0] | 0))) dropPiece(p); say(f, T.mends ? 'Repaired!' : 'Clank!'); sfx('whack', hear(...here), 1.7); return true; }
  if (k === 'kk') { const p = pieces.find(p => p.f === f && p.i === (a[0] | 0)); if (p) { p.ax = p.g.position.x; p.ay = p.g.position.y; p.az = p.g.position.z; p.x = +a[1] || 0; p.z = +a[2] || 0; p.t = 0; p.rest = 0; p.sent = performance.now() + 700; sfx('whack', hear(p.ax, p.az), 1.9); } return true; }
  if (k === 'dn') { b.open = T.down; b.slip = 0; f.c.act = null; unmark(b); letGo(f); say(f, T.say); puff(...here, f.cols[0], 14); sfx('land', hear(...here), .6); sfx('whack', hear(...here), .7); return true; }
  if (k === 'am') { b.at = { x: +a[0] || 0, z: +a[1] || 0 }; mark(f, '#e8433f'); return true; }
  if (k === 'pt') { addPit(f, a[0] | 0, +a[1] || 0, +a[2] || 0, PIT.for); return true; }
  if (k === 'pr') { const p = pits.find(p => p.f === f && p.id === (a[0] | 0)); if (p) dropPit(p); return true; }
  if (k === 'sk') { f.c.act = null; unmark(b); b.slip = PIT.stuck; say(f, T.stuck || 'Stuck!'); if (b.k === 'klonk') { sfx('land', hear(...here), .7); sfx('whack', hear(...here), .8); puff(...here, '#6a5fa8', 12); } return true; }
  return false;
}
/** Something hurt it, where the enemies are run: the next part gives way a bit more. */
export function takeHurt(f: Foe, wk: string, dmg: number): void {
  const b = f.b!, T = TAKE[b.k]!; b.hide = game.T; if (b.open > 0 || b.off === ALL_OFF) return; b.crack += dmg * (wk === T.quick ? 2 : 1); const need = f.o.hp * T.part;
  while (b.crack >= need && b.off !== ALL_OFF) {
    b.crack -= need; const i = nextOff(b.off), s = f.yaw + [-1.3, 2.6, 1.3, -2.4][i]; let r = 3; while (r > .5 && !ground(f.pos.x + sin(s) * r, f.pos.z + cos(s) * r)) r -= .5; ev('tk', f, [b.off | 1 << i, i, +(f.pos.x + sin(s) * r).toFixed(2), +(f.pos.z + cos(s) * r).toFixed(2)]);
  }
  if (b.off === ALL_OFF) { b.crack = 0; f.stun = T.down; f.cd = 1; f.vel.x = f.vel.z = 0; ev('dn', f); }
}
/** Another puddle, fire or wire of its own, in place of the oldest if there are too many. Where the enemies are run. */
function newPit(f: Foe, x: number, z: number): void { const own = pits.filter(p => p.f === f); if (own.length >= PIT.max) ev('pr', f, [own[0].id]); f.b!.spilt = (f.b!.spilt + 1) % 800; ev('pt', f, [100 + f.b!.spilt, +x.toFixed(2), +z.toFixed(2)]); }
/** Spikes that Knotroot sent up, on their way back down. */
const sprouts: { g: THREE.Group; t: number }[] = [];
function sprout(x: number, z: number): void {
  const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const a = i / 6 * PI * 2, q = i ? .75 : 0, m = new THREE.Mesh(new THREE.ConeGeometry(.2, 1.2 + (i % 3) * .2, 9), tm(i % 2 ? '#9a6a42' : '#6d4629')); m.position.set(sin(a) * q, .5, cos(a) * q); m.rotation.set(cos(a) * .25 * (i ? 1 : 0), 0, -sin(a) * .25 * (i ? 1 : 0)); m.castShadow = true; g.add(m); }
  addOutline(g); g.position.set(x, groundY(x, z), z); scene.add(g); sprouts.push({ g, t: 0 });
}
function sproutTick(dt: number): void { for (let i = sprouts.length - 1; i >= 0; i--) { const q = sprouts[i]; q.t += dt; q.g.scale.y = Math.max(.01, Math.min(1, q.t / .08, (1.1 - q.t) / .3)); if (q.t > 1.1) { scene.remove(q.g); sprouts.splice(i, 1); } } }
/** The moment a blow lands. */
export function takeLand(f: Foe, id: string, dmg: number): void {
  const b = f.b!, B = BEASTS[b.k], me = game.me, k = big(f), s = sin(f.yaw), c = cos(f.yaw), body = (B.fat || 0) * f.o.size;
  /** Everyone within R of this spot; a jump clears it if over says so. */
  const strike = (x: number, z: number, R: number, dmg: number, over: boolean): boolean => { mercHit(x, z, f.yaw, R, dmg); if (!me || !visible()) return false; const dx = me.pos.x - x, dz = me.pos.z - z, d = Math.hypot(dx, dz); if (d > R || Math.abs(me.pos.y - f.pos.y) > 2 * f.o.size + .4 || (over && me.jy > .35)) return false; const held = combat.ME.guard; hurtMe(Math.max(1, Math.round(dmg)), dx / (d || 1), dz / (d || 1)); return !held; };
  const ahead = (r: number, R: number, dmg: number) => { sfx('swish', hear(f.pos.x, f.pos.z), .6); return strike(f.pos.x + s * (body + r), f.pos.z + c * (body + r), R * k, dmg, true); };
  if (id === 'swat' || id === 'jag' || id === 'bite') { ahead(id === 'swat' ? .6 : 1, B.reach, dmg); return; }
  if (id === 'snap' || id === 'bash' || id === 'ram') { if (ahead(.8, B.reach, dmg * (id === 'snap' ? 1 : .8)) && id === 'bash') { combat.ME.kb.x *= 1.8; combat.ME.kb.z *= 1.8; } return; }
  if (id === 'grip') { if (ahead(.8, B.reach * .85, dmg * .6)) wrapMe(f); return; } if (id === 'slash') { ahead(1.3, B.reach * 1.1, dmg * 1.2); return; }
  if (id === 'sting') { unmark(b); puff(b.at.x, b.at.z, '#d8c49a', 10); sfx('land', hear(b.at.x, b.at.z), .8); strike(b.at.x, b.at.z, 1.15 * k, dmg * 1.15, true); return; }
  if (id === 'beam') { b.by = 0; sfx('swish', hear(f.pos.x, f.pos.z), 1.8); return; } // it sweeps across from here on (takePose)
  if (id === 'magnet') { sfx('swish', hear(f.pos.x, f.pos.z), .4); if (!me || !visible() || !me.c.swIn || me.c.wk === 'bow') return; const x = f.pos.x - me.pos.x, z = f.pos.z - me.pos.z, d = Math.hypot(x, z) || 1; if (d > body + TAKE_ACTS.magnet.from * k || Math.abs(me.pos.y - f.pos.y) > 2.5) return; wrapMe(f); if (combat.ME.wrap > 0) { const pull = Math.max(0, d - body - 1) * 9; combat.ME.kb = { x: x / d * pull, z: z / d * pull }; } return; }
  if (id === 'spike' || id === 'bind') { unmark(b); puff(b.at.x, b.at.z, '#7a5434', 10); sfx('land', hear(b.at.x, b.at.z), 1.2); if (id === 'spike') sprout(b.at.x, b.at.z); if (strike(b.at.x, b.at.z, 1.2 * k, dmg * (id === 'bind' ? .4 : 1.1), true) && id === 'bind') wrapMe(f); return; }
  if (id === 'breath') { unmark(b); puff(b.at.x, b.at.z, '#ff8a3c', 12); sfx('swish', hear(b.at.x, b.at.z), .5); strike(b.at.x, b.at.z, 1.4 * k, dmg, false); if (isHost()) newPit(f, b.at.x, b.at.z); return; }
  if (id === 'slap') { unmark(b); puff(b.at.x, b.at.z, '#d8c49a', 12); sfx('land', hear(b.at.x, b.at.z), .7); if (me && Math.hypot(me.pos.x - b.at.x, me.pos.z - b.at.z) < 9) view.camShake = Math.max(view.camShake, .15); strike(b.at.x, b.at.z, 1.35 * k, dmg * 1.1, true); return; }
  if (id === 'coil' || id === 'snatch') { unmark(b); if (strike(b.at.x, b.at.z, 1.25 * k, dmg * .5, true)) { wrapMe(f); if (id === 'coil' && combat.ME.wrap > 0) combat.ME.wrap *= 1 - .18 * countOff(b.off); } return; } // the fewer lanterns, the looser the coil
  if (id === 'squirt') { const g = new THREE.Mesh(SPH, tm('#2b2350')); g.scale.setScalar(.36); addOutline(g); g.position.set(f.pos.x + s * 1.3, f.pos.y + 1.1 * f.o.size, f.pos.z + c * 1.3); scene.add(g); lobs.push({ f, g, ax: g.position.x, ay: g.position.y, az: g.position.z, x: b.at.x, z: b.at.z, t: 0 }); sfx('step_water', hear(f.pos.x, f.pos.z), .7); return; }
  if (id === 'jab') { unmark(b); sfx('swish', hear(b.at.x, b.at.z), .8); strike(b.at.x, b.at.z, 1.15 * k, dmg * 1.1, true); return; }
  if (id === 'punch' || id === 'reel') { unmark(b); puff(b.at.x, b.at.z, '#d8c49a', 6); sfx('whack', hear(b.at.x, b.at.z), .8); if (strike(b.at.x, b.at.z, 1.1 * k, dmg * (id === 'reel' ? .6 : 1), true) && id === 'reel') { wrapMe(f); const x = f.pos.x - me!.pos.x, z = f.pos.z - me!.pos.z, d = Math.hypot(x, z) || 1, pull = Math.max(0, d - body - 1) * 9; combat.ME.kb = { x: x / d * pull, z: z / d * pull }; } return; }
  if (id === 'seal') { const g = new THREE.Mesh(SPH, tm('#ffb938')); g.scale.setScalar(.34); addOutline(g); g.position.set(f.pos.x + s * .6, f.pos.y + b.n.b.position.y * f.o.size, f.pos.z + c * .6); scene.add(g); lobs.push({ f, g, ax: g.position.x, ay: g.position.y, az: g.position.z, x: b.at.x, z: b.at.z, t: 0 }); sfx('swish', hear(f.pos.x, f.pos.z), 1.3); return; }
  if (id === 'lob') { const o = b.n.helm; f.c.g.updateMatrixWorld(true); const g = copy(o); o.matrixWorld.decompose(g.position, g.quaternion, g.scale); scene.add(g); lobs.push({ f, g, ax: g.position.x, ay: g.position.y, az: g.position.z, x: b.at.x, z: b.at.z, t: 0 }); sfx('swish', hear(f.pos.x, f.pos.z), .6); return; }
  // up out of the ground, or down out of the air
  const { x, z } = f.pos; unmark(b); puff(x, z, '#d8c49a', 18); sfx('land', hear(x, z), .5); sfx('whack', hear(x, z), .6); if (me && Math.hypot(me.pos.x - x, me.pos.z - z) < 14) view.camShake = Math.max(view.camShake, .3); strike(x, z, (B.boss ? TRIP.wide * 1.2 : TRIP.wide) * k, dmg * 1.2, false);
  if (id === 'leap' || id === 'stomp') { wave(x, z, (id === 'leap' ? 5 : 6.5) * k, QUAKE.fast, dmg * .5); return; } if (!isHost()) return;
  if (id !== 'charge' && TAKE[b.k]!.stuck && inPit(f, x, z)) { f.stun = PIT.stuck; f.cd = 1; ev('sk', f); return; } if (!TAKE[b.k]!.pool || inPit(f, x, z)) return; newPit(f, x, z);
}
/** One of them in a fight: where it wants to go, and what it does next. */
export function takeFight(f: Foe, p: Tgt, d: number, ux: number, uz: number, turn: (to: number, k: number) => void, ts: Tgt[]): [number, number, number] {
  const b = f.b!, act = f.c.act, B = BEASTS[b.k], to = Math.atan2(ux, uz), k = big(f), body = (B.fat || 0) * f.o.size; if (b.open > 0) return [0, 0, 0]; if (b.off === ALL_OFF) ev('tk', f, [0]); const T = TAKE[b.k]!; if (T.mends && b.off && !act && game.T - b.hide > T.mends) { b.hide = game.T; ev('tb', f, [[0, 1, 2, 3].filter(i => b.off >> i & 1).pop()!]); }
  if (act && act.k.startsWith('b:')) {
    const id = act.k.slice(2), left = act.hitT - act.t; if (!isTrip(id)) { const still = AIMED.has(id) || FIXED.has(id); if (left > .15 && !still) turn(to, 7); return left > 0 && left < .25 && d > body + 1 && !still && B.run ? [ux, uz, 4] : [0, 0, 0]; }
    if (act.t < TRIP.aim) { b.by = 0; if (id === 'charge' || id === 'dive') turn(to, 7); return [0, 0, 0]; } if (!b.by) { b.by = 1; b.skip = inPit(f, f.pos.x, f.pos.z)?.id ?? -1; const q = ts.filter(t => ground(t.pos.x, t.pos.z) && Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) < 16), t = q[Math.floor(Math.random() * q.length)]; ev('am', f, t ? [+t.pos.x.toFixed(2), +t.pos.z.toFixed(2)] : [+f.pos.x.toFixed(2), +f.pos.z.toFixed(2)]); }
    const gx = b.at.x - f.pos.x, gz = b.at.z - f.pos.z, g = Math.hypot(gx, gz); if (id === 'charge' && left > 0) { const q = inPit(f, f.pos.x, f.pos.z); if (q && q.id !== b.skip) { f.stun = PIT.stuck; f.cd = 1; f.vel.x *= .3; f.vel.z *= .3; ev('sk', f); return [0, 0, 0]; } if (g > .5) turn(Math.atan2(gx, gz), 9); } if (left <= 0 || g < .05) return [0, 0, 0]; const s = g / Math.max(.05, left - .3); f.vel.x = gx / g * s; f.vel.z = gz / g * s; return [gx / g, gz / g, s];
  }
  if (act) return [0, 0, 0]; turn(to, 6);
  if (f.cd <= 0) { const id = b.slip > 0 ? '' : takeAct(b.k, b.off, b.cast, d - body, k); if (id) { b.cast++; f.cd = TAKE_ACTS[id].d + B.cd * (T.fury ? 1 - countOff(b.off) * .15 : 1) * (.7 + Math.random() * .6); const r = Math.min(d, body + TAKE_ACTS[id].from * k), at = AIMED.has(id) && !THROWN.has(id) ? [f.pos.x + ux * r, f.pos.z + uz * r] : THROWN.has(id) ? [p.pos.x + p.vx * .5, p.pos.z + p.vz * .5] : []; ev('ba', f, [id, ...at.map(q => +q.toFixed(2))]); return [0, 0, 0]; } }
  return B.run && d > body + 1.2 ? [ux, uz, B.run * f.pers.spd * (d > 7 ? 1.25 : 1) * (1 + countOff(b.off) * (T.fury ? .14 : -.06))] : [0, 0, 0];
}
/** It's gone, or starts again: what it left lying about goes with it. */
export function endTake(f: Foe): void { if (!TAKE[f.b!.k]) return; letGo(f); for (const p of pieces.filter(p => p.f === f)) dropPiece(p); for (const p of pits.filter(p => p.f === f)) dropPit(p); for (const q of lobs.filter(q => q.f === f)) { scene.remove(q.g); lobs.splice(lobs.indexOf(q), 1); } }
export function takeTick(dt: number): void { pitTick(dt); pieceTick(dt); lobTick(dt); sproutTick(dt); slitTick(); }
export function clearTakes(): void { for (const p of [...pieces]) dropPiece(p); for (const p of [...pits]) dropPit(p); for (const q of lobs) scene.remove(q.g); lobs.length = 0; for (const q of sprouts) scene.remove(q.g); sprouts.length = 0; combat.ME.sand = combat.ME.honey = combat.ME.oil = 0; slits?.classList.add('hide'); }

/* ---------- up in the air ---------- */
/** How far up its middle is, for an arrow (before its size). */
export const midOf = (f: Foe): number => f.b?.k === 'duchess' ? f.b.n.b.position.y : 1;
/** Out of a blade's reach: Duchess Honeysting while she flies high, unless you jump at her. */
export const aloft = (f: Foe): boolean => f.b?.k === 'duchess' && f.b.open <= 0 && f.b.n.b.position.y > 1.75;

/* ---------- how they move their bodies ---------- */
export function takePose(f: Foe, dt: number, moving: boolean, w: number, h: number, id: string, at: number, hurt: number, set: (k: string, x: number, y?: number, z?: number) => void): void {
  const b = f.b!, n = b.n, t = b.t, T = TAKE[b.k]!, trip = isTrip(id); b.slip = Math.max(0, b.slip - dt); b.heap = clamp(b.heap + (b.open > .5 && f.st !== 'dead' ? dt / .5 : -dt / .5), 0, 1); const k = ez(b.heap);
  if (b.mark) { if (!trip && !AIMED.has(id) && !lobs.some(q => q.f === f)) unmark(b); else { const r = (trip ? TRIP.wide * (BEASTS[b.k].boss ? 1.2 : 1) : 1.15) * big(f); b.mark.scale.set(r, 1, r); } }
  T.off.forEach(([part], i) => { n[part].visible = !(b.off >> i & 1); }); n.soft.visible = k > .1; n.soft.scale.setScalar(.92 + sin(t * 9) * .08); n.b.position.copy(b.rest.b.p);
  const walk = moving ? 1 : 0, H = trip ? TAKE_ACTS[id].hit : 0;
  if (b.k === 'dustail') {
    const under = id !== 'dig' ? 0 : at < .6 ? ez(at / .6) : at < H - .12 ? 1 : at < H ? (H - at) / .12 : 0, out = id === 'dig' && at >= H ? sin(clamp((at - H) / .5, 0, 1) * PI) : 0, snap = id === 'snap' || id === 'grip' || id === 'ram' ? 1 : 0, sting = id === 'sting' ? 1 : 0, W = w * (trip ? 0 : 1), K = h * (trip ? 0 : 1);
    if (under > .5) { b.safe = .05; if (Math.random() < dt * 14) puff(f.pos.x, f.pos.z, '#d9a45a', 2); }
    n.b.position.y += sin(t * 2) * .04 * (1 - k) - W * .12 - under * 4 + out * 1.1 - k * .32 + sin(k * PI) * .9; n.b.position.z += -W * .3 + K * .55; set('b', W * .14 - hurt * .12 + under * .5 * (at < 1 ? 1 : -1), 0, k * PI);
    for (let i = 0; i < 7; i++) set('t' + i, (i ? 0 : -W * .2) + sin(t * 2 + i * .5) * .03 - W * .1 * sting + K * .2 * sting, 0, sin(t * 1.3 + i * .4) * .05);
    for (const s of [0, 1]) { const e = s ? 1 : -1, o = .12 + Math.max(0, sin(t * 3 + e)) * .2 + (W * .5 - K * .25) * snap; set('c' + s, 0, e * (sin(t * 1.5) * .08 + (W * .45 - K * .35) * snap), 0); set('p' + s * 2, 0, e * o, 0); set('p' + (s * 2 + 1), 0, -e * o, 0); for (let i = 0; i < 3; i++) { const g = sin(t * (walk ? 13 : 3) + i * 2 + s * PI) * (walk ? .16 : .04); set('l' + (s * 3 + i), 0, walk * cos(t * 13 + i * 2 + s * PI) * .18, e * (g + k * (.25 + sin(t * 13 + i * 2 + e) * .22))); } }
    return;
  }
  if (BEASTS[b.k].boss) { bossPose(f, dt, walk, w, h, id, at, hurt, k, H, set); return; }
  if (b.k === 'duchess') {
    const lost = countOff(b.off), dive = id !== 'dive' ? 0 : at < TRIP.aim ? -ez(at / TRIP.aim) * 1.2 : at < H - .3 ? -1.2 : at < H ? -1.2 + 2.3 * ((at - H + .3) / .3) ** 2 : 1.1 * (1 - ez((at - H - .35) / .8)), jab = id === 'jab', J = jab ? at < .6 ? 0 : at < .8 ? ez((at - .6) / .2) : 1 - ez((at - 1.55) / .5) : 0, W = trip ? 0 : w * (jab ? 1 : .6), stuck = b.slip > 0 ? 1 : 0;
    b.sink += ((stuck ? 1.35 : [0, .3, .85, 1.05, 1.2][lost]) - b.sink) * Math.min(1, dt * 6); const y = 2.25 - b.sink + sin(t * 2.1) * .12 * (1 - stuck) + W * .35 - J * .95 - dive * (1.1 - b.sink * .4);
    n.b.position.set(0, (Math.max(.85, y)) * (1 - k) + .85 * k + sin(k * PI) * .3, J * .7 - W * .35); set('b', (-W * .35 + J * .2 + (dive < 0 ? -.1 : dive * .5)) * (1 - k) + k * .32 - hurt * .12, 0, k * PI * .96 + sin(t * 3.3) * .05 * lost * (1 - k) + stuck * sin(t * 16) * .06);
    for (let i = 0; i < 4; i++) set('f' + i, 0, 0, (i % 2 ? 1 : -1) * (sin(t * (stuck ? 20 : 34) + (i >> 1)) * .42 + .18) * (1 - k)); set('ab', sin(t * 2.1 + 1) * .05 - W * .35 - J * .95 - Math.max(0, dive) * .7 - k * .45); set('hd', 0, sin(t * .9) * .15); for (const s of [0, 1]) set('l' + s, sin(t * 2 + s) * .08 + (k + stuck) * sin(t * 12 + s * 2) * .3); return;
  }
  if (b.k === 'klonk') {
    b.sink += ((b.slip > .35 ? 1 : 0) - b.sink) * Math.min(1, dt * 9); const fall = b.sink, run = id === 'charge' ? at < TRIP.aim ? -ez(at / .5) * .5 : at < H ? 1 : 1 - ez((at - H) / .5) : 0, ch = Math.max(0, run), pun = id === 'punch' || id === 'reel' ? 1 : 0, W = w * (trip ? 0 : 1), K = h * (trip ? 0 : 1), pace = ch > .5 ? 22 : 9, st = (walk + ch) * sin(t * pace), one = b.off >> 2 & 1 ? 0 : 1, lost = countOff(b.off);
    n.b.position.y += Math.abs(st) * .07 - W * .1 - k * .78 + sin(k * PI) * .15 - fall * .35 + sin(fall * PI) * .5; n.b.position.z += -W * .2 + K * .25; set('b', -W * .14 + K * .12 + ch * .22 + Math.min(0, run) * .3 - k * .3 - fall * 1.45 - hurt * .1 + sin(t * 14) * .012 * lost, 0, st * .06 + k * .1);
    for (const s of [0, 1]) { set('l' + s, (s ? 1 : -1) * st * .5 - k * 1.1 + fall * sin(t * 14 + s * 2) * .5); n['l' + s].scale.y = 1 - k * .45; }
    const far = Math.max(1.2, Math.hypot(b.at.x - f.pos.x, b.at.z - f.pos.z) / f.o.size - .55);
    for (const s of [0, 1]) { const e = s ? 1 : -1, mine = pun && s === one ? 1 : 0, L = .75 + sin(t * 3 + e) * .06 - W * .35 * mine + (mine ? K * (far - .75) : K * .4 * (id === 'ram' ? 1 : 0)) + ch * .35; set('s' + s, .95 - (mine ? W + K : ch) * .8 + K * mine * .2 - fall * .9, -e * (.1 + K * mine * .12)); n['r' + s].scale.z = L; n['h' + s].position.z = L + .25; n['h' + s].visible = !(mine && [...wraps.values()].some(q => q.f === f)); }
    set('kt', 0, 0, t * (b.open > 0 ? .3 : 2.2 - lost * .4 + ch * 9)); set('hd', 0, sin(t * 1.1) * .25 * (1 - W)); set('nd', 0, 0, sin(t * 2.3) * .7 - w); set('hatch', 0, -k * 2.2); return;
  }
  const up = id !== 'leap' ? 0 : at < .45 ? 0 : at < TRIP.aim ? ez((at - .45) / (TRIP.aim - .45)) : at < H - .25 ? 1 : at < H ? 1 - ((at - H + .25) / .25) ** 2 : 0, squat = id !== 'leap' ? 0 : at < .45 ? ez(at / .3) : at >= H ? 1 - ez((at - H) / .6) : 0, slash = id === 'slash' ? 1 : 0, bash = id === 'bash' || id === 'ram' ? 1 : 0, lob = id === 'lob' ? 1 : 0, W = w * (trip ? 0 : 1), K = h * (trip ? 0 : 1), step = walk * sin(t * 9);
  if (up > .4) b.safe = .05; n.b.position.y += up * 12 + Math.abs(step) * .07; n.b.position.z += K * .35 - W * .15; set('b', 0, 0, step * .05);
  n.gh.position.set(0, 1.05 + sin(t * 2) * .05 * (1 - k) - k * .92 - squat * .4, 0); set('gh', -W * .16 + K * .28 - k * .25 - hurt * .1 + squat * .2, bash * (-W * .5 + K * .4), sin(t * 3) * .1 * k); set('legs', -1.45 * k, 0, 0); n.legs.position.z = -k * .4; n.legs.scale.y = 1 - squat * .3; n.mouth.scale.y = 1 + k * 1.2 + W * .4;
  set('s1', -W * 2.1 * slash + K * .35 * slash + step * .2 - up * 1.6, 0, 0); set('e1', sin(t * 2) * .05); set('sw', .25 - W * .5 * slash + K * 1.35 * slash); set('s0', sin(t * 2 + 1) * .05 - W * .35 - K * .5 * bash - step * .2, 0, 0); set('helm', lob * -W * .5, sin(t * .9) * .18 * (1 - W), 0); n.helm.position.y = b.rest.helm.p.y + Math.abs(sin(t * 4)) * .02 + lob * W * .25;
  if (lobs.some(q => q.f === f) || [...wraps.values()].some(q => q.f === f)) n.helm.visible = false; // it's on its way, or over someone's head
}

/** The four bosses you take apart. */
function bossPose(f: Foe, dt: number, walk: number, w: number, h: number, id: string, at: number, hurt: number, k: number, H: number, set: (k: string, x: number, y?: number, z?: number) => void): void {
  const b = f.b!, n = b.n, t = b.t, trip = isTrip(id), W = trip ? 0 : w, K = trip ? 0 : h, lost = countOff(b.off), stuck = b.slip > 0 ? 1 : 0, is = (...q: string[]) => q.includes(id) ? 1 : 0;
  /** Up and down again for a jump: 0 on the ground, 1 out of sight. */
  const up = !trip || id === 'sink' ? 0 : at < .45 ? 0 : at < TRIP.aim ? ez((at - .45) / (TRIP.aim - .45)) : at < H - .25 ? 1 : at < H ? 1 - ((at - H + .25) / .25) ** 2 : 0, squat = !trip || id === 'sink' ? 0 : at < .45 ? ez(at / .3) : at >= H ? 1 - ez((at - H) / .6) : 0; if (up > .4) b.safe = .05;
  if (b.k === 'knotroot') {
    const arms = is('swat'), under = is('spike', 'bind'); if (under && at < H0(id)) { const u = at / H0(id); if (Math.random() < dt * 40) puff(f.pos.x + (b.at.x - f.pos.x) * u, f.pos.z + (b.at.z - f.pos.z) * u, '#7a5434', 2); }
    n.b.position.y += up * 12 - squat * .25 + k * .5 + sin(k * PI) * .35 + Math.abs(walk * sin(t * 6)) * .1; n.b.position.z += k * .9 + K * .25 * arms; set('b', (-W * .1 + K * .14) - k * 1.42 - hurt * .06, 0, sin(t * 1.2) * .03 * (1 + lost * .8) + walk * sin(t * 6) * .06); n.mouth.scale.y = 1 + W * .8 + k * .5;
    [-1, 1].forEach((e, i) => { set('a' + i, K * (.7 * arms + 1 * under) - up * .4, arms * e * K * .4, e * (sin(t * 1.6 + e) * .07 + W * .5 - K * .75 * arms + k * .3 * sin(t * 7) + up * .6)); set('f' + i, 0, 0, e * sin(t * 1.6 + 1) * .06); }); for (let i = 0; i < 4; i++) set('r' + i, 0, walk * sin(t * 6 + i * 1.7) * .14, (i % 2 ? 1 : -1) * (up * -.5 + W * under * .06 * sin(t * 30))); return;
  }
  if (b.k === 'marktwo') {
    const tk = Math.round(sin(t * 1.6) * 4) / 4, jag = is('jag'), beam = is('beam'), hold = is('magnet');
    n.b.position.y += tk * .05 * (1 - k) + W * .3 - K * .1 * jag + sin(k * PI) * .5 - k * .55 - lost * .05 * (1 - k) + up * 12 - squat * .5 - stuck * .5; n.b.position.z += K * .5 * jag; set('b', -W * .26 * (1 - beam) + K * .14 * jag - hurt * .06, 0, k * 2.75 + (lost * .03 * sin(t * 9) + stuck * sin(t * 40) * .06) * (1 - k)); set('hd', 0, Math.round(sin(t * .8) * 3) / 3 * .22 * (1 - W)); set('ab', stuck * sin(t * 33) * .05 + hold * W * -.3);
    for (const s of [0, 1]) set('g' + s, 0, 0, (s ? 1 : -1) * (.08 + W * .3)); if (hold && Math.random() < dt * 30) { const me = game.me; if (me && Math.hypot(me.pos.x - f.pos.x, me.pos.z - f.pos.z) < 10) { const u = Math.random(); puff(f.pos.x + (me.pos.x - f.pos.x) * u, f.pos.z + (me.pos.z - f.pos.z) * u, '#6ff3ff', 1); } }
    for (let j = 0; j < 8; j++) { const e = j < 4 ? -1 : 1, i = j % 4, a = i === 0 ? jag : 0, g = walk * sin(t * 13 + i * 1.9 + e) * .12; set('K' + j, 0, -e * a * (W * .2 + K * .4) + walk * cos(t * 13 + i * 1.9 + e) * .16, e * (Math.round(sin(t * 2.4 + i * 1.9 + e) * 3) / 3 * .035 + g + a * (W * .55 - K * .12) + k * (.5 + sin(t * 16 + i * 3) * .1) + up * .5)); set('N' + j, 0, 0, e * (a * W * .5 - k * .9 - up * .6)); }
    const u = beam ? (at - TAKE_ACTS.beam.hit) / BEAM.for : -1; n.beam.visible = u >= 0 && u <= 1; if (!n.beam.visible) return; const sweep = (u * 2 - 1) * BEAM.wide; set('beam', 0, sweep);
    const me = game.me; if (b.by || !me || !visible() || me.jy > .3) return; const dx = me.pos.x - f.pos.x, dz = me.pos.z - f.pos.z, d = Math.hypot(dx, dz), off = Math.atan2(dx, dz) - f.yaw - sweep; if (d > BEAM.far * f.o.size || Math.abs(Math.atan2(sin(off), cos(off))) > Math.max(.09, dt * 2 * BEAM.wide / BEAM.for) || Math.abs(me.pos.y - f.pos.y) > 2) return; b.by = 1; hurtMe(Math.round(BEASTS.marktwo.dmg[0] * 1.1), dx / (d || 1), dz / (d || 1)); return;
  }
  if (b.k === 'lantern') {
    const br = is('breath'), bite = is('bite'), coil = is('coil'), wild = 1 + lost * .25; n.b.position.set(sin(t * .9) * .15 * (1 - k), (1.75 + sin(t * 1.8 * wild) * .14 + W * .3 - K * .5 * (bite + coil)) * (1 - k) + k * .62 + sin(k * PI) * .4 + up * 9 - squat * .5 - stuck * .7, .6 - W * .4 + K * (.8 * bite + 1 * coil));
    set('b', (-W * .3 + K * .16) * (1 - k) + k * .1 - hurt * .1, sin(t * .8) * .12 * (1 - k) + k * 2.35, sin(t * 1.3) * .06 + k * .18 + stuck * sin(t * 26) * .1); set('jaw', .12 + Math.max(0, sin(t * 2)) * .08 + W * .3 + K * .55 + k * .3); if (stuck && Math.random() < dt * 20) puff(f.pos.x, f.pos.z, '#ff8a3c', 2);
    const fl = br && at > .6 && at < 1.4 ? Math.min(1, (at - .6) / .15, (1.4 - at) / .15) * (1 + sin(t * 40) * .08) : 0; n.flame.visible = fl > .02; n.flame.scale.setScalar(Math.max(.01, fl * 1.25)); set('flame', .35);
    for (let i = 0; i < 5; i++) { const u = i + 1, q = n['q' + i], y = n.b.position.y; q.position.set(sin(u * .9 - t * 1.6 * wild) * .22 * Math.sqrt(u) + (coil ? sin(u * 1.3) * W * .5 : 0), Math.max(.55, y * (1 - u * .03) + sin(u * 1.2 - t * 2 * wild) * .22) * (1 - k) + k * .55, n.b.position.z - .25 - u * .74); set('q' + i, cos(u * 1.2 - t * 2 * wild) * .22, cos(u * .9 - t * 1.6 * wild) * .25, 0); } if (b.off === ALL_OFF) n.q0.visible = false; else n.q0.visible = true; return;
  }
  const under = id !== 'sink' ? 0 : at < .7 ? ez(at / .7) : at < H - .15 ? 1 : at < H ? (H - at) / .15 : 0, out = id === 'sink' && at >= H ? sin(clamp((at - H) / .5, 0, 1) * PI) : 0, hits = is('slap', 'snatch'); if (under > .5) { b.safe = .05; if (Math.random() < dt * 14) puff(b.mark ? b.at.x : f.pos.x, b.mark ? b.at.z : f.pos.z, '#4c3f86', 2); }
  n.b.position.y -= under * 4.6 - out * .5; set('hd', k * 1.12 + K * .1 - W * .08 * is('squirt') - hurt * .06, 0, sin(t * 1.1) * .05); n.hd.position.y = b.rest.hd.p.y + sin(t * 1.4) * .08 - W * .15 + k * .1; n.hat.position.set(k * 1.55, b.rest.hat.p.y + sin(k * PI) * .5, b.rest.hat.p.z + k * .35); set('hat', 0, 0, -k);
  // the tentacle nearest to where it strikes does it
  const sy = sin(f.yaw), cy = cos(f.yaw), gx = (b.at.x - f.pos.x) / f.o.size, gz = (b.at.z - f.pos.z) / f.o.size, lx = gx * cy - gz * sy, lz = gx * sy + gz * cy; let one = -1, bd = 99; if (hits) ROUND.forEach(([x, z], i) => { const d = Math.hypot(lx - x, lz - z); if (!(b.off >> i & 1) && d < bd) { bd = d; one = i; } });
  ROUND.forEach(([x, z], i) => {
    const me = i === one ? 1 : 0, busy = me && id === 'snatch' && [...wraps.values()].some(q => q.f === f) ? 1 : 0, face = me ? Math.atan2(lx - x, lz - z) : Math.atan2(-x, 1.8 - z); n['u' + i].position.y = -under * 4.6 + out * .5; set('u' + i, 0, face);
    for (let j = 0; j < 6; j++) set('u' + i + '_' + j, (j === 0 ? -.3 : j < 4 ? .12 : .5) + sin(t * 1.9 + i * 1.7 + j * .55) * .08 + me * (-W * .16 + K * (j === 0 ? 1.5 : j < 4 ? .02 : -.4)) + busy * .2, 0, cos(t * 1.4 + i * 2 + j * .5) * .07); });
}
/** When this attack lands. */
const H0 = (id: string) => TAKE_ACTS[id].hit;
