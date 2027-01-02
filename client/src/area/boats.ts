// Boats players can drive (hamilton 2026-12-21). They're ordinary placed objects until someone gets in. The first one in
// steers and everyone after rides along. Whoever steers decides where the boat is: the others place it from that player's
// own movement messages, so a moving boat costs nothing extra on the network. The room server only keeps who sits where
// and where each boat was left. A boat left alone for a while goes back to where it was placed.
// On your own island they're built from the construction permit and moored in the water (hamilton 2026-12-29), and work the same.
// With a pole in your hands and the boat lying still you stand up in it, and while your line is out the stick walks you about aboard.
import * as THREE from 'three';
import { game } from '../core/state';
import { keys } from '../core/keys';
import { sticks } from '../core/input';
import { view } from '../camera/view';
import { clamp } from '../core/util';
import { bridgeY, groundY, inOcean, isSwim, landY, onDock, waterY } from '../world/terrain';
import { shipY } from '../world/moor';
import { resolve } from '../entities/player';
import { solidsNear } from '../world/nearby';
import { animChar } from '../entities/character';
import { ME } from '../entities/combat';
import { poleOf } from '../core/fish';
import { fishAct, fishing, lineIs, myFloat, stopFishing } from '../entities/fishing';
import { catchStay, showing } from '../entities/catch';
import { equip } from '../ui/inventory';
import { puff, splash, toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { NET } from '../net/room';
import { AREA, areaEdge, deckY, NO_WATER, type Live } from './state';
import { live } from './build';
import { AFLOAT, BOATS, petSeat, pushesOff, type BoatKind } from './boatkinds';
import { AGROUND, along, airtime, besides, fly, leap, rams, shoveFar, skid, spinFor, turnTo, type Way } from './aground';
import { ahead, drift, DRIFT, rub } from './drift';
import type { AreaObj } from './doc';
import { propMesh } from './props';
import { islandG } from '../world/island';
import { RACING } from '../core/races';
import { boatWake, wakeAt } from '../render/wakes';

export interface Boat { id: string; k: BoatKind; s: number; L: Live; hx: number; hz: number; hr: number; x: number; z: number; r: number; v: number; who: string[]; left: number; wake: number; lean: number;
  /** Which way it slides over the water, metres a second (drift.ts), and the speed that came to. */ sx: number; sz: number; was: number;
  /** In the air (aground.ts): how high above where it would rest, how fast up, that height where it was last, which way it's going and how fast it spins. */ lift: number; up: number; floor: number; ax: number; az: number; spin: number;
  /** It came down somewhere it can't sail from. */ stuck: boolean; /** The bank it's running along, which way is off it, and until when. */ off: Way | null; offT: number; /** How it lies: bow down, and over to one side. */ dip: number; roll: number;
  /** in a race: only here for this player, and gone when it's over */ race?: boolean;
  /** the islander who has it out for a spin (town/errands.ts): it's back in a moment */ npc?: string }
export const boats = new Map<string, Boat>();
const still = () => ({ sx: 0, sz: 0, was: 0, lift: 0, up: 0, floor: 0, ax: 0, az: 0, spin: 0, stuck: false, off: null, offT: 0, dip: 0, roll: 0 });
/** The boat you're in. */
let mine: Boat | null = null, asked = 0;
const me = (): string => NET.pid || game.P.id;
const online = (): boolean => !AREA.test && NET.on && !!NET.ws && NET.ws.readyState === 1;
/** A boat drifts home this long after the last person got out, in milliseconds. */
const HOME_AFTER = 180e3; // long enough to swim round it and climb back in
export const riding = (): boolean => !!mine;
export const passenger = (): boolean => !!mine && mine.who[0] !== me();
const seatAt = (b: Boat, i: number) => { const q = b.k.seats[i] || b.k.seats[0], c = Math.cos(b.r), n = Math.sin(b.r); return { x: b.x + (q[0] * c + q[1] * n) * b.s, z: b.z + (-q[0] * n + q[1] * c) * b.s, y: q[2] * b.s }; };

/** The boats in this area, kept in step with what's placed. */
let from: unknown = null, scan = 0;
function gather(): void {
  const want = new Set<string>(), here = AREA.on ? AREA.id + AREA.test : 'home ' + game.island!.code;
  if (from !== here) { from = here; boats.clear(); mine = null; }
  const add = (id: string, kind: string, x: number, z: number, r: number, s: number, L: Live | undefined) => {
    const k = BOATS[kind]; if (!k || !L) return; want.add(id); const b = boats.get(id); if (b) { b.L = L; return; }
    boats.set(id, { id, k, s, L, hx: x, hz: z, hr: r, x, z, r, v: 0, who: [], left: 0, wake: 0, lean: 0, ...still() });
  };
  if (AREA.on) for (const o of AREA.doc!.objs as AreaObj[]) add(o.i, o.k, o.x, o.z, o.r || 0, o.s || 1, live.get(o.i));
  else for (const { d, g } of game.objList) if (BOATS[d.k]) add(d.id, d.k, d.x, d.z, d.rot || 0, 1, { id: d.id, sig: '', kind: 'obj', k: d.k, g, x: d.x, z: d.z, r: 4, seat: () => {}, gone: () => {} });
  if (mine && !mine.race && !want.has(mine.id)) { stopFishing(); mine = null; game.me!.c.emote = null; game.me!.by = undefined; } // somebody packed it up under you
  for (const [id, b] of boats) if (!b.race && !want.has(id)) boats.delete(id);
  for (const m of waiting.splice(0)) boatMsg(m);
}
/** News that came before the boats were built. */
const waiting: any[] = [];
/** From the room server: who is in a boat now, and where it is. */
export function boatMsg(m: any): void {
  const b = boats.get(m.i); if (!b) { if (waiting.length < 40) waiting.push(m); return; }
  const id = me(), was = b.who.includes(id), who = Array.isArray(m.who) ? m.who.map(String) : [], steering = was && b.who[0] === id;
  if (!steering && Number.isFinite(m.x) && !(b.who[0] && b.who[0] === who[0])) { b.x = m.x; b.z = m.z; b.r = m.r || 0; b.v = 0; }
  b.who = who; b.left = who.length ? 0 : performance.now() - (m.ago || 0);
  if (who.includes(id)) { if (mine !== b) sitIn(b); } else if (mine === b) {
    // you didn't get out: the room lost track of you, after a dropped connection or a restart. Take your seat again, unless there's none left
    if (b.race || !online() || who.length >= b.k.seats.length) { getOut(); return; }
    b.who = [...who, id]; b.left = 0; if (performance.now() - again > 3000) { again = performance.now(); NET.send({ t: 'boat', op: 'in', i: b.id, x: b.x, z: b.z, r: b.r }); }
  }
}
/** When you last asked for your seat back. */
let again = -1e9;
/** The connection is gone, and everyone else with it: whoever is left in a boat steers it. */
export function boatsAlone(): void { for (const b of boats.values()) { b.who = b === mine ? [me()] : []; if (!b.who.length && !b.left) b.left = performance.now(); } }
/** Back online while sitting in a boat: this is where it is now. */
export function boatBack(): void { const b = mine; if (b && !b.race) NET.send({ t: 'boat', op: 'in', i: b.id, x: b.x, z: b.z, r: b.r }); }
function sitIn(b: Boat): void { mine = b; asked = 0; b.ax = b.az = 0; feet.on = feet.free = false; const m = game.me!; stopFishing(); if (game.P.eq && !poleOf(game.P.eq)) equip(null); m.wx = m.wz = 0; m.jy = 0; m.vy = 0; m.c.act = null; sfx('step_wood', 1); splash(b.x, b.z, 8); }
/** The kind of boat you're in. */
export const boatKind = (): string | undefined => mine ? Object.keys(BOATS).find(k => BOATS[k] === mine!.k) : undefined;
/** The nearest boat with room, and how far its side is from you. */
export function boatNear(): { b: Boat; d: number } | null {
  const m = game.me; if (!m || mine) return null; let best: { b: Boat; d: number } | null = null;
  for (const b of boats.values()) { if (b.race || b.npc || b.who.length >= b.k.seats.length) continue; const dx = m.pos.x - b.x, dz = m.pos.z - b.z, c = Math.cos(b.r), n = Math.sin(b.r), u = Math.max(0, Math.abs(dx * n + dz * c) - b.k.len * b.s), v = Math.max(0, Math.abs(dx * c - dz * n) - b.k.wide * b.s), d = Math.hypot(u, v); if (!best || d < best.d) best = { b, d }; }
  return best;
}
export function getIn(b: Boat): void {
  if (mine || b.race || performance.now() - asked < 800) return; asked = performance.now();
  if (online()) NET.send({ t: 'boat', op: 'in', i: b.id }); else { b.who = [me()]; b.left = 0; sitIn(b); }
}
/** The nearest dry spot to step out onto, looking `to` that side first. */
function dry(b: Boat, to: number): [number, number] | null {
  for (let r = b.k.wide * b.s + .5; r < b.k.len * b.s + 3 ; r += .4) for (let i = 0; i < 20; i++) { const a = to + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .314, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r; if (canStand(x, z) && !isSwim(x, z) && Math.abs(groundY(x, z) - rest(b, b.x, b.z)) < 1.9 && !solidsNear(x, z).some(c => Math.hypot(c.x - x, c.z - z) < c.r + .42)) return [x, z]; }
  return null;
}
/** Climbs out onto the nearest dry spot, or into the water beside the boat. way: which side to look first, or the boat's right. */
export function getOut(way?: number): void {
  const b = mine, m = game.me; if (!b || !m) return;
  const to = way ?? b.r + Math.PI / 2; let at = dry(b, to);
  if (!at) { const f = Math.abs(Math.cos(to - b.r)), r = (b.k.wide + (b.k.len - b.k.wide) * f) * b.s + .7; at = [b.x + Math.sin(to) * r, b.z + Math.cos(to) * r]; splash(at[0], at[1], 10); }
  stand(false); stopFishing(); mine = null; m.c.emote = null; m.by = undefined; m.pos.x = at[0]; m.pos.z = at[1]; b.v = 0; b.who = b.who.filter(q => q !== me()); b.left = b.who.length ? 0 : performance.now();
  if (online() && !b.race) NET.send({ t: 'boat', op: 'out', i: b.id, x: Math.round(b.x * 100) / 100, z: Math.round(b.z * 100) / 100, r: Math.round(b.r * 100) / 100 });
}
/** Inside the part of the world you can be in without a boat. */
const canStand = (x: number, z: number): boolean => AREA.on ? Math.max(Math.abs(x), Math.abs(z)) < areaEdge() : inOcean(x, z);
/** Jump aboard (hamilton 2026-12-29): you get up and can walk about, and jump again to sit back down. On your feet and running at the side, you leap over it. */
export function boatJump(): void {
  const b = mine, m = game.me; if (!b || !m || b.race || showing()) return; if (b.lift) return; if (stranded()) { getOut(); return; } const p = pushing(); // stuck on land, you hop straight out
  if (feet.free && p.go > .3 && !fishing()) { const c = Math.cos(b.r), n = Math.sin(b.r), u = feet.u / b.k.len, v = feet.v / b.k.wide, du = p.x * n + p.z * c, dv = p.x * c - p.z * n; if (u * du > .5 || v * dv > .4) { getOut(Math.atan2(p.x, p.z)); return; } }
  if (fishing()) return;
  stand(!feet.free); sfx(feet.free ? 'jump' : 'step_wood', .8);
}
/** On your feet to walk about, or not. Friends are told. */
function stand(on: boolean): void { if (feet.free === on) return; feet.free = on; feet.hop = on ? .32 : 0; feet.told = 0; NET.fx(15, on ? 1 : 0); }
/** From the room: a friend got up in a boat, or sat down. */
export function netStand(b: any, a: number): void { b.free = a > 0; }
/** Where you're pushing, in the world, and how hard (0 to 1). */
function pushing(): { x: number; z: number; go: number } {
  let mx = 0, mz = 0; if (keys.KeyW || keys.ArrowUp) mz -= 1; if (keys.KeyS || keys.ArrowDown) mz += 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1; if (sticks.L) { mx += sticks.L.dx / 50; mz += sticks.L.dy / 50; }
  const h = Math.PI - view.yaw, f = -mz, x = f * Math.sin(h) - mx * Math.cos(h), z = f * Math.cos(h) + mx * Math.sin(h), l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, go: Math.min(1, Math.hypot(mx, mz)) };
}
/** Slow enough to step out, and when you last sat down: a second tap right after doesn't throw you out (hamilton 2026-12-29). */
const STEP_OUT = 1.5; let satAt = -1e9;
/** Somewhere dry within reach? Looked at a few times a second, as the button's words ask all the time. */
function ashore(b: Boat): boolean { const n = performance.now(); if (n - looked.t > 250 || looked.b !== b) { looked.t = n; looked.b = b; looked.ok = !!dry(b, b.r + Math.PI / 2); } return looked.ok; }
const looked: { t: number; b: Boat | null; ok: boolean } = { t: -1e9, b: null, ok: false }; let hinted = -1e9;
/** What the action button does aboard. On your feet it puts you back in your seat. In your seat it only lets you out where there's
 *  somewhere dry to step to and the boat has slowed down: a tap at sea never throws you in the water. */
