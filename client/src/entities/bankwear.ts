// Clothes you unlock at the bank (core/bankrewards.ts): the banker's outfit and six hats. Like packwear.ts, each function adds
// one piece to a character while buildChar (character.ts) puts it together.
import * as THREE from 'three';
import { tm, mesh, SPH } from '../render/materials';
import { headPt } from './heads';

const GOLD = '#ffc93c', WHITE = '#fffaf0', INK = '#322d3d';
const darker = (c: string, k = .8) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
const two = (c: string) => new THREE.MeshToonMaterial({ color: c, side: THREE.DoubleSide });
const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cast = true) => { const o = mesh(geo, m, cast); o.position.set(x, y, z); g.add(o); return o; };
const ring = (g: THREE.Object3D, r: number, t: number, m: THREE.Material, y: number, cast = false) => { const o = add(g, new THREE.TorusGeometry(r, t, 8, 30), m, 0, y, 0, cast); o.rotation.x = Math.PI / 2; return o; };
const crownOf = (shape: THREE.Group, y: number, tilt: number) => { const g = new THREE.Group(); g.position.set(0, y, -.02); g.rotation.x = tilt; shape.add(g); return g; };
/** Points running right round a head at one height, just off its surface (0 is the front). */
const round = (race: string, th: number, k: number, n: number) => Array.from({ length: n }, (_, i) => headPt(race, i / n * Math.PI * 2, th, k));

/* ---------- the banker ---------- */
/** A waistcoat in your top colour over a white shirt, with a bow tie, buttons and a gold watch chain. */
export function bankerTop(g: THREE.Group, col: string): void {
  const W = tm(WHITE), gold = tm(GOLD), A = .4;
  add(g, new THREE.CylinderGeometry(.211, .251, .38, 22), W, 0, .565, 0); ring(g, .125, .028, W, .795);
  add(g, new THREE.CylinderGeometry(.224, .262, .34, 26, 1, true, A * .55, Math.PI * 2 - A * 1.1), two(col), 0, .565, 0);
  for (const e of [-1, 1]) { const st = add(g, new THREE.BoxGeometry(.085, .035, .31), tm(col), e * .125, .785, 0); st.rotation.z = -e * .18; const l = add(g, new THREE.BoxGeometry(.045, .3, .016), tm(darker(col)), e * .072, .6, .232, false); l.rotation.set(-.11, e * .22, e * .16); }
  add(g, new THREE.CylinderGeometry(.25, .265, .13, 14, 1, true, -.35, .7), two(col), 0, .45, 0);
  for (const y of [.49, .43]) add(g, SPH, gold, 0, y, .262 + (.49 - y) * .1, false).scale.setScalar(.016);
  const bow = tm('#c8323c'); for (const e of [-1, 1]) { const b = add(g, new THREE.ConeGeometry(.045, .085, 4), bow, e * .045, .765, .165); b.rotation.z = e * Math.PI / 2; b.scale.z = .6; } add(g, SPH, bow, 0, .765, .175).scale.set(.022, .026, .02);
  const chain = new THREE.CatmullRomCurve3([[.02, .47, .272], [.075, .435, .268], [.13, .44, .245], [.165, .49, .21]].map(p => new THREE.Vector3(...(p as [number, number, number])))); add(g, new THREE.TubeGeometry(chain, 18, .008, 5), gold, 0, 0, 0, false);
}
/** Long white sleeves held up by a band. */
export function bankerArm(t: THREE.Group, col: string): void {
  const W = tm(WHITE); add(t, new THREE.CylinderGeometry(.079, .072, .17, 14), W, 0, -.06, 0); add(t, new THREE.CylinderGeometry(.07, .06, .16, 14), W, 0, -.21, 0);
  add(t, new THREE.CylinderGeometry(.079, .077, .03, 14), tm(col), 0, -.1, 0, false); add(t, new THREE.CylinderGeometry(.064, .064, .035, 14), W, 0, -.288, 0);
}
/** Pinstripes down a trouser leg. */
export function pinstripes(p: THREE.Group, col: string): void {
  const m = tm('#' + new THREE.Color(col).lerp(new THREE.Color('#ffffff'), .55).getHexString());
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .39, s = add(p, new THREE.BoxGeometry(.009, .2, .006), m, Math.sin(a) * .089, -.105, Math.cos(a) * .089, false); s.rotation.y = a; }
}
/** A polished shoe with a white, buttoned spat over the ankle. */
export function spat(sk: THREE.Group, col: string): void {
  const up = tm(col), W = tm(WHITE), sole = tm('#2a1d22'); add(sk, SPH, up, 0, -.005, .015).scale.set(.082, .06, .158); add(sk, SPH, tm('#ffffff'), .03, .038, .11, false).scale.set(.014, .008, .024);
  const so = add(sk, new THREE.CylinderGeometry(.084, .086, .022, 18), sole, 0, -.045, .015); so.scale.z = 1.85; add(sk, new THREE.BoxGeometry(.1, .035, .05), sole, 0, -.045, -.105);
  add(sk, new THREE.CylinderGeometry(.078, .096, .1, 18), W, 0, .035, -.03).scale.z = 1.12; const t = add(sk, SPH, W, 0, .012, .04); t.scale.set(.07, .05, .07);
  for (const y of [.06, .02]) add(sk, SPH, tm(INK), .09, y, -.02, false).scale.setScalar(.013);
}
/** A tall black top hat with a band in your top colour. */
export function topHat(shape: THREE.Group, col: string, h: number): void {
  const g = crownOf(shape, h * .72, -.1), felt = tm(INK), b = new THREE.CylinderGeometry(.62, .62, .035, 34, 3), p = b.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = Math.abs(p.getX(i)) / .62; p.setY(i, p.getY(i) + k * k * k * .1); } b.computeVertexNormals(); add(g, b, felt, 0, 0, 0);
  add(g, new THREE.CylinderGeometry(.42, .385, .5, 30), felt, 0, .26, 0); ring(g, .415, .018, tm(darker(INK, 1.3)), .505); add(g, new THREE.CylinderGeometry(.396, .394, .1, 30, 1, true), two(col), 0, .07, 0);
}

