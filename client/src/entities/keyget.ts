// The moment you get a key (hamilton 2026-12-29: "much like the fish"): it flies out of the chest, the enemy or the giver's hands into
// yours, and you hold it up to the camera with its name, just like a catch (entities/catch.ts). The key is on your ring from the start;
// only the picture waits, until the fight or talk you're in is over. Keys bought in a store have the store's own "Purchased" card.
import * as THREE from 'three';
import { game } from '../core/state';
import { KEY_COLS } from '../core/locks';
import type { Char } from '../core/types';
import { mesh, tm, addOutline } from '../render/materials';
import { NET } from '../net/room';
import { ready } from '../ui/levelup';
import { inFight } from './combat';
import { toss } from './fishing';
import { toast } from './critters';
import { endCatch, pushing, seen, showing, startCatch } from './catch';
import type { KeyPrize } from './catch';

type At = { x: number; y: number; z: number };
/** Seconds you have to be standing free before it starts, how long it waits for you to stop walking, and how long until it's old news. */
const CALM = .3, PATIENT = 2, STALE = 45;
interface Due { p: KeyPrize; at: At | null; t: number; calm: number; wait: number; told: boolean }
interface Up { p: KeyPrize }
let due: Due[] = [], on: Up | null = null;
const say = (p: KeyPrize) => toast('You got a key: ' + p.n);

/** A big key standing up, its bow at the top, in its own colour. */
export function keyMesh(c: string): THREE.Group {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, x: number, y: number, col = c) => { const m = mesh(geo, tm(col)); m.position.set(x, y, 0); g.add(m); return m; };
  add(new THREE.TorusGeometry(.125, .045, 10, 24), 0, .2); add(new THREE.CylinderGeometry(.038, .038, .42, 12), 0, -.13); add(new THREE.CylinderGeometry(.062, .062, .05, 14), 0, .045);
  add(new THREE.BoxGeometry(.13, .055, .06), .07, -.3); add(new THREE.BoxGeometry(.095, .055, .06), .055, -.2); return g;
}
function fly(p: KeyPrize, c: () => Char, at: At): void { const g = keyMesh(p.c); addOutline(g); toss(p, g, c, at.x, at.y, at.z); }

/** You've been given a key. at: where it came from. */
export function keyMoment(n: string, c: string, at?: At): void { due.push({ p: { key: true, n, c }, at: at ? { ...at } : null, t: 0, calm: 0, wait: 0, told: false }); }
export function keyTick(dt: number): void {
  const m = game.me; if (!m || game.mode !== 'play') { due = []; on = null; return; }
  if (on) { if (inFight()) endCatch(false); if (showing()) return; if (!seen()) say(on.p); /* cut off before its name came up */ on = null; }
  const d = due[0]; if (!d) return; for (const q of due) q.t += dt;
  if (!ready()) { d.calm = d.wait = 0; if (!d.told && (inFight() || game.indoor)) { d.told = true; say(d.p); } if (d.t > STALE) { if (!d.told) say(d.p); due.shift(); } return; }
  d.wait += dt; d.calm = pushing() < .15 ? d.calm + dt : 0; if (d.calm < CALM && d.wait < PATIENT) return;
  due.shift(); on = { p: d.p }; const near = d.at && d.t < 4 && Math.hypot(d.at.x - m.pos.x, d.at.z - m.pos.z) < 12;
  startCatch(d.p); fly(d.p, () => game.me!.c, near ? d.at! : { x: m.pos.x + Math.sin(m.yaw) * .8, y: m.pos.y + .2, z: m.pos.z + Math.cos(m.yaw) * .8 }); // long after, it comes out of your own pocket
  NET.fx(13, KEY_FX + nearest(d.p.c));
}

/* ---------- friends see it too ---------- */
/** Fish are 10 and up in the same message, so keys start far above them; what's added is the colour. */
export const KEY_FX = 200;
/** The key colour closest to this one. */
export function nearest(c: string): number { const a = new THREE.Color(c); let b = 0, bd = 9; KEY_COLS.forEach((k, i) => { const q = new THREE.Color(k), d = Math.hypot(q.r - a.r, q.g - a.g, q.b - a.b); if (d < bd) { bd = d; b = i; } }); return b; }
export function netKey(b: any, a: number): void { const y = b.tyaw || 0; fly({ key: true, n: '', c: KEY_COLS[a - KEY_FX] || KEY_COLS[0] }, () => b.c, { x: b.pos.x + Math.sin(y), y: b.pos.y + .3, z: b.pos.z + Math.cos(y) }); }
