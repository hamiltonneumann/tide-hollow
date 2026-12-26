// How the enemies that aren't ninjas move and fight (what they are is in core/beasts.ts, their bodies in beastbody.ts).
// combat.ts runs them with the others: it notices you, chases, knocks back, pays out. What's special to each is here. As with
// every enemy, the player in the lowest slot decides what they do and tells the rest (ev), and each player checks the blows
// against themselves.
import * as THREE from 'three';
import { game } from '../core/state';
import { BEASTS, HEAP, LID, MINI, grabs, type BeastKind, type BeastPart } from '../core/beasts';
import { clamp } from '../core/util';
import { store } from '../save/store';
import { scene } from '../render/scene';
import { groundY, isSwim } from '../world/terrain';
import { walkable } from '../world/grid';
import { inPeace } from '../area/state';
import { mercHit } from '../area/merc';
import { sfx, sfxVol, rr } from '../audio/sound';
import { puff, spark, splash } from './critters';
import { beastBody } from './beastbody';
import { combat, ev, fighting, foeHits, foes, hurtMe, isHost, myId, popText, purse, send, spawnCoins, visible, type Foe, type Tgt } from './combat';

const sin = Math.sin, PI = Math.PI, ang = (a: number) => Math.atan2(sin(a), Math.cos(a)), ez = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** What one of them keeps besides what every enemy does. */
export interface Beast {
  k: BeastKind; part: BeastPart; n: Record<string, THREE.Object3D>; /** how each part stands when it isn't moving */ rest: Record<string, { p: THREE.Vector3; q: THREE.Quaternion }>;
  /** its height, for the health bar */ top: number;
  /** a Puddlet's two halves (their places in foes) */ kids?: number[]; /** who it belongs with */ gang: string;
  /** where a belly flop comes down */ at: { x: number; z: number }; mark: THREE.Mesh | null;
  /** how far through a hop */ hop: number; /** 0 standing, 1 in a heap, and for how long */ heap: number; down: number;
  /** blows on the lid, when the last one was, and how long it stays knocked aside */ rung: number; rang: number; open: number;
  /** seconds left of running: scared, or off with your coins */ panic: number; away: number; /** seconds in which nothing hurts it */ safe: number;
  /** coins in its sack, and how many of those are this player's */ sack: number; mine: number; t: number;
}
/** How long each attack lasts, when it lands, and how close it has to be. */
const ACTS: Record<string, { d: number; hit: number; from: number }> = { flop: { d: 1.65, hit: .9, from: 4.4 }, bonk: { d: 1.15, hit: .55, from: 1.85 }, poke: { d: 1, hit: .45, from: 1.8 }, grab: { d: .85, hit: .38, from: 2 } };
/** A belly flop crouches this long before it leaps, and you can see where it's going to land. */
const CROUCH = .55;
const attackOf = (b: Beast) => b.k === 'puddlet' ? 'flop' : b.k === 'bones' ? 'bonk' : b.part === 'lid' ? 'poke' : 'grab';

export function makeBeast(k: BeastKind, part: BeastPart, gang: string): { c: any; b: Beast } {
  const c = beastBody(k, part), rest: Beast['rest'] = {}; for (const [id, o] of Object.entries(c.n)) rest[id] = { p: o.position.clone(), q: o.quaternion.clone() };
  return { c, b: { k, part, n: c.n, rest, top: k === 'puddlet' ? 1.05 : k === 'bones' ? 1.6 : 1.5, gang, at: { x: 0, z: 0 }, mark: null, hop: Math.random(), heap: 0, down: 0, rung: 0, rang: 0, open: 0, panic: 0, away: 0, safe: 0, sack: 0, mine: 0, t: Math.random() * 9 } };
}
/** Back as it was: a new one where a beaten one stood. */
export function resetBeast(f: Foe): void { const b = f.b!; b.heap = b.down = b.rung = b.open = b.panic = b.away = b.sack = b.safe = 0; b.mine = 0; unmark(b); }
/** Taken away with the area. Coins of yours that are still in its sack come back to you. */
export function endBeast(f: Foe): void { const b = f.b!; unmark(b); if (b.mine) { purse(b.mine); b.mine = 0; } }

