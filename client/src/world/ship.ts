// The pirate ship at a dock, and Sailor Sam aboard it. It ties up across the end of the dock, wherever the dock is. When an
// island's dock moves, the ship sails round to it. Leaving on an adventure you see it sail off with everyone aboard, and
// arriving you come in on it (hamilton 2026-12-24). voyage.ts decides who goes where.
import * as THREE from 'three';
import { game } from '../core/state';
import { mulberry } from '../core/util';
import { cam, scene } from '../render/scene';
import { AREA } from '../area/state';
import { BERTH as REACH, LANE } from '../area/landing';
import type { AreaObj } from '../area/doc';
import { NET } from '../net/room';
import { startPlay } from '../flow/flow';
import { view } from '../camera/view';
import { cut, filmTick, filming, roll } from './film';
import { DECK, railed } from '../area/pirateprops';
import { catalogue, slim } from '../area/props';
import { buildChar, animChar } from '../entities/character';
import { slimChar } from '../entities/slim';
import { SKIN, fixApp, wearOutfit } from '../entities/appearance';
import { puff, splash } from '../entities/critters';
import { WAKES, wakeAt } from '../render/wakes';
import { DOCK_L, dockUV, dockW, groundY, onDock } from './terrain';
import { wNow } from '../entities/thomas';
import { work } from '../town/errands';
import { timeOut, turned, wayOut } from './slip';
import { toSpawn } from './grid';
import { MOOR, onDeck, shipY } from './moor';
import { dressShip } from './flag';

/** How much bigger than the world maker's ship it is, and how deep it sits. */
const SIZE = 1.3, RIDE = -1;
/** Out at sea it keeps this far from the island's middle; off on an adventure it goes this far (AWAY: from the dock). */
const RING = 64, GONE = 100, AWAY = 80, AWAY_S = 5;
/** Where Sam stands, in the ship's own measure. */
const SAM_AT = { x: -.95, z: -.55 };
/** Where the crew stands as it sails in. */
const CREW_AT = [[0, .7], [2, .8], [.4, -.85], [2.1, -.75]];
/** Seconds you watch it sail off. */
const OFF_S = 5.5;
export interface Pose { x: number; z: number; r: number }

/** The ship's place at a dock: across its end, the gangplank facing land. */
export function berth(d: { x: number; z: number; c: number; s: number }): Pose { return { x: d.x + REACH * d.c, z: d.z - REACH * d.s, r: Math.atan2(-d.c, d.s) }; }
/** The way round: straight out, along a ring clear of the island, and in again. */
export function course(a: Pose, b: Pose): { x: number; z: number }[] {
  const a0 = Math.atan2(a.z, a.x), turn = Math.atan2(Math.sin(Math.atan2(b.z, b.x) - a0), Math.cos(Math.atan2(b.z, b.x) - a0)), n = Math.max(1, Math.ceil(Math.abs(turn) / .2)), out = [{ x: a.x, z: a.z }];
  for (let i = 0; i <= n; i++) { const t = a0 + turn * i / n; out.push({ x: Math.cos(t) * RING, z: Math.sin(t) * RING }); }
  out.push({ x: b.x, z: b.z }); return out;
}

let ship: THREE.Group | null = null, plank: THREE.Object3D, tickSails: (t: number) => void = () => {};
export let sam: { c: any; pos: THREE.Vector3; name: string } | null = null;
/** Off the ship, on the dock or on his way: how far he's come along his way (stroll), his own size, what he bumps people with, and when somebody last wanted him aboard. */
const out = { on: false, far: 0, side: 0, yaw: 0, size: 1, col: null as any, called: -1e9 };
/** Where it is just now, and the place it's tied up at (or on its way to, or from). */
let at: Pose = { x: 0, z: 0, r: 0 }, tied: Pose = at, key = '?', cols: any[] = [];
/** The leg being sailed: how far along it is, and what happens at the end. */
let leg: { pts: { x: number; z: number }[]; len: number; went: number; to: Pose; /** straight out from a dock or in to it (slip.ts): which, and for how long so far */ slip?: 'out' | 'in'; t?: number; then: () => void } | null = null, wait = 0, spin = 0, swell = .35;

