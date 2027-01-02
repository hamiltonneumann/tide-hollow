// The boat stand on every fishing dock (hamilton 2027-01-02): a counter with a little boat on it, where you buy boats, so an island needs a
// fishing dock first. It's part of the dock (objects.ts puts it there), so it moves and goes with it. The window is ui/boatyard.ts.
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
import { objCS, objMesh } from './objects';
import { bridgeDeck } from './terrain';

/** Where on the dock: along it from its middle, and to the side. Near the beach, clear of where boats tie up and people fish. */
const AT = { u: -4.4, v: -.88 }, REACH = 1.7;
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
/** Puts it on a fishing dock that was just built (d: the dock, b: its deck), and gives back what you bump into. aside: islanders keep to the middle, so it isn't in their way. */
export function boatStand(g: THREE.Group, d: any, b: any): any[] {
  const s = standMesh(); s.position.set(AT.u, bridgeDeck(b, AT.u), AT.v); s.rotation.y = Math.PI; /* its front to the middle of the dock */ g.add(s);
  return [-.5, 0, .5].map(e => ({ ...place(d, AT.u + e), r: .3, obj: true, aside: true }));
}
const place = (d: any, u: number): { x: number; z: number } => { const { c, s } = objCS(d); return { x: d.x + u * c + AT.v * s, z: d.z - u * s + AT.v * c }; };
/** The nearest one, and how far you are from it, if it sells to you: whoever lives here can buy. */
function nearest(): { x: number; z: number; d: number } | null {
  const me = game.me; if (!me || me.sit || AREA.on || game.indoor || game.hp || game.placing || game.P.eq === 'camera' || !boatsForSale()) return null; let best: { x: number; z: number; d: number } | null = null;
  for (const o of game.objList as any[]) if (o.d.k === 'fishdock') { const p = place(o.d, AT.u), d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z); if (!best || d < best.d) best = { ...p, d }; } return best;
}
/** The action button beside it. */
export const standTarget = (): AreaTarget | null => (nearest()?.d ?? 99) < REACH ? { area: true, nohit: true, label: 'buy a boat', act: openBoatyard } : null;
let tag: HTMLElement | null = null;
/** Three dots over it when you come near, like over Sailor Sam. */
export function standDots(): void {
  const p = game.mode === 'play' && !game.paused && !game.mapOpen && !inTalk() ? nearest() : null, on = !!p && p.d < 4.5; if (!on && !tag) return;
  if (!tag) { tag = document.createElement('div'); tag.className = 'atag dots hide'; tag.textContent = '…'; document.getElementById('samTag')!.after(tag); }
  if (on) V.set(p!.x, 2.6, p!.z).project(cam); tag.classList.toggle('hide', !on || V.z > 1 || V.y > .8); if (!on) return;
  tag.style.left = (V.x * .5 + .5) * gW() + 'px'; tag.style.top = (-V.y * .5 + .5) * gH() + 'px';
}
