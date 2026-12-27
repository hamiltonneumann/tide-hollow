// What your companion brings home (hamilton 2026-12-26): now and then it runs off with its nose to the ground, and either comes
// back with a little treasure or finds a place to dig and waits there for you. How often is up to its rarity. The odds are in
// core/wild.ts. All of it happens in your own game: on a friend's screen your animal stays at your side, and the spot is yours alone.
import { XP_DIG, xpFind } from '../core/xp';
import * as THREE from 'three';
import { game } from '../core/state';
import { store } from '../save/store';
import { tally } from '../save/life';
import { mesh, tm, addOutline } from '../render/materials';
import { scene } from '../render/scene';
import { NET } from '../net/room';
import { groundY, isSwim, onDock } from '../world/terrain';
import { AREA } from '../area/state';
import { addFind, clear, placeAt } from '../area/finds';
import { findMesh } from '../area/findmodels';
import { riding } from '../area/boats';
import { FIND_BY, findName, findPrice, pickFind } from '../core/finds';
import { bagOf, equip, renderBag, renderEq } from '../ui/inventory';
import { sfx } from '../audio/sound';
import { startAct } from './character';
import { stopEmote } from './emotes';
import { addPart, puff, toast } from './critters';
import { earnXP, fighting, foes, gainCoins, moveBy, popText } from './combat';
import type { Animal } from './animals';
import { DIG_ODDS, DIGS, dugUp, nextTrip, type Pet, type Species } from '../core/wild';

/** As much of a companion as this needs; wild.ts keeps the rest. */
export interface Runner { p: Pet; a: Animal; s: Species; pos: THREE.Vector3; yaw: number; still: number }
/** Sets it on the ground (or in the water) where it is now, and moves its legs. */
type Stand = (q: Runner, dt: number, v: number, w: { sit?: boolean; eat?: boolean; wag?: number }) => void;

interface Trip { st: 'go' | 'sniff' | 'back' | 'point'; dig: boolean; x: number; z: number; /** how long it has been at this */ t: number; /** how long it hasn't got anywhere */ stuck: number; k: string; m: THREE.Mesh | null }
interface Spot { x: number; y: number; z: number; g: THREE.Group; /** when it's gone, by the game's clock */ until: number; /** strokes of the shovel so far, and the time to the next; -1 until you start */ n: number; t: number; glint: number }
let trip: Trip | null = null, spot: Spot | null = null, where = '';
const rises: { m: THREE.Mesh; t: number; y: number }[] = [];
/** How long it waits by a dig spot before it comes back to you, and how long the spot itself stays, in seconds. */
const WAITS = 45, STAYS = 300;
const P = () => game.P as any, save = () => store.set('th_player', game.P);
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
const far = (x: number, z: number) => Math.hypot(x - game.me!.pos.x, z - game.me!.pos.z);

