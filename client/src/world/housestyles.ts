// What each style of house looks like (the list is core/homelooks.ts; the plain cottage is houseMesh in houses.ts). A village has 30 of them, so
// the pieces of a house that share a paint are joined into one, and each style's shapes are only made once, whatever its colours.
// All of them fit a 4 by 4 plot, look along +z, and have a door called 'leaf' in the middle of the front that swings open (ajar.ts).
import * as THREE from 'three';
import { addOutline, mesh, tm } from '../render/materials';
import { feltify } from '../render/felt';
import { join } from '../entities/slim';
import { detailed, LAMPLIGHT, nightMat } from '../render/night';
import type { HomeLook } from '../core/homelooks';

type Geo = THREE.BufferGeometry;
type Style = Exclude<HomeLook, 'cottage'>;
interface Put { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: [number, number, number] }
const at = (g: Geo, o: Put): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(o.x, o.y, o.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx, o.ry, o.rz)), new THREE.Vector3(...(o.s || [1, 1, 1])));
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), rod = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const poly = (pts: [number, number][], d: number): Geo => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };

/** Collects a house's pieces by what they're painted with. */
class Kit {
  /** wall and roof have the house's own colours, wall2 and roof2 a darker shade of them, and trim pieces a colour each. */
  parts: Record<'wall' | 'wall2' | 'roof' | 'roof2', Geo[]> = { wall: [], wall2: [], roof: [], roof2: [] };
  trims: { g: Geo; c: THREE.Color; M: THREE.Matrix4 }[] = [];
  /** Windows, those that lie in one plane together: each lot lights the ground in front of it at night. */
  glass: Geo[][] = [];
  door = { z: 1.4, y: 0, c: WOOD };
  put(k: keyof Kit['parts'], g: Geo, o: Put = {}): void { const q = g.index ? g.toNonIndexed() : g; q.userData.own = g.userData.own; q.applyMatrix4(at(q, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, ...o })); this.parts[k].push(q); }
  trim(g: Geo, c: string, x: number, y: number, z: number, o: Put = {}): void { this.trims.push({ g, c: new THREE.Color(c), M: at(g, { rx: 0, ry: 0, rz: 0, ...o, x, y, z }) }); }
  /** Panes with a frame and bars. */
  windows(list: [number, number, number, number][], z: number, frame = CREAM): void {
    const lot: Geo[] = []; for (const [x, y, w, h] of list) {
      const p = box(w, h, .06); p.translate(x, y, z); lot.push(p); for (const e of [-1, 1]) { this.trim(box(.07, h + .14, .1), frame, x + e * (w / 2 + .03), y, z); this.trim(box(w + .14, .07, .1), frame, x, y + e * (h / 2 + .03), z); }
      this.trim(box(.04, h, .08), frame, x, y, z + .01); this.trim(box(w, .04, .08), frame, x, y, z + .01);
    } this.glass.push(lot);
  }
  /** A round window, turned to face away from the middle of the house by a. */
  porthole(x: number, y: number, z: number, r: number, a: number, frame: string, lot?: Geo[]): void {
    const g = rod(r, r, .06, 18), dx = Math.sin(a), dz = Math.cos(a); g.rotateX(Math.PI / 2); g.rotateY(a); g.translate(x, y, z); if (lot) lot.push(g); else this.glass.push([g]);
    this.trim(new THREE.TorusGeometry(r + .02, .055, 6, 18), frame, x + dx * .02, y, z + dz * .02, { ry: a }); this.trim(box(.04, r * 2, .05), frame, x + dx * .02, y, z + dz * .02, { ry: a }); this.trim(box(r * 2, .04, .05), frame, x + dx * .02, y, z + dz * .02, { ry: a });
  }
  /** The frame round the door, and the step before it. */
  frame(c: string, step: string, z = this.door.z): void { const y = this.door.y; for (const e of [-1, 1]) this.trim(box(.13, 2.28, .16), c, e * .54, y + 1.14, z); this.trim(box(1.21, .14, .18), c, 0, y + 2.23, z); this.trim(box(1.3, .14, .5), step, 0, .07, z + .28); }
  /** Walls with a pointed gable at both ends, and a roof lying on them. h: how high the side walls are, up: how much higher the top is, over: how far the roof hangs out at the sides and ends. */
  gabled(w: number, d: number, y0: number, h: number, up: number, over: [number, number], side = false, thick = .17): void {
    const s = up / (w / 2), o = over[0], ry = side ? Math.PI / 2 : 0, in_ = .03; // the walls reach a little way into the roof
    this.put('wall', poly([[-w / 2, y0], [w / 2, y0], [w / 2, h + in_], [0, h + up + in_], [-w / 2, h + in_]], d), { ry });
    const X = w / 2 + o, low = h - s * o, t = thick * Math.hypot(1, s); this.put('roof', poly([[-X, low], [0, h + up], [X, low], [X, low + t], [0, h + up + t], [-X, low + t]], d + over[1] * 2), { ry });
  }
}
const WOOD = '#8b5a3c', DARK = '#5a4034', CREAM = '#fffaf0', STONE = '#b3aca2', PALE = '#d9b779', GOLD = '#ffc93c', LEAF = '#5fae4c';

