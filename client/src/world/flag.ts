// The island's flag wherever it flies: the ship's mast and mainsail, the town hall, and flags put up around the island.
// All of them share one picture, so painting a new flag changes every one at once.
import * as THREE from 'three';
import { game } from '../core/state';
import { FW, FH, INKS, STARTS, isFlag } from '../core/flag';
import { fGrain } from '../render/furniture';
import { mesh } from '../render/materials';
import { AREA } from '../area/state';
import { store } from '../save/store';
import { MOOR } from './moor';

/** What's painted: '' until somebody does. Away on an adventure it stays the flag of the island you sailed from. */
let now = '';
export const flagNow = (): string => now || STARTS[0].f;
let art: THREE.CanvasTexture | null = null, mat: THREE.MeshToonMaterial | null = null, geo: THREE.PlaneGeometry | null = null, back: THREE.Mesh | null = null, one: THREE.Material | null = null, two: THREE.Material | null = null, waved = -1;

/** Draws a flag to fill a canvas. */
export function drawFlag(cv: HTMLCanvasElement, f: ArrayLike<string>): void {
  const x = cv.getContext('2d')!, w = cv.width / FW, h = cv.height / FH;
  for (let i = 0; i < FW * FH; i++) { const a = Math.round(i % FW * w), b = Math.round(Math.floor(i / FW) * h); x.fillStyle = INKS[parseInt(f[i], 16)] || INKS[0]; x.fillRect(a, b, Math.ceil(w) + 1, Math.ceil(h) + 1); }
}
function redraw(): void { const cv = art!.image as HTMLCanvasElement; drawFlag(cv, flagNow()); fGrain(cv.getContext('2d')!, cv.width, cv.height, .8); art!.needsUpdate = true; }
/** The cloth itself, for anything that flies it. */
export function flagMat(): THREE.MeshToonMaterial {
  if (!mat) { const cv = document.createElement('canvas'); cv.width = 360; cv.height = 240; art = new THREE.CanvasTexture(cv); art.anisotropy = 4; mat = new THREE.MeshToonMaterial({ map: art, side: THREE.DoubleSide }); redraw(); }
  return mat;
}
const side = (s: THREE.Side): THREE.Material => { const m = flagMat().clone(); m.side = s; return m; };
/** The far side of a cloth, sharing its shape, with the picture turned round. */
function rear(g: THREE.BufferGeometry): THREE.Mesh {
  const b = new THREE.BufferGeometry(), uv = g.attributes.uv.clone(); for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  b.setAttribute('uv', uv); b.setAttribute('position', g.attributes.position); b.setAttribute('normal', g.attributes.normal); b.setIndex(g.index); if (!g.boundingSphere) g.computeBoundingSphere(); b.boundingSphere = g.boundingSphere;
  return bare(mesh(b, two ||= side(THREE.BackSide), false));
}
/** No felt, no inked outline, and no shadows on it (thin cloth shades itself in stripes). */
const bare = (m: THREE.Mesh): THREE.Mesh => { m.userData.noFelt = m.userData.ol = true; m.receiveShadow = false; return m; };
const front = (): THREE.Material => one ||= side(THREE.FrontSide);
/** A waving flag, w by h, hung by its left edge from 0,0. It reads the right way round from both sides, so a letter painted on it always does too. */
export function flagCloth(w: number, h: number): THREE.Mesh {
  if (!geo) { geo = new THREE.PlaneGeometry(1, 1, 14, 3); geo.translate(.5, -.5, 0); geo.computeBoundingSphere(); }
  const m = bare(mesh(geo, front())), b = back ? bare(mesh(back.geometry, back.material, false)) : (back = rear(geo)); m.scale.set(w, h, 1); m.add(b); return m;
}
/** The ship flies the skull it came with until there's a painted flag. Both hang there from the start and one is hidden: camera.ts swaps
 *  the materials of things in its way and puts them back later, so they can't be swapped here as well. */
export function dressShip(): void {
  const own: THREE.Mesh[] = []; MOOR.rig?.traverse(o => { if (o.userData.ownFlag) own.push(o as THREE.Mesh); });
  for (const m of own) {
    const u = m.userData; if (!u.painted) { const p: THREE.Mesh = u.painted = bare(mesh(m.geometry, front())); p.position.copy(m.position); p.quaternion.copy(m.quaternion); p.add(rear(m.geometry)); m.parent!.add(p); }
    m.visible = !now; u.painted.visible = !!now;
  }
}
/** The island's flag, as the server has it. */
export function setFlag(f: unknown): void {
  if (AREA.on) return; const v = isFlag(f) ? f : ''; if (game.island && !game.island.title) store.set('th_flag', v);
  if (v === now) return; now = v; if (art) redraw(); dressShip();
}
export function flagTick(): void {
  if (!geo || game.T - waved < .03 && game.T >= waved) return; waved = game.T; const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setZ(i, Math.sin(u * 6.5 - game.T * 3.4) * .13 * u); } p.needsUpdate = true; geo.computeVertexNormals();
}
/** The page was opened in an area, so no island has said what its flag is: the last one you had. */
export function flagKept(): void { if (now || !AREA.on) return; const v = store.get<string>('th_flag', ''); if (isFlag(v)) { now = v; if (art) redraw(); dressShip(); } }
