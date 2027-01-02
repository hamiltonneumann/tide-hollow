// Villagers who've had enough (hamilton 2027-01-02): out of hearts, they wait on the sand beside Sam's dock with their luggage for a few
// days, and can be talked out of leaving (the rules are in core/villagers.ts, the talk in town/villagers.ts). Where each one stands is
// worked out from the island alone, so everybody finds them in the same place and nothing of it is sent.
import * as THREE from 'three';
import { game } from '../core/state';
import { gH, gW } from '../core/screen';
import { $ } from '../core/util';
import type { Folk, Villager } from '../core/villagers';
import { AREA } from '../area/state';
import { inTalk } from '../camera/talkcam';
import { animChar } from '../entities/character';
import { puff, toast, V } from '../entities/critters';
import { baseY } from '../entities/player';
import { turnTo } from '../entities/thomas';
import { addOutline, mesh, tm } from '../render/materials';
import { cam, scene } from '../render/scene';
import { dockW, groundY, isSwim } from '../world/terrain';

interface Body { id: string; v: Villager; c: any; pos: THREE.Vector3; yaw: number; by?: number; name: string }
interface Pack { g: THREE.Group; col: any; tag: HTMLElement; spot: { x: number; z: number }; /** the island as it was, and where they come in the line */ key: string }
const packs = new Map<string, Pack>();

/** Two suitcases and a hat box. */
function luggage(c: string): THREE.Group {
  const g = new THREE.Group(), put = (geo: THREE.BufferGeometry, c: string, x: number, y: number, z: number) => { const m = mesh(geo, tm(c)); m.position.set(x, y, z); g.add(m); return m; }, TAN = '#c98d5a', DARK = '#7a4a2c', CREAM = '#fff1d0';
  put(new THREE.BoxGeometry(.78, .26, .5), TAN, 0, .13, 0); for (const x of [-.22, .22]) put(new THREE.BoxGeometry(.08, .28, .52), DARK, x, .14, 0); // one flat on the sand
  put(new THREE.CylinderGeometry(.2, .2, .22, 18), CREAM, -.12, .37, 0); put(new THREE.CylinderGeometry(.22, .22, .06, 18), c, -.12, .5, 0); // the hat box on it
  put(new THREE.BoxGeometry(.5, .62, .22), c, .66, .31, .06); for (const y of [.14, .48]) put(new THREE.BoxGeometry(.52, .06, .24), CREAM, .66, y, .06); // and one on its end, with a handle
  put(new THREE.TorusGeometry(.09, .025, 6, 14, Math.PI), DARK, .66, .62, .06); addOutline(g); return g;
}
/** Dry, level sand with nothing on it, for the nth of them. The first places are the nearest to the dock. */
function place(n: number): { x: number; z: number } | null {
  const own = new Set([...packs.values()].map(p => p.col));
  for (const u of [-1.6, -4.4, -7.2]) for (const v of [2.7, -2.7, 5.1, -5.1, 7.5, -7.5]) {
    const p = dockW(u, v), y = groundY(p.x, p.z); if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => isSwim(p.x + a, p.z + b) || Math.abs(groundY(p.x + a, p.z + b) - y) > .35)) continue;
    if (game.colliders.some((c: any) => !c.cat && !own.has(c) && Math.hypot(c.x - p.x, c.z - p.z) < (c.r || 0) + 1.3)) continue;
    if (!n--) return p;
  }
  return null;
}
function drop(id: string): void { const p = packs.get(id); if (!p) return; packs.delete(id); scene.remove(p.g); p.g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); p.tag.remove(); const i = game.colliders.indexOf(p.col); if (i >= 0) game.colliders.splice(i, 1); }
/** Luggage goes with whoever has left, or unpacked. null: you're somewhere else. */
export function sweepPacks(folk: Folk | null): void { for (const [id, p] of [...packs]) if (!folk?.[id]?.go) { if (folk) puff(p.spot.x, p.spot.z, '#fff4dc', 14); drop(id); } }

let told = '', wait = 0;
/** Each frame, in place of their day. False without a dock: then they walk about as ever. still: they're talking to you. */
export function packTick(w: Body, folk: Folk, dt: number, still: boolean): boolean {
  const dock = game.dock, me = game.mode === 'play' ? game.me : null; if (!dock || AREA.on) { drop(w.id); return false; }
  const all = Object.values(folk).filter(v => v.go).sort((a, b) => a.id < b.id ? -1 : 1), nth = all.findIndex(v => v.id === w.id), key = [game.island!.code, dock.x, dock.z, dock.rot, game.mapV, nth].join(); let p = packs.get(w.id);
  if (p && p.key !== key) { drop(w.id); p = undefined; }
  if (!p) {
    const s = place(nth); if (!s) return false; const d = dockW(.5, 0), yaw = Math.atan2(d.x - s.x, d.z - s.z), x = s.x - Math.sin(yaw) * .15 + Math.cos(yaw) * .95, z = s.z - Math.cos(yaw) * .15 - Math.sin(yaw) * .95;
    const g = luggage(w.c.shirt || '#4d9bff'), tag = document.createElement('div'); g.position.set(x, groundY(x, z), z); g.rotation.y = yaw; scene.add(g); tag.className = 'atag dots hide'; tag.textContent = '…'; $('#samTag').after(tag);
    const col = { x, z, r: .5, rise: .52 }; game.colliders.push(col); p = { g, col, tag, spot: s, key }; packs.set(w.id, p); w.pos.set(s.x, 0, s.z); w.yaw = yaw; w.by = undefined; w.c.emote = null;
  }
  const near = me ? Math.hypot(me.pos.x - w.pos.x, me.pos.z - w.pos.z) : 99, d = dockW(.5, 0);
  w.pos.x = p.spot.x; w.pos.z = p.spot.z; w.yaw = turnTo(w.yaw, me && (still || near < 4) ? Math.atan2(me.pos.x - w.pos.x, me.pos.z - w.pos.z) : Math.atan2(d.x - w.pos.x, d.z - w.pos.z), dt * 6);
  w.c.swim = false; w.pos.y = baseY(w, dt); (w as any).col.x = w.pos.x; (w as any).col.z = w.pos.z; w.c.g.visible = true; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; animChar(w.c, dt, false, 0);
  // three dots over them, like over Sailor Sam, and word of it once a visit
  const on = !!me && !still && near < 22 && !game.paused && !game.mapOpen && !game.indoor && !game.hp && game.P.eq !== 'camera' && !inTalk(); if (on) V.set(w.pos.x, w.pos.y + 1.95 * (w.v.s || 1), w.pos.z).project(cam);
  p.tag.classList.toggle('hide', !on || V.z > 1 || V.y > .8); if (on) { p.tag.style.left = (V.x * .5 + .5) * gW() + 'px'; p.tag.style.top = (-V.y * .5 + .5) * gH() + 'px'; }
  const news = game.island!.code + all.map(v => v.id);
  if (me && !game.island!.title && !game.paused && all[0]?.id === w.id && told !== news && (wait += dt) > 4) { wait = 0; told = news; toast(all.length > 1 ? `${all.length} villagers are packing to leave. Find them by Sam's dock` : `${w.name} is packing to leave. Find them by Sam's dock`); }
  return true;
}