function build(): THREE.Group {
  const p = catalogue().pirateship, q = p.make!(p.c!, mulberry(7), { i: 'ship', k: 'pirateship', x: 0, z: 0 } as AreaObj), [r0, r1] = q.userData.rig as [number, number];
  const parts = [...q.children], g = new THREE.Group(), rig = new THREE.Group(), pl = new THREE.Group(); rig.add(...parts.slice(r0, r1)); pl.add(parts[parts.length - 1]);
  plank = slim(pl); MOOR.rig = slim(rig); dressShip(); g.add(slim(q), MOOR.rig, plank); g.scale.setScalar(SIZE); tickSails = t => p.tick?.(g, t);
  const c = slimChar(buildChar({ ...fixApp(wearOutfit({ race: 'human', eyes: 0, mouth: 1, hair: 'crop', hairC: '#f7f1e3', skin: SKIN[2] }, 'pirate')), sword: true, kat: 'cutlass' }, 'Sailor Sam'));
  out.size = c.g.scale.x; c.g.scale.multiplyScalar(1 / SIZE); c.g.position.set(SAM_AT.x, DECK, SAM_AT.z); g.add(c.g); sam = { c, pos: new THREE.Vector3(), name: 'Sailor Sam' };
  g.userData.shines = true; scene.add(g); return g;
}
/* ---------- Sam's day (hamilton 2027-01-02) ----------
   With nobody about he walks up and down the dock, and sometimes stops to fish. As soon as someone comes along the dock, or is aboard, he runs
   back to his place. He can only be talked to there. */
