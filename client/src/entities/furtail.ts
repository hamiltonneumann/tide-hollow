// Tails (hamilton 2026-12-29: one piece with fur round it, not a string of balls). A smooth tube follows a curve, and rows of little
// pointed locks grow out of it, lying back towards the tip. The locks take their light from the tube, so they read as fur and not
// as spikes, and their colour from where they're rooted, so stripes blend into each other with ragged edges.
import * as THREE from 'three';
import { mulberry } from '../core/util';
import { tm } from '../render/materials';

export interface Fur {
  /** the middle of the tail, from the body to the tip */ pts: [number, number, number][];
  /** how thick it is without fur, at 0 (the body) to 1 (the tip) */ r: (t: number) => number;
  /** its colour there; `up` is 1 on top and -1 underneath */ col: (t: number, up: number) => string;
  /** how long the fur is */ len: number; /** how far it stands out, 0 to 1 */ lift?: number; rows?: number; round?: number; seed?: number;
}
/** The tail, and a smooth shape for its ink line: the locks poke out past the line, so the edge is ragged but there's no ink between them. */
export function furTail(f: Fur): { g: THREE.BufferGeometry; ink: THREE.BufferGeometry } {
  const { pts, r, col, len, lift = .35, rows = 18, round = 11, seed = 7 } = f, R = mulberry(seed), V = THREE.Vector3, curve = new THREE.CatmullRomCurve3(pts.map(p => new V(...p))), side = new V(1, 0, 0), size = curve.getLength();
  const pos: number[] = [], nor: number[] = [], cs: number[] = [], idx: number[] = [], c = new THREE.Color();
  const put = (p: THREE.Vector3, n: THREE.Vector3, k: string, l: number) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); c.copy(tm(k).color).multiplyScalar(l); cs.push(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)); return pos.length / 3 - 1; };
  /** The middle, the way it runs and the way out at `a` round it. The tail only bends up and down, so sideways is always x. */
  const at = (t: number, a: number) => { const m = curve.getPointAt(t), along = curve.getTangentAt(t), top = new V().crossVectors(side, along).normalize(), out = side.clone().multiplyScalar(Math.sin(a)).addScaledVector(top, Math.cos(a)); return { m, along, out }; };
  const N = 22, K = 12, ring = (i: number) => i * (K + 1);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const t = i / N, a = j / K * Math.PI * 2, { m, out } = at(t, a); put(m.addScaledVector(out, r(t)), out, col(t, Math.cos(a)), 1); }
  const face = (a: number, b: number, d: number, to?: THREE.Vector3) => { // whichever way round faces outwards
    const P = (i: number, s: number[]) => new V(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]), A = P(a, pos), q = P(b, pos).sub(A).cross(P(d, pos).sub(A)); if (q.dot(to || P(a, nor).add(P(b, nor)).add(P(d, nor))) < 0) idx.push(a, d, b); else idx.push(a, b, d); };
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = ring(i) + j, b = a + K + 1; face(a, a + 1, b); face(a + 1, b + 1, b); }
  const inkN = pos.length, end = at(1, 0);
  const ink = new THREE.BufferGeometry(), ip = pos.slice(0, inkN), iN = nor.slice(0, inkN), ix = [...idx]; for (let i = 0; i < inkN; i++) ip[i] += iN[i] * len * lift * .55;
  // both close to a point at the tip
  const tipN = inkN / 3, cap: number[] = []; for (let j = 0; j < K; j++) { const a = ring(N) + j; cap.push(...(idx[1] === 1 ? [a, a + 1, tipN] : [a + 1, a, tipN])); }
  ip.push(...end.m.clone().addScaledVector(end.along, len * .75).toArray()); iN.push(...end.along.toArray()); ix.push(...cap); put(end.m.addScaledVector(end.along, len * .5), end.along, col(1, 0), 1); idx.push(...cap);
  ink.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); ink.setAttribute('normal', new THREE.Float32BufferAttribute(iN, 3)); ink.setIndex(ix);
  const lock = (t: number, a: number, L: number, up: number) => {
    const { m, along, out } = at(t, a), root = m.addScaledVector(out, r(t) * .82), across = new V().crossVectors(along, out).normalize(), w = L * .3, k = col(Math.min(1, Math.max(0, t + L / size * .5 + (R() - .5) * .025)), Math.cos(a)), l = .95 + R() * .09;
    const mid = root.clone().addScaledVector(along, L * .5).addScaledVector(out, L * up * .75), tip = root.clone().addScaledVector(along, L).addScaledVector(out, L * up * .8).addScaledVector(across, (R() - .5) * L * .3);
    const lean = (s: number) => out.clone().addScaledVector(across, s).normalize(), n = pos.length / 3;
    put(root.clone().addScaledVector(across, -w), lean(-.3), k, l); put(root.clone().addScaledVector(across, w), lean(.3), k, l); put(mid.clone().addScaledVector(across, -w * .8), lean(-.3), k, l); put(mid.clone().addScaledVector(out, w * .3), out, k, l * 1.02); put(mid.clone().addScaledVector(across, w * .8), lean(.3), k, l); put(tip, out, k, l * 1.05);
    const down = out.clone().negate(), under = put(mid.clone().addScaledVector(out, -w * .5), out, k, l * .95);
    face(n, n + 1, n + 3); face(n, n + 3, n + 2); face(n + 1, n + 4, n + 3); face(n + 2, n + 3, n + 5); face(n + 3, n + 4, n + 5);
    face(n + 2, under, n + 5, down); face(n + 4, under, n + 5, down);
  };
  for (let i = 0; i < rows; i++) for (let j = 0; j < round; j++) { const t = (i + .3 + R() * .5) / rows; lock(Math.min(.97, t), (j + (i % 2) / 2 + (R() - .5) * .5) / round * Math.PI * 2, len * (.8 + R() * .45) * Math.min(1, .55 + t * 2.5), lift * (.7 + R() * .6)); }
  for (let j = 0; j < 9; j++) lock(.985, j / 9 * Math.PI * 2, len * (1 + R() * .35), lift * .15); // the point at the end
  const g = new THREE.BufferGeometry(); for (const [n, l] of [['position', pos], ['normal', nor], ['color', cs]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(l, 3)); g.setIndex(idx); return { g, ink };
}
