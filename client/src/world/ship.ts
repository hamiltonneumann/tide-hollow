// The pirate ship at an island's dock, and Sailor Sam aboard it. It ties up across the end of the dock, wherever the dock
// is. When the dock moves, the ship sails round the island to it. voyage.ts decides who goes where.
import * as THREE from 'three';
import { game } from '../core/state';
import { mulberry } from '../core/util';
import { scene } from '../render/scene';
import { AREA } from '../area/state';
import type { AreaObj } from '../area/doc';
import { DECK, railed } from '../area/pirateprops';
import { catalogue, slim } from '../area/props';
import { buildChar, animChar } from '../entities/character';
import { slimChar } from '../entities/slim';
import { SKIN, fixApp, wearOutfit } from '../entities/appearance';
import { puff, splash } from '../entities/critters';
import { DOCK_L, dockW, onDock } from './terrain';
import { toSpawn } from './grid';
import { MOOR, shipY } from './moor';

/** How much bigger than the world maker's ship it is, how deep it sits, and how far past the dock's end its middle lies. */
const SIZE = 1.3, RIDE = -1, REACH = DOCK_L + 3.6;
/** Out at sea it keeps this far from the island's middle; off on an adventure it goes this far. */
const RING = 64, GONE = 100, AWAY_S = 5;
/** Where Sam stands, in the ship's own measure. */
const SAM_AT = { x: -.95, z: -.55 };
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
let at: Pose = { x: 0, z: 0, r: 0 }, key = '?', cols: any[] = [];
/** The leg being sailed: how far along it is, and what happens at the end. */
let leg: { pts: { x: number; z: number }[]; len: number; went: number; to: Pose; then: () => void } | null = null, wait = 0;

function build(): THREE.Group {
  const p = catalogue().pirateship, q = p.make!(p.c!, mulberry(7), { i: 'ship', k: 'pirateship', x: 0, z: 0 } as AreaObj), [r0, r1] = q.userData.rig as [number, number];
  const parts = [...q.children], g = new THREE.Group(), rig = new THREE.Group(), pl = new THREE.Group(); rig.add(...parts.slice(r0, r1)); pl.add(parts[parts.length - 1]);
  plank = slim(pl); MOOR.rig = slim(rig); g.add(slim(q), MOOR.rig, plank); g.scale.setScalar(SIZE); tickSails = t => p.tick?.(g, t);
  const c = slimChar(buildChar({ ...fixApp(wearOutfit({ race: 'human', eyes: 0, mouth: 1, hair: 'crop', hairC: '#f7f1e3', skin: SKIN[2] }, 'pirate')), sword: true, kat: 'cutlass' }, 'Sailor Sam'));
  c.g.scale.multiplyScalar(1 / SIZE); c.g.position.set(SAM_AT.x, DECK, SAM_AT.z); g.add(c.g); sam = { c, pos: new THREE.Vector3(), name: 'Sailor Sam' };
  scene.add(g); return g;
}
/** From the ship's own measure to the island's. */
const spot = (x: number, z: number, p = at): { x: number; z: number } => { const c = Math.cos(p.r), s = Math.sin(p.r); return { x: p.x + (x * c + z * s) * SIZE, z: p.z + (-x * s + z * c) * SIZE }; };

MOOR.inside = (x, z) => { const c = Math.cos(at.r), s = Math.sin(at.r), dx = (x - at.x) / SIZE, dz = (z - at.z) / SIZE, [u, v] = railed(dx * c - dz * s, dx * s + dz * c), o = spot(u, v); return [o.x, o.z]; };

/** Casts off. Anyone still on it or its gangplank is set down on the dock. */
function castOff(): void {
  const me = game.me, on = !!me && !AREA.on && shipY(me.pos.x, me.pos.z) !== null && !onDock(me.pos.x, me.pos.z);
  MOOR.decks = []; for (const c of cols) { const i = game.colliders.indexOf(c); if (i >= 0) game.colliders.splice(i, 1); } cols = []; if (plank) plank.visible = false;
  if (on && me) { if (game.dock) { const p = dockW(DOCK_L - 1.5, 0); me.pos.x = p.x; me.pos.z = p.z; me.by = undefined; } else toSpawn(); }
}
/** Tied up: the gangplank goes down, and it can be walked on. */
function moor(): void {
  castOff(); plank.visible = true; const p = catalogue().pirateship;
  MOOR.decks = [p.deck!].flat().map(d => { const o = spot(d.x || 0, d.z || 0), t = at.r + (d.r || 0); return { x: o.x, z: o.z, c: Math.cos(t), s: Math.sin(t), hu: d.hu * SIZE, hv: d.hv * SIZE, y0: RIDE + d.y0 * SIZE, y1: RIDE + d.y1 * SIZE }; });
  cols = [...p.cols!, [SAM_AT.x, SAM_AT.z, .3]].map(([x, z, r]) => ({ ...spot(x, z), r: r * SIZE, cat: true })); game.colliders.push(...cols); // cat: Thomas plans his walks without looking at the ship
}
function sail(to: Pose, then: () => void, pts = course(at, to)): void { let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); castOff(); wait = 0; leg = { pts, len, went: 0, to, then }; }
const off = (p: Pose, d: number): Pose => { const l = Math.hypot(p.x, p.z) || 1; return { x: p.x / l * d, z: p.z / l * d, r: p.r }; };