function aboard(): '' | 'push' | 'sit' | 'reel' | 'cast' | 'out' {
  const b = mine; if (!b || b.race || b.lift || showing()) return '';
  if (fishing()) return 'reel'; if (stranded()) return b.who[0] === me() ? 'push' : '';
  if (poleOf(game.P.eq)) return Math.abs(b.v) < .8 ? 'cast' : feet.free ? 'sit' : '';
  if (feet.free) return 'sit'; return Math.abs(b.v) < STEP_OUT && ashore(b) ? 'out' : '';
}
export function rideAct(): void {
  const k = aboard(); if (k === 'reel' || k === 'cast') fishAct(); else if (k === 'push') { stand(false); shove(mine!); } else if (k === 'sit') { stand(false); satAt = performance.now(); sfx('step_wood', .8); } else if (k === 'out' && performance.now() - satAt > 900) getOut();
  else if (!k && mine && !mine.race && !mine.lift && !showing() && mine.who[0] === me() && Math.abs(mine.v) < STEP_OUT && performance.now() - hinted > 12e3) { hinted = performance.now(); toast('Jump to stand up, or get closer to land to step out'); }
}
/** What that button does right now, or '' for nothing. */
export const rideLabel = (): string => ({ '': '', push: 'push the boat', sit: 'sit down', reel: 'reel in', cast: 'cast', out: 'get out' })[aboard()];