/** A curved tiled roof, square, with corners that sweep up: w by d, h tall, its middle at 0. ridge: how wide the top is. */
export function sweptRoof(w: number, d: number, h: number, ridge = .3): THREE.CylinderGeometry {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2 * ridge, Math.SQRT1_2, 1, 4, 4), p = g.attributes.position; g.rotateY(Math.PI / 4);
  for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i), k = ridge + (1 - ridge) * Math.pow(t, 1.7), was = ridge + (1 - ridge) * t, corner = Math.abs(p.getX(i) * p.getZ(i)) / Math.max(.001, was * was / 4); p.setXYZ(i, p.getX(i) / was * k * w, p.getY(i) * h + corner * t * t * t * .16 * Math.min(1.5, w * .4), p.getZ(i) / was * k * d); }
  g.computeVertexNormals(); return g;
}
/** Repeats a shape's own picture coordinates, for round things that can't be measured flat. */
const wrap = <G extends Geo>(g: G, u: number, v: number): G => { const q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * u, q.getY(i) * v); g.userData.own = true; return g; };
const flowers = (k: Kit, x: number, y: number, z: number, w: number) => { k.trim(box(w, .16, .2), WOOD, x, y, z); const n = Math.round(w / .16); for (let i = 0; i < n; i++) { const fx = x - w / 2 + w * (i + .5) / n; k.trim(new THREE.IcosahedronGeometry(.1, 0), LEAF, fx, y + .1, z); k.trim(new THREE.IcosahedronGeometry(.065, 0), ['#ff7ac6', GOLD, '#ff6b5b'][i % 3], fx, y + .19, z + .04); } };