const AWAY_S0 = 5, STROLL = 1.5, RUN = 7.5;
/** His way: from his place over the deck, down the gangplank and along the dock towards the beach. */
function way(): { x: number; z: number }[] { return [spot(SAM_AT.x, SAM_AT.z), spot(0, .5), spot(0, 1.9), dockW(DOCK_L - 3.4, 0), dockW(2.5, 0)]; }
const long = (w: { x: number; z: number }[]): number => w.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - w[i].x, p.z - w[i].z), 0);
function along(w: { x: number; z: number }[], far: number): { x: number; z: number; yaw: number } {
  let i = 1; for (; i < w.length - 1; i++) { const d = Math.hypot(w[i].x - w[i - 1].x, w[i].z - w[i - 1].z); if (far <= d) break; far -= d; }
  const a = w[i - 1], b = w[i], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = Math.min(1, far / d); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
/** What he'd be doing now, by the shared clock: how far along the last stretch of dock he's headed (0 its sea end, 1 the beach), or fishing. */
export function samPlan(sec: number): { to: number; fish: boolean } {
  const n = Math.floor(sec / 75), t = sec - n * 75; if (t < 15) return { to: 1, fish: false }; if (t < 30) return { to: 0, fish: false }; if ((Math.imul(n, 2654435761) >>> 0) % 5 < 3) return { to: .2, fish: t > 33 }; return { to: t < 52 ? 1 : 0, fish: false };
}
/** Does anybody want him at his post? */
function wanted(): boolean {
  for (const o of [game.me, ...game.bots] as any[]) { if (!o?.pos || o.pos.x > 900 || o.inside) continue; if (shipY(o.pos.x, o.pos.z) !== null) return true; const d = dockUV(o.pos.x, o.pos.z); if (d && d.u > 1 && d.u < DOCK_L + 9 && Math.abs(d.v) < (d.u < DOCK_L - 4 ? 1.7 : 9)) return true; } return false;
}
function home(): void { if (!out.on || !sam || !ship) return; out.on = false; out.far = out.side = 0; const g = sam.c.g; g.scale.setScalar(out.size / SIZE); g.position.set(SAM_AT.x, DECK, SAM_AT.z); g.rotation.y = out.yaw - at.r; ship.add(g); }
/** Sam on his feet off his post. True while he is, and then he's been drawn. */
function stroll(dt: number): boolean {
  const s = sam!; if (AREA.on || !game.dock || !moored() || leg || game.mode !== 'play') { home(); return false; }
  const t = performance.now() / 1000; if (wanted()) out.called = t; const back = t - out.called < AWAY_S0; if (back && !out.on) return false;
  if (!out.on) { out.on = true; out.far = out.side = 0; out.yaw = s.c.g.rotation.y + at.r; scene.add(s.c.g); s.c.g.scale.setScalar(out.size); }
  const w = way(), all = long(w), dock = Math.hypot(w[4].x - w[3].x, w[4].z - w[3].z), plan = samPlan(wNow() / 1000), goal = back ? 0 : all - dock * (1 - plan.to), gap = goal - out.far;
  const fish = !back && plan.fish && Math.abs(gap) < .05, side = fish ? 1 : 0; out.side += Math.max(-dt * 2, Math.min(dt * 2, side - out.side)); const go = Math.sign(gap) * Math.min(Math.abs(gap), (back ? RUN : STROLL) * dt); out.far += go; const moving = Math.abs(gap) > .02;
  if (back && out.far < .02) { s.pos.set(w[0].x, RIDE + DECK * SIZE, w[0].z); home(); return false; }
  const p = along(w, out.far); s.pos.set(p.x + game.dock.s * out.side, 0, p.z + game.dock.c * out.side); s.pos.y = groundY(s.pos.x, s.pos.z); const near = samNear();
  if (fish && out.side > .95) { const q = { id: 'sam', c: s.c, pos: s.pos, yaw: out.yaw, name: s.name }; work(q, 'fish', game.dock.rot, dt, near); out.yaw = q.yaw; } else if (moving) out.yaw = swing(out.yaw, p.yaw + (gap < 0 ? Math.PI : 0), dt * 9);
  s.c.g.position.copy(s.pos); s.c.g.rotation.y = out.yaw; animChar(s.c, dt, moving, back ? 1.2 : .5); return true;
}
const samNear = (): number => sam && game.me ? Math.hypot(sam.pos.x - game.me.pos.x, sam.pos.z - game.me.pos.z) : 99;
/** From the ship's own measure to the island's. */
const spot = (x: number, z: number, p = tied): { x: number; z: number } => { const c = Math.cos(p.r), s = Math.sin(p.r); return { x: p.x + (x * c + z * s) * SIZE, z: p.z + (-x * s + z * c) * SIZE }; };
/** A place on the ship where it's tied up, and the way it points. */
export const deckSpot = (x: number, z: number): Pose => ({ ...spot(x, z), r: tied.r });
/** When you last sailed in at home (performance.now()), and whether that was just now: whoever you invited is aboard. */
let homeT = -1e9;
export const homeBySea = (): boolean => performance.now() - homeT < 45e3;

/** And back. */
const local = (x: number, z: number): [number, number] => { const c = Math.cos(tied.r), s = Math.sin(tied.r), dx = (x - tied.x) / SIZE, dz = (z - tied.z) / SIZE; return [dx * c - dz * s, dx * s + dz * c]; };

MOOR.inside = (x, z) => { const o = spot(...railed(...local(x, z))); return [o.x, o.z]; };

/** Casts off. Anyone still on it or its gangplank is set down on the dock. */
function castOff(): void {
  const me = game.me, on = !!me && !AREA.on && shipY(me.pos.x, me.pos.z) !== null && !onDock(me.pos.x, me.pos.z);
  MOOR.decks = []; MOOR.away = false; for (const c of cols) { const i = game.colliders.indexOf(c); if (i >= 0) game.colliders.splice(i, 1); } cols = []; if (plank) plank.visible = false;
  if (on) ashore();
}
function ashore(): void {
  const me = game.me; if (me) { if (game.dock) { const p = dockW(DOCK_L - 1.5, 0); me.pos.x = p.x; me.pos.z = p.z; me.by = undefined; } else toSpawn(); }
}
/** Tied up: the gangplank goes down, and it can be walked on. */
function moor(): void {
  castOff(); at = { ...tied }; plank.visible = true; const p = catalogue().pirateship;
  MOOR.decks = [p.deck!].flat().map(d => { const o = spot(d.x || 0, d.z || 0), t = tied.r + (d.r || 0); return { x: o.x, z: o.z, c: Math.cos(t), s: Math.sin(t), hu: d.hu * SIZE, hv: d.hv * SIZE, y0: RIDE + d.y0 * SIZE, y1: RIDE + d.y1 * SIZE }; });
  cols = [...p.cols!, [SAM_AT.x, SAM_AT.z, .3]].map(([x, z, r]) => ({ ...spot(x, z), r: r * SIZE, cat: true })); out.col = cols[cols.length - 1]; game.colliders.push(...cols); // cat: Thomas plans his walks without looking at the ship
}
function sail(to: Pose, then: () => void, pts = course(at, to)): void { let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); castOff(); wait = 0; spin = 0; tied = to; leg = { pts, len, went: 0, to, then }; }
const off = (p: Pose, d: number): Pose => { const l = Math.hypot(p.x, p.z) || 1; return { x: p.x / l * d, z: p.z / l * d, r: p.r }; };

