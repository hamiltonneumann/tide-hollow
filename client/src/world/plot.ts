// A garden bed: a low wooden frame full of soil. What grows in it is entities/farm.ts.
import * as THREE from 'three';
import { addOutline, mesh, tm } from '../render/materials';
import { feltify } from '../render/felt';

/** Metres across. */
const PLOT = { W: 1.5, D: 1.3 };
export function plotMesh(o: { c: string }, ghost: boolean): THREE.Group {
  const g = new THREE.Group(), see = (m: THREE.Material) => { if (!ghost) return m; const q = m.clone(); q.transparent = true; q.opacity = .55; q.depthWrite = false; return q; }, wood = see(tm(o.c)), post = see(tm('#' + new THREE.Color(o.c).multiplyScalar(.8).getHexString()));
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const q = mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); }, { W, D } = PLOT;
  for (const e of [-1, 1]) { box(W, .26, .09, 0, .13, e * (D / 2 - .045), wood); box(.09, .26, D - .18, e * (W / 2 - .045), .13, 0, wood); for (const f of [-1, 1]) box(.14, .32, .14, e * (W / 2 - .05), .16, f * (D / 2 - .05), post); }
  if (!ghost) { feltify(g); addOutline(g); }
  const soil = mesh(new THREE.BoxGeometry(W - .18, .2, D - .18), see(tm('#8a5f42'))); soil.position.y = .1; g.add(soil); g.userData.soil = soil; return g;
}