const STYLES: Record<Style, { /** what its walls are made of, and how much of that shows through the paint */ base: string; mix: number; wall: 'planks' | ''; roof: 'tiles' | 'planks' | ''; make: (k: Kit) => void }> = {
  // logs, a stone chimney up the side, and a porch
  cabin: { base: '#a8703f', mix: .6, wall: '', roof: 'tiles', make(k) {
    const W = 3, D = 2.5, H = 2.5, z = -.3; k.gabled(D, W, 0, H, 1.35, [.3, .3], true); for (const l of [...k.parts.wall, ...k.parts.roof]) l.translate(0, 0, z);
    for (let i = 0; i < 9; i++) { const y = .15 + i * .275; for (const e of [-1, 1]) { const lie = i % 2 ? .3 : .16; k.put(i % 2 ? 'wall' : 'wall2', rod(.14, .14, W + lie), { rz: Math.PI / 2, y, z: z + e * D / 2 }); k.put(i % 2 ? 'wall2' : 'wall', rod(.14, .14, D + .46 - lie), { rx: Math.PI / 2, x: e * W / 2, y, z }); } }
    k.trim(box(.62, 4.1, .8), STONE, -W / 2 - .22, 2.05, z - .1); k.trim(box(.76, .16, .94), '#8f887e', -W / 2 - .22, 4.1, z - .1); for (let i = 0; i < 9; i++) k.trim(box(.1, .2, .3), i % 2 ? '#c7c0b5' : '#9d968b', -W / 2 - .5, .3 + i * .42, z - .1 + (i % 2 ? .2 : -.2));
    k.put('roof', box(W + .6, .13, 1.05), { y: 2.42, z: 1.42, rx: .2 }); for (const e of [-1, 1]) { k.trim(rod(.08, .09, 2.28), WOOD, e * 1.5, 1.14, 1.75); k.trim(box(.75, .07, .07), WOOD, e * 1.12, .85, 1.75); for (const x of [.85, 1.12]) k.trim(rod(.035, .035, .85, 6), WOOD, e * x, .43, 1.75); }
    k.trim(box(3.3, .12, .98), PALE, 0, .06, 1.42); k.door.z = z + D / 2 + .15; k.door.y = .12; k.frame(DARK, PALE); k.windows([[-1.03, 1.5, .55, .6], [1.03, 1.5, .55, .6]], z + D / 2 + .15, DARK);
  } },
  // dark beams, a floor upstairs that hangs out over the door, and a steep roof
  timber: { base: '#fff6e2', mix: .15, wall: '', roof: 'tiles', make(k) {
    const F = 1.2, U = 1.42, B = '#6b4a38'; k.put('wall', box(3, 2.55, 2.4), { y: 1.27 }); k.trim(box(3.08, .45, 2.48), STONE, 0, .22, 0); k.gabled(3.4, 2.84, 2.5, 3.1, 1.5, [.25, .16]);
    for (const e of [-1, 1]) for (const z of [-1, 1]) { k.trim(box(.17, 2.1, .17), B, e * 1.46, 1.5, z * (F - .04)); k.trim(box(.16, .68, .16), B, e * 1.63, 2.8, z * (U - .05)); }
    for (const z of [-1, 1]) { k.trim(box(3.46, .2, .14), B, 0, 2.55, z * U); k.trim(box(3.3, .13, .1), B, 0, 3.12, z * (U + .01)); for (const e of [-1, 1]) { k.trim(box(.11, .78, .1), B, e * 1.08, 2.85, z * U, { rz: e * .75 }); k.trim(box(.11, .66, .1), B, e * .48, 3.5, z * U); } }
    for (const e of [-1, 1]) { k.trim(box(.14, .2, 2.88), B, e * 1.68, 2.55, 0); for (const z of [-.6, .6]) k.trim(box(.1, .6, .11), B, e * 1.7, 2.84, z); for (const x of [.8, 1.36]) k.trim(box(.12, .34, .3), B, e * x, 2.36, F + .1, { rx: -.5 }); }
    k.trim(box(.42, 1.15, .42), '#b5654a', .95, 4.25, -.65); k.trim(box(.54, .13, .54), '#8a4a38', .95, 4.84, -.65);
    k.door.z = F + .04; k.frame(B, STONE); k.windows([[-1, 1.5, .55, .7], [1, 1.5, .55, .7]], F + .03, B); k.windows([[0, 3.32, .6, .62]], U + .03, B); flowers(k, 0, 2.86, U + .16, .9);
  } },
  // roof right down to the grass, and a tall front of windows
  aframe: { base: '#c98d5a', mix: .35, wall: 'planks', roof: 'tiles', make(k) {
    const w = 3.5, up = 4.1, F = 1.25; k.put('wall', poly([[-w / 2, 0], [w / 2, 0], [0, up]], F * 2)); const s = up / (w / 2), t = .16 * Math.hypot(1, s), X = w / 2 + .02;
    k.put('roof', poly([[-X, -.04], [0, up - .03], [X, -.04], [X + t / s, 0], [0, up + t], [-X - t / s, 0]], F * 2 + .8)); const a = Math.atan2(up, w / 2), L = Math.hypot(up, w / 2);
    for (const z of [-1, 1]) for (const e of [-1, 1]) k.trim(box(.13, L + .12, .1), CREAM, e * (w / 4 + .07), up / 2 + .06, z * (F + .41), { rz: e * (Math.PI / 2 - a) });
    k.trim(box(2.05, .12, .12), CREAM, 0, 2.42, F + .02); k.door.z = F + .03; k.frame(CREAM, PALE); k.windows([[-.9, .95, .36, .62], [.9, .95, .36, .62]], F + .03);
    const up2: Geo = poly([[-.55, 0], [.55, 0], [0, 1.12]], .06); up2.translate(0, 2.56, F + .02); k.glass.push([up2]); k.trim(box(.05, 1.12, .08), CREAM, 0, 3.1, F + .03); k.trim(box(.6, .05, .08), CREAM, 0, 3.02, F + .03); for (const e of [-1, 1]) k.trim(box(.07, 1.26, .08), CREAM, e * .28, 3.12, F + .03, { rz: e * .457 });
    k.trim(box(2.9, .1, .62), PALE, 0, .05, F + .36); k.trim(rod(.11, .13, 1.1), '#6d6a72', .62, 3.75, -.7); k.trim(rod(.17, .17, .1), '#4f4c55', .62, 4.32, -.7);
  } },
  // a fat stalk under a spotted cap
  mushroom: { base: '#fff4dd', mix: .3, wall: '', roof: '', make(k) {
    const V = (p: [number, number][]) => p.map(([x, y]) => new THREE.Vector2(x, y)); k.put('wall', new THREE.LatheGeometry(V([[1.52, 0], [1.56, .3], [1.46, .9], [1.32, 1.6], [1.3, 2.2], [1.42, 2.6]]), 28));
    const R = 1.97, cap: [number, number][] = [[R - .1, 2.36], [R, 2.5]]; for (let i = 1; i <= 9; i++) { const q = i / 9 * Math.PI / 2; cap.push([Math.max(.001, R * Math.cos(q) ** .85), 2.5 + 1.95 * Math.sin(q)]); } k.put('roof', new THREE.LatheGeometry(V(cap), 32));
    const under = new THREE.LatheGeometry(V([[1.1, 2.62], [R - .1, 2.36]]), 28); k.trim(under, '#f3dfbd', 0, 0, 0); for (let i = 0; i < 28; i++) { const q = i / 28 * 6.283; k.trim(box(.03, .05, .62), '#dcc39b', Math.sin(q) * 1.58, 2.44, Math.cos(q) * 1.58, { ry: q, rx: .28 }); }
    for (const [a, q, r] of [[.35, .5, .33], [-.6, .72, .27], [1.3, .75, .3], [2.3, .45, .32], [3.3, .7, .3], [4.3, .42, .28], [5.1, .95, .25], [.55, 1.08, .24], [2.7, 1.12, .27], [-.15, .18, .2], [1.75, .22, .22], [3.8, .2, .2], [4.75, .3, .2]]) { // spots, lying on the cap
      const c = R * Math.cos(q) ** .85, n = new THREE.Vector3(Math.sin(a) * Math.cos(q) * 1.1, Math.sin(q), Math.cos(a) * Math.cos(q) * 1.1).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      k.trim(new THREE.SphereGeometry(1, 12, 6), CREAM, Math.sin(a) * c, 2.5 + 1.95 * Math.sin(q), Math.cos(a) * c, { rx: e.x, ry: e.y, rz: e.z, s: [r, .07, r] }); }
    k.trim(box(1.24, 2.3, .5), WOOD, 0, 1.15, 1.32); k.door.z = 1.6; k.frame(DARK, STONE); for (const e of [-1, 1]) k.porthole(Math.sin(e * .85) * 1.37, 1.5, Math.cos(.85) * 1.37, .3, e * .85, WOOD);
    k.trim(rod(.13, .16, .9), WOOD, 1.05, 4.05, -.45, { rz: -.12 }); k.trim(new THREE.ConeGeometry(.27, .24, 10), DARK, 1.11, 4.58, -.45); for (const [x, z, s] of [[-1.62, 1.05, 1], [-1.4, 1.35, .7], [1.6, 1.15, .8]]) { k.trim(rod(.06 * s, .08 * s, .26 * s), CREAM, x, .13 * s, z); k.trim(new THREE.SphereGeometry(.16 * s, 10, 5, 0, 6.3, 0, 1.6), '#ff6b5b', x, .24 * s, z); }
  } },
  // round, of stone, with a pointed hat
  tower: { base: '#aaa49b', mix: .6, wall: '', roof: 'tiles', make(k) {
    const R = 1.42, H = 3.2; k.put('wall', rod(R, R + .1, H, 28), { y: H / 2 }); k.put('wall2', rod(R + .2, R + .24, .34, 28), { y: .17 }); k.put('wall2', rod(R + .2, R + .06, .26, 28), { y: H - .1 }); k.put('roof', wrap(new THREE.ConeGeometry(1.9, 1.75, 28), 7, 1.1), { y: H + .87 });
    for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) { if ((i * 5 + j * 3) % 4 > 1) continue; const a = (i + (j % 2) / 2) / 9 * 6.283, r = R + .1 - (.55 + j * .4) / H * .1; if (Math.cos(a) > .7 && j < 5) continue; k.put('wall2', box(.42, .2, .07), { x: Math.sin(a) * r, y: .6 + j * .42, z: Math.cos(a) * r, ry: a }); } // stones that stand out a little
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.put('wall2', box(.2, .2, .22), { x: Math.sin(a) * (R + .12), y: H - .32, z: Math.cos(a) * (R + .12), ry: a }); }
    k.trim(rod(.03, .03, .55, 6), DARK, 0, 5.12, 0); k.trim(poly([[0, .15], [0, -.15], [.48, 0]], .03), GOLD, .02, 5.2, 0);
    k.trim(box(1.3, 2.4, .5), '#8d867c', 0, 1.2, 1.3); k.door.z = 1.58; k.frame(DARK, STONE); for (const e of [-1, 1]) k.porthole(Math.sin(e * .8) * 1.47, 1.55, Math.cos(.8) * 1.47, .25, e * .8, '#8d867c'); k.windows([[0, 2.72, .36, .34]], R + .04, '#8d867c');
    for (const [x, y, s] of [[-1, .35, 1], [-1.15, .75, .8], [-1.02, 1.05, .6], [1.2, .3, .8]]) k.trim(new THREE.IcosahedronGeometry(.26 * s, 1), LEAF, x, y, Math.sqrt(2.3 - x * x), { s: [1, 1, .6] });
  } },
  // paper screens, dark posts and a roof that sweeps up at the corners
  tea: { base: '#fbf3e2', mix: .35, wall: '', roof: 'tiles', make(k) {
    const W = 3, D = 2.4, y0 = .25, H = 2.6, F = D / 2, INK = '#4a3230'; k.trim(box(3.7, .25, 3.3), WOOD, 0, .125, .1); k.put('wall', box(W, H - y0, D), { y: (H + y0) / 2 }); k.trim(box(W + .16, .28, D + .16), INK, 0, H + .08, 0);
    k.put('roof', sweptRoof(3.95, 3.5, 1.1, .5), { y: H + .55 }); k.put('wall', box(1.75, .5, 1.45), { y: H + 1.25 }); k.trim(box(1.83, .14, 1.53), INK, 0, H + 1.5, 0); k.put('roof', sweptRoof(2.7, 2.4, .72, .34), { y: H + 1.84 }); k.put('roof2', box(1.02, .12, .9), { y: H + 2.22 });
    for (const x of [-1.5, -.72, .72, 1.5]) for (const z of [-F, F]) k.trim(box(.14, H - y0, .14), INK, x, (H + y0) / 2, z);
    for (const e of [-1, 1]) { for (const y of [.62, 2.42]) k.trim(box(.76, .07, .09), INK, e * 1.11, y, F + .02); k.trim(box(.68, .3, .05), '#b98458', e * 1.11, .44, F + .02); for (const z of [-F * .45, F * .45]) { k.trim(box(.06, 1.2, .8), CREAM, e * (W / 2 + .01), 1.55, z); for (const d of [-.42, 0, .42]) k.trim(box(.08, 1.3, .05), INK, e * (W / 2 + .02), 1.55, z + d); for (const y of [.92, 1.55, 2.18]) k.trim(box(.08, .05, .86), INK, e * (W / 2 + .02), y, z); } }
    k.windows([[-1.11, 1.55, .54, 1.5], [1.11, 1.55, .54, 1.5]], F + .03, INK); for (const e of [-1, 1]) for (const y of [1.15, 1.95]) k.trim(box(.54, .035, .08), INK, e * 1.11, y, F + .04);
    k.door.z = F + .04; k.door.y = y0; k.door.c = '#d9a86c'; k.frame(INK, STONE, F + .04); k.trims.pop(); k.trim(box(1.4, .13, .4), STONE, 0, .065, 1.9); // its step is out past the deck
    for (const e of [-1, 1]) { k.trim(rod(.14, .14, .34, 10), '#ff6b5b', e * 1.6, 2.05, 1.5); for (const y of [1.87, 2.23]) k.trim(rod(.09, .09, .05, 10), INK, e * 1.6, y, 1.5); k.trim(rod(.015, .015, .5, 5), INK, e * 1.6, 2.45, 1.5); }
  } },
  // somebody's old boat, turned over and lived in
  boat: { base: '#b98d62', mix: .3, wall: 'planks', roof: 'planks', make(k) {
    const H = 2.42, F = 1.15, N = 20, M = 10, L = 1.97, up = 1.65, ROPE = '#e0c48c'; k.put('wall', box(2.7, H + .06, F * 2), { y: H / 2 }); k.trim(box(2.8, .26, F * 2 + .1), DARK, 0, .13, 0);
    const wide = (u: number) => 1.62 * (1 - Math.abs(u) ** 3.2) ** .8, tall = (u: number) => up * (1 - .3 * u * u - .35 * Math.abs(u) ** 7), P = (u: number, v: number): [number, number, number] => { const a = v * Math.PI; return [u * L, H + tall(u) * Math.sin(a) ** .8, wide(u) * Math.cos(a)]; };
    const pos: number[] = [], uv: number[] = []; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i / N * 2 - 1, b = (i + 1) / N * 2 - 1, c = j / M, d = (j + 1) / M; for (const [u, v] of [[a, c], [b, c], [b, d], [a, c], [b, d], [a, d]]) { pos.push(...P(u, v)); uv.push(u * L / 2.2, v * 2.5); } }
    const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hull.computeVertexNormals(); hull.userData.own = true; k.put('roof', hull);
    const plan: [number, number][] = []; for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1; plan.push([u * (L + .03), wide(u) + .05]); } for (let i = N; i >= 0; i--) { const u = i / N * 2 - 1; plan.push([u * (L + .03), -wide(u) - .05]); } const rim = poly(plan, .16); rim.rotateX(Math.PI / 2); k.put('roof2', rim, { y: H + .02 });
    for (let i = 0; i < N; i++) { const [x0, y0] = P(i / N * 2 - 1, .5), [x1, y1] = P((i + 1) / N * 2 - 1, .5); k.trim(box(Math.hypot(x1 - x0, y1 - y0) + .04, .16, .13), CREAM, (x0 + x1) / 2, (y0 + y1) / 2 + .03, 0, { rz: Math.atan2(y1 - y0, x1 - x0) }); } // the keel
    for (const e of [-1, 1]) for (const z of [-1, 1]) k.trim(rod(.09, .1, H), WOOD, e * 1.36, H / 2, z * F); k.door.z = F + .04; k.frame(DARK, PALE); const lot: Geo[] = []; for (const e of [-1, 1]) k.porthole(e * .97, 1.5, F + .02, .24, 0, GOLD, lot); k.glass.push(lot);
    k.trim(new THREE.TorusGeometry(.24, .08, 8, 20), '#ff6b5b', 1.42, 1.35, .35, { ry: Math.PI / 2 }); for (let i = 0; i < 4; i++) k.trim(box(.17, .17, .17), CREAM, 1.42, 1.35 + Math.sin(i * 1.571) * .24, .35 + Math.cos(i * 1.571) * .24, { rx: -i * 1.571 });
    k.trim(rod(.035, .035, 2.3, 6), PALE, -1.45, 1.2, .3, { rx: .16 }); k.trim(box(.05, .6, .2), PALE, -1.45, 2.05, .44, { rx: .16 }); k.trim(rod(.1, .1, .75), '#6d6a72', -.85, 4.05, -.35); k.trim(rod(.16, .16, .09), '#4f4c55', -.85, 4.42, -.35);
    k.trim(rod(.2, .17, .5, 10), WOOD, 1.62, .25, 1.15); k.trim(rod(.21, .21, .05, 10), DARK, 1.62, .4, 1.15); for (let i = 0; i < 3; i++) k.trim(new THREE.TorusGeometry(.17 - i * .02, .035, 6, 14), ROPE, -1.6, .05 + i * .06, 1.15, { rx: Math.PI / 2 });
  } },
};

