// What the races give you for your house (hamilton 2026-12-28): a cup and a winners' podium. Like every prop, they can be placed in the world maker too.
import * as THREE from 'three';
import { mesh, tm } from '../render/materials';
import { FB, FC, fPut } from '../render/furniture';
import type { Prop } from './props';

const G = () => new THREE.Group(), GOLD = '#ffc93c', DEEP = '#e0a21a', WOOD = '#8b5a3c', CREAM = '#fffaf0';
/** A two-handled cup on a wooden foot, y up from where it stands. */
function cup(q: THREE.Group, c: string, y: number, s = 1): void {
  const g = G(); g.position.y = y; g.scale.setScalar(s); q.add(g);
  fPut(g, FB(.62, .2, .62), WOOD, 0, .1, 0); fPut(g, FB(.34, .1, .02), DEEP, 0, .1, .32); fPut(g, FC(.2, .27, .08, 24), c, 0, .24, 0); fPut(g, FC(.055, .09, .22, 16), c, 0, .38, 0); fPut(g, FC(.1, .1, .05, 18), DEEP, 0, .44, 0);
  g.add(mesh(new THREE.LatheGeometry([[0, .48], [.14, .5], [.27, .62], [.335, .82], [.35, 1.06], [.375, 1.1], [.345, 1.12], [.31, 1.06], [.29, .84], [.2, .66], [0, .6]].map(([a, b]) => new THREE.Vector2(a, b)), 28), tm(c, true)));
  for (const e of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(.17, .035, 10, 20, Math.PI * 1.15), tm(DEEP)); h.position.set(e * .34, .87, 0); h.rotation.z = e > 0 ? -Math.PI * .56 : Math.PI * .41; g.add(h); }
}
export const raceProps = (): Record<string, Prop> => ({
  trophy: { n: 'Golden cup', cat: 'props', c: GOLD, cols: [[0, 0, .35]], make: c => { const q = G(); cup(q, c, 0); return q; } },
  podium: { n: 'Winners\' podium', cat: 'props', c: '#e8505b', cols: [[-.75, 0, .42], [0, 0, .45], [.75, 0, .42]], make: c => {
    const q = G(); for (const [x, h, k] of [[0, .72, 1], [-.78, .5, 2], [.78, .34, 3]]) { fPut(q, FB(.76, h, .76), CREAM, x, h / 2, 0); fPut(q, FB(.8, .07, .8), c, x, h, 0); for (let i = 0; i < k; i++) fPut(q, FB(.07, .2, .03), c, x + (i - (k - 1) / 2) * .13, h * .52, .385); }
    cup(q, GOLD, .75, .55); return q; } },
});