/** Deep enough at this spot, with nothing in the way, for a boat in water this high? */
function clear(x: number, z: number, w: number): boolean {
  if (!inOcean(x, z)) return false;
  if (!AREA.on && (onDock(x, z) || bridgeY(x, z) != null || shipY(x, z) != null)) return false; // docks, bridges and the pirate ship
  const y = waterY(x, z); if (y === NO_WATER || Math.abs(y - w) > .4 || y - landY(x, z) < .3) return false;
  return !solidsNear(x, z).some(q => !q.cat && Math.hypot(q.x - x, q.z - z) < q.r + .1);
}
/** Deep enough, and nothing in the way, all round the boat? */
function floats(b: Boat, x: number, z: number, r: number): boolean {
  const w = waterY(b.x, b.z), c = Math.cos(r), n = Math.sin(r);
  for (const [u, v] of [[1, 0], [.6, .8], [.6, -.8], [0, 1], [0, -1], [-1, .6], [-1, -.6]]) {
    const a = v * b.k.wide * b.s, l = u * b.k.len * b.s; if (!clear(x + a * c + l * n, z - a * n + l * c, w)) return false;
  }
  for (const o of boats.values()) if (o !== b && !(o.race && b.race) && Math.hypot(o.x - x, o.z - z) < (o.k.wide * o.s + b.k.wide * b.s) * 1.25) return false;
  return true;
}
let told = -1e9;
/** Which way the stick or the keys ask to go, seen from the camera, and how hard. */
function asks(): { len: number; want: number } { const p = pushing(); return { len: p.go, want: Math.atan2(p.x, p.z) }; }
function steer(b: Boat, dt: number): void {
  let { len, want } = asks(); if (b.race && RACING.hold) len = 0; let go = 0, lean = 0;
  if (b.lift) { flight(b, dt, len > .15 ? want : null); return; }
  if (b.ax || b.az) { slide(b, dt); return; }
  if (stuckAt(b)) { b.v = b.lean = 0; slides(b, 0, 0); if (len > .15 && performance.now() - told > 6000) { told = performance.now(); toast(game.touchMode ? 'Stuck on land! Point to the water and tap to push' : 'Stuck on land! Point to the water and press E to push'); } return; }
  b.stuck = false; const push = len, asked = want;
  if (len > .15) {
    // against a bank, the part of the push that runs into it is left out, so the boat doesn't keep turning back into it
    if (b.off && performance.now() < b.offT) { const w = besides([Math.sin(want), Math.cos(want)], b.off), l = Math.hypot(w[0], w[1]); if (l > .3) want = Math.atan2(w[0], w[1]); else if (river(b, b.off)) { const t = along([Math.sin(b.r), Math.cos(b.r)], b.off, null); want = Math.atan2(t[0], t[1]); } }
    // towards wherever you push; the boat has to come round to it
    const off = turnTo(b.r, want), t = clamp(off * 1.4, -1, 1) * b.k.turn * DRIFT.swing * dt * (.5 + .5 * Math.min(1, Math.abs(b.v) / b.k.speed * 2)), slow = Math.abs(b.v) < DRIFT.backs;
    if (b.race || floats(b, b.x, b.z, b.r + t) || !floats(b, b.x, b.z, b.r)) b.r += t; lean = -clamp(off, -1, 1) * Math.min(1, Math.abs(b.v) / b.k.speed); go = b.k.speed * (b.race ? RACING.k : 1) * len * (Math.abs(off) > 2.2 && slow ? -.35 : Math.max(slow ? .25 : 0, Math.cos(off)));
  }
  const way = drift(sliding(b), b.r, len > .15 ? go : null, b.k.pull * (b.race ? 1.6 : 1), b.race ? DRIFT.raceGrip : DRIFT.grip, dt); slides(b, way[0], way[1]); b.lean += (lean - b.lean) * Math.min(1, dt * 4);
  const x = b.x + b.sx * dt, z = b.z + b.sz * dt;
  // a boat in the shallows, or left touching something, can still be pushed towards deeper water
  if (floats(b, x, z, b.r) || (!floats(b, b.x, b.z, b.r) && deeper(b, x, z))) { b.x = x; b.z = z; return; }
  const v = Math.abs(b.v), to = v > .05 ? Math.atan2(b.sx, b.sz) : b.r; // the way it's sliding
  if (!inOcean(x + Math.sin(to) * (b.k.len * b.s + .5), z + Math.cos(to) * (b.k.len * b.s + .5))) { brake(b, dt, 6); if (performance.now() - told > 6000) { told = performance.now(); toast('The sea gets too rough past here'); } return; }
  const off = shore(b); if (!off) { slides(b, b.sx * -.25, b.sz * -.25); return; }
  const narrow = river(b, off);
  if (!b.race && Math.abs(turnTo(b.r, to)) < .6 && rams(b.k, v, to, off, push, asked, narrow) && beach(b, to)) { const q = leap(v); launch(b, Math.sin(to) * q.on, Math.cos(to) * q.on, q.up, 0); splash(b.x + Math.sin(b.r) * b.k.len, b.z + Math.cos(b.r) * b.k.len, 18); sfx('whack', .7, .7); view.camShake = .25; return; }
  glide(b, dt, off, push > .15 ? asked : null, narrow);
}
/** The way it slides. Something else may have set its speed since (a race, a bump): then it goes that fast the way it points. */
function sliding(b: Boat): Way { if (b.v !== b.was) slides(b, Math.sin(b.r) * b.v, Math.cos(b.r) * b.v); return [b.sx, b.sz]; }
function slides(b: Boat, x: number, z: number): void { b.sx = x; b.sz = z; b.v = b.was = Math.hypot(x, z) * (ahead([x, z], b.r) < -.01 ? -1 : 1); }
const brake = (b: Boat, dt: number, k: number): void => { const [x, z] = sliding(b), e = Math.exp(-dt * k); slides(b, x * e, z * e); };
/** Nobody steers: you're on your feet, or have a line out. It glides on by itself, and comes to rest sooner. */
function carryOn(b: Boat, dt: number): void {
  const [a, c] = sliding(b), e = Math.exp(-dt * DRIFT.stand), [x, z] = rub([a * e, c * e], dt); if (b.lift || b.ax || b.az) return;
  if (!x && !z) { slides(b, 0, 0); return; } if (floats(b, b.x + x * dt, b.z + z * dt, b.r)) { b.x += x * dt; b.z += z * dt; slides(b, x, z); } else slides(b, 0, 0);
}
/** Which way is off whatever the boat has run into: away from the shallows, posts, docks and boats round it. */
function shore(b: Boat): Way | null {
  const w = waterY(b.x, b.z), L = b.k.len * b.s; let x = 0, z = 0;
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, n = Math.sin(a), c = Math.cos(a); for (const d of [L * .6, L + .25, L + .8]) if (!clear(b.x + n * d, b.z + c * d, w)) { x -= n / d; z -= c / d; } }
  for (const o of boats.values()) if (o !== b && !(o.race && b.race)) { const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 1; if (d < (o.k.wide * o.s + b.k.wide * b.s) * 1.25 + 1) { x += dx / d * 4; z += dz / d * 4; } }
  const l = Math.hypot(x, z); return l > .05 ? [x / l, z / l] : null;
}
/** Is there another bank across from this one? */
function river(b: Boat, off: Way): boolean { const w = waterY(b.x, b.z); for (let d = 1.5; d < 17; d += .75) if (landY(b.x + off[0] * d, b.z + off[1] * d) > w - .05) return true; return false; }
/** Open ground ahead, low enough to leap onto. */
function beach(b: Boat, to: number): boolean {
  const w = waterY(b.x, b.z), n = Math.sin(to), c = Math.cos(to), L = b.k.len * b.s;
  for (let d = 0; d < 2.6; d += .2) { const x = b.x + n * (L + d), z = b.z + c * (L + d); if (blocked(b, x, z)) return false; const y = landY(x, z); if (y > w + .02) return landY(x + n * 1.2, z + c * 1.2) - w < AGROUND.wall; }
  return false;
}
/** Something a boat in the air can't go through, or the end of the land. */
const blocked = (b: Boat, x: number, z: number): boolean => {
  if (!inOcean(x, z) || onDock(x, z) || bridgeY(x, z) != null || shipY(x, z) != null || (AREA.on && deckY(x, z) != null)) return true;
  const [rx, rz] = resolve(x, z, b.k.wide * b.s * .8); return Math.hypot(rx - x, rz - z) > .02;
};
/** Turns the boat gently along the bank and carries it on. Pushed straight at a shore with no far side, it comes to rest there instead, so you can get out. */
function glide(b: Boat, dt: number, off: Way, want: number | null, narrow: boolean): void {
  const now = performance.now(); if (now > b.offT && Math.abs(b.v) > 2) { sfx('step_wood', .5, .7); splash(b.x + Math.sin(b.r) * b.k.len, b.z + Math.cos(b.r) * b.k.len, 4); } b.off = off; b.offT = now + 350;
  const back = b.v < 0 ? -1 : 1, l0 = Math.abs(b.v), go: Way = l0 > .05 ? [b.sx / l0, b.sz / l0] : [Math.sin(b.r), Math.cos(b.r)], w: Way | null = want == null ? null : [Math.sin(want), Math.cos(want)];
  if (!narrow && !b.race && (!w || w[0] * off[0] + w[1] * off[1] < -.94) && go[0] * off[0] + go[1] * off[1] < -.8) { brake(b, dt, 6); return; }
  const t = along(go, off, w), into = Math.max(0, -(go[0] * off[0] + go[1] * off[1])), turn = clamp(turnTo(b.r, Math.atan2((t[0] + off[0] * .25) * back, (t[1] + off[1] * .25) * back)), -1, 1) * 3 * dt;
  const v = Math.max(l0 * Math.exp(-dt * (.25 + into * 1.1)), want != null || b.race ? b.k.speed * .3 : 0), pace = v * dt;
  for (const e of [.1, .35, .8, 2, 9]) { const l = Math.hypot(1, e), x = b.x + (t[0] + off[0] * e) / l * pace, z = b.z + (t[1] + off[1] * e) / l * pace; for (const r of [b.r + turn, b.r]) if (floats(b, x, z, r)) { b.x = x; b.z = z; b.r = r; slides(b, (t[0] + off[0] * .1) * v, (t[1] + off[1] * .1) * v); return; } }
  if (floats(b, b.x, b.z, b.r + turn)) b.r += turn; else brake(b, dt, 4);
}
/** On land, or come down somewhere it can't sail from. */
const stuckAt = (b: Boat): boolean => depth(b.x, b.z) < AFLOAT || (b.stuck && !floats(b, b.x, b.z, b.r));
/** Your boat lies on land, and the action button pushes it. */
export const stranded = (): boolean => !!mine && !mine.race && !mine.lift && stuckAt(mine);
/** Where a boat rests at a spot: on the water, or on the ground. */
const rest = (_b: Boat, x: number, z: number): number => Math.max(waterY(x, z), landY(x, z) + .25);
function launch(b: Boat, ax: number, az: number, up: number, spin: number): void {
  Object.assign(b, { ax, az, up, spin, lift: .001, floor: rest(b, b.x, b.z), stuck: true, off: null }); b.v = Math.hypot(ax, az); if (!b.race) NET.fx(16, Math.round(up * 10));
}
/** The friend steering this boat has sent it into the air. Where it goes comes with their movement. */
export function hopSeen(id: string, up: number): void { for (const b of boats.values()) if (b.who[0] === id) { b.up = clamp(up, 0, 12); b.lift = .001; b.floor = rest(b, b.x, b.z); b.stuck = true; return; } }
/** In the air: it turns the way you point, and stops against anything solid. */
function flight(b: Boat, dt: number, want: number | null): void {
  if (want != null) b.spin += (clamp(turnTo(b.r, want) * 4, -5, 5) - b.spin) * Math.min(1, dt * 5); b.r += b.spin * dt; b.lean += (-b.spin * .5 - b.lean) * Math.min(1, dt * 6);
  onward(b, dt); if (!fly(b, rest(b, b.x, b.z), dt)) return;
  b.spin = 0; if (depth(b.x, b.z) >= AFLOAT) { splash(b.x, b.z, 20); sfx('step_water', 1, .8); slides(b, b.ax * .8, b.az * .8); b.ax = b.az = 0; } else { b.ax *= .5; b.az *= .5; puff(b.x, b.z, '#e9d3a1', 10); sfx('land', 1, .7); sfx('step_wood', .8, .7); view.camShake = .15; }
}
/** Goes on over the ground, unless there's something in the way or the land steps up too high. */
function onward(b: Boat, dt: number): boolean {
  const x = b.x + b.ax * dt, z = b.z + b.az * dt; if (!blocked(b, x, z) && rest(b, x, z) - rest(b, b.x, b.z) - b.lift < .3) { b.x = x; b.z = z; return true; }
  b.ax *= -.2; b.az *= -.2; return false;
}
/** Down again, sliding to a stop. */
function slide(b: Boat, dt: number): void {
  const v = Math.hypot(b.ax, b.az), k = skid(v, dt) / (v || 1); b.ax *= k; b.az *= k; b.v = v * k; b.lean *= Math.exp(-dt * 6); onward(b, dt);
  if (depth(b.x, b.z) >= AFLOAT && floats(b, b.x, b.z, b.r)) { slides(b, b.ax, b.az); b.ax = b.az = 0; } else if (b.v < .05) b.v = b.ax = b.az = 0;
}
/** The action button on land: heaves the boat up and over, the way you point, or towards the nearest water if you don't. */
function shove(b: Boat): void {
  if (b.who[0] !== me() || b.ax || b.az) return; const q = asks(), way = q.len > .15 ? q.want : seaward(b), n = Math.sin(way), c = Math.cos(way), up = AGROUND.shoveUp, v = shoveFar(d => floats(b, b.x + n * d, b.z + c * d, way)) / airtime(up);
  launch(b, n * v, c * v, up, spinFor(b.r, way, up)); puff(b.x, b.z, '#e9d3a1', 6); sfx('step_wood', 1, .6);
}
/** The way to the nearest water a boat floats in. */
function seaward(b: Boat): number {
  for (let d = 1; d < 40; d += .75) for (let i = 0; i < 24; i++) { const a = b.r + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12, x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (depth(x, z) > .3 && inOcean(x, z)) return a; }
  return b.r;
}
/** How deep the water is at a spot: below zero on dry land. */
const depth = (x: number, z: number): number => waterY(x, z) - landY(x, z);
const deeper = (b: Boat, x: number, z: number): boolean => { return inOcean(x, z) && pushesOff(depth(b.x, b.z), depth(x, z)); };
/** A boat for a race. It's put straight in the water, and only this player sees it. */
export function raceBoat(kind: string, c: string, x: number, z: number, r: number): Boat {
  const g = propMesh({ i: 'race', k: kind, x, z, c } as AreaObj)!, id = 'race' + ++made; islandG.add(g);
  const L: Live = { id, sig: '', kind: 'obj', k: kind, g, x, z, r: 4, seat: () => {}, gone: () => { islandG.remove(g); } };
  g.scale.setScalar(.8); const b: Boat = { id, k: BOATS[kind], s: .8, L, hx: x, hz: z, hr: r, x, z, r, v: 0, who: ['race'], left: 0, wake: 0, lean: 0, race: true, ...still() }; boats.set(id, b); return b;
}
let made = 0;
/** Puts you at the helm of it. */
export function takeHelm(b: Boat): void { b.who = [me()]; sitIn(b); }
/** The race is over: the boat goes, and you're back on your feet. */
export function sinkBoat(b: Boat): void { if (mine === b) { mine = null; if (game.me) { game.me.c.emote = null; game.me.by = undefined; } } b.L.gone(); boats.delete(b.id); }
/** Has this one an animal along? */
const hasPet = (id: string): boolean => !!(id === me() ? game.P.pet : (game.bots as any[]).find(q => q.id === id)?.app?.pet);
const petAt = (b: Boat, id: string) => petSeat(b.k, b.who.length, b.who.slice(0, b.who.indexOf(id)).filter(hasPet).length);
const tip = new THREE.Euler(0, 0, 0, 'YXZ'), spot = new THREE.Vector3();
/** Where the animal of someone in a boat rides, moving with the boat: its own spot, 'full' if there's none left, or null if they're not in one. '' is you. */
export function petAboard(id: string): { x: number; y: number; z: number; rot: THREE.Euler; key: string } | 'full' | null {
  let b: Boat | undefined; const who = id || me(); if (!id) b = mine || undefined; else for (const q of boats.values()) if (q.who.includes(id)) { b = q; break; } if (!b) return null;
  const s = petAt(b, who); if (!s) return 'full'; const g = b.L.g; tip.set(g.rotation.x, b.r, g.rotation.z); spot.set(s[0], s[2], s[1]).multiplyScalar(b.s).applyEuler(tip);
  return { x: b.x + spot.x, y: height(b) + spot.y, z: b.z + spot.z, rot: tip, key: b.id + s.join() };
}
/** How far you keep from the middle of an animal aboard, in the boat's own measure. */
const PET_ROOM = .5;
/** On your feet, you walk round the animals aboard and not through them. */
function roundPets(b: Boat): void {
  for (const id of b.who) { const s = hasPet(id) && petAt(b, id); if (!s) continue; const u = feet.u - s[1], v = feet.v - s[0], d = Math.hypot(u, v); if (d < PET_ROOM) { const k = d > .01 ? PET_ROOM / d : 0; feet.u = s[1] + (k ? u * k : -PET_ROOM); feet.v = s[0] + v * k; } }
}
/** How near you are to the nearest animal aboard. */
const petGap = (b: Boat): number => Math.min(9, ...b.who.map(id => { const s = hasPet(id) && petAt(b, id); return s ? Math.hypot(feet.u - s[1], feet.v - s[0]) : 9; }));
/** Someone else in a boat: where they sit, and sitting there. */
export function crewIn(b: Boat, c: any, dt: number): void { const q = seatAt(b, 0); if (!c.emote || c.emote.k !== 'sit') c.emote = { k: 'sit', t: 0, seat: q.y }; c.g.position.set(q.x, height(b), q.z); c.g.rotation.y = b.r; animChar(c, dt, false, 0); }
/** You, sitting in a boat. True while you are. */
export function rideMe(dt: number): boolean {
  const b = mine, m = game.me; if (!b || !m) return false; if (ME.ko > 0) { getOut(); return false; }
  let push = Math.hypot((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0)); if (sticks.L) push += Math.hypot(sticks.L.dx, sticks.L.dy) / 50;
  const yaw = m.yaw, posing = catchStay(push);
  if (b.who[0] === me()) { if (!fishing() && !posing && !feet.free) steer(b, dt); else carryOn(b, dt); }
  const q = seatAt(b, Math.max(0, b.who.indexOf(me()))); m.pos.set(q.x, height(b), q.z); m.yaw = b.r; m.wx = b.ax || b.sx; m.wz = b.az || b.sz; m.c.swim = false;
  if (afoot(m.c, b)) { onFeet(b, dt, yaw); return true; } feet.on = false;
  if (!m.c.emote || m.c.emote.k !== 'sit') m.c.emote = { k: 'sit', t: 0, seat: q.y }; m.c.g.position.copy(m.pos); m.c.g.rotation.y = m.yaw; m.c.g.scale.set(1, 1, 1); animChar(m.c, dt, false, 0); return true;
}
/** Standing up in the boat: you jumped up, or you have a pole in your hands, and it's lying still (or you've a line in the water). */
const afoot = (c: any, b: Boat): boolean => !b.race && !b.lift && !b.ax && !b.az && (feet.free || !!poleOf(c.heldK) && (Math.abs(b.v) < .5 || fishing() || showing()));
/** Where you stand aboard, from the boat's middle, in its own measure, and which way you face. */
const feet = { on: false, u: 0, v: 0, yaw: 0, /** up to walk about, until you sit down again */ free: false, hop: 0, told: 0 };
/** Which way the back of your boat is from you, or null on land. */
export const sternWay = (): number | null => mine ? mine.r + Math.PI : null;
/** You, on your feet in the boat. With your line out, or after a jump, you can walk about in it, and you face your float when you stand still. */
function onFeet(b: Boat, dt: number, yaw: number): void {
  const m = game.me!, q = b.k.seats[Math.max(0, b.who.indexOf(me()))] || b.k.seats[0]; if (!feet.on) { feet.on = true; feet.u = q[1]; feet.v = q[0]; feet.yaw = b.r; m.c.emote = null; }
  const c = Math.cos(b.r), n = Math.sin(b.r), out = myFloat(); let go = 0; feet.hop = Math.max(0, feet.hop - dt);
  if (feet.free && (feet.told -= dt) <= 0) { feet.told = 4; NET.fx(15, 1); } // for whoever came along since
  if (out || feet.free && !showing()) {
    const p = pushing(); go = p.go; let want = out ? Math.atan2(out.x - m.pos.x, out.z - m.pos.z) : feet.yaw;
    if (go > .15) {
      const X = p.x, Z = p.z, s = 1.9 * go * dt / b.s, was = [feet.u, feet.v], had = petGap(b); want = Math.atan2(X, Z);
      feet.u += (X * n + Z * c) * s; feet.v += (X * c - Z * n) * s;
      roundPets(b); const L = b.k.len * .72; feet.u = clamp(feet.u, -L, L); const W = b.k.wide * .62 * Math.sqrt(Math.max(.1, 1 - (Math.max(0, feet.u) / b.k.len) ** 2)); feet.v = clamp(feet.v, -W, W); // inside its sides, which close in towards the bow
      const gap = petGap(b); if (gap < PET_ROOM - .02 && gap < had) [feet.u, feet.v] = was as [number, number]; // no room between an animal and the side: you stop there, you don't squeeze over it
    }
    feet.yaw += Math.atan2(Math.sin(want - feet.yaw), Math.cos(want - feet.yaw)) * Math.min(1, dt * 10);
  } else if (!showing()) { const k = Math.min(1, dt * 5); feet.u += (q[1] - feet.u) * k; feet.v += (q[0] - feet.v) * k; feet.yaw += Math.atan2(Math.sin(b.r - feet.yaw), Math.cos(b.r - feet.yaw)) * k; }
  else feet.yaw = yaw; // turning to the camera with a catch, and back (entities/catch.ts)
  m.pos.set(b.x + (feet.v * c + feet.u * n) * b.s, height(b) + FLOOR * b.s + Math.sin(Math.PI * feet.hop / .32) * .3, b.z + (-feet.v * n + feet.u * c) * b.s); m.yaw = feet.yaw; m.c.swim = false; m.c.g.position.copy(m.pos); m.c.g.rotation.y = m.yaw; m.c.g.scale.set(1, 1, 1); animChar(m.c, dt, go > .15, go * .5);
}
/** The top of a boat's floor, above the water. */
const FLOOR = .13;
/** A friend sitting in a boat. If they're steering, the boat goes where they are. */
export function rideBot(o: any, dt: number): boolean {
  if (o.inside || o.pos.x > 900) return false; let b: Boat | undefined; for (const q of boats.values()) if (q.who.includes(o.id)) { b = q; break; } if (!b) return false; const i = b.who.indexOf(o.id);
  const up = !b.race && (o.free || !!poleOf(o.c.heldK)), busy = up && (o.free || lineIs(o.id) || !!o.c.show); if (busy) o.aboard = performance.now();
  if (busy) { if (i === 0) carryOn(b, dt); } // on their feet, somewhere aboard: the boat glides to rest here as it does for them
  else if (i === 0 && performance.now() - (o.aboard || -1e9) > 700) { const s = b.k.seats[0], r = o.c.g.rotation.y, c = Math.cos(r), n = Math.sin(r), x = o.pos.x - (s[0] * c + s[1] * n) * b.s, z = o.pos.z - (-s[0] * n + s[1] * c) * b.s; b.r = r; slides(b, o.vx || 0, o.vz || 0); if (Math.hypot(x - b.x, z - b.z) < 12 || Math.abs(waterY(x, z) - waterY(b.x, b.z)) < .5) { b.x = x; b.z = z; } }
  if (up && (busy || Math.abs(b.v) < .5)) {
    const c = Math.cos(b.r), n = Math.sin(b.r), dx = o.pos.x - b.x, dz = o.pos.z - b.z, q = seatAt(b, i); let x = q.x, z = q.z, w = 0;
    if (busy) { const u = clamp(dx * n + dz * c, -b.k.len * b.s * .75, b.k.len * b.s * .75), v = clamp(dx * c - dz * n, -b.k.wide * b.s * .65, b.k.wide * b.s * .65); x = b.x + v * c + u * n; z = b.z - v * n + u * c; w = Math.hypot(o.vx, o.vz); }
    if (o.c.emote?.k === 'sit') o.c.emote = null; o.pos.set(x, height(b) + FLOOR * b.s, z); o.c.swim = false; o.c.g.position.copy(o.pos); animChar(o.c, dt, w > .2, .4); return true;
  }
  const q = seatAt(b, i); o.pos.set(q.x, height(b), q.z); o.c.g.rotation.y = b.r; o.c.swim = false; if (!o.c.emote || o.c.emote.k !== 'sit') o.c.emote = { k: 'sit', t: 0, seat: q.y }; o.c.g.position.copy(o.pos); animChar(o.c, dt, false, 0); return true;
}
const height = (b: Boat): number => rest(b, b.x, b.z) + b.lift + (depth(b.x, b.z) > AFLOAT ? Math.sin(game.T * 1.7 + b.hx) * .035 : 0);
export function boatsTick(dt: number): void {
  if (game.mode === 'custom' && !AREA.on && boats.size) return; // changing your looks doesn't cast you adrift
  if (AREA.on ? !AREA.doc || game.mode !== 'play' : !game.island || game.mode !== 'play') { if (boats.size) { for (const b of boats.values()) { b.L.x = b.hx; b.L.z = b.hz; b.L.g.position.x = b.hx; b.L.g.position.z = b.hz; b.L.g.rotation.set(0, b.hr, 0); b.L.seat(); } boats.clear(); } mine = null; from = null; return; }
  if ((scan -= dt) <= 0 || from === null) { scan = .5; gather(); }
  for (const b of boats.values()) {
    if (!b.who.length && b.left && performance.now() - b.left > HOME_AFTER) { b.left = 0; b.x = b.hx; b.z = b.hz; b.r = b.hr; b.v = b.lift = b.ax = b.az = 0; b.stuck = false; }
    if (b.lift && b.who[0] !== me()) { if (fly(b, rest(b, b.x, b.z), dt) && depth(b.x, b.z) >= AFLOAT) splash(b.x, b.z, 16); } // a friend's, in the air
    const dry = !b.lift && depth(b.x, b.z) < AFLOAT; let dip = b.lift ? clamp(-b.up * .07, -.42, .42) : 0, roll = 0; // nose up as it leaves the water, down as it falls; on land it lies along the slope, a little over on its side
    if (dry) { const n = Math.sin(b.r), c = Math.cos(b.r), l = b.k.len * b.s * .8; dip = clamp(Math.atan2(landY(b.x - n * l, b.z - c * l) - landY(b.x + n * l, b.z + c * l), 2 * l), -.4, .4); roll = b.k.wide * .14; }
    const ease = Math.min(1, dt * (b.lift ? 9 : 6)); b.dip += (dip - b.dip) * ease; b.roll += (roll - b.roll) * ease; const rock = dry ? 0 : 1;
    const g = b.L.g; b.L.x = b.x; b.L.z = b.z; g.position.set(b.x, height(b), b.z); g.rotation.order = 'YXZ'; g.rotation.set(b.dip - (b.lift || dry ? 0 : Math.min(.09, Math.max(0, b.v) * .009)) + Math.sin(game.T * 1.3 + b.hz) * .012 * rock, b.r, Math.sin(game.T * 1.1 + b.hx) * .025 * rock + b.lean * .1 + b.roll);
    if (!b.lift && waterY(b.x, b.z) > landY(b.x, b.z) + .1) wakeAt(b, b.x, waterY(b.x, b.z) + .03, b.z, boatWake(b.k.wide * b.s));
    if (!b.lift && !dry && Math.abs(b.v) > 1.2 && (b.wake -= dt) <= 0) { b.wake = .13; const c = Math.cos(b.r), n = Math.sin(b.r), l = -b.k.len * b.s; for (const e of [-1, 1]) splash(b.x + n * l + c * e * b.k.wide * .5, b.z + c * l - n * e * b.k.wide * .5, b.v > 6 ? 2 : 1); if (Math.random() < .3) sfx('step_water', Math.min(.6, b.v / 14), .9); }
    const spin = g.getObjectByName('spin'); if (spin) spin.rotation.z = game.T * b.v * 6; for (const e of [-1, 1]) { const o = g.getObjectByName(e < 0 ? 'oarL' : 'oarR'); if (o) { const w = Math.min(1, Math.abs(b.v) / 2), t = game.T * 5; o.rotation.set(0, Math.sin(t) * .5 * w * -e, e * (.22 + Math.cos(t) * .16 * w)); } }
  }
}
if (location.search.includes('debug')) (window as any).thBoats = boats;
