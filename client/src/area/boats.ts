// Boats players can drive (hamilton 2026-12-21). They're ordinary placed objects until someone gets in. The first one in
// steers and everyone after rides along. Whoever steers decides where the boat is: the others place it from that player's
// own movement messages, so a moving boat costs nothing extra on the network. The room server only keeps who sits where
// and where each boat was left. A boat left alone for a while goes back to where it was placed.
// On your own island they're built from the construction permit and moored in the water (hamilton 2026-12-29), and work the same.
// With a pole in your hands and the boat lying still you stand up in it, and while your line is out the stick walks you about aboard.
import { game } from '../core/state';
import { keys } from '../core/keys';
import { sticks } from '../core/input';
import { view } from '../camera/view';
import { clamp } from '../core/util';
import { bridgeY, groundY, inOcean, isSwim, landY, onDock, waterY } from '../world/terrain';
import { shipY } from '../world/moor';
import { solidsNear } from '../world/nearby';
import { animChar } from '../entities/character';
import { ME } from '../entities/combat';
import { poleOf } from '../core/fish';
import { fishAct, fishing, lineIs, myFloat, stopFishing } from '../entities/fishing';
import { catchStay, showing } from '../entities/catch';
import { equip } from '../ui/inventory';
import { splash, toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { NET } from '../net/room';
import { AREA, areaEdge, NO_WATER, type Live } from './state';
import { live } from './build';
import { AFLOAT, BOATS, pushesOff, type BoatKind } from './boatkinds';
import type { AreaObj } from './doc';
import { propMesh } from './props';
import { islandG } from '../world/island';
import { RACING } from '../core/races';
import { boatWake, wakeAt } from '../render/wakes';

export interface Boat { id: string; k: BoatKind; s: number; L: Live; hx: number; hz: number; hr: number; x: number; z: number; r: number; v: number; who: string[]; left: number; wake: number; lean: number; /** in a race: only here for this player, and gone when it's over */ race?: boolean }
export const boats = new Map<string, Boat>();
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
    boats.set(id, { id, k, s, L, hx: x, hz: z, hr: r, x, z, r, v: 0, who: [], left: 0, wake: 0, lean: 0 });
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
  if (who.includes(id)) { if (mine !== b) sitIn(b); } else if (mine === b) mine = null;
}
/** The connection is gone, and everyone else with it: whoever is left in a boat steers it. */
export function boatsAlone(): void { for (const b of boats.values()) { b.who = b === mine ? [me()] : []; if (!b.who.length && !b.left) b.left = performance.now(); } }
/** Back online while sitting in a boat: this is where it is now. */
export function boatBack(): void { const b = mine; if (b && !b.race) NET.send({ t: 'boat', op: 'in', i: b.id, x: b.x, z: b.z, r: b.r }); }
function sitIn(b: Boat): void { mine = b; asked = 0; feet.on = feet.free = false; const m = game.me!; stopFishing(); if (game.P.eq && !poleOf(game.P.eq)) equip(null); m.wx = m.wz = 0; m.jy = 0; m.vy = 0; m.c.act = null; sfx('step_wood', 1); splash(b.x, b.z, 8); }
/** The kind of boat you're in. */
export const boatKind = (): string | undefined => mine ? Object.keys(BOATS).find(k => BOATS[k] === mine!.k) : undefined;
/** The nearest boat with room, and how far its side is from you. */
export function boatNear(): { b: Boat; d: number } | null {
  const m = game.me; if (!m || mine) return null; let best: { b: Boat; d: number } | null = null;
  for (const b of boats.values()) { if (b.race || b.who.length >= b.k.seats.length) continue; const dx = m.pos.x - b.x, dz = m.pos.z - b.z, c = Math.cos(b.r), n = Math.sin(b.r), u = Math.max(0, Math.abs(dx * n + dz * c) - b.k.len * b.s), v = Math.max(0, Math.abs(dx * c - dz * n) - b.k.wide * b.s), d = Math.hypot(u, v); if (!best || d < best.d) best = { b, d }; }
  return best;
}
export function getIn(b: Boat): void {
  if (mine || b.race || performance.now() - asked < 800) return; asked = performance.now();
  if (online()) NET.send({ t: 'boat', op: 'in', i: b.id }); else { b.who = [me()]; b.left = 0; sitIn(b); }
}
/** Climbs out onto the nearest dry spot, or into the water beside the boat. way: which side to look first, or the boat's right. */
export function getOut(way?: number): void {
  const b = mine, m = game.me; if (!b || !m) return;
  let at: [number, number] | null = null; const to = way ?? b.r + Math.PI / 2;
  for (let r = b.k.wide * b.s + .5; r < b.k.len * b.s + 3 && !at; r += .4) for (let i = 0; i < 20; i++) { const a = to + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .314, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r; if (canStand(x, z) && !isSwim(x, z) && Math.abs(groundY(x, z) - waterY(b.x, b.z)) < 1.9 && !solidsNear(x, z).some(c => Math.hypot(c.x - x, c.z - z) < c.r + .42)) { at = [x, z]; break; } }
  if (!at) { const f = Math.abs(Math.cos(to - b.r)), r = (b.k.wide + (b.k.len - b.k.wide) * f) * b.s + .7; at = [b.x + Math.sin(to) * r, b.z + Math.cos(to) * r]; splash(at[0], at[1], 10); }
  stand(false); stopFishing(); mine = null; m.c.emote = null; m.by = undefined; m.pos.x = at[0]; m.pos.z = at[1]; b.v = 0; b.who = b.who.filter(q => q !== me()); b.left = b.who.length ? 0 : performance.now();
  if (online() && !b.race) NET.send({ t: 'boat', op: 'out', i: b.id, x: Math.round(b.x * 100) / 100, z: Math.round(b.z * 100) / 100, r: Math.round(b.r * 100) / 100 });
}
/** Inside the part of the world you can be in without a boat. */
const canStand = (x: number, z: number): boolean => AREA.on ? Math.max(Math.abs(x), Math.abs(z)) < areaEdge() : inOcean(x, z);
/** Jump aboard (hamilton 2026-12-29): you get up and can walk about, and jump again to sit back down. On your feet and running at the side, you leap over it. */
export function boatJump(): void {
  const b = mine, m = game.me; if (!b || !m || b.race || showing()) return; const p = pushing();
  if (feet.free && p.go > .3 && !fishing()) { const c = Math.cos(b.r), n = Math.sin(b.r), u = feet.u / b.k.len, v = feet.v / b.k.wide, du = p.x * n + p.z * c, dv = p.x * c - p.z * n; if (u * du > .3 || v * dv > .25) { getOut(Math.atan2(p.x, p.z)); return; } }
  if (fishing()) return; if (!feet.free && Math.abs(b.v) > 3 && b.who[0] === me()) b.v = 3; // it slows down first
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
/** The action button aboard: fish if you're holding a pole, otherwise get out. */
export function rideAct(): void { if (mine?.race) return; if (poleOf(game.P.eq)) { if (fishing() || (mine && Math.abs(mine.v) < .8)) fishAct(); return; } getOut(); }
/** What that button does right now, or '' for nothing. */
export const rideLabel = (): string => !mine || mine.race || showing() ? '' : !poleOf(game.P.eq) ? 'get out' : fishing() ? 'reel in' : Math.abs(mine.v) < .8 ? 'cast' : '';

/** Deep enough, and nothing in the way, all round the boat? */
function floats(b: Boat, x: number, z: number, r: number): boolean {
  const w = waterY(b.x, b.z), c = Math.cos(r), n = Math.sin(r);
  for (const [u, v] of [[1, 0], [.6, .8], [.6, -.8], [0, 1], [0, -1], [-1, .6], [-1, -.6]]) {
    const a = v * b.k.wide * b.s, l = u * b.k.len * b.s, px = x + a * c + l * n, pz = z - a * n + l * c; if (!inOcean(px, pz)) return false;
    if (!AREA.on && (onDock(px, pz) || bridgeY(px, pz) != null || shipY(px, pz) != null)) return false; // docks, bridges and the pirate ship
    const y = waterY(px, pz); if (y === NO_WATER || Math.abs(y - w) > .4 || y - landY(px, pz) < .3) return false;
    if (solidsNear(px, pz).some(q => !q.cat && Math.hypot(q.x - px, q.z - pz) < q.r + .1)) return false;
  }
  for (const o of boats.values()) if (o !== b && !(o.race && b.race) && Math.hypot(o.x - x, o.z - z) < (o.k.wide * o.s + b.k.wide * b.s) * 1.25) return false;
  return true;
}
let told = -1e9;
function steer(b: Boat, dt: number): void {
  let mx = 0, mz = 0; if (keys.KeyW || keys.ArrowUp) mz -= 1; if (keys.KeyS || keys.ArrowDown) mz += 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1; if (sticks.L) { mx += sticks.L.dx / 50; mz += sticks.L.dy / 50; }
  if (b.race && RACING.hold) mx = mz = 0;
  const len = Math.min(1, Math.hypot(mx, mz)); let go = 0, lean = 0;
  if (depth(b.x, b.z) < AFLOAT) { b.v = b.lean = 0; if (len > .15 && performance.now() - told > 6000) { told = performance.now(); toast('This boat is on land. It only goes on water.'); } return; }
  if (len > .15) {
    // towards wherever you push, seen from the camera; the boat has to come round to it
    const h = Math.PI - view.yaw, f = -mz, X = f * Math.sin(h) - mx * Math.cos(h), Z = f * Math.cos(h) + mx * Math.sin(h), want = Math.atan2(X, Z), off = Math.atan2(Math.sin(want - b.r), Math.cos(want - b.r)), t = clamp(off, -1, 1) * b.k.turn * dt * (.45 + .55 * Math.min(1, Math.abs(b.v) / b.k.speed * 2));
    if (b.race || floats(b, b.x, b.z, b.r + t) || !floats(b, b.x, b.z, b.r)) b.r += t; lean = -clamp(off, -1, 1) * Math.min(1, b.v / b.k.speed); go = b.k.speed * (b.race ? RACING.k : 1) * len * Math.max(Math.abs(off) > 2.2 ? -.35 : .25, Math.cos(off));
  }
  b.v += (go - b.v) * (1 - Math.exp(-dt * (go > b.v ? b.k.pull * (b.race ? 1.6 : 1) : 1.1))); b.lean += (lean - b.lean) * Math.min(1, dt * 4);
  const x = b.x + Math.sin(b.r) * b.v * dt, z = b.z + Math.cos(b.r) * b.v * dt;
  // a boat in the shallows, or left touching something, can still be pushed towards deeper water
  if (floats(b, x, z, b.r) || (!floats(b, b.x, b.z, b.r) && deeper(b, x, z))) { b.x = x; b.z = z; } else if (b.race && slide(b, dt)) b.v *= Math.exp(-dt * 1.5); else if (!inOcean(x + Math.sin(b.r) * (b.k.len * b.s + .5), z + Math.cos(b.r) * (b.k.len * b.s + .5))) { b.v *= Math.exp(-dt * 6); if (performance.now() - told > 6000) { told = performance.now(); toast('The sea gets too rough past here'); } } else { if (Math.abs(b.v) > 2) { sfx('step_wood', 1, .7); splash(b.x + Math.sin(b.r) * b.k.len, b.z + Math.cos(b.r) * b.k.len, 6); } b.v *= -.25; }
}
/** In a race, a boat that brushes the bank slips along it instead of stopping dead. */
function slide(b: Boat, dt: number): boolean {
  for (const a of [.5, -.5, 1, -1, 1.5, -1.5]) { const v = Math.max(1.5, Math.abs(b.v)) * .75 * dt, x = b.x + Math.sin(b.r + a) * v, z = b.z + Math.cos(b.r + a) * v; if (floats(b, x, z, b.r)) { b.x = x; b.z = z; return true; } }
  return false;
}
/** How deep the water is at a spot: below zero on dry land. */
const depth = (x: number, z: number): number => waterY(x, z) - landY(x, z);
const deeper = (b: Boat, x: number, z: number): boolean => { return inOcean(x, z) && pushesOff(depth(b.x, b.z), depth(x, z)); };
/** A boat for a race. It's put straight in the water, and only this player sees it. */
export function raceBoat(kind: string, c: string, x: number, z: number, r: number): Boat {
  const g = propMesh({ i: 'race', k: kind, x, z, c } as AreaObj)!, id = 'race' + ++made; islandG.add(g);
  const L: Live = { id, sig: '', kind: 'obj', k: kind, g, x, z, r: 4, seat: () => {}, gone: () => { islandG.remove(g); } };
  g.scale.setScalar(.8); const b: Boat = { id, k: BOATS[kind], s: .8, L, hx: x, hz: z, hr: r, x, z, r, v: 0, who: ['race'], left: 0, wake: 0, lean: 0, race: true }; boats.set(id, b); return b;
}
let made = 0;
/** Puts you at the helm of it. */
export function takeHelm(b: Boat): void { b.who = [me()]; sitIn(b); }
/** The race is over: the boat goes, and you're back on your feet. */
export function sinkBoat(b: Boat): void { if (mine === b) { mine = null; if (game.me) { game.me.c.emote = null; game.me.by = undefined; } } b.L.gone(); boats.delete(b.id); }
/** Someone else in a boat: where they sit, and sitting there. */
export function crewIn(b: Boat, c: any, dt: number): void { const q = seatAt(b, 0); if (!c.emote || c.emote.k !== 'sit') c.emote = { k: 'sit', t: 0, seat: q.y }; c.g.position.set(q.x, height(b), q.z); c.g.rotation.y = b.r; animChar(c, dt, false, 0); }
/** You, sitting in a boat. True while you are. */
export function rideMe(dt: number): boolean {
  const b = mine, m = game.me; if (!b || !m) return false; if (ME.ko > 0) { getOut(); return false; }
  let push = Math.hypot((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0)); if (sticks.L) push += Math.hypot(sticks.L.dx, sticks.L.dy) / 50;
  const yaw = m.yaw, posing = catchStay(push);
  if (b.who[0] === me()) { if (!fishing() && !posing && !feet.free) steer(b, dt); else b.v *= Math.exp(-dt * 3); }
  const q = seatAt(b, Math.max(0, b.who.indexOf(me()))); m.pos.set(q.x, height(b), q.z); m.yaw = b.r; m.wx = Math.sin(b.r) * b.v; m.wz = Math.cos(b.r) * b.v; m.c.swim = false;
  if (afoot(m.c, b)) { onFeet(b, dt, yaw); return true; } feet.on = false;
  if (!m.c.emote || m.c.emote.k !== 'sit') m.c.emote = { k: 'sit', t: 0, seat: q.y }; m.c.g.position.copy(m.pos); m.c.g.rotation.y = m.yaw; m.c.g.scale.set(1, 1, 1); animChar(m.c, dt, false, 0); return true;
}
/** Standing up in the boat: you jumped up, or you have a pole in your hands, and it's lying still (or you've a line in the water). */
const afoot = (c: any, b: Boat): boolean => !b.race && (feet.free || !!poleOf(c.heldK) && (Math.abs(b.v) < .5 || fishing() || showing()));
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
      const X = p.x, Z = p.z, s = 1.9 * go * dt / b.s; want = Math.atan2(X, Z);
      feet.u += (X * n + Z * c) * s; feet.v += (X * c - Z * n) * s;
      const L = b.k.len * .72; feet.u = clamp(feet.u, -L, L); const W = b.k.wide * .62 * Math.sqrt(Math.max(.1, 1 - (Math.max(0, feet.u) / b.k.len) ** 2)); feet.v = clamp(feet.v, -W, W); // inside its sides, which close in towards the bow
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
  if (busy) b.v = 0; // on their feet, somewhere aboard: the boat stays where it is
  else if (i === 0 && performance.now() - (o.aboard || -1e9) > 700) { const s = b.k.seats[0], r = o.c.g.rotation.y, c = Math.cos(r), n = Math.sin(r), x = o.pos.x - (s[0] * c + s[1] * n) * b.s, z = o.pos.z - (-s[0] * n + s[1] * c) * b.s; b.r = r; b.v = Math.hypot(o.vx, o.vz); if (Math.hypot(x - b.x, z - b.z) < 12 || Math.abs(waterY(x, z) - waterY(b.x, b.z)) < .5) { b.x = x; b.z = z; } }
  if (up && (busy || Math.abs(b.v) < .5)) {
    const c = Math.cos(b.r), n = Math.sin(b.r), dx = o.pos.x - b.x, dz = o.pos.z - b.z, q = seatAt(b, i); let x = q.x, z = q.z, w = 0;
    if (busy) { const u = clamp(dx * n + dz * c, -b.k.len * b.s * .75, b.k.len * b.s * .75), v = clamp(dx * c - dz * n, -b.k.wide * b.s * .65, b.k.wide * b.s * .65); x = b.x + v * c + u * n; z = b.z - v * n + u * c; w = Math.hypot(o.vx, o.vz); }
    if (o.c.emote?.k === 'sit') o.c.emote = null; o.pos.set(x, height(b) + FLOOR * b.s, z); o.c.swim = false; o.c.g.position.copy(o.pos); animChar(o.c, dt, w > .2, .4); return true;
  }
  const q = seatAt(b, i); o.pos.set(q.x, height(b), q.z); o.c.g.rotation.y = b.r; o.c.swim = false; if (!o.c.emote || o.c.emote.k !== 'sit') o.c.emote = { k: 'sit', t: 0, seat: q.y }; o.c.g.position.copy(o.pos); animChar(o.c, dt, false, 0); return true;
}
const height = (b: Boat): number => Math.max(waterY(b.x, b.z), landY(b.x, b.z) + .25) + Math.sin(game.T * 1.7 + b.hx) * .035;
export function boatsTick(dt: number): void {
  if (game.mode === 'custom' && !AREA.on && boats.size) return; // changing your looks doesn't cast you adrift
  if (AREA.on ? !AREA.doc || game.mode !== 'play' : !game.island || game.mode !== 'play') { if (boats.size) { for (const b of boats.values()) { b.L.x = b.hx; b.L.z = b.hz; b.L.g.position.x = b.hx; b.L.g.position.z = b.hz; b.L.g.rotation.set(0, b.hr, 0); b.L.seat(); } boats.clear(); } mine = null; from = null; return; }
  if ((scan -= dt) <= 0 || from === null) { scan = .5; gather(); }
  for (const b of boats.values()) {
    if (!b.who.length && b.left && performance.now() - b.left > HOME_AFTER) { b.left = 0; b.x = b.hx; b.z = b.hz; b.r = b.hr; b.v = 0; }
    const g = b.L.g; b.L.x = b.x; b.L.z = b.z; g.position.set(b.x, height(b), b.z); g.rotation.order = 'YXZ'; g.rotation.set(-Math.min(.09, Math.max(0, b.v) * .009) + Math.sin(game.T * 1.3 + b.hz) * .012, b.r, Math.sin(game.T * 1.1 + b.hx) * .025 + b.lean * .1);
    if (waterY(b.x, b.z) > landY(b.x, b.z) + .1) wakeAt(b, b.x, waterY(b.x, b.z) + .03, b.z, boatWake(b.k.wide * b.s));
    if (Math.abs(b.v) > 1.2 && (b.wake -= dt) <= 0) { b.wake = .13; const c = Math.cos(b.r), n = Math.sin(b.r), l = -b.k.len * b.s; for (const e of [-1, 1]) splash(b.x + n * l + c * e * b.k.wide * .5, b.z + c * l - n * e * b.k.wide * .5, b.v > 6 ? 2 : 1); if (Math.random() < .3) sfx('step_water', Math.min(.6, b.v / 14), .9); }
    const spin = g.getObjectByName('spin'); if (spin) spin.rotation.z = game.T * b.v * 6; for (const e of [-1, 1]) { const o = g.getObjectByName(e < 0 ? 'oarL' : 'oarR'); if (o) { const w = Math.min(1, Math.abs(b.v) / 2), t = game.T * 5; o.rotation.set(0, Math.sin(t) * .5 * w * -e, e * (.22 + Math.cos(t) * .16 * w)); } }
  }
}
if (location.search.includes('debug')) (window as any).thBoats = boats;
