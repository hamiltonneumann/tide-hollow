// What Thomas wears, and only Thomas (hamilton 2026-12-29: something no player can get): a straw boater with a red flower, an open
// teal waistcoat with gold buttons, the app icon's spotted red cloth round his neck with a gold bell on it, and a satchel with the
// island's map in it. None of it is in the wardrobe (WEAR in appearance.ts), so nothing can unlock it.
import * as THREE from 'three';
import { mesh, SPH, tm } from '../render/materials';
import { headPt } from './heads';

const TEAL = '#2ec4b6', DEEP = '#1f9488', RED = '#e8433f', GOLD = '#ffc93c', CREAM = '#fff4dc', STRAW = '#f0cd7c', LEATHER = '#8a5a34';
const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ink = true): THREE.Mesh => { const o = mesh(geo, m, ink); o.position.set(x, y, z); g.add(o); return o; };
const ring = (g: THREE.Object3D, r: number, t: number, m: THREE.Material, y: number, ink = true): THREE.Mesh => { const o = add(g, new THREE.TorusGeometry(r, t, 8, 30), m, 0, y, 0, ink); o.rotation.x = Math.PI / 2; return o; };

/** The waistcoat, the neckerchief and the satchel, on the body. */
export function thomasClothes(g: THREE.Object3D): void {
  const coat = tm(TEAL, true), gold = tm(GOLD), A = .42, open = (r0: number, r1: number, h: number, y: number) => add(g, new THREE.CylinderGeometry(r0, r1, h, 26, 1, true, A, Math.PI * 2 - A * 2), coat, 0, y, 0);
  open(.228, .272, .36, .585); open(.272, .335, .14, .335);
  const hem = add(g, new THREE.TorusGeometry(.336, .013, 6, 32, Math.PI * 2 - A * 2), gold, 0, .27, 0, false); hem.rotation.set(Math.PI / 2, 0, Math.PI / 2 + A);
  for (const s of [-1, 1]) {
    for (const y of [.62, .53, .44]) { const r = .24 + (.76 - y) * .125; add(g, SPH, gold, s * Math.sin(A + .16) * r, y, Math.cos(A + .16) * r, false).scale.set(.02, .02, .014); }
  }
  // the neckerchief: a roll round the neck, a point hanging down in front with the icon's dots, and a bell
  const red = tm(RED), dot = tm('#fffaf0'); ring(g, .135, .042, red, .8);
  const sh = new THREE.Shape(); sh.moveTo(-.15, .07); sh.quadraticCurveTo(0, .1, .15, .07); sh.quadraticCurveTo(.09, -.05, 0, -.13); sh.quadraticCurveTo(-.09, -.05, -.15, .07);
  const p = new THREE.Group(); p.position.set(0, .725, .222); p.rotation.x = -.2; g.add(p);
  add(p, new THREE.ExtrudeGeometry(sh, { depth: .02, bevelEnabled: false }), red, 0, 0, 0);
  for (const [x, y] of [[-.075, .035], [.075, .035], [0, -.055]]) add(p, SPH, dot, x, y, .021, false).scale.set(.017, .017, .006);
  add(p, SPH, gold, 0, .045, .045).scale.setScalar(.036); add(p, SPH, tm('#3a2342'), 0, .032, .076, false).scale.set(.009, .013, .007);
  // the satchel: a strap from his right shoulder to his left hip, and a bag with a rolled map standing in it
  const st = add(g, new THREE.TorusGeometry(.292, .017, 6, 40), tm(LEATHER), 0, .59, 0); st.rotation.set(Math.PI / 2, -.62, 0); st.scale.set(1.02, .96, 1);
  const bag = new THREE.Group(); bag.position.set(.235, .375, .235); bag.rotation.set(0, -.85, .06); g.add(bag);
  add(bag, new THREE.BoxGeometry(.09, .15, .2), tm(LEATHER), 0, 0, 0); add(bag, new THREE.BoxGeometry(.1, .075, .21), tm('#6b4327'), .004, .045, 0); add(bag, SPH, gold, .058, .01, 0, false).scale.set(.012, .02, .02);
  const map = add(bag, new THREE.CylinderGeometry(.026, .026, .19, 12), tm(CREAM), 0, .13, .03); map.rotation.x = -.18; add(bag, new THREE.CylinderGeometry(.0285, .0285, .025, 12), red, 0, .135, .029, false).rotation.x = -.18;
}

/** The straw boater, tipped to one side between his ears. */
export function thomasHat(shape: THREE.Object3D): void {
  const g = new THREE.Group(), straw = tm(STRAW), top = headPt('cat', 0, 0, 1); g.position.set(-.02, top.y - .035, .02); g.rotation.set(.1, 0, .13); g.userData.ear = true; shape.add(g);
  add(g, new THREE.CylinderGeometry(.3, .3, .03, 36), straw, 0, .02, 0); add(g, new THREE.CylinderGeometry(.19, .2, .15, 30), straw, 0, .1, 0); add(g, new THREE.CylinderGeometry(.204, .206, .055, 30), tm(DEEP), 0, .064, 0, false);
  ring(g, .193, .009, tm('#d3a850'), .172, false);
  const f = new THREE.Group(); f.position.set(.12, .075, .175); f.rotation.set(.1, .6, 0); g.add(f);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(f, SPH, tm(RED), Math.sin(a) * .037, Math.cos(a) * .037, 0).scale.set(.03, .03, .014); } add(f, SPH, tm(GOLD), 0, 0, .014, false).scale.setScalar(.018);
}
