// New villagers come home with you (hamilton 2027-01-02): whoever said yes rides the ship back, standing on its deck as you sail in,
// then walks down the gangplank and along the dock onto the island, where their own day begins (town/villagers.ts). Nothing of it is sent
// or kept: if you skip the trip or leave before it's over, they live on the island all the same.
import type * as THREE from 'three';
import { game } from '../core/state';
import { animChar } from '../entities/character';
import { baseY } from '../entities/player';
import { turnTo } from '../entities/thomas';
import { sayOver } from '../ui/chat';
import { MOOR } from '../world/moor';
import { deckSpot, moored } from '../world/ship';
import { dockW } from '../world/terrain';

interface Body { id: string; c: any; pos: THREE.Vector3; yaw: number; by?: number; name: string; app: any }
interface Ride { w: Body; /** where on the ship, and how many wait in front */ n: number; t: number; /** the next corner of the way off, or -1 while still aboard */ i: number; then: () => void; /** which way ship.ts has them look */ tyaw: number; c: any; pos: THREE.Vector3 }
/** Where they stand on the deck, in the ship's own measure: clear of the crew, Sam and the masts. */
const SPOTS: [number, number][] = [[1.1, 1.05], [1.2, -1.05], [3.1, .75], [3.1, -.75], [-1.3, .95], [-2.2, .85]];
const HELLO = ['So this is home!', 'What a lovely island!', 'Land, at last!', 'I can\'t wait to look around!'], PACE = 2.3;
const rides = new Map<string, Ride>();
const tidy = (): void => { MOOR.riders = [...rides.values()]; };
export const landing = (id: string): boolean => rides.has(id);
/** They're gone, or needed elsewhere: the rest of the walk is off. */
export function landed(id: string): void { const r = rides.get(id); if (!r) return; rides.delete(id); tidy(); r.then(); }
/** Puts them on the deck. then: once they've set foot on the island. False when there's no room or no ship, and they're simply there. */
export function comeAshore(w: Body, then: () => void): boolean {
  const used = new Set([...rides.values()].map(r => r.n)), n = SPOTS.findIndex((_, i) => !used.has(i)); if (n < 0 || !game.dock || !MOOR.decks.length) return false;
  const s = deckSpot(...SPOTS[n]); w.pos.set(s.x, 0, s.z); w.yaw = s.r; w.by = undefined; rides.set(w.id, { w, n, t: 0, i: -1, then, tyaw: s.r, c: w.c, pos: w.pos }); tidy(); return true;
}
/** To the gangplank, down it, along the dock and off its end. */
function corner(r: Ride): { x: number; z: number } | null {
  const side = r.n % 2 ? .5 : -.5; return r.i === 0 ? deckSpot(0, 1.2) : r.i === 1 ? deckSpot(0, 5.1) : r.i === 2 ? dockW(11, side) : r.i === 3 ? dockW(-1.2, side) : null;
}
/** Each frame, in place of their day. True while it lasts. still: they're talking to you. */
export function ashoreTick(w: Body, dt: number, still: boolean): boolean {
  const r = rides.get(w.id); if (!r) return false; let moving = false; const up = moored() && game.mode === 'play'; r.t += dt;
  if (!game.dock || r.t > 90) { landed(w.id); return false; }
  if (r.i < 0) { if (!up) r.t = 0; else if (r.t > .9 + 1.3 * [...rides.values()].filter(q => q.i < 0 && q.n < r.n).length) r.i = 0; } // one after another
  else if (r.i < 2 && !moored()) { const p = dockW(12, 0); w.pos.x = p.x; w.pos.z = p.z; w.by = undefined; r.i = 2; } // the ship left without them
  const to = corner(r), me = game.me;
  if (still && me) w.yaw = turnTo(w.yaw, Math.atan2(me.pos.x - w.pos.x, me.pos.z - w.pos.z), dt * 7);
  else if (to) {
    const dx = to.x - w.pos.x, dz = to.z - w.pos.z, d = Math.hypot(dx, dz), st = Math.min(d, PACE * dt); moving = true;
    if (d > 1e-4) { w.pos.x += dx / d * st; w.pos.z += dz / d * st; w.yaw = turnTo(w.yaw, Math.atan2(dx, dz), dt * 8); }
    if (d - st < .1 && ++r.i > 3) { landed(w.id); sayOver(w, HELLO[Math.floor(Math.random() * HELLO.length)], 100); return false; }
  }
  w.c.swim = false; w.pos.y = baseY(w, dt); w.c.g.visible = true; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; animChar(w.c, dt, moving, .6); return true;
}