/* ---------- the dig spot ---------- */
function mound(x: number, z: number): THREE.Group {
  const g = new THREE.Group(), dirt = tm('#8a5a38'), dark = tm('#6b4329'), red = tm('#e8505b'), ball = new THREE.SphereGeometry(1, 14, 10);
  const base = mesh(ball, dirt); base.scale.set(.62, .17, .62); g.add(base);
  for (const [a, r, s] of [[.4, .5, .15], [1.7, .56, .11], [2.9, .48, .17], [4.1, .55, .12], [5.3, .5, .14]]) { const c = mesh(ball, dark); c.scale.set(s, s * .7, s); c.position.set(Math.cos(a) * r, .05, Math.sin(a) * r); g.add(c); }
  for (const a of [.785, -.785]) { const b = mesh(new THREE.BoxGeometry(.62, .05, .14), red); b.position.y = .18; b.rotation.y = a; g.add(b); }
  addOutline(g); g.position.set(x, groundY(x, z), z); scene.add(g); return g;
}
function fill(): void { if (spot) { scene.remove(spot.g); spot.g.traverse(o => (o as THREE.Mesh).geometry?.dispose()); } spot = null; }
/** The spot you could dig at now. */
export function digNear(): boolean { return !!spot && spot.n < 0 && !!game.me && !game.indoor && !riding() && far(spot.x, spot.z) < 1.9 && Math.abs(game.me.pos.y - spot.y) < 1.6; }
const hasSpade = (): boolean => game.P.inv.includes('spade');
export const digLabel = (): string => hasSpade() ? 'dig here' : 'look at the dig spot';
/** Digs left in the shovel you're using. */
export const digsLeft = (): number => Math.max(1, DIGS - (P().spade | 0));
/** The action button at a dig spot. */
export function digHere(): void {
  const s = spot, me = game.me; if (!s || !me || s.n >= 0) return;
  if (!hasSpade()) { toast(bagOf().includes('spade') ? 'Your treasure shovel is packed away. Put your backpack on first.' : 'You need a treasure shovel to dig here. Shops sell them.'); return; }
  if (game.P.eq !== 'spade') equip('spade'); stopEmote(); me.yaw = Math.atan2(s.x - me.pos.x, s.z - me.pos.z); s.n = 0; s.t = .15;
}
/** One more use of the shovel; the third breaks it. */
function wearSpade(): void {
  const i = game.P.inv.indexOf('spade'); if (i < 0) return; P().spade = (P().spade | 0) + 1;
  if (P().spade >= DIGS) { P().spade = 0; if (game.P.eq === 'spade' && game.P.inv.filter(k => k === 'spade').length < 2) equip(null); game.P.inv[i] = null; sfx('whack', .9, .7, .25); toast('Your treasure shovel broke. Shops sell new ones.'); }
  save(); renderBag(); renderEq();
}
function unearth(s: Spot): void {
  const got = dugUp(Math.random(), Math.random()), code = got.k ? 't:' + got.k : ''; puff(s.x, s.z, '#8a5a38', 14); puff(s.x, s.z, '#ffd86b', 8); sfx('pop', .9, 1.2);
  if (code && addFind(code)) {
    const m = findMesh(got.k!); m.position.set(s.x, s.y + .3, s.z); scene.add(m); rises.push({ m, t: 0, y: s.y + .3 }); tally('finds'); earnXP(xpFind(findPrice(code)));
    popText(findName(code), s.x, s.y + 2, s.z, 'found'); sfx('blip5', .8); toast('You dug up a rare find: ' + findName(code) + '!');
  } else { const n = code ? findPrice(code) : got.coins; gainCoins(n); earnXP(XP_DIG); popText('+' + n + ' coins', s.x, s.y + 2, s.z, 'found'); sfx('blip5', .8); toast('You dug up ' + n + ' coins!'); }
  fill(); wearSpade();
}
function spotTick(dt: number): void {
  for (let i = rises.length - 1; i >= 0; i--) { const r = rises[i]; r.t += dt; r.m.position.y = r.y + Math.min(1, r.t * 1.6) * 1.1; r.m.rotation.y += dt * 3; r.m.scale.setScalar(r.t > 1.4 ? Math.max(.01, 1 - (r.t - 1.4) * 3) : 1); if (r.t > 1.75) { scene.remove(r.m); rises.splice(i, 1); } }
  const s = spot; if (!s) return; if ((s.glint -= dt) <= 0) { s.glint = .45; const a = Math.random() * 6.283; addPart(s.x + Math.cos(a) * .4, s.y + .25, s.z + Math.sin(a) * .4, 0, .9, 0, 1, '#ffe27a', .55, true); }
  if (s.n < 0) { if (game.T > s.until) fill(); return; }
  if (far(s.x, s.z) > 2.6 || game.P.eq !== 'spade' || game.indoor) { s.n = -1; return; } // walked off before it was done
  if ((s.t -= dt) > 0) return; if (s.n >= 3) { unearth(s); return; }
  const c = game.me!.c; c.act = null; startAct(c, 'whack', () => { sfx('p_shovel', .9); puff(s.x, s.z, '#8a5a38', 7); s.g.scale.y = Math.max(.25, s.g.scale.y - .25); }); NET.fx(4); s.n++; s.t = .55;
}

/* ---------- off and back again ---------- */
/** Somewhere near you that it can trot to in a straight line. */
function aim(q: Runner, dig: boolean): { x: number; z: number } | null {
  const me = game.me!, ok = (x: number, z: number) => clear(x, z) || (!!q.s.swims && isSwim(x, z));
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * 6.283, r = 6 + Math.random() * 7, x = me.pos.x + Math.cos(a) * r, z = me.pos.z + Math.sin(a) * r;
    if (!clear(x, z) || onDock(x, z) || Math.abs(groundY(x, z) - me.pos.y) > 2.5 || (dig && placeAt(x, z) === 'road')) continue;
    const dx = x - q.pos.x, dz = z - q.pos.z, n = Math.ceil(Math.hypot(dx, dz)); let free = true; for (let j = 1; j < n && free; j++) free = ok(q.pos.x + dx * j / n, q.pos.z + dz * j / n); if (free) return { x, z };
  }
  return null;
}
function drop(): void { if (trip?.m) trip.m.parent?.remove(trip.m); trip = null; }
/** Off it goes. dig: for the tests, to choose which it'll be. */
function setOff(q: Runner, dig = Math.random() < DIG_ODDS): boolean {
  if (spot) dig = false; const to = aim(q, dig); if (!to) return false; trip = { st: 'go', dig, ...to, t: 0, stuck: 0, k: '', m: null }; q.a.hop = .5; sfx('critter', .8, q.s.v * 1.3); popText('!', q.pos.x, q.pos.y + q.s.h + .5, q.pos.z, 'alert'); return true;
}
let force: boolean | null = null;
/** For the tests: sends it off now, to fetch or to find a dig spot. */
export const sendOff = (dig: boolean): void => { P().petGo = 0; force = dig; };
/** Is it on its way back with something? */
export const carrying = (): boolean => !!trip?.k;
/** For the tests: where it is with all this. */
export const fetchLook = () => ({ st: trip?.st || '', spot: spot && { x: spot.x, z: spot.z } });