/** Ties the ship up at the dock as it is now. live: the dock was moved while you're here, so you see it sail over. */
export function placeShip(live = false, fresh = false): void {
  const d = game.dock, k = d ? [d.x, d.z, d.rot].join() : ''; if (AREA.on || (k === key && !fresh)) return; key = k;
  ship = ship || build(); if (fresh) cols = []; // a rebuilt island starts with nothing solid on it
  const to = d ? berth(d) : null;
  if (live) { if (to) sail(to, moor); else { const o = off(at, RING); sail(o, () => {}, [at, o]); } return; } // no dock: it waits offshore
  leg = null; wait = 0; castOff(); at = to || off(game.DOCK0 ? berth({ ...game.DOCK0, c: 1, s: 0 }) : { x: 1, z: 0, r: 0 }, RING); if (to) moor();
}
/** Off on an adventure: it sails out of sight, and is back a little later for anyone who stayed. */
export function shipLeaves(): void {
  if (!ship || AREA.on) return; const o = off(at, GONE);
  sail(o, () => { wait = AWAY_S; }, [at, o]);
}
export const moored = (): boolean => MOOR.decks.length > 0;
/** How far you are from Sam, if he can be reached. */
export const samDist = (): number => sam && game.me && moored() && !AREA.on ? Math.hypot(sam.pos.x - game.me.pos.x, sam.pos.z - game.me.pos.z) : 99;

const swing = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
function sailOn(dt: number): void {
  const L = leg!, left = L.len - L.went; L.went = Math.min(L.len, L.went + Math.min(13, 2 + L.went * .8, 1 + left * .7) * dt);
  let go = L.went, i = 1; while (i < L.pts.length - 1) { const s = Math.hypot(L.pts[i].x - L.pts[i - 1].x, L.pts[i].z - L.pts[i - 1].z); if (go <= s) break; go -= s; i++; }
  const a = L.pts[i - 1], b = L.pts[i], s = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = Math.min(1, go / s); at.x = a.x + (b.x - a.x) * k; at.z = a.z + (b.z - a.z) * k;
  const near = left < 12; at.r = swing(at.r, near ? L.to.r : Math.atan2(a.z - b.z, b.x - a.x), dt * (near ? 1.6 : 1.1)); // the bow points along its own +x
  if (Math.random() < dt * 5) splash(at.x, at.z, 3);
  if (left < .02 && Math.abs(Math.atan2(Math.sin(at.r - L.to.r), Math.cos(at.r - L.to.r))) < .02) { at = { ...L.to }; leg = null; L.then(); if (moored() && game.dock) { const p = dockW(DOCK_L, 0); puff(p.x, p.z, '#fff4dc', 10); } }
}
export function shipTick(dt: number): void {
  if (!ship) return; const show = !!game.island && !AREA.on && game.mode !== 'maker'; ship.visible = show; if (!show) return;
  if (leg) sailOn(dt); else if (wait > 0 && (wait -= dt) <= 0 && game.dock) sail(berth(game.dock), moor, [at, berth(game.dock)]);
  MOOR.x = at.x; MOOR.z = at.z; const sea = leg ? 1 : .35; ship.position.set(at.x, RIDE + Math.sin(game.T * 1.1) * .05 * sea, at.z); ship.rotation.set(Math.sin(game.T * .8) * .02 * sea, at.r, Math.sin(game.T * .6 + 1) * .012 * sea, 'YXZ');
  tickSails(game.T); if (!sam) return;
  const p = spot(SAM_AT.x, SAM_AT.z); sam.pos.set(p.x, RIDE + DECK * SIZE, p.z); const near = samDist() < 5;
  sam.c.g.rotation.y = swing(sam.c.g.rotation.y, near ? Math.atan2(game.me!.pos.x - p.x, game.me!.pos.z - p.z) - at.r : 0, dt * 5); animChar(sam.c, dt, false, 0);
}
