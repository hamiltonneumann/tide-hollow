// The enemies you take apart, the way you break Queen Silkmaw's legs: knock four parts off (core/beasts.ts, TAKE), it goes
// down with its soft side showing, and then it's whole again. Dustail has quicksand and burrows; Sir Clatter's pieces hop back
// to him, and he leaps and throws his helmet. As with the others, whoever runs the enemies decides (ev), every screen draws it,
// and each player checks the blows against themselves.
import * as THREE from 'three';
import { game } from '../core/state';
import { ALL_OFF, BEASTS, PIECE, PIT, QUAKE, TAKE, TAKE_ACTS, TRIP, countOff, nextOff, takeAct } from '../core/beasts';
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
import { combat, ev, hurtMe, isHost, myId, popText, send, visible, type Foe, type Tgt } from './combat';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, ez = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const hear = (x: number, z: number) => Math.max(.3, sfxVol(x, z)), big = (f: Foe) => Math.max(1, f.o.size * .85), ground = (x: number, z: number) => walkable(x, z) && !isSwim(x, z);
const say = (f: Foe, t: string) => popText(t, f.pos.x, f.pos.y + (f.b!.open > 0 ? 1.9 : f.b!.top * f.o.size + .3), f.pos.z, 'alert'), mine = (t: string) => { const m = game.me; if (m) popText(t, m.pos.x, m.pos.y + 2.4, m.pos.z, 'alert'); };

