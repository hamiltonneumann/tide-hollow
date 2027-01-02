// The boat stand on the island's main dock (hamilton 2027-01-02): a counter with a little boat on it, where you buy boats. Before, you asked
// Sailor Sam in the middle of picking where to sail. It's part of the dock, so it moves and goes with it. The window is ui/boatyard.ts.
import * as THREE from 'three';
import { game } from '../core/state';
import { mesh, tm } from '../render/materials';
import { AREA } from '../area/state';
import { cam } from '../render/scene';
import { gH, gW } from '../core/screen';
import { V } from '../entities/critters';
import { inTalk } from '../camera/talkcam';
import type { AreaTarget } from '../area/play';
import { boatsForSale, openBoatyard } from '../ui/boatyard';
import { objMesh } from './objects';
import { DOCK_L, dockW } from './terrain';

/** Where on the dock: along it from the beach, and to the side. Clear of where you arrive, and of where boats tie up. */
const AT = { u: DOCK_L * .33, v: -1.08 }, REACH = 1.7;
const WOOD = '#9a6338', RED = '#e8705b', CREAM = '#fff1d0';
function standMesh(): THREE.Group {
  const g = new THREE.Group(), put = (geo: THREE.BufferGeometry, c: string, x: number, y: number, z: number) => { const m = mesh(geo, tm(c)); m.position.set(x, y, z); g.add(m); return m; };
  put(new THREE.BoxGeometry(1.5, .62, .5), WOOD, 0, .31, 0); put(new THREE.BoxGeometry(1.66, .08, .64), CREAM, 0, .66, 0);
  for (const x of [-.72, .72]) put(new THREE.CylinderGeometry(.045, .045, 1.75, 8), WOOD, x, .88, .2);
  for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(.3, .06, .8), i % 2 ? CREAM : RED, -.75 + i * .3, 1.72, 0).rotation.x = .16; // a striped awning
  const ring = put(new THREE.TorusGeometry(.17, .055, 8, 20), RED, 0, .32, -.28); ring.userData.noFelt = true; // a lifebuoy on the front
  const boat = objMesh({ id: 'stand', k: 'sailboat', c: '#4d9bff' }, false); boat.scale.setScalar(.2); boat.rotation.y = Math.PI / 2; boat.position.set(0, .78, 0); g.add(boat);
  return g;
}
let cols: { x: number; z: number; r: number }[] = [];
/** Puts it on the dock that was just built (buildDock in world/grid.ts). */
export function boatStand(): void {
  game.colliders = game.colliders.filter((c: any) => !cols.includes(c)); cols = []; if (!game.dock || !game.dockG) return;
  const g = standMesh(); g.position.set(AT.u, .41, AT.v); g.rotation.y = Math.PI; /* its front to the middle of the dock */ game.dockG.add(g);
  cols = [-.5, 0, .5].map(d => ({ ...dockW(AT.u + d, AT.v), r: .3 })); game.colliders.push(...cols as any[]);
}
/** How far you are from it, if there's one here that sells to you: whoever lives here can buy. */
function standDist(): number {
  const me = game.me; if (!me || me.sit || AREA.on || game.indoor || game.hp || game.placing || game.P.eq === 'camera' || !game.dock || !boatsForSale()) return 99;
  const p = dockW(AT.u, AT.v); return Math.hypot(p.x - me.pos.x, p.z - me.pos.z);
}
/** The action button beside it. */
export const standTarget = (): AreaTarget | null => standDist() < REACH ? { area: true, nohit: true, label: 'buy a boat', act: openBoatyard } : null;
let tag: HTMLElement | null = null;
/** Three dots over it when you come near, like over Sailor Sam. */
export function standDots(): void {
  const on = game.mode === 'play' && !game.paused && !game.mapOpen && !inTalk() && standDist() < 4.5; if (!on && !tag) return;
  if (!tag) { tag = document.createElement('div'); tag.className = 'atag dots hide'; tag.textContent = '…'; document.getElementById('samTag')!.after(tag); }
  if (on) { const p = dockW(AT.u, AT.v); V.set(p.x, 2.65, p.z).project(cam); } tag.classList.toggle('hide', !on || V.z > 1 || V.y > .8); if (!on) return;
  tag.style.left = (V.x * .5 + .5) * gW() + 'px'; tag.style.top = (-V.y * .5 + .5) * gH() + 'px';
}