/* ---------- where a belly flop will land ---------- */
const MARK_G = new THREE.RingGeometry(.86, 1, 32).rotateX(-PI / 2);
function mark(f: Foe): void {
  const b = f.b!; unmark(b); b.mark = new THREE.Mesh(MARK_G, new THREE.MeshBasicMaterial({ color: '#1b9fd0', transparent: true, opacity: .8, depthWrite: false })); b.mark.renderOrder = 2;
  b.mark.position.set(b.at.x, groundY(b.at.x, b.at.z) + .06, b.at.z); scene.add(b.mark);
}
function unmark(b: Beast): void { if (b.mark) { scene.remove(b.mark); (b.mark.material as THREE.Material).dispose(); b.mark = null; } }

/* ---------- the lid ---------- */
/** Is the pot lid in the way of a blow from this side? It's down while it stabs at you, once it's been knocked aside, and until it has seen you. */
export function lidUp(f: Foe, ux: number, uz: number): boolean {
  const b = f.b!; return b.part === 'lid' && fighting(f) && !f.c.act && b.open <= 0 && b.panic <= 0 && Math.abs(ang(Math.atan2(-ux, -uz) - f.yaw)) < LID.wide;
}
/** Someone's blow rang on the lid. Enough of them, and it's knocked aside (decided where the enemies are run). */
export function lidRing(f: Foe): void {
  const b = f.b; if (!b || b.part !== 'lid' || f.st === 'dead') return; if (!isHost()) { send({ h: [f.i, 1, 0, 0, 0, 0, 'lid'] }); return; }
  b.rung = game.T - b.rang < LID.gap ? b.rung + 1 : 1; b.rang = game.T; f.cd = Math.max(f.cd, .35); if (b.rung >= LID.blows) { b.rung = 0; f.stun = LID.open; ev('ld', f); }
}