/** Ties the ship up at the dock as it is now. live: the dock was moved while you're here, so you see it sail over. */
export function placeShip(live = false, fresh = false): void {
  const d = game.dock, k = d ? [d.x, d.z, d.rot].join() : ''; if (AREA.on || (k === key && !fresh)) return; key = k;
  ship = ship || build(); if (fresh) { cols = []; MOOR.decks = []; } // a rebuilt island starts with nothing solid on it
  const to = d ? berth(d) : null;
  if (live) { if (to) sail(to, moor); else { const o = off(at, RING); sail(o, () => {}, [at, o]); } return; } // no dock: it waits offshore
  leg = null; wait = 0; castOff(); tied = at = to || off(game.DOCK0 ? berth({ ...game.DOCK0, c: 1, s: 0 }) : { x: 1, z: 0, r: 0 }, RING); if (to) moor();
}
/** Off on an adventure: it sails out of sight with its crew, and is back a little later for anyone who stayed. */
export function shipLeaves(): void {
  if (!ship || AREA.on) return; const me = game.me, o = off(at, GONE), gone = () => { castOff(); wait = AWAY_S; };
  if (!moored()) { sail(o, gone, [at, o]); return; }
  if (me && !filming() && shipY(me.pos.x, me.pos.z) !== null && !onDock(me.pos.x, me.pos.z)) ashore();
  wait = 0; slipOut(AWAY, gone);
}
/** Which way is out to sea from where it's tied up: on along the dock. */
function seaward(): [number, number] { return [-Math.sin(tied.r), -Math.cos(tied.r)]; }
/** Away from the dock, from a standstill. It counts as tied up there until it's gone: see MOOR. */
function slipOut(len: number, then: () => void): void { const [ox, oz] = seaward(); plank.visible = false; MOOR.away = true; leg = { pts: [], len, went: 0, to: { x: tied.x + ox * len, z: tied.z + oz * len, r: tied.r }, slip: 'out', t: 0, then }; }
/** In to the dock from that far out. */
function slipIn(len: number, then: () => void): void { leg = { pts: [], len, went: 0, to: tied, slip: 'in', t: 0, then }; slipOn(0); }
function slipOn(dt: number): void {
  const L = leg!, inn = L.slip === 'in', [ox, oz] = seaward(), T = timeOut(L.len); L.t! += dt; const u = Math.min(L.len, wayOut(inn ? T - L.t! : L.t!)); L.went = inn ? L.len - u : u;
  at.x = tied.x + ox * u; at.z = tied.z + oz * u; at.r = swing(tied.r, inn ? Math.atan2(oz, -ox) : Math.atan2(-oz, ox), turned(u));
  if (u > 2 && u < 70 && Math.random() < dt * 5) splash(at.x, at.z, 3);
  if (L.t! >= T) { leg = null; if (inn) at = { ...tied }; L.then(); if (inn && moored() && !AREA.on && game.dock) { const p = dockW(DOCK_L, 0); puff(p.x, p.z, '#fff4dc', 10); } }
}
/** Puts you at your own spot on its deck. */
function aboard(): void {
  const me = game.me!, s = CREW_AT[(NET.slot | 0) % CREW_AT.length], p = spot(s[0], s[1]); me.pos.set(p.x, RIDE + DECK * SIZE, p.z); me.by = undefined; me.yaw = tied.r; me.wx = me.wz = 0; me.c.swim = false;
}
/** You're aboard as it leaves: a short film of it sailing off, and then `go`. */
export function sailOff(go: () => void): void {
  homeT = -1e9;
  const from = { ...tied }, me = game.me; if (!ship || !me || !moored()) { if (!AREA.on) shipLeaves(); go(); return; }
  const [ox, oz] = seaward(), p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), home = !AREA.on; let first = true;
  roll((c, t) => { // one shot: it lifts away from where you were looking, and hangs back as the ship makes for the open sea
    if (first) { first = false; p0.copy(c.position); q0.copy(c.quaternion); }
    const u = Math.max(0, (at.x - from.x) * ox + (at.z - from.z) * oz), k = smooth(t / 2.2); view.shade = at;
    c.position.set(from.x + ox * (u * .5 - 1) - oz * 14, 6 + u * .06, from.z + oz * (u * .5 - 1) + ox * 14); c.lookAt(at.x, 2.4, at.z);
    q1.copy(c.quaternion); c.position.lerpVectors(p0, c.position, k); c.quaternion.slerpQuaternions(q0, q1, k);
  }, OFF_S, go);
  if (home) { shipLeaves(); return; }
  if (!onDeck(me.pos.x, me.pos.z)) aboard(); // going home from anywhere in the area: you're on it as it leaves
  slipOut(LANE, () => {});
}
/** The trip fell through: everything's back where it was. */
export function backAshore(): void { if (AREA.on) { AREA.bySea = false; sailIn(() => {}); } else { key = '?'; placeShip(); } toSpawn(); startPlay(); }

