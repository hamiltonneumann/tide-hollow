// What a scarecrow test dummy looks like: straw and sackcloth on a wooden cross, with a target on its chest. All of it is joined
// into one piece, shared by every dummy of the same colour. How it takes a beating is entities/dummies.ts.
import * as THREE from 'three';
import { addOutline, mesh, SPH, tm } from '../render/materials';
import { join, pieceMat, type Bit } from '../entities/slim';

const STRAW = '#f0c95a', STRAW2 = '#d9a63f', SACK = '#dcb983', WOOD = '#a8703f', INK = '#3a2342';
/** The colours that fly off it. */
export const DUMMY_COLS = [STRAW, STRAW2, SACK, '#fff4dc'];
interface Look { body: THREE.BufferGeometry; post: THREE.BufferGeometry; bits: Omit<Bit, 'at'>[] }
const made = new Map<string, Look>();

function pieces(shirt: string): THREE.Group {
  const g = new THREE.Group(), dark = '#' + new THREE.Color(shirt).multiplyScalar(.72).getHexString();
  const put = (q: THREE.BufferGeometry, c: string, x: number, y: number, z: number, o: { s?: [number, number, number]; r?: [number, number, number] } = {}) => { const m = mesh(q, tm(c)); m.position.set(x, y, z); if (o.s) m.scale.set(...o.s); if (o.r) m.rotation.set(...o.r); g.add(m); return m; };
  const cyl = (a: number, b: number, h: number, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
  // straw: a bunch of stalks fanning out of a cuff, the way dir points
  const tuft = (x: number, y: number, z: number, dir: THREE.Vector3, n: number, len: number, wide: number) => {
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, d = dir.clone().add(new THREE.Vector3(Math.cos(a), Math.sin(a * 2) * .4, Math.sin(a)).multiplyScalar(wide)).normalize(), l = len * (i % 2 ? 1 : .8), m = put(cyl(.012, .032, l, 5), i % 2 ? STRAW : STRAW2, x + d.x * l / 2, y + d.y * l / 2, z + d.z * l / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); }
  };
  put(cyl(.055, .06, .62), WOOD, 0, .36, 0); put(cyl(.05, .05, 1.5), WOOD, 0, 1.13, -.02, { r: [0, 0, Math.PI / 2] }); // the cross
  put(cyl(.25, .31, .58, 18), shirt, 0, .87, 0); put(SPH, shirt, 0, 1.14, 0, { s: [.27, .12, .24] }); put(cyl(.315, .325, .07, 18), dark, 0, .6, 0); // shirt
  tuft(0, .6, 0, new THREE.Vector3(0, -1, 0), 14, .3, .75);
  for (const s of [-1, 1]) { // sleeves, with straw for hands
    put(cyl(.13, .1, .42), shirt, s * .42, 1.12, 0, { r: [0, 0, s * Math.PI / 2] }); put(cyl(.137, .137, .06), dark, s * .62, 1.12, 0, { r: [0, 0, Math.PI / 2] }); tuft(s * .63, 1.12, 0, new THREE.Vector3(s, -.15, 0), 9, .24, .5);
  }
  tuft(0, 1.2, 0, new THREE.Vector3(0, .2, 0), 12, .24, .9); put(new THREE.TorusGeometry(.13, .035, 8, 18), WOOD, 0, 1.24, 0, { r: [Math.PI / 2, 0, 0] }); // ruff and rope
  // the target, facing front
  const ring = (r: number, c: string, z: number) => put(cyl(r, r, .03, 28), c, 0, .9, z, { r: [Math.PI / 2, 0, 0] });
  ring(.27, '#fff7e8', .3); ring(.235, '#e8453c', .312); ring(.17, '#fff7e8', .324); ring(.105, '#e8453c', .336); ring(.045, '#ffc93c', .348);
  // the head: a stuffed sack with button eyes and a stitched smile
  put(SPH, SACK, 0, 1.48, 0, { s: [.27, .26, .25] });
  for (const s of [-1, 1]) { put(cyl(.045, .045, .03, 14), INK, s * .1, 1.51, .235, { r: [Math.PI / 2, 0, s * .3] }); put(SPH, '#f29a7a', s * .165, 1.43, .19, { s: [.04, .028, .02] }); }
  for (let i = -2; i <= 2; i++) put(new THREE.BoxGeometry(.045, .014, .02), INK, i * .04, 1.395 + i * i * .006, .238 - i * i * .004, { r: [0, 0, i * .2] });
  put(new THREE.BoxGeometry(.012, .045, .02), INK, -.04, 1.4, .241); put(new THREE.BoxGeometry(.012, .045, .02), INK, .04, 1.4, .241);
  tuft(0, 1.6, 0, new THREE.Vector3(0, -.25, 0), 11, .34, 1.1); // hair
  put(cyl(.44, .47, .035, 26), STRAW, 0, 1.65, -.01, { r: [-.08, 0, .05] }); put(cyl(.15, .25, .22, 18), STRAW, 0, 1.76, -.015, { r: [-.08, 0, .05] }); put(cyl(.247, .255, .06, 18), '#c8433f', 0, 1.69, -.012, { r: [-.08, 0, .05] }); // hat
  return g;
}
function lookOf(shirt: string): Look {
  let l = made.get(shirt); if (l) return l; const g = pieces(shirt); g.updateMatrixWorld(true);
  const ms = g.children as THREE.Mesh[], P = (m: THREE.Mesh) => ({ g: m.geometry, M: m.matrixWorld.clone(), c: (m.material as THREE.MeshToonMaterial).color });
  const stump = new THREE.Group(); for (const [r, h, y, c] of [[.07, .3, .15, WOOD], [.2, .07, .03, '#8b5e34']] as [number, number, number, string][]) { const m = mesh(new THREE.CylinderGeometry(r, r * 1.15, h, 12), tm(c)); m.position.y = y; stump.add(m); } stump.updateMatrixWorld(true);
  l = { body: join(ms.map(P)), post: join((stump.children as THREE.Mesh[]).map(P)), bits: ms.map(m => { m.geometry.computeBoundingSphere(); return { g: m.geometry, m: m.material as THREE.Material, M: m.matrixWorld.clone(), r: m.geometry.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis() }; }) };
  made.set(shirt, l); return l;
}
/** The dummy, with its stump apart from the rest: that stays when the scarecrow bursts. userData.dummy is what entities/dummies.ts moves. */
export function dummyMesh(o: { c: string }, ghost: boolean): THREE.Group {
  const g = new THREE.Group(), l = lookOf(o.c), body = new THREE.Group();
  const mat = ghost ? new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: .55, depthWrite: false }) : pieceMat();
  const b = mesh(l.body, mat), p = mesh(l.post, mat); body.add(b); g.add(p, body); if (ghost) return g;
  addOutline(g); b.userData.slim = true; g.userData.dummy = { g: body, bits: l.bits.map(q => ({ ...q, at: body })), act: null }; return g;
}