/* ---------- what they do ---------- */
const hear = (f: Foe) => Math.max(.3, sfxVol(f.pos.x, f.pos.z)), say = (f: Foe, t: string) => popText(t, f.pos.x, f.pos.y + f.b!.top * f.o.size + .45, f.pos.z, 'alert');
/** Something one of them did, on every screen. True if it was one of theirs. */
export function beastEv(k: string, f: Foe, a: any[]): boolean {
  const b = f.b; if (!b) return false; const c = f.c;
  if (k === 'ba') { // an attack begins
    const id = String(a[0]), A = ACTS[id]; if (!A) return true; if (id === 'flop') { b.at = { x: +a[1] || 0, z: +a[2] || 0 }; mark(f); }
    c.act = { k: 'b:' + id, t: 0, dur: A.d, hitT: A.hit, hit: false, onHit: () => land(f, id) }; sfx('swish', hear(f) * .6, .7);
  } else if (k === 'hp') { f.st = 'heap'; f.t = 0; b.down = 0; b.safe = HEAP.falls; c.act = null; unmark(b); say(f, 'Smash the skull!'); puff(f.pos.x, f.pos.z, '#e9dcc6', 10); sfx('whack', hear(f), .6); sfx('land', hear(f), 1.4); }
  else if (k === 'ri') { f.st = 'fight'; f.t = 0; f.hp = Math.round(f.o.hp * HEAP.back); say(f, 'Rattle rattle!'); sfx('whack', hear(f) * .7, 1.8); }
  else if (k === 'sp') { // in two
    f.st = 'dead'; f.t = 0; c.act = null; unmark(b); c.g.visible = false; f.bar.classList.add('hide'); splash(f.pos.x, f.pos.z, 14); sfx('step_water', hear(f), .8); sfx('pop', hear(f), 1.3); popText('Split!', f.pos.x, f.pos.y + 1.6, f.pos.z, 'alert');
    const ux = +a[0] || 0, uz = +a[1] || 0; (b.kids || []).forEach((i, n) => { const q = foes[i], e = n ? 1 : -1; if (!q) return; resetBeast(q); q.b!.safe = MINI.safe; q.pos.set(f.pos.x - uz * e * .5, f.pos.y, f.pos.z + ux * e * .5); q.nx = q.pos.x; q.nz = q.pos.z; q.yaw = f.yaw; q.hp = q.o.hp; q.st = 'fight'; q.who = f.who; q.cd = .8 + n * .7; q.stun = .35; q.lost = 0; q.kb = { x: (ux * .6 - uz * e) * 6, z: (uz * .6 + ux * e) * 6 }; q.c.act = null; q.c.g.visible = true; });
  } else if (k === 'ld') { b.open = LID.open; c.act = null; say(f, 'Clang!'); for (let i = 0; i < 8; i++) spark(f.pos.clone().setY(f.pos.y + .8)); sfx('whack', hear(f), 1.5); }
  else if (k === 'pn') { b.panic = 4 + (f.i % 4) * .5; c.act = null; f.st = 'fight'; say(f, 'Eek!'); }
  else if (k === 'st') { b.sack += +a[0] || 0; b.away = 3.2; say(f, 'Hee hee!'); }
  else return false; return true;
}
/** The moment a blow lands: every player checks it against themselves. */
function land(f: Foe, id: string): void {
  const b = f.b!, B = BEASTS[b.k], flop = id === 'flop', size = Math.max(b.part === 'mini' ? .7 : 1, f.o.size * .85), near = flop && Math.hypot(f.pos.x - b.at.x, f.pos.z - b.at.z) < 1.8, x = near ? b.at.x : f.pos.x, z = near ? b.at.z : f.pos.z, R = B.reach * size, me = game.me; // one held up by a wall lands where it got to
  if (flop) { unmark(b); splash(x, z, 8); sfx('step_water', hear(f), .7); sfx('land', hear(f), .8); } else sfx('swish', hear(f), rr(.08));
  const dmg = (B.dmg[0] + Math.random() * (B.dmg[1] - B.dmg[0])) * foeHits(f) * (id === 'grab' ? .5 : 1); mercHit(x, z, f.yaw, R, dmg);
  if (!me || !visible()) return; const dx = me.pos.x - x, dz = me.pos.z - z, d = Math.hypot(dx, dz); if (d > R || Math.abs(me.pos.y - f.pos.y) > 1.6 * f.o.size + .4 || me.jy > .35 || (!flop && Math.abs(ang(Math.atan2(dx, dz) - f.yaw)) > 1.2)) return;
  if (id === 'grab' && !combat.ME.guard && !inPeace(me.pos.x, me.pos.z)) { // into the sack with them
    const n = grabs(game.P.coins || 0, b.sack, Math.random()); if (n) { purse(-n); b.mine += n; popText('-' + n + (n === 1 ? ' coin' : ' coins'), me.pos.x, me.pos.y + 2.5, me.pos.z, 'hurt'); sfx('tap', .9, .7); store.set('th_player', game.P); if (isHost()) ev('st', f, [n], myId()); else send({ h: [f.i, n, 0, 0, 0, 0, 'coins'] }); }
  }
  hurtMe(Math.max(1, Math.round(dmg)), dx / (d || 1), dz / (d || 1));
}
/** It's beaten: your coins fall out of the sack, and the rest of the gang lose their nerve without the one with the lid. */
export function beastGone(f: Foe): void {
  const b = f.b!; unmark(b); if (b.mine) { spawnCoins(f.pos.x, f.pos.y + 1, f.pos.z, b.mine, true); b.mine = 0; } b.sack = 0;
  if (b.part === 'lid' && isHost()) for (const o of foes) if (o !== f && o.b && o.b.gang === b.gang && o.b.part === 'sack' && o.st !== 'dead') ev('pn', o);
}

