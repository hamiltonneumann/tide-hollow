// What a companion wears, so you can tell what it's good at (hamilton 2026-12-26): a Scout has a little explorer's vest, with
// saddlebags that bulge when it's bringing you something and a rolled-up map. A Feral one carries a small dagger in its teeth,
// and a Support one has a satchel with a heart on it. Only ever on an animal that's somebody's: a wild one gives nothing away. Joined and shared like the animals themselves (animals.ts).
import * as THREE from 'three';
import { mesh, olMat, SPH, tm } from '../render/materials';
import { join, pieceMat } from './slim';
import type { Animal } from './animals';
import type { Job, Kind } from '../core/wild';

/** Where its back is (height, half its width, height and length), and its mouth on the head (height, how far forward, how wide the dagger is). */
const FIT: Record<Kind, { y: number; z: number; r: [number, number, number]; m: [number, number, number] }> = {
  fox: { y: .34, z: 0, r: [.16, .155, .29], m: [-.066, .235, 1] }, raccoon: { y: .34, z: 0, r: [.19, .19, .29], m: [-.066, .235, 1] },
  fawn: { y: .56, z: 0, r: [.165, .165, .29], m: [-.055, .19, 1] }, hedgehog: { y: .2, z: -.02, r: [.275, .26, .25], m: [-.05, .15, .8] },
  turtle: { y: .17, z: 0, r: [.29, .225, .31], m: [-.012, .15, .9] }, otter: { y: .25, z: 0, r: [.15, .145, .36], m: [-.066, .175, .95] }
};
const BOX = new THREE.BoxGeometry(1, 1, 1), BLADE = new THREE.ConeGeometry(1, 1, 4), ROLL = new THREE.CylinderGeometry(1, 1, 1, 12);
/** A band of cloth over a round back of size 1: from z0 to z1 along it, and down each side as far as `down` (in radians from the top). */
function band(z0: number, z1: number, down: number): THREE.BufferGeometry {
  const N = 26, M = 5, p: number[] = [], ix: number[] = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = -down + 2 * down * i / N, z = z0 + (z1 - z0) * j / M, r = Math.sqrt(1 - z * z); p.push(Math.sin(t) * r, Math.cos(t) * r, z); if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const VEST = band(-.56, .56, 1.75), HEMS = [band(-.6, -.5, 1.78), band(.5, .6, 1.78)], STRAP = band(-.09, .09, 2.3);
/** A heart, one unit from its middle to its tip. */
let heart: THREE.BufferGeometry | null = null;
export function heartGeo(): THREE.BufferGeometry {
  if (heart) return heart; const s = new THREE.Shape(); s.moveTo(0, -1); s.bezierCurveTo(-1.5, 0, -1, 1.1, -.45, .95); s.bezierCurveTo(-.15, .9, 0, .65, 0, .45); s.bezierCurveTo(0, .65, .15, .9, .45, .95); s.bezierCurveTo(1, 1.1, 1.5, 0, 0, -1);
  return heart = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false, curveSegments: 8 });
}
type Add = (g: THREE.BufferGeometry, col: string, at: [number, number, number], size: [number, number, number], turn?: [number, number, number], flat?: boolean) => void;
function build(k: Kind, j: Job, add: Add): void {
  const { y, z, r: [a, b, c], m } = FIT[k];
  if (j === 'feral') {
    const [my, mz, w] = m; add(BOX, '#7a4a2c', [-.075 * w, my, mz], [.15 * w, .036, .036]); add(SPH, '#ffd86b', [-.16 * w, my, mz], [.026, .026, .026]); add(BOX, '#ffd86b', [.01, my, mz], [.026, .036, .1]);
    add(BLADE, '#dfe8f2', [.12 * w, my, mz], [.034, .21 * w, .022], [0, 0, -Math.PI / 2]); return;
  }
  if (j === 'scout') {
    add(VEST, '#d8b67a', [0, y, z], [a * 1.1, b * 1.1, c]); for (const h of HEMS) add(h, '#8a5a38', [0, y, z], [a * 1.13, b * 1.13, c], undefined, true); // canvas, edged in leather
    add(STRAP, '#8a5a38', [0, y, z], [a * 1.14, b * 1.14, c]);
    const up = y + b * 1.1 + .04; add(ROLL, '#fff1cf', [0, up, z], [.045, a * 1.5, .045], [0, 0, Math.PI / 2]); add(ROLL, '#e8505b', [0, up, z], [.05, .045, .05], [0, 0, Math.PI / 2]); // the map, tied with a ribbon
    for (const e of [-1, 1]) add(ROLL, '#c9a86a', [e * a * .755, up, z], [.026, .004, .026], [0, 0, Math.PI / 2], true); return;
  }
  add(STRAP, '#e8697a', [0, y, z], [a * 1.12, b * 1.12, c]);
  add(BOX, '#fff4dc', [a * 1.2, y - b * .15, z], [.07, .15, .19]); add(BOX, '#f0d3b4', [a * 1.2 + .008, y - b * .15 + .06, z], [.075, .045, .2]); // the satchel hangs on one side
  add(heartGeo(), '#ff3f55', [a * 1.2 + .03, y - b * .15 - .014, z], [.055, .055, .05], [0, Math.PI / 2, 0], true);
  add(SPH, '#fff4dc', [-a * 1.1, y + .01, z], [.03, .075, .075]); add(heartGeo(), '#ff3f55', [-a * 1.1 - .022, y + .01, z], [.045, .045, .05], [0, -Math.PI / 2, 0], true); // and a badge on the strap shows on the other
}
/** The Scout's saddlebags, on their own so they can bulge. Measured from the middle of its back. */
function bags(k: Kind, add: Add): void {
  const a = FIT[k].r[0]; for (const s of [-1, 1]) { add(SPH, '#c98a4b', [s * a * 1.2, -.03, 0], [.055, .085, .09]); add(BOX, '#8a5a38', [s * (a * 1.2 + .008), .03, 0], [.085, .04, .15]); add(SPH, '#ffd86b', [s * (a * 1.2 + .054), .012, 0], [.014, .014, .014], undefined, true); }
}
const made = new Map<string, { col: THREE.BufferGeometry; ink: THREE.BufferGeometry }>(), on = new WeakMap<Animal, { j: Job; g: THREE.Group; bags: THREE.Group | null }>();
function shapes(k: Kind, j: Job | 'bags') {
  const id = k + j, had = made.get(id); if (had) return had; const o = new THREE.Object3D(), ps: { g: THREE.BufferGeometry; M: THREE.Matrix4; c: THREE.Color; flat: boolean }[] = [];
  const add: Add = (g, col, at, size, turn = [0, 0, 0], flat = false) => { o.position.set(...at); o.rotation.set(...turn); o.scale.set(...size); o.updateMatrix(); ps.push({ g, M: o.matrix.clone(), c: tm(col).color, flat }); }; if (j === 'bags') bags(k, add); else build(k, j, add);
  const m = { col: join(ps), ink: join(ps.filter(p => !p.flat).map(p => ({ g: p.g, M: p.M, c: null }))) }; made.set(id, m); return m;
}
/** Puts on what goes with its job, if it isn't wearing it already. */
export function dress(a: Animal, j: Job): void {
  const had = on.get(a); if (had?.j === j) return; had?.g.parent?.remove(had.g);
  const g = new THREE.Group(), put = (id: Job | 'bags', to: THREE.Group) => { const s = shapes(a.k, id), l = mesh(s.ink, olMat, false); l.receiveShadow = false; l.userData.isOl = true; to.add(mesh(s.col, pieceMat(true)), l); };
  let bg: THREE.Group | null = null; put(j, g); if (j === 'scout') { bg = new THREE.Group(); bg.position.set(0, FIT[a.k].y, FIT[a.k].z); put('bags', bg); g.add(bg); } (j === 'feral' ? a.head : a.body).add(g); on.set(a, { j, g, bags: bg });
}
/** Its saddlebags swell when there's something in them, and go flat again when it's yours. */
export function bulge(a: Animal, full: boolean, dt: number): void { const b = on.get(a)?.bags; if (b) b.scale.setScalar(b.scale.x + ((full ? 1.32 : 1) - b.scale.x) * Math.min(1, dt * 9)); }
/** What it has on, if anything. */
export const wears = (a: Animal | null): Job | '' => a && on.get(a)?.j || '';