/* ---------- quicksand ---------- */
interface Pit { f: Foe; id: number; x: number; z: number; g: THREE.Object3D; t: number; for: number }
export const pits: Pit[] = [];
const flat = (c: string, r: number, order: number) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 30).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: c, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order })); m.renderOrder = order; return m; };
let pitG: THREE.Group | null = null;
function pitShape(): THREE.Group { if (pitG) return pitG; pitG = new THREE.Group(); [['#d9a45a', 1], ['#c08a48', .78], ['#a8713a', .54], ['#7d5230', .28]].forEach(([c, r], i) => { const m = flat(c as string, r as number, i + 1); m.position.y = i * .004; if (i) m.position.x = .05 * i; pitG!.add(m); }); return pitG; }
function addPit(f: Foe, id: number, x: number, z: number, life: number): void {
  if (!ground(x, z) || pits.some(p => p.f === f && p.id === id)) return; const g = pitShape().clone(), e = .6; g.position.set(x, groundY(x, z) + .06, z); g.scale.setScalar(.01);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(groundY(x - e, z) - groundY(x + e, z), e * 2, groundY(x, z - e) - groundY(x, z + e)).normalize()); scene.add(g); pits.push({ f, id, x, z, g, t: 0, for: life });
}
function dropPit(p: Pit): void { scene.remove(p.g); pits.splice(pits.indexOf(p), 1); }
/** The pits round where Dustail waits: the same on every screen. */
export function layPits(f: Foe): void { if (f.b?.k !== 'dustail') return; for (let i = 0; i < PIT.start; i++) { const a = i * 1.7 + f.i, r = 3.4 + i * .8; addPit(f, i + 1, f.home.x + sin(a) * r, f.home.z + cos(a) * r, 0); } }
const inPit = (f: Foe, x: number, z: number) => pits.find(p => p.f === f && Math.hypot(p.x - x, p.z - z) < PIT.wide);
function pitTick(dt: number): void {
  const me = game.me, ME = combat.ME; ME.sand = Math.max(0, ME.sand - dt);
  for (const p of [...pits]) {
    p.t += dt; if (p.for && p.t > p.for) { dropPit(p); continue; } p.g.scale.setScalar(PIT.wide * Math.min(1, p.t * 2.5, p.for ? (p.for - p.t) * 2 + .01 : 1)); p.g.children.forEach((m, i) => { const a = game.T * (1 + i * .4); m.position.x = cos(a) * .035 * i; m.position.z = sin(a) * .035 * i; });
    if (!me || !visible() || me.jy > .3 || Math.abs(me.pos.y - p.g.position.y) > 1.6) continue; const dx = p.x - me.pos.x, dz = p.z - me.pos.z, d = Math.hypot(dx, dz); if (d > PIT.wide) continue;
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
  if (f.b?.k !== 'dustail') return null;
  for (const e of [-1, 1]) { const c = new THREE.Mesh(new THREE.TorusGeometry(.56, .15, 8, 18, 2.5), tm('#e2873b')); c.rotation.set(PI / 2, 0, e > 0 ? -1.25 : PI - 1.25); c.position.y = .62; c.castShadow = true; g.add(c); } const k = new THREE.Mesh(SPH, tm('#a9532b')); k.scale.set(.3, .26, .3); k.position.set(0, .62, -.66); k.castShadow = true; g.add(k); addOutline(g); return g;
}
/** It lets go of everyone. */
const letGo = (f: Foe) => { for (const [id, w] of [...wraps]) if (w.f === f) wrapped(f, id, false); };
function lobTick(dt: number): void {
  for (let i = lobs.length - 1; i >= 0; i--) {
    const q = lobs[i], u = Math.min(1, (q.t += dt) / FLY), me = game.me; q.g.position.set(q.ax + (q.x - q.ax) * u, q.ay + (groundY(q.x, q.z) + 1 - q.ay) * u + sin(u * PI) * 1.6, q.az + (q.z - q.az) * u); q.g.rotation.x = q.t * 9; if (u < 1) continue;
    scene.remove(q.g); lobs.splice(i, 1); unmark(q.f.b!); puff(q.x, q.z, '#dfe6f2', 8); sfx('whack', hear(q.x, q.z), 1.5); if (me && visible() && q.f.st !== 'dead' && Math.hypot(me.pos.x - q.x, me.pos.z - q.z) < 1.15 && !(me.jy > .35) && Math.abs(me.pos.y - groundY(q.x, q.z)) < 1.6) wrapMe(q.f);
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
  if (k === 'tb') { b.off &= ~(1 << (a[0] | 0)); for (const p of pieces.filter(p => p.f === f && p.i === (a[0] | 0))) dropPiece(p); say(f, 'Clank!'); sfx('whack', hear(...here), 1.7); return true; }
  if (k === 'kk') { const p = pieces.find(p => p.f === f && p.i === (a[0] | 0)); if (p) { p.ax = p.g.position.x; p.ay = p.g.position.y; p.az = p.g.position.z; p.x = +a[1] || 0; p.z = +a[2] || 0; p.t = 0; p.rest = 0; p.sent = performance.now() + 700; sfx('whack', hear(p.ax, p.az), 1.9); } return true; }
  if (k === 'dn') { b.open = T.down; f.c.act = null; unmark(b); letGo(f); say(f, T.say); puff(...here, f.cols[0], 14); sfx('land', hear(...here), .6); sfx('whack', hear(...here), .7); return true; }
  if (k === 'am') { b.at = { x: +a[0] || 0, z: +a[1] || 0 }; mark(f, '#e8433f'); return true; }
  if (k === 'pt') { addPit(f, a[0] | 0, +a[1] || 0, +a[2] || 0, PIT.for); return true; }
  if (k === 'pr') { const p = pits.find(p => p.f === f && p.id === (a[0] | 0)); if (p) dropPit(p); return true; }
  if (k === 'sk') { f.c.act = null; say(f, 'Stuck!'); return true; }
  return false;
}
/** Something hurt it, where the enemies are run: the next part gives way a bit more. */
export function takeHurt(f: Foe, wk: string, dmg: number): void {
  const b = f.b!, T = TAKE[b.k]!; if (b.open > 0 || b.off === ALL_OFF) return; b.crack += dmg * (wk === T.quick ? 2 : 1); const need = f.o.hp * T.part;
  while (b.crack >= need && b.off !== ALL_OFF) {
    b.crack -= need; const i = nextOff(b.off), s = f.yaw + [-1.3, 2.6, 1.3, -2.4][i]; let r = 3; while (r > .5 && !ground(f.pos.x + sin(s) * r, f.pos.z + cos(s) * r)) r -= .5; ev('tk', f, [b.off | 1 << i, i, +(f.pos.x + sin(s) * r).toFixed(2), +(f.pos.z + cos(s) * r).toFixed(2)]);
  }
  if (b.off === ALL_OFF) { b.crack = 0; f.stun = T.down; f.cd = 1; f.vel.x = f.vel.z = 0; ev('dn', f); }
}
/** The moment a blow lands. */
export function takeLand(f: Foe, id: string, dmg: number): void {
  const b = f.b!, B = BEASTS[b.k], me = game.me, k = big(f), s = sin(f.yaw), c = cos(f.yaw), body = (B.fat || 0) * f.o.size;
  /** Everyone within R of this spot; a jump clears it if over says so. */
  const strike = (x: number, z: number, R: number, dmg: number, over: boolean): boolean => { mercHit(x, z, f.yaw, R, dmg); if (!me || !visible()) return false; const dx = me.pos.x - x, dz = me.pos.z - z, d = Math.hypot(dx, dz); if (d > R || Math.abs(me.pos.y - f.pos.y) > 2 * f.o.size + .4 || (over && me.jy > .35)) return false; const held = combat.ME.guard; hurtMe(Math.max(1, Math.round(dmg)), dx / (d || 1), dz / (d || 1)); return !held; };
  const ahead = (r: number, R: number, dmg: number) => { sfx('swish', hear(f.pos.x, f.pos.z), .6); return strike(f.pos.x + s * (body + r), f.pos.z + c * (body + r), R * k, dmg, true); };
  if (id === 'snap' || id === 'bash' || id === 'ram') { if (ahead(.8, B.reach, dmg * (id === 'snap' ? 1 : .8)) && id === 'bash') { combat.ME.kb.x *= 1.8; combat.ME.kb.z *= 1.8; } return; }
  if (id === 'grip') { if (ahead(.8, B.reach * .85, dmg * .6)) wrapMe(f); return; } if (id === 'slash') { ahead(1.3, B.reach * 1.1, dmg * 1.2); return; }
  if (id === 'sting') { unmark(b); puff(b.at.x, b.at.z, '#d8c49a', 10); sfx('land', hear(b.at.x, b.at.z), .8); strike(b.at.x, b.at.z, 1.15 * k, dmg * 1.15, true); return; }
  if (id === 'lob') { const o = b.n.helm; f.c.g.updateMatrixWorld(true); const g = copy(o); o.matrixWorld.decompose(g.position, g.quaternion, g.scale); scene.add(g); lobs.push({ f, g, ax: g.position.x, ay: g.position.y, az: g.position.z, x: b.at.x, z: b.at.z, t: 0 }); sfx('swish', hear(f.pos.x, f.pos.z), .6); return; }
  // up out of the ground, or down out of the air
  const { x, z } = f.pos; unmark(b); puff(x, z, '#d8c49a', 18); sfx('land', hear(x, z), .5); sfx('whack', hear(x, z), .6); if (me && Math.hypot(me.pos.x - x, me.pos.z - z) < 14) view.camShake = Math.max(view.camShake, .3); strike(x, z, TRIP.wide * k, dmg * 1.2, false);
  if (id === 'leap') { wave(x, z, 5 * k, QUAKE.fast, dmg * .5); return; } if (!isHost()) return;
  if (inPit(f, x, z)) { f.stun = PIT.stuck; f.cd = 1; ev('sk', f); return; } const own = pits.filter(p => p.f === f); if (own.length >= PIT.max) ev('pr', f, [own[0].id]); ev('pt', f, [100 + b.cast, +x.toFixed(2), +z.toFixed(2)]);
}
/** One of them in a fight: where it wants to go, and what it does next. */
export function takeFight(f: Foe, p: Tgt, d: number, ux: number, uz: number, turn: (to: number, k: number) => void, ts: Tgt[]): [number, number, number] {
  const b = f.b!, act = f.c.act, B = BEASTS[b.k], to = Math.atan2(ux, uz), k = big(f), body = (B.fat || 0) * f.o.size; if (b.open > 0) return [0, 0, 0]; if (b.off === ALL_OFF) ev('tk', f, [0]);
  if (act && act.k.startsWith('b:')) {
    const id = act.k.slice(2), left = act.hitT - act.t; if (id !== 'dig' && id !== 'leap') { if (left > .15 && id !== 'sting' && id !== 'lob') turn(to, 7); return left > 0 && left < .25 && d > body + 1 && id !== 'sting' && id !== 'lob' ? [ux, uz, 4] : [0, 0, 0]; }
    if (act.t < TRIP.aim) { b.by = 0; return [0, 0, 0]; } if (!b.by) { b.by = 1; const q = ts.filter(t => ground(t.pos.x, t.pos.z) && Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) < 16), t = q[Math.floor(Math.random() * q.length)]; ev('am', f, t ? [+t.pos.x.toFixed(2), +t.pos.z.toFixed(2)] : [+f.pos.x.toFixed(2), +f.pos.z.toFixed(2)]); }
    const gx = b.at.x - f.pos.x, gz = b.at.z - f.pos.z, g = Math.hypot(gx, gz); if (left <= 0 || g < .05) return [0, 0, 0]; const s = g / Math.max(.05, left - .3); f.vel.x = gx / g * s; f.vel.z = gz / g * s; return [gx / g, gz / g, s];
  }
  if (act) return [0, 0, 0]; turn(to, 6);
  if (f.cd <= 0) { const id = takeAct(b.k, b.off, b.cast, d - body, k); if (id) { b.cast++; f.cd = TAKE_ACTS[id].d + B.cd * (.7 + Math.random() * .6); const r = Math.min(d, body + TAKE_ACTS.sting.from * k), at = id === 'sting' ? [f.pos.x + ux * r, f.pos.z + uz * r] : id === 'lob' ? [p.pos.x + p.vx * .5, p.pos.z + p.vz * .5] : []; ev('ba', f, [id, ...at.map(q => +q.toFixed(2))]); return [0, 0, 0]; } }
  return d > body + 1.2 ? [ux, uz, B.run * f.pers.spd * (d > 7 ? 1.25 : 1) * (1 - countOff(b.off) * .06)] : [0, 0, 0];
}
/** It's gone, or starts again: what it left lying about goes with it. */
export function endTake(f: Foe): void { if (!TAKE[f.b!.k]) return; letGo(f); for (const p of pieces.filter(p => p.f === f)) dropPiece(p); for (const p of pits.filter(p => p.f === f)) dropPit(p); for (const q of lobs.filter(q => q.f === f)) { scene.remove(q.g); lobs.splice(lobs.indexOf(q), 1); } }
export function takeTick(dt: number): void { pitTick(dt); pieceTick(dt); lobTick(dt); slitTick(); }
export function clearTakes(): void { for (const p of [...pieces]) dropPiece(p); for (const p of [...pits]) dropPit(p); for (const q of lobs) scene.remove(q.g); lobs.length = 0; combat.ME.sand = 0; slits?.classList.add('hide'); }

/* ---------- how they move their bodies ---------- */
export function takePose(f: Foe, dt: number, moving: boolean, w: number, h: number, id: string, at: number, hurt: number, set: (k: string, x: number, y?: number, z?: number) => void): void {
  const b = f.b!, n = b.n, t = b.t, T = TAKE[b.k]!, trip = id === 'dig' || id === 'leap'; b.heap = clamp(b.heap + (b.open > .5 && f.st !== 'dead' ? dt / .5 : -dt / .5), 0, 1); const k = ez(b.heap);
  if (b.mark) { if (!trip && id !== 'sting' && id !== 'lob' && !lobs.some(q => q.f === f)) unmark(b); else { const r = (trip ? TRIP.wide : 1.15) * big(f); b.mark.scale.set(r, 1, r); } }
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
  const up = id !== 'leap' ? 0 : at < .45 ? 0 : at < TRIP.aim ? ez((at - .45) / (TRIP.aim - .45)) : at < H - .25 ? 1 : at < H ? 1 - ((at - H + .25) / .25) ** 2 : 0, squat = id !== 'leap' ? 0 : at < .45 ? ez(at / .3) : at >= H ? 1 - ez((at - H) / .6) : 0, slash = id === 'slash' ? 1 : 0, bash = id === 'bash' || id === 'ram' ? 1 : 0, lob = id === 'lob' ? 1 : 0, W = w * (trip ? 0 : 1), K = h * (trip ? 0 : 1), step = walk * sin(t * 9);
  if (up > .4) b.safe = .05; n.b.position.y += up * 12 + Math.abs(step) * .07; n.b.position.z += K * .35 - W * .15; set('b', 0, 0, step * .05);
  n.gh.position.set(0, 1.05 + sin(t * 2) * .05 * (1 - k) - k * .92 - squat * .4, 0); set('gh', -W * .16 + K * .28 - k * .25 - hurt * .1 + squat * .2, bash * (-W * .5 + K * .4), sin(t * 3) * .1 * k); set('legs', -1.45 * k, 0, 0); n.legs.position.z = -k * .4; n.legs.scale.y = 1 - squat * .3; n.mouth.scale.y = 1 + k * 1.2 + W * .4;
  set('s1', -W * 2.1 * slash + K * .35 * slash + step * .2 - up * 1.6, 0, 0); set('e1', sin(t * 2) * .05); set('sw', .25 - W * .5 * slash + K * 1.35 * slash); set('s0', sin(t * 2 + 1) * .05 - W * .35 - K * .5 * bash - step * .2, 0, 0); set('helm', lob * -W * .5, sin(t * .9) * .18 * (1 - W), 0); n.helm.position.y = b.rest.helm.p.y + Math.abs(sin(t * 4)) * .02 + lob * W * .25;
  if (lobs.some(q => q.f === f) || [...wraps.values()].some(q => q.f === f)) n.helm.visible = false; // it's on its way, or over someone's head
}