/** In a heap: it lies there, then gets up again. Where the enemies are run. */
export function heapTick(f: Foe, dt: number, p: Tgt | null): void { f.t += dt; if (f.t < HEAP.for) return; f.stun = .4; f.cd = .8; f.who = p ? p.id : null; f.lost = 0; ev('ri', f); }

/** One of them in a fight: where it wants to go (a direction and a speed), and when it strikes. */
export function beastFight(f: Foe, dt: number, p: Tgt, dx: number, dz: number, d: number, turn: (to: number, k: number) => void): [number, number, number] {
  const b = f.b!, B = BEASTS[b.k], to = Math.atan2(dx, dz), ux = dx / (d || 1), uz = dz / (d || 1), act = f.c.act, run = B.run * f.pers.spd; f.cd -= dt;
  if (act && act.k.startsWith('b:')) {
    const id = act.k.slice(2), left = act.hitT - act.t;
    if (id === 'flop') { const gx = b.at.x - f.pos.x, gz = b.at.z - f.pos.z, g = Math.hypot(gx, gz); if (left > 0) turn(Math.atan2(gx, gz), 12); if (act.t < CROUCH || left <= 0 || g < .05) return [0, 0, 0]; const s = g / Math.max(dt, left); f.vel.x = gx / g * s; f.vel.z = gz / g * s; return [gx / g, gz / g, s]; }
    if (left > .08) turn(to, 9); return left > -.05 && act.t > act.hitT * .5 && d > 1.15 ? [ux, uz, id === 'grab' ? 7.5 : 3.2] : [0, 0, 0];
  }
  if (act) return [0, 0, 0];
  if (b.panic > 0 || b.away > 0) { // away from you, not in a straight line
    const a = to + PI + sin(game.T * 3 + f.i * 1.7) * .7; turn(a, 12); return [sin(a), Math.cos(a), (b.panic > 0 ? 6.6 : 6) * f.pers.spd];
  }
  turn(to, 9); const id = attackOf(b), A = ACTS[id], waits = b.part === 'sack' ? 4.6 : b.k === 'puddlet' ? 3 : 2.6, busy = foes.filter(o => o !== f && o.who === f.who && o.st === 'fight' && o.c.act && /^(b:|e(sw|c))/.test(o.c.act.k)).length, go = f.cd <= 0 && busy < (b.k === 'puddlet' ? 2 : 1);
  if (go && d < A.from * (id === 'flop' ? 1 : Math.max(1, f.o.size * .85))) {
    let x = p.pos.x, z = p.pos.z; if (id === 'flop' && (!walkable(x, z) || isSwim(x, z))) { x = f.pos.x; z = f.pos.z; }
    f.cd = A.d + B.cd * (.7 + Math.random() * .6); ev('ba', f, id === 'flop' ? [id, +x.toFixed(2), +z.toFixed(2)] : [id]); return [0, 0, 0];
  }
  const lead = clamp(d / 7, 0, .5);
  if (go || d > waits + 3) { const x = dx + p.vx * lead, z = dz + p.vz * lead, l = Math.hypot(x, z) || 1; return [x / l, z / l, (b.part === 'lid' && d < 6 ? run * .7 : b.part === 'sack' && go ? run * 1.25 : run) * (d > 7 ? 1.25 : 1)]; }
  // waiting for its turn: its own spot in the ring round you
  const s = f.slot ?? to + PI, gx = p.pos.x + sin(s) * waits - f.pos.x, gz = p.pos.z + Math.cos(s) * waits - f.pos.z, g = Math.hypot(gx, gz); if (g < .3) return [0, 0, 0]; return [gx / g, gz / g, Math.min(run, Math.max(1.5, g * 2.4))];
}
/** A Puddlet only gets anywhere while it's in the air. */
export const hopping = (f: Foe): number => f.b!.k !== 'puddlet' || f.c.act ? 1 : f.b!.hop < .62 ? 1.6 : .05;