/* ---------- joined up, once for each style ---------- */
/** Lays the picture of tiles or planks over flat faces by their real size: along the level, and up the slope. */
function measure(gs: Geo[], size: [number, number]): Geo {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], A = new THREE.Vector3(), N = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (const g of gs) { const p = g.attributes.position, n = g.attributes.normal, t = g.userData.own && g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      A.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i); pos.push(A.x, A.y, A.z); nor.push(N.x, N.y, N.z); if (t) { uv.push(t.getX(i), t.getY(i)); continue; }
      U.crossVectors(Y, N); if (U.lengthSq() < .001) U.set(1, 0, 0); U.normalize(); W.crossVectors(N, U); uv.push(A.dot(U) / size[0], A.dot(W) / size[1]);
    } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeBoundingSphere(); return g;
}
interface Made { parts: Partial<Record<keyof Kit['parts'], Geo>>; trim: Geo; glass: Geo[]; door: Kit['door'] }
const made = new Map<Style, Made>();
function shapes(s: Style): Made {
  const had = made.get(s); if (had) return had; const k = new Kit(), S = STYLES[s], parts: Made['parts'] = {}; S.make(k);
  for (const q of ['wall', 'wall2', 'roof', 'roof2'] as const) if (k.parts[q].length) parts[q] = measure(k.parts[q], (q === 'roof' ? S.roof : S.wall) === 'tiles' ? [1.7, 1.6] : [2.2, 1.3]);
  const out: Made = { parts, trim: join(k.trims), glass: k.glass.map(l => join(l.map(g => ({ g, c: null, M: new THREE.Matrix4() })))), door: k.door }; made.set(s, out); return out;
}
const trimMat = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true }), LEAF_G = box(.95, 2.15, .06), KNOB = new THREE.SphereGeometry(.065, 8, 6);
const mixed = (c: string, base: string, k: number, dark = 1) => '#' + new THREE.Color(c).lerp(new THREE.Color(base), k).multiplyScalar(dark).getHexString();