/** Ties the ship up at an area's dock (at home placeShip has done that). If you came by sea, you sail in on it first (true), and `play` comes after. */
export function sailIn(play: () => void): boolean {
  const l = AREA.on ? AREA.land : game.dock, me = game.me, sea = AREA.bySea; AREA.bySea = false;
  if (AREA.on) {
    key = '?'; for (const c of cols) { const i = game.colliders.indexOf(c); if (i >= 0) game.colliders.splice(i, 1); } leg = null; wait = 0; cols = []; MOOR.decks = []; MOOR.away = false; if (!l || !me) return false;
    ship = ship || build(); tied = berth(l); moor();
  }
  if (!sea || !l || !me || !moored()) return false; if (!AREA.on) homeT = performance.now();
  aboard(); view.yaw = view.inYaw = Math.atan2(-l.c, -l.s); // you and the camera end up looking ashore
  const [ox, oz] = seaward(); swell = 1; MOOR.away = true; plank.visible = false; slipIn(LANE, cut);
  roll((c, t) => { // from behind, over the open sea, with the land ahead
    view.shade = at; const k = smooth(t / 7.5), back = 15 - k * 3, side = 9 - k * 3; c.position.set(at.x + ox * back - oz * side, 8.5 - k * 1.5, at.z + oz * back + ox * side); c.lookAt(at.x - ox * 9, 2.5, at.z - oz * 9);
  }, 14, () => { // tied up: the camera glides on to you, or cuts there if you skipped the rest
    const near = Math.hypot(at.x - tied.x, at.z - tied.z) < 3; if (near) view.glide = { p: cam.position.clone(), q: cam.quaternion.clone(), t: 0 }; else view.camSnap = true;
    leg = null; at = { ...tied }; MOOR.away = false; plank.visible = true; const e = { x: tied.x - l.c * 3.6, z: tied.z + l.s * 3.6 }; puff(e.x, e.z, '#fff4dc', 10); play(); });
  return true;
}
export const moored = (): boolean => MOOR.decks.length > 0 && !MOOR.away;
/** How far you are from Sam, if he can be reached: he's at his post. */
export const samDist = (): number => !out.on && moored() ? samNear() : 99;