/* ---------- the other hats ---------- */
/** A band tied at the back, its two ends hanging down. */
export function headband(shape: THREE.Group, race: string, col: string): void {
  const K = 1.12, TH = 1.0, m = two(col), P: number[] = [], I: number[] = [], N = 40;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, u = headPt(race, a, TH - .1, K), d = headPt(race, a, TH + .1, K); P.push(u.x, u.y, u.z, d.x, d.y, d.z); if (i < N) { const j = i * 2; I.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); g.setIndex(I); g.computeVertexNormals(); shape.add(mesh(g, m));
  const b = headPt(race, Math.PI, TH, K + .05), dk = tm(darker(col)); add(shape, SPH, dk, b.x, b.y, b.z).scale.set(.07, .06, .05);
  for (const e of [-1, 1]) { const t = add(shape, SPH, tm(col), b.x + e * .09, b.y - .16, b.z - .04); t.scale.set(.045, .19, .02); t.rotation.z = e * .35; }
}
/** Two golden branches that meet over the brow. */
export function laurel(shape: THREE.Group, race: string): void {
  const gold = tm(GOLD), pale = tm('#ffe28a'), K = 1.1, TH = .95; add(shape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(round(race, TH, K, 32), true), 64, .016, 5, true), tm(darker(GOLD, .85)), 0, 0, 0, false);
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) for (const up of i ? [-1, 1] : [1]) { // leaves point forward, in pairs but for the front one
    const a = e * (.3 + i * .3), to = e * Math.max(.12, .3 + i * .3 - .3), p = headPt(race, a, TH - up * .1, K + .03), q = headPt(race, to, TH - up * (i ? .22 : .12), K + .07), l = add(shape, SPH, up > 0 ? gold : pale, p.x, p.y, p.z, up > 0); l.scale.set(.045, .022, .105); l.lookAt(shape.localToWorld(q.clone())); }
}
/** Flowers all the way round, on a green ring. */
export function flowerCrown(shape: THREE.Group, race: string): void {
  const K = 1.12, TH = .88, C = ['#ff7ac6', '#fffaf0', '#ffc93c', '#8f6bff', '#ff8a6b']; add(shape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(round(race, TH, K, 32), true), 64, .035, 6, true), tm('#5aa84a'), 0, 0, 0);
  round(race, TH, K + .04, 11).forEach((p, i) => { const f = new THREE.Group(), c = C[i % C.length]; f.position.copy(p); f.scale.setScalar(i % 2 ? .85 : 1.1); shape.add(f);
    f.lookAt(shape.localToWorld(p.clone().multiplyScalar(2).setY(p.y * 1.6))); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; add(f, SPH, tm(c), Math.cos(a) * .062, Math.sin(a) * .062, 0, false).scale.set(.05, .05, .022); } add(f, SPH, tm(c === GOLD ? '#a8602f' : GOLD), 0, 0, .02, false).scale.set(.036, .036, .025);
    if (i % 2) { const l = add(shape, SPH, tm('#6fc25a'), p.x, p.y - .075, p.z, false); l.scale.set(.07, .03, .035); } });
}
/** A sand-coloured sun helmet with a scarf round it in your top colour. */
export function explorerHat(shape: THREE.Group, col: string, h: number): void {
  const g = crownOf(shape, h * .58, -.1), c = '#ead2a0', m = two(c), dk = tm(darker(c, .82));
  add(g, new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, .04, 0).scale.set(.49, .47, .48);
  const b = new THREE.CylinderGeometry(.485, .7, .12, 34, 1, true), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setZ(i, p.getZ(i) * 1.14); b.computeVertexNormals(); add(g, b, m, 0, -.01, 0, false);
  const e = ring(g, .7, .018, dk, -.07); e.scale.y = 1.14; add(g, new THREE.CylinderGeometry(.482, .5, .1, 30, 1, true), two(col), 0, .08, 0); for (const y of [.045, .1]) ring(g, .5 - y * .1, .014, tm(darker(col)), y); add(g, SPH, dk, 0, .52, 0).scale.set(.06, .04, .06);
  for (const a of [0, Math.PI / 2]) { const s = add(g, new THREE.TorusGeometry(1, .014, 5, 24, Math.PI), dk, 0, .04, 0, false); s.scale.set(.494, .474, 1); s.rotation.y = a; }
}
/** A white cap with a turned-up brim, a stripe and a ribbon in your top colour. */
export function sailorCap(shape: THREE.Group, col: string, h: number): void {
  const g = crownOf(shape, h * .74, -.16), W = tm(WHITE); add(g, SPH, W, 0, .14, 0).scale.set(.44, .17, .43);
  add(g, new THREE.CylinderGeometry(.5, .43, .17, 32, 1, true), two(WHITE), 0, .06, 0); add(g, new THREE.CylinderGeometry(.487, .468, .05, 32, 1, true), two(col), 0, .065, 0, false).scale.set(1.012, 1, 1.012); ring(g, .5, .02, W, .145);
  const rb = tm(col); for (const e of [-1, 1]) { const t = add(g, new THREE.BoxGeometry(.055, .2, .014), rb, e * .045, -.07, -.47); t.rotation.set(.2, 0, e * .22); }
}
