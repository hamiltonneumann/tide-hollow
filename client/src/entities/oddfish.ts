// What you pull up that isn't shaped like a fish (hamilton 2026-12-29), about half a metre across. They're held side on, so
// what should face the camera faces -x. Their pictures are core/fishart.ts.
import * as THREE from 'three';
import { mesh, tm } from '../render/materials';
import type { Odd } from '../core/fishart';

const SPH = new THREE.SphereGeometry(1, 18, 14), DARK = '#2a1d22';
type V3 = [number, number, number];
const build: Record<Odd, (a: Add, b: string, u: string, f: string) => void> = {
  crab: (a, b, u, f) => {
    a(SPH, b, [0, 0, 0], [.13, .1, .19]); a(SPH, u, [-.02, -.03, 0], [.12, .08, .17]);
    for (const e of [-1, 1]) {
      a.tube(b, .02, [[-.03, .02, e * .16], [-.07, .1, e * .26], [-.08, .16, e * .24]]); a(SPH, b, [-.08, .2, e * .24], [.045, .07, .06]); a(new THREE.ConeGeometry(.028, .1, 8), f, [-.08, .27, e * .205], [1, 1, 1], [e * .35, 0, 0]); a(new THREE.ConeGeometry(.028, .1, 8), f, [-.08, .27, e * .28], [1, 1, 1], [e * -.2, 0, 0]);
      a.tube(b, .009, [[-.07, .07, e * .05], [-.09, .15, e * .06]]); a.eye(-.09, .16, e * .06, .028);
      for (let i = 0; i < 3; i++) a.tube(f, .014, [[.04 - i * .02, -.03, e * .15], [.05 - i * .02, .01 - i * .03, e * (.25 + i * .01)], [.05, -.1 - i * .02, e * (.27 - i * .03)]]);
    }
  },
  seahorse: (a, b, u, f) => {
    a.tube(b, .055, [[0, .13, 0], [0, .03, -.045], [0, -.07, -.01]]); a.tube(b, .034, [[0, -.07, -.01], [0, -.17, .02], [0, -.23, -.02]]); a.tube(b, .02, [[0, -.23, -.02], [0, -.27, .03], [0, -.23, .07], [0, -.2, .04]]);
    a(SPH, u, [0, -.01, .012], [.045, .1, .045]); a(SPH, b, [0, .19, .03], [.06, .065, .08]); a.tube(b, .02, [[0, .18, .08], [0, .165, .19]]); a(SPH, b, [0, .165, .19], [.026, .028, .02]);
    for (let i = 0; i < 4; i++) a(new THREE.ConeGeometry(.018, .06, 6), f, [0, .26 - i * .012, .05 - i * .04], [1, 1, 1], [-.2 - i * .35, 0, 0]); a(SPH, f, [0, .02, -.12], [.012, .07, .06]); for (const e of [-1, 1]) a.eye(e * .05, .205, .055, .018);
  },
  axolotl: (a, b, u, f) => {
    a(SPH, b, [0, 0, -.02], [.075, .075, .17]); a(SPH, b, [0, .03, .17], [.11, .085, .1]); a(SPH, u, [0, .005, .19], [.095, .055, .09]); a(SPH, u, [0, .04, -.22], [.014, .075, .14]);
    for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) { a.tube(f, .014, [[e * .08, .05 + i * .02, .13], [e * .15, .06 + i * .055, .1], [e * .17, .08 + i * .075, .05]]); a(SPH, f, [e * .17, .08 + i * .075, .05], [.022, .022, .022]); } a.eye(e * .095, .055, .215, .016); for (const z of [.08, -.1]) a.tube(b, .02, [[e * .06, -.03, z], [e * .1, -.09, z + .03]]); a(SPH, '#ff8fa8', [e * .085, .02, .235], [.018, .012, .018]); }
  },
  octopus: (a, b, u, f) => {
    a(SPH, b, [.01, .11, 0], [.13, .15, .14]); a(SPH, b, [-.01, .01, 0], [.11, .07, .12]);
    for (let i = 0; i < 8; i++) { const t = i / 8 * 6.283 + .39, c = Math.cos(t), s = Math.sin(t), w = i % 2 ? 1 : -1; a.tube(b, .024, [[c * .07, -.02, s * .08], [c * .13, -.1, s * .15], [c * .15 + s * w * .03, -.19, s * .19 - c * w * .03], [c * .2 + s * w * .05, -.2 + .04 * w, s * .25 - c * w * .05]]); a(SPH, u, [c * .125 - .012, -.1, s * .145], [.02, .02, .02]); }
    for (const e of [-1, 1]) { a.eye(-.105, .06, e * .06, .026); a(SPH, f, [-.1, .015, e * .085], [.012, .012, .02]); } for (const [y, z] of [[.19, .05], [.22, -.03], [.15, -.09]]) a(SPH, f, [-.09, y, z], [.02, .018, .02]);
  },
  kraken: (a, b, u, f) => {
    build.octopus(a, b, u, f); a(new THREE.ConeGeometry(.125, .22, 16), b, [.01, .28, 0]); for (const e of [-1, 1]) { a(SPH, f, [.01, .27, e * .1], [.02, .07, .06], [e * .5, 0, 0]); a(new THREE.BoxGeometry(.02, .016, .07), DARK, [-.125, .1, e * .06], [1, 1, 1], [e * .4, 0, 0]); }
    a(new THREE.TorusGeometry(.085, .014, 8, 20), '#ffc93c', [.01, .33, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); for (let i = 0; i < 5; i++) { const t = i / 5 * 6.283; a(new THREE.ConeGeometry(.02, .06, 6), '#ffc93c', [.01 + Math.cos(t) * .085, .365, Math.sin(t) * .085]); } // it's royalty
  },
  jelly: (a, b, u, f) => {
    a(new THREE.SphereGeometry(1, 22, 12, 0, 6.283, 0, Math.PI / 2), b, [0, .03, 0], [.17, .17, .19]); a(SPH, u, [0, .03, 0], [.165, .035, .185]); for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283; a(SPH, b, [Math.cos(t) * .15, .02, Math.sin(t) * .17], [.034, .028, .034]); }
    for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283, c = Math.cos(t) * .1, s = Math.sin(t) * .12, w = i % 2 ? .03 : -.03; a.tube(i % 2 ? f : u, .011, [[c, 0, s], [c, -.09, s + w], [c, -.17, s - w], [c, -.26 - (i % 3) * .02, s + w]]); }
    for (const e of [-1, 1]) a.eye(-.155, .07, e * .06, .018); for (let i = 0; i < 3; i++) a(SPH, '#ffffff', [-.08, .165 - Math.abs(i - 1) * .02, (i - 1) * .06], [.02, .012, .016]);
  },
  boot: (a, b, u, f) => {
    a(new THREE.CylinderGeometry(.085, .08, .24, 16), b, [0, .08, -.07]); a(SPH, b, [0, -.06, -.06], [.085, .075, .09]); a(SPH, b, [0, -.07, .07], [.08, .065, .13]); a(new THREE.BoxGeometry(.15, .03, .33), f, [0, -.125, .02]); a(new THREE.BoxGeometry(.14, .04, .09), f, [0, -.15, -.1]);
    a(new THREE.TorusGeometry(.084, .018, 8, 20), f, [0, .2, -.07], [1, 1, 1], [Math.PI / 2, 0, 0]); a(new THREE.CylinderGeometry(.07, .07, .01, 16), DARK, [0, .2, -.07]); for (let i = 0; i < 3; i++) a(new THREE.BoxGeometry(.09, .012, .012), u, [0, .1 - i * .06, .018 + i * .022], [1, 1, 1], [0, 0, i % 2 ? .3 : -.3]);
    a(SPH, '#6bb35a', [.02, .21, -.02], [.05, .02, .03]); a.tube('#6bb35a', .012, [[-.07, .21, -.06], [-.1, .13, -.05], [-.095, .05, -.08]]); // seaweed
  },
  can: (a, b, u, f) => {
    a(new THREE.CylinderGeometry(.105, .105, .27, 20), b, [0, 0, 0]); a(new THREE.CylinderGeometry(.108, .108, .13, 20), u, [0, -.01, 0]); for (const y of [-.135, .135]) a(new THREE.TorusGeometry(.105, .012, 8, 24), f, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    a(new THREE.CylinderGeometry(.095, .095, .01, 20), DARK, [0, .137, 0]); a(new THREE.CylinderGeometry(.1, .1, .012, 20), b, [.03, .21, -.09], [1, 1, 1], [-1.1, 0, 0]); a(SPH, f, [-.1, -.02, .03], [.02, .03, .04]); a(SPH, f, [-.08, .1, -.06], [.03, .02, .03]);
  },
};
interface Add { (geo: THREE.BufferGeometry, c: string, at: V3, s?: V3, r?: V3): THREE.Mesh; tube(c: string, r: number, pts: V3[]): void; eye(x: number, y: number, z: number, r: number): void }
export function oddMesh(k: Odd, [b, u, f]: readonly string[]): THREE.Group {
  const g = new THREE.Group(), a = ((geo, c, at, s, r) => { const m = mesh(geo, tm(c)); m.position.set(...at); if (s) m.scale.set(...s); if (r) m.rotation.set(...r); g.add(m); return m; }) as Add;
  a.tube = (c, r, pts) => { a(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 14, r, 8, false), c, [0, 0, 0]); for (const p of [pts[0], pts[pts.length - 1]]) a(SPH, c, p, [r, r, r]); };
  a.eye = (x, y, z, r) => { a(SPH, DARK, [x, y, z], [r, r * 1.15, r]); const l = Math.hypot(x, z) || 1; a(SPH, '#ffffff', [x + x / l * r * .7, y + r * .5, z + z / l * r * .7], [r * .35, r * .35, r * .35]); };
  build[k](a, b, u, f); return g;
}