/** While it sails, whoever stands on it goes along: they're drawn on its deck, looking ahead. */
function carry(dt: number): void {
  const me = game.me, L = leg; if (!L || !MOOR.away) return; const c = Math.cos(at.r), s = Math.sin(at.r), k = smooth(L.slip === 'in' ? (L.len - L.went - 3) / 12 : L.went / 8);
  for (const o of [me, ...game.bots, ...MOOR.riders] as any[]) {
    if (!o || o.inside || shipY(o.pos.x, o.pos.z) === null || o === me && !filming()) continue; const [x, z] = local(o.pos.x, o.pos.z), g = o.c.g;
    if (o === me) { o.c.swim = false; animChar(o.c, dt, false, 0); }
    g.position.set(at.x + (x * c + z * s) * SIZE, o.pos.y + ship!.position.y - RIDE, at.z + (-x * s + z * c) * SIZE); g.rotation.y = swing(at.r + ((o === me ? o.yaw : o.tyaw) || 0) - tied.r, at.r + Math.PI / 2, k);
  }
}

const smooth = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const swing = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
function sailOn(dt: number): void {
  const L = leg!; if (L.slip) { slipOn(dt); return; }
  const left = L.len - L.went; L.went = Math.min(L.len, L.went + Math.min(13, .3 + Math.sqrt(8 * L.went), .15 + Math.sqrt(10 * left)) * dt); // gathers way and slows down evenly
  let go = L.went, i = 1; while (i < L.pts.length - 1) { const s = Math.hypot(L.pts[i].x - L.pts[i - 1].x, L.pts[i].z - L.pts[i - 1].z); if (go <= s) break; go -= s; i++; }
  const a = L.pts[i - 1], b = L.pts[i], s = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = Math.min(1, go / s); at.x = a.x + (b.x - a.x) * k; at.z = a.z + (b.z - a.z) * k;
  const near = left < 18; { const aim = near ? L.to.r : Math.atan2(a.z - b.z, b.x - a.x), d = Math.atan2(Math.sin(aim - at.r), Math.cos(aim - at.r)), want = Math.max(-1.3, Math.min(1.3, d * 2.4)); spin += (want - spin) * Math.min(1, dt * 7); at.r += spin * dt; } // the bow points along its own +x
  if (Math.random() < dt * 5) splash(at.x, at.z, 3);
  if (left < .02 && Math.abs(Math.atan2(Math.sin(at.r - L.to.r), Math.cos(at.r - L.to.r))) < .02) { at = { ...L.to }; leg = null; L.then(); if (moored() && !AREA.on && game.dock) { const p = dockW(DOCK_L, 0); puff(p.x, p.z, '#fff4dc', 10); } }
}
export function shipTick(dt: number): void {
  dt = filmTick() || dt;
  if (!ship) return; const show = !!game.island && game.mode !== 'maker' && (!AREA.on || !!AREA.land); ship.visible = show; if (!show) { home(); MOOR.x = 1e6; return; }
  if (leg) sailOn(dt); else if (wait > 0 && (wait -= dt) <= 0 && !AREA.on && game.dock) { tied = berth(game.dock); slipIn(AWAY, moor); }
  if (leg) wakeAt(ship, at.x, -.42, at.z, WAKES.ship);
  MOOR.x = at.x; MOOR.z = at.z; const sea = swell += ((leg ? 1 : .35) - swell) * Math.min(1, dt * .8); ship.position.set(at.x, RIDE + Math.sin(game.T * 1.1) * .05 * sea, at.z); ship.rotation.set(Math.sin(game.T * .8) * .02 * sea, at.r, Math.sin(game.T * .6 + 1) * .012 * sea, 'YXZ');
  tickSails(game.T); carry(dt); if (!sam) return; const off = stroll(dt); if (out.col) { const c = off ? sam.pos : spot(SAM_AT.x, SAM_AT.z); out.col.x = c.x; out.col.z = c.z; } if (off) return;
  const p = spot(SAM_AT.x, SAM_AT.z, at); sam.pos.set(p.x, RIDE + DECK * SIZE, p.z); const near = samDist() < 5;
  sam.c.g.rotation.y = swing(sam.c.g.rotation.y, near ? Math.atan2(game.me!.pos.x - p.x, game.me!.pos.z - p.z) - at.r : 0, dt * 5); animChar(sam.c, dt, false, 0);
}