/* ---------- how they move their bodies ---------- */
const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3();
/** Where the parts of a Rattlebones lie when it's in a heap: [x, y, z, turned about x, y, z], next to the hips. */
const FALLEN: Record<string, number[]> = { trunk: [.02, .13, -.16, -1.4, .35, 0], hd: [.03, .03, .12, -.12, .3, .22], a0: [-.42, .1, .02, .5, .4, -1.45], a1: [.45, .1, .1, .3, -.5, 1.4], l0: [-.2, .09, .16, .4, 0, -1.4], l1: [.16, .1, .3, -.3, 0, 1.45], e0: [-.05, -.25, 0, .5, 0, .4], e1: [.05, -.25, 0, -.3, 0, -.5] };
/** Each frame, on every screen: its timers, its attack, and how it stands. */
export function beastPose(f: Foe, dt: number, moving: boolean, speed: number): void {
  const b = f.b!, n = b.n, c = f.c, t = b.t += dt; b.open = Math.max(0, b.open - dt); b.panic = Math.max(0, b.panic - dt); b.away = Math.max(0, b.away - dt); b.safe = Math.max(0, b.safe - dt);
  let w = 0, h = 0, id = '', at = 0, hurt = 0; const act = c.act;
  if (act) {
    act.t += dt; if (!act.hit && act.k.startsWith('b:') && act.t >= act.hitT) { act.hit = true; act.onHit(); }
    if (c.act === act) { if (act.t >= act.dur) c.act = null; else if (act.k === 'hurt') hurt = 1 - act.t / act.dur; else { id = act.k.slice(2); at = act.t; const u = act.t / act.hitT; w = u < .85 ? ez(u / .85) : clamp((1 - u) / .15, 0, 1); h = u < .85 ? 0 : u < 1 ? (u - .85) / .15 : 1 - ez((act.t - act.hitT) / (act.dur - act.hitT) * 1.4 - .2); } }
  }
  if (b.mark) { if (id !== 'flop') unmark(b); else { const r = BEASTS.puddlet.reach * Math.max(b.part === 'mini' ? .7 : 1, f.o.size * .85), k = .35 + .65 * Math.min(1, at / CROUCH); b.mark.scale.set(r * k, 1, r * k); } }
  const set = (k: string, x: number, y = 0, z = 0) => n[k].quaternion.copy(b.rest[k].q).multiply(Q.setFromEuler(E.set(x, y, z)));
  const walk = moving ? sin(t * 9 * clamp(speed, .7, 1.7)) : 0;
  if (b.k === 'puddlet') {
    if (moving && !id) b.hop = (b.hop + dt / .5) % 1; else if (b.hop < .62 && b.hop > 0) b.hop = Math.min(.62, b.hop + dt / .5); // it finishes the hop it's on
    const up = !id && b.hop < .62 ? sin(b.hop / .62 * PI) : 0, sq = !id && b.hop >= .62 && moving ? sin((b.hop - .62) / .38 * PI) : 0, H = ACTS.flop.hit; let q = sin(t * 3) * .04 + up * .16 - sq * .24 + sin(t * 40) * hurt * .15, y = up * .42;
    if (id) { if (at < CROUCH) q = -.4 * ez(at / CROUCH); else if (at < H) { const u = (at - CROUCH) / (H - CROUCH); q = .28 - u * .2; y = sin(u * PI) * 1.15; } else { const u = (at - H) / (ACTS.flop.d - H); q = -.62 * (1 - ez((u - .5) * 2)) + sin(u * 22) * .05 * (1 - u); } } // splat, and a moment to pull itself together: that's your chance
    n.b.scale.set(1 - q * .6, 1 + q, 1 - q * .6); n.b.position.y = y; n.mouth.scale.setScalar(1 + (id ? .9 : 0)); n.pearl.position.y = .3 + sin(t * 2) * .03; return;
  }
  n.b.position.copy(b.rest.b.p); set('b', -w * .22 + h * .34 - hurt * .4, b.k === 'bones' ? -w * .3 + h * .25 : 0); n.b.position.z += h * .3;
  if (b.k === 'bones') {
    n.b.position.y += sin(t * 3) * .015 - w * .05 + Math.abs(walk) * .04; n.halo.scale.setScalar(.16 + sin(t * 5) * .015 + w * .04); set('skull', 0, 0, sin(t * 2.3) * .07); set('jaw', .1 + Math.max(0, sin(t * 9)) * .1 + w * .35); set('trunk', 0); set('hd', hurt * -.4);
    n.hd.position.copy(b.rest.hd.p); n.trunk.position.copy(b.rest.trunk.p); for (const i of [0, 1]) { const e = i ? -1 : 1; for (const k of ['a' + i, 'e' + i, 'l' + i]) n[k].position.copy(b.rest[k].p); set('l' + i, e * (walk * .75 + (moving ? 0 : .08) + w * .3)); }
    set('a1', -.5 - w * 2.2 - h * .85 + walk * .2, 0, .25); set('e1', -.6 + h * .5); set('a0', -.3 + w * .5 - walk * .4, 0, -.35 - w * .3); set('e0', -.5);
    // falling into a heap, and pulling itself together: every part goes to its place, the last second with a rattle
    const heap = f.st === 'heap'; b.down = heap ? b.down + dt : 0; b.heap = clamp(b.heap + (heap ? dt / .28 : -dt / .4), 0, 1); if (!b.heap) return; const k = ez(b.heap), shake = heap && b.down > HEAP.for - 1.3 ? .035 : 0;
    n.b.position.y += (.02 - n.b.position.y) * k; n.b.quaternion.slerp(Q.identity(), k);
    for (const [id, [x, y, z, a, B, C]] of Object.entries(FALLEN)) { n[id].position.lerp(P.set(x + sin(t * 47 + x * 90) * shake, y + Math.abs(sin(t * 39 + z * 70)) * shake, z), k); n[id].quaternion.slerp(Q.setFromEuler(E.set(a, B, C)), k); }
    return;
  }
  const scared = b.panic > 0, step = walk || (scared ? sin(t * 14) : 0); n.b.position.y += Math.abs(moving ? walk : sin(t * 5 + f.i) * .5) * .07 + h * .1 - w * .06; set('hd', hurt * -.4, moving ? 0 : sin(t * 1.3 + f.i) * .2, sin(t * 3 + f.i) * .1); set('l0', -step * .7 - h * .5); set('l1', step * .7 + h * .5);
  if (scared) { set('a0', -2.7 + sin(t * 16) * .3, 0, -.3); set('a1', -2.7 - sin(t * 16) * .3, 0, .3); } // arms in the air
  else if (b.part === 'lid') { const o = b.open > 0 ? 1 : 0; set('a1', -.45 - w * .4 - h, 0, .35); set('a0', fighting(f) ? -1.25 + w * .5 + o * 1.1 : -.3, .25 * (1 - o), -.3 - o * .9); }
  else { set('a1', -.6 - w * 2 - h * .8, 0, .35); set('a0', .3 - h * 1.6, 0, -.3); }
  if (n.sack) n.sack.scale.setScalar(1 + Math.min(1, b.sack / 24) * .45);
}
/** What the two halves of a Puddlet are worth. */
export const miniOf = (o: Foe['o']): Foe['o'] => ({ ...o, hp: Math.max(1, Math.round(o.hp * MINI.hp)), dmg: o.dmg * MINI.dmg, size: o.size * MINI.size, xp: Math.ceil(o.xp * MINI.pay), coins: o.coins.map(n => Math.ceil(n * MINI.pay)), rs: 0, name: '', drops: undefined, route: undefined });