/** A house in one of the styles, with a roof and walls in these colours. ghost: see-through, to place. */
export function styledHouse(s: Style, roof: string, wall: string, ghost = false): THREE.Group {
  const g = new THREE.Group(), S = STYLES[s], m = shapes(s), body = mixed(wall, S.base, S.mix);
  const put = (geo: Geo, mat: THREE.Material, cast = true) => { if (ghost) { mat = mat.clone(); mat.transparent = true; mat.opacity = .55; mat.depthWrite = false; } const o = mesh(geo, mat, cast); g.add(o); return o; };
  const paint = { wall: S.wall ? detailed(body, S.wall, 1, 1) : tm(body), wall2: tm(mixed(wall, S.base, S.mix, .84)), roof: S.roof ? detailed(roof, S.roof, 1, 1) : tm(roof), roof2: tm(mixed(roof, roof, 0, .8)) };
  for (const q of ['wall', 'wall2', 'roof', 'roof2'] as const) if (m.parts[q]) put(m.parts[q]!, paint[q]).name = q === 'roof' ? 'roof' : '';
  put(m.trim, trimMat); for (const w of m.glass) put(w, ghost ? tm('#7fd3e6') : nightMat('#7fd3e6', LAMPLIGHT), false);
  const { z, y, c } = m.door, door = put(LEAF_G, tm(c)), knob = put(KNOB, tm(GOLD), false); door.position.set(0, y + 1.075, z + .02); knob.position.set(.3, y + 1.05, z + .07); door.name = knob.name = 'leaf';
  if (!ghost) { feltify(g); addOutline(g); } return g;
}