function walk(q: Runner, x: number, z: number, dt: number): number {
  const px = q.pos.x, pz = q.pos.z, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) || 1, s = Math.min(d, Math.min(q.s.run, 6.5) * dt); q.yaw = turn(q.yaw, Math.atan2(dx, dz), dt * 9); moveBy(q.pos, dx / d * s, dz / d * s, .25);
  const v = Math.hypot(q.pos.x - px, q.pos.z - pz) / Math.max(dt, 1e-4); trip!.stuck = v < .4 ? trip!.stuck + dt : 0; return v;
}
/** Called every frame for the spot, whether or not anyone's at your side. here: the place you're in. */
export function fetchWorld(here: string, dt: number): void { if (here !== where) { where = here; fill(); drop(); } if (game.me) spotTick(dt); }
/** Your companion's own business this frame. True while it's off somewhere, so it isn't following you. */
export function fetchTick(q: Runner, dt: number, stand: Stand): boolean {
  const me = game.me!, busy = !where || game.indoor || game.hall || riding() || me.c.swim || AREA.test || foes.some(f => fighting(f) && far(f.pos.x, f.pos.z) < 18);
  if (!trip) {
    if (busy) return false; const left = P().petGo; P().petGo = (Number.isFinite(left) ? left : nextTrip(q.p.r, Math.random())) - dt; if (P().petGo > 0) return false;
    if (!setOff(q, force ?? undefined)) { P().petGo = 3; return false; } force = null; P().petGo = nextTrip(q.p.r, Math.random()); save();
  }
  const t = trip!, d = far(q.pos.x, q.pos.z); let v = 0; t.t += dt; const next = (st: Trip['st']) => { t.st = st; t.t = 0; t.stuck = 0; };
  if (busy || d > 34) { if (t.k) give(q, t.k); drop(); return false; } // you've gone somewhere, or there's trouble: back to your side
  if (t.st === 'go') { v = walk(q, t.x, t.z, dt); if (Math.hypot(t.x - q.pos.x, t.z - q.pos.z) < .5 || t.stuck > 1.2 || t.t > 14) next('sniff'); }
  else if (t.st === 'sniff') {
    if (t.t > 1.7) {
      if (t.dig && clear(q.pos.x, q.pos.z)) {
        const x = q.pos.x + Math.sin(q.yaw) * .8, z = q.pos.z + Math.cos(q.yaw) * .8, [sx, sz] = clear(x, z) ? [x, z] : [q.pos.x, q.pos.z];
        spot = { x: sx, y: groundY(sx, sz), z: sz, g: mound(sx, sz), until: game.T + STAYS, n: -1, t: 0, glint: 0 }; puff(sx, sz, '#8a5a38', 10); sfx('p_shovel', .7, 1.3); q.a.hop = 1; next('point');
        toast(q.p.n + ' found a dig spot!' + (bagOf().includes('spade') ? '' : ' You need a treasure shovel from a shop to dig there.'));
      } else { t.k = 't:' + pickFind('', Math.random(), placeAt(q.pos.x, q.pos.z)).k; t.m = findMesh(t.k.slice(2)); t.m.position.set(0, -.06, .3); t.m.scale.setScalar(.75 / q.a.g.scale.x); q.a.head.add(t.m); q.a.hop = .5; sfx('blip2', .6); next('back'); }
    }
  } else if (t.st === 'back') { v = walk(q, me.pos.x, me.pos.z, dt); if (d < 1.5 || t.stuck > 2 || t.t > 16) { give(q, t.k); drop(); q.a.hop = 1; q.still = 0; return false; } }
  else { // by the dig spot, waiting for you
    q.yaw = turn(q.yaw, Math.atan2(me.pos.x - q.pos.x, me.pos.z - q.pos.z), dt * 4); if (t.stuck <= 0) { t.stuck = 4; q.a.hop = .7; sfx('critter', Math.max(.2, 1 - d / 25), q.s.v * 1.2); } t.stuck -= dt;
    if (!spot || t.t > WAITS) { drop(); return false; }
  }
  q.still = 0; stand(q, dt, v, { eat: t.st === 'sniff', sit: t.st === 'point' && q.a.hop <= 0, wag: 1 }); return true;
}
/** It drops what it found at your feet, straight into your pouch. */
function give(q: Runner, code: string): void {
  const n = findName(code); if (!FIND_BY[code.slice(2)]) return; if (!addFind(code)) { toast(q.p.n + ' brought you something, but you can\'t carry any more of those.'); return; }
  const me = game.me!; tally('finds'); earnXP(xpFind(findPrice(code))); popText(n, me.pos.x, me.pos.y + 2.2, me.pos.z, 'found'); sfx('blip' + (findPrice(code) >= 30 ? 5 : 2), .8); toast(q.p.n + ' brought you: ' + n + (findPrice(code) >= 30 ? '. A rare find!' : ''));
}
