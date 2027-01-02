// What a companion wears, so you can tell what it's good at (hamilton 2026-12-26): a Scout has a little explorer's vest, with
// saddlebags that bulge when it's bringing you something and a rolled-up map. A Feral one carries a small dagger in its teeth,
// and a Support one has a satchel with a heart on it. A Packer carries a bag, the one you gave it (core/packs.ts). Its colours, the knife or a badge, and a hat are yours to pick in its passport (core/petwear.ts). Only ever on an animal that's somebody's: a wild one gives nothing away. Joined and shared like the animals themselves (animals.ts).
import * as THREE from 'three';
import { mesh, olMat, SPH, tm } from '../render/materials';
import { join, pieceMat } from './slim';
import type { Animal } from './animals';
import type { Job, Kind } from '../core/wild';
import { packByWorn, type PackDef } from '../core/packs';
import { PET_TINTS, type PetLook } from '../core/petwear';
import { HAT_AT, HATS, type Put } from './pethats';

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
/** The badges (core/petwear.ts): flat shapes one unit from the middle to the edge, and their colours. A pale one goes on a dark patch. */
type Pen = (s: THREE.Shape) => void;
const cut = (...pens: Pen[]) => new THREE.ExtrudeGeometry(pens.map(p => { const s = new THREE.Shape(); p(s); return s; }), { depth: .3, bevelEnabled: false, curveSegments: 7 });
const dot = (x: number, y: number, r: number, q = r): Pen => s => { s.absellipse(x, y, r, q, 0, Math.PI * 2, false, 0); }, line = (p: [number, number][]): Pen => s => { p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); };
const spokes = (n: number, far: number, r: number): Pen[] => Array.from({ length: n }, (_, i) => dot(Math.sin(i / n * Math.PI * 2) * far, Math.cos(i / n * Math.PI * 2) * far, r));
const BADGE: Record<string, { bg: string; of: () => [THREE.BufferGeometry, string][] }> = {
  star: { bg: '#4a3a6e', of: () => [[cut(line(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? .45 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; }))), '#ffd84a']] }, heart: { bg: '#fff4dc', of: () => [[heartGeo(), '#ff3f55']] },
  paw: { bg: '#8a5a38', of: () => [[cut(dot(0, -.35, .56, .46), dot(-.72, .2, .2, .27), dot(-.27, .62, .21, .29), dot(.27, .62, .21, .29), dot(.72, .2, .2, .27)), '#fff4dc']] }, daisy: { bg: '#4f9a4a', of: () => [[cut(...spokes(6, .6, .34)), '#ffffff'], [cut(dot(0, 0, .36)).scale(1, 1, 1.5), '#ffc93c']] },
  moon: { bg: '#2f3566', of: () => [[cut(s => { s.absarc(0, 0, .95, Math.PI * .28, Math.PI * 1.72, false); s.absarc(.42, 0, .74, Math.PI * 1.62, Math.PI * .38, true); }), '#fff1b8']] }, bolt: { bg: '#3a3a4a', of: () => [[cut(line([[.25, 1], [-.6, -.12], [-.08, -.12], [-.28, -1], [.6, .2], [.08, .2]])), '#ffe14d']] },
  clover: { bg: '#fff4dc', of: () => [[cut(...[[-.4, .1], [.4, .1], [0, .62]].map(([x, y]) => dot(x, y, .42)), line([[-.08, 0], [.08, 0], [.2, -.95], [.02, -.95]])), '#3fa850']] }, gem: { bg: '#fff4dc', of: () => [[cut(line([[-.5, .65], [.5, .65], [.95, .15], [0, -.9], [-.95, .15]])), '#2fc4e0'], [cut(line([[-.3, .5], [.3, .5], [.42, .15], [-.42, .15]])).scale(1, 1, 1.4), '#c9f6ff']] },
};
const badges = new Map<string, [THREE.BufferGeometry, string][]>();
/** A badge that faces `turn` (0 is forwards, the way it looks), r across. */
function badge(id: string, add: Add, [x, y, z]: [number, number, number], r: number, turn: number): void {
  const sx = Math.sin(turn), cz = Math.cos(turn), side = Math.abs(sx) > .5, parts = badges.get(id) || BADGE[id].of(); badges.set(id, parts);
  add(SPH, BADGE[id].bg, [x, y, z], side ? [.026, r, r] : [r, r, .026]); for (const [g, col] of parts) add(g, col, [x + sx * .014, y, z + cz * .014], [r * .68, r * .68, .06], [0, turn, 0], true);
}
/** What a Feral one holds in its teeth, lying across its mouth. */
function knife(id: string, [my, mz, w]: [number, number, number], t: Tint | undefined, add: Add): void {
  const [grip, , trim] = t || ['#7a4a2c', '', '#ffd86b'], X = (x: number) => x * w, lie: [number, number, number] = [0, 0, -Math.PI / 2], hilt = () => { add(BOX, grip, [X(-.075), my, mz], [X(.15), .036, .036]); add(SPH, trim, [X(-.16), my, mz], [.026, .026, .026]); add(BOX, trim, [.01, my, mz], [.026, .036, .1]); };
  const ribbon = () => { if (t) for (const x of [-.03, .03]) add(BOX, grip, [X(x), my, mz], [.022, .07, .07]); };
  if (id === 'bone') { add(ROLL, '#fffaf0', [0, my, mz], [.024, X(.3), .024], lie); for (const e of [-1, 1]) for (const u of [-1, 1]) add(SPH, '#fffaf0', [X(e * .165), my + u * .026, mz], [.036, .034, .034]); ribbon(); return; }
  if (id === 'fish') { add(SPH, '#6fa8dc', [X(.02), my, mz], [X(.15), .056, .034]); add(SPH, '#e4f2fc', [X(.03), my - .018, mz + .006], [X(.12), .036, .032], undefined, true); add(BLADE, '#4f86bd', [X(-.17), my, mz], [.065, .1, .02], lie); add(SPH, '#2a1d30', [X(.115), my + .014, mz + .028], [.012, .014, .01], undefined, true); ribbon(); return; }
  if (id === 'candy') { for (let i = 0; i < 7; i++) add(ROLL, i % 2 ? '#e8424e' : '#fffaf0', [X(-.165 + i * .05), my, mz], [.024, X(.05), .024], lie); [[.172, .03], [.16, .068], [.122, .08]].forEach(([x, y], i) => add(SPH, i % 2 ? '#fffaf0' : '#e8424e', [X(x), my + y, mz], [.027, .027, .027])); ribbon(); return; }
  hilt();
  if (id === 'wood') { add(BOX, '#d9a566', [X(.1), my, mz], [X(.17), .05, .024]); add(BLADE, '#d9a566', [X(.21), my, mz], [.035, .06, .017], lie); }
  else if (id === 'cutlass') [[.055, 0, .05, .1], [.12, .01, .1, .17], [.18, .034, .32, .24]].forEach(([x, y, , r], i) => i < 2 ? add(BOX, '#dfe8f2', [X(x), my + y, mz], [X(.09), .058, .018], [0, 0, r]) : add(BLADE, '#dfe8f2', [X(x + .03), my + y, mz], [.04, .1, .013], [0, 0, r - Math.PI / 2]));
  else if (id === 'katana') { add(ROLL, trim, [.01, my, mz], [.05, .014, .05], lie); [[.09, 0], [.19, .008]].forEach(([x, y], i) => add(BOX, '#eef3fa', [X(x), my + y, mz], [X(.12), .03, .014], [0, 0, i * .12])); add(BLADE, '#eef3fa', [X(.27), my + .02, mz], [.021, .06, .01], [0, 0, .2 - Math.PI / 2]); }
  else if (id === 'crystal') { add(BLADE, '#8fe9ff', [X(.13), my, mz], [.044, X(.25), .03], lie); for (const u of [-1, 1]) add(BLADE, '#c9a8ff', [X(.06), my + u * .03, mz], [.02, .1, .02], [0, 0, -Math.PI / 2 + u * .5]); }
  else add(BLADE, id === 'gold' ? '#ffcf3f' : '#dfe8f2', [X(.12), my, mz], [.034, X(.21), .022], lie);
}
type Add = Put; type Tint = [string, string, string];
const tint = (l: PetLook): Tint | undefined => l.t ? PET_TINTS[l.t]?.c : undefined;
function build(k: Kind, j: Job, b0: string, l: PetLook, add: Add): void {
  const { y, z, r: [a, b, c], m } = FIT[k], t = tint(l);
  if (j === 'feral') return knife(l.s || '', m, t, add);
  if (j === 'scout') {
    const [cloth, edge, tie] = t || ['#d8b67a', '#8a5a38', '#e8505b'];
    add(VEST, cloth, [0, y, z], [a * 1.1, b * 1.1, c]); for (const h of HEMS) add(h, edge, [0, y, z], [a * 1.13, b * 1.13, c], undefined, true); // canvas, edged in leather
    add(STRAP, edge, [0, y, z], [a * 1.14, b * 1.14, c]);
    const up = y + b * 1.1 + .04; add(ROLL, '#fff1cf', [0, up, z], [.045, a * 1.5, .045], [0, 0, Math.PI / 2]); add(ROLL, tie, [0, up, z], [.05, .045, .05], [0, 0, Math.PI / 2]); // the map, tied with a ribbon
    for (const e of [-1, 1]) add(ROLL, '#c9a86a', [e * a * .755, up, z], [.026, .004, .026], [0, 0, Math.PI / 2], true); return;
  }
  if (j === 'packer') return load(k, packByWorn(b0)!, t, l.s, add);
  const [belt, flap, bag] = t || ['#e8697a', '#f0d3b4', '#fff4dc'];
  add(STRAP, belt, [0, y, z], [a * 1.12, b * 1.12, c]);
  add(BOX, bag, [a * 1.2, y - b * .15, z], [.07, .15, .19]); add(BOX, flap, [a * 1.2 + .008, y - b * .15 + .06, z], [.075, .045, .2]); // the satchel hangs on one side
  if (l.s) { badge(l.s, add, [a * 1.2 + .035, y - b * .15 - .016, z], .058, Math.PI / 2); badge(l.s, add, [-a * 1.1, y + .01, z], .075, -Math.PI / 2); return; }
  add(heartGeo(), '#ff3f55', [a * 1.2 + .03, y - b * .15 - .014, z], [.055, .055, .05], [0, Math.PI / 2, 0], true);
  add(SPH, '#fff4dc', [-a * 1.1, y + .01, z], [.03, .075, .075]); add(heartGeo(), '#ff3f55', [-a * 1.1 - .022, y + .01, z], [.045, .045, .05], [0, -Math.PI / 2, 0], true); // and a badge on the strap shows on the other
}
/** A bag strapped on top of its back, in the colours and with the extras of the one you'd wear, and bigger the more it holds. */
function load(k: Kind, d: PackDef, t: Tint | undefined, sign: string | undefined, add: Add): void {
  const [main, dark, buckle] = t || [d.main, d.dark, '#ffc93c'];
  const { y, z, r: [a, b] } = FIT[k], s = .75 + Math.sqrt(d.slots) * .11, w = .15 * s, h = .1 * s, l = .15 * s, up = y + b * 1.02 + h * .85;
  add(STRAP, dark, [0, y, z], [a * 1.07, b * 1.07, .3]); add(SPH, main, [0, up, z], [w, h, l]); add(SPH, dark, [0, up + h * .42, z], [w * .96, h * .66, l * .96]); add(BOX, dark, [0, up - h * .15, z + l * .92], [w * 1.05, h * .75, .05 * s]); add(SPH, buckle, [0, up + h * .28, z + l * 1.04], [.016, .016, .016], undefined, true);
  if (d.roll) { add(ROLL, '#f3e2bd', [0, up + h * 1.2, z - l * .2], [.042 * s, w * 1.9, .042 * s], [0, 0, Math.PI / 2]); for (const e of [-1, 1]) add(ROLL, dark, [e * w * .5, up + h * 1.2, z - l * .2], [.046 * s, .024, .046 * s], [0, 0, Math.PI / 2], true); }
  if (d.pouch) for (const e of [-1, 1]) add(SPH, dark, [e * w * 1.05, up - h * .3, z], [.045 * s, .07 * s, .07 * s]);
  if (d.gear) { add(ROLL, '#4a4a56', [w * 1.32, up - h * .1, z], [.05 * s, .016, .05 * s], [0, 0, Math.PI / 2]); add(SPH, '#ffd45e', [-w * 1.36, up - h * .1, z], [.03 * s, .04 * s, .03 * s]); }
  if (sign) { badge(sign, add, [0, up, z - l * 1.02], .07 * s, Math.PI); for (const e of [-1, 1]) badge(sign, add, [e * a * 1.09, y + .01, z], .06, e * Math.PI / 2); } // you mostly see it from behind
}
/** The Scout's saddlebags, on their own so they can bulge. Measured from the middle of its back. */
function bags(k: Kind, l: PetLook, add: Add): void {
  const a = FIT[k].r[0], t = tint(l), [main, dark, buckle] = t || ['#c98a4b', '#8a5a38', '#ffd86b']; for (const s of [-1, 1]) { add(SPH, main, [s * a * 1.2, -.03, 0], [.055, .085, .09]); add(BOX, dark, [s * (a * 1.2 + .008), .03, 0], [.085, .04, .15]); if (l.s) badge(l.s, add, [s * (a * 1.2 + .046), -.04, 0], .055, s * Math.PI / 2); else add(SPH, buckle, [s * (a * 1.2 + .054), .012, 0], [.014, .014, .014], undefined, true); }
}
interface Shape { col: THREE.BufferGeometry; ink: THREE.BufferGeometry }
const made = new Map<string, Shape>(), on = new WeakMap<Animal, { j: Job; id: string; gs: THREE.Group[]; bags: THREE.Group | null }>();
function shape(id: string, draw: (add: Add) => void): Shape {
  const had = made.get(id); if (had) return had; const o = new THREE.Object3D(), ps: { g: THREE.BufferGeometry; M: THREE.Matrix4; c: THREE.Color; flat: boolean }[] = [];
  draw((g, col, at, size, turn = [0, 0, 0], flat = false) => { o.position.set(...at); o.rotation.set(...turn); o.scale.set(...size); o.updateMatrix(); ps.push({ g, M: o.matrix.clone(), c: tm(col).color, flat }); });
  const m = { col: join(ps), ink: join(ps.filter(p => !p.flat).map(p => ({ g: p.g, M: p.M, c: null }))) }; made.set(id, m); return m;
}
function put(s: Shape, to: THREE.Group): void { const l = mesh(s.ink, olMat, false); l.receiveShadow = false; l.userData.isOl = true; to.add(mesh(s.col, pieceMat(true)), l); }
const hatShape = (h: string): Shape => shape('hat' + h, HATS[h]);
/** Puts on what goes with its job, and what you picked for it, if it isn't wearing it already. */
export function dress(a: Animal, j: Job, b = '', look: PetLook = {}): void {
  const pack = j === 'packer' ? b : '', id = [j, pack, look.t, look.s, look.h].join('|'), had = on.get(a); if (had?.id === id) return; for (const g of had?.gs || []) g.parent?.remove(g);
  const g = new THREE.Group(), key = [a.k, j, pack, look.t, look.s].join('|'), gs = [g]; put(shape(key, add => build(a.k, j, b, look, add)), g);
  let bg: THREE.Group | null = null; if (j === 'scout') { bg = new THREE.Group(); bg.position.set(0, FIT[a.k].y, FIT[a.k].z); put(shape(key + '|bags', add => bags(a.k, look, add)), bg); g.add(bg); } (j === 'feral' ? a.head : a.body).add(g);
  if (look.h && HATS[look.h]) { const q = new THREE.Group(), [y, z, s] = HAT_AT[a.k]; q.position.set(0, y, z); q.scale.setScalar(s); put(hatShape(look.h), q); a.head.add(q); gs.push(q); }
  on.set(a, { j, id, gs, bags: bg });
}
/** One thing on its own, for its picture in the passport: a hat, a knife or a badge. */
export function petThing(part: 'h' | 's', feral: boolean, id: string): THREE.Group {
  const g = new THREE.Group(); put(part === 'h' ? hatShape(id) : feral ? shape('knife' + id, add => knife(id, [0, 0, 1], undefined, add)) : shape('badge' + id, add => badge(id, add, [0, 0, 0], .1, 0)), g); return g;
}
/** Its saddlebags swell when there's something in them, and go flat again when it's yours. */
export function bulge(a: Animal, full: boolean, dt: number): void { const b = on.get(a)?.bags; if (b) b.scale.setScalar(b.scale.x + ((full ? 1.32 : 1) - b.scale.x) * Math.min(1, dt * 9)); }
/** What it has on, if anything. */
export const wears = (a: Animal | null): Job | '' => a && on.get(a)?.j || '';
