// PREVIEW: bends finished buildings out of square. Takes a building's group and reshapes every piece together, so doors, windows and trims stay on.
import * as THREE from 'three';
import { mesh } from '../render/materials';
import { join } from '../entities/slim';
import { mulberry } from '../core/util';

type Geo = THREE.BufferGeometry;
export interface Frame { /** half width and depth of the walls, where the middle of them is, how high the eaves and the top of the roof are */ w: number; d: number; z: number; eave: number; top: number; /** which way the ridge runs */ ridge: 'x' | 'z' | '' }
export interface Look { crook: number; soft: number; grown: number }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), ss = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** A box with its edges rounded off. */
function roundBox(p: { width: number; height: number; depth: number }, r: number): Geo {
  const n = (s: number) => 5 + Math.min(6, Math.round(s / .7)), N = [n(p.width), n(p.height), n(p.depth)], g = new THREE.BoxGeometry(p.width, p.height, p.depth, N[0], N[1], N[2]), q = g.attributes.position, uv = g.attributes.uv, nm = g.attributes.normal, H = [p.width / 2, p.height / 2, p.depth / 2];
  const lay = (v: number, h: number, k: number) => { const i = Math.round((v / h + 1) / 2 * k), f = [0, .45]; return i < 2 ? -h + f[i] * r : i > k - 2 ? h - f[k - i] * r : -h + r + (i - 2) / Math.max(1, k - 4) * (2 * h - 2 * r); };
  for (let i = 0; i < q.count; i++) {
    const P = [q.getX(i), q.getY(i), q.getZ(i)].map((v, a) => lay(v, H[a], N[a])), ax = Math.abs(nm.getX(i)) > .5 ? 0 : Math.abs(nm.getY(i)) > .5 ? 1 : 2, sg = [nm.getX(i), nm.getY(i), nm.getZ(i)][ax];
    const [a, b, fa] = ax === 0 ? [2, 1, -sg] : ax === 1 ? [0, 2, 1] : [0, 1, sg]; uv.setXY(i, (fa * P[a] / H[a] + 1) / 2, ((ax === 1 ? -sg : 1) * P[b] / H[b] + 1) / 2);
    const c = P.map((v, a) => clamp(v, -H[a] + r, H[a] - r)), d = P.map((v, a) => v - c[a]), l = Math.hypot(d[0], d[1], d[2]); if (l > 1e-6) q.setXYZ(i, c[0] + d[0] / l * r, c[1] + d[1] / l * r, c[2] + d[2] / l * r); else q.setXYZ(i, P[0], P[1], P[2]);
  } return g;
}
/** Cuts long edges in half until none is longer than len. Neighbours cut the same edges, so no gaps open. */
function finer(g: Geo, len: number, M: THREE.Matrix4): { pos: THREE.Vector3[]; rest: Record<string, number[][]> } {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, names = ['uv', 'color'].filter(k => q.attributes[k]); type V = { p: THREE.Vector3; r: number[][] };
  const at = (i: number): V => ({ p: new THREE.Vector3().fromBufferAttribute(p as any, i).applyMatrix4(M), r: names.map(k => { const a = q.attributes[k]; return Array.from({ length: a.itemSize }, (_, j) => (a.array as any)[i * a.itemSize + j]); }) });
  const mid = (a: V, b: V): V => ({ p: a.p.clone().add(b.p).multiplyScalar(.5), r: a.r.map((l, k) => l.map((v, j) => (v + b.r[k][j]) / 2)) }); let T: V[][] = []; for (let i = 0; i < p.count; i += 3) T.push([at(i), at(i + 1), at(i + 2)]);
  for (let n = 0; n < 5; n++) { let cut = false; const out: V[][] = [];
    for (const t of T) { const L = [0, 1, 2].map(i => t[i].p.distanceTo(t[(i + 1) % 3].p) > len), c = +L[0] + +L[1] + +L[2]; if (!c) { out.push(t); continue; } cut = true;
      if (c === 3) { const [a, b, d] = t, x = mid(a, b), y = mid(b, d), z = mid(d, a); out.push([a, x, z], [x, b, y], [z, y, d], [x, y, z]); continue; }
      if (c === 1) { const i = L.indexOf(true), a = t[i], b = t[(i + 1) % 3], d = t[(i + 2) % 3], x = mid(a, b); out.push([a, x, d], [x, b, d]); continue; }
      const i = L.indexOf(false), a = t[i], b = t[(i + 1) % 3], d = t[(i + 2) % 3], y = mid(b, d), z = mid(d, a); out.push([y, d, z], [a, b, y], [a, y, z]); }
    T = out; if (!cut) break; }
  const F = T.flat(); return { pos: F.map(v => v.p.clone()), rest: Object.fromEntries(names.map((k, j) => [k, F.map(v => v.r[j])])) };
}
/** Normals shared between faces that meet at less than the given angle. */
function normals(pos: THREE.Vector3[], deg: number): THREE.Vector3[] {
  const F: THREE.Vector3[] = [], by = new Map<string, number[]>(), cos = Math.cos(deg * Math.PI / 180), A = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 3) F.push(A.subVectors(pos[i + 1], pos[i]).cross(B.subVectors(pos[i + 2], pos[i])).clone()); const U = F.map(f => f.clone().normalize());
  const key = (v: THREE.Vector3) => Math.round(v.x * 500) + ',' + Math.round(v.y * 500) + ',' + Math.round(v.z * 500); pos.forEach((v, i) => { const k = key(v), l = by.get(k); if (l) l.push(i / 3 | 0); else by.set(k, [i / 3 | 0]); });
  return pos.map((v, i) => { const me = i / 3 | 0, n = new THREE.Vector3(); for (const f of by.get(key(v))!) if (U[f].dot(U[me]) >= cos) n.add(F[f]); return n.lengthSq() > 1e-12 ? n.normalize() : U[me].clone(); });
}

/** Moves one point of the building. */
function bend(p: THREE.Vector3, f: Frame, L: Look, s: number[]): void {
  let { x, y, z } = p; z -= f.z; const t = clamp(y / f.eave, 0, 1), roof = Math.max(0, (y - f.eave) / (f.top - f.eave)), rt = Math.min(1, roof);
  if (L.soft) { const k = L.soft;
    const u = clamp(x / f.w, -1.15, 1.15), v = clamp(z / f.d, -1.15, 1.15), c = .36 * k, x1 = x * Math.sqrt(1 - c * v * v * Math.min(1, u * u * 1.2)), z1 = z * Math.sqrt(1 - c * u * u * Math.min(1, v * v * 1.2)); x = x1; z = z1; // the corners come in
    const fat = 1 + k * .085 * Math.sin(Math.PI * Math.min(1, y / (f.eave * 1.05))) * (y < f.eave * 1.05 ? 1 : 0); x *= fat; z *= 1 + (fat - 1) * .75;
    if (f.ridge === 'x') x *= 1 - .13 * k * rt; if (f.ridge === 'z') z *= 1 - .07 * k * rt;
    const h = f.top - f.eave; if (roof > 0) { const round = (q: number) => q < .45 ? q * 1.16 : (() => { const w = Math.min(1, (q - .45) / .55); return .522 + .638 * (w - w * w / 2); })(); y += k * (round(rt) - rt) * h; }
  }
  if (L.crook) { const k = L.crook, H = f.top - f.eave;
    const wide = 1 + k * (.1 * ss(.25, 1, t) - .07 * Math.sin(Math.PI * clamp(t * 1.15, 0, 1))) * (1 - .55 * rt); x *= wide; z *= 1 + (wide - 1) * .5; // narrow below, wide above
    const out = Math.max(Math.abs(x) / f.w, Math.abs(z) / f.d); if (y > f.eave - .7 && f.ridge !== 'x' && out > .9) y += k * .2 * ss(.95, 1.35, out); // eaves that kick up
    y += k * .24 * rt * H * (f.ridge ? .7 : 1.25); // a steeper roof
    if (f.ridge) { const e = clamp((f.ridge === 'x' ? x / f.w : z / f.d), -1.2, 1.2); y += k * .24 * (e * e - .55) * rt; } // that sags along its ridge
    const a = s[0] * k * .085 * (t + rt * .8), cs = Math.cos(a), sn = Math.sin(a); [x, z] = [x * cs + z * sn, -x * sn + z * cs];
    const big = clamp(1.9 / f.w, .55, 1.1); x += s[1] * k * big * (.15 * t * t + .34 * rt * rt); z += s[2] * k * .1 * rt * rt; y += k * (s[1] * .035 * x * t + .045 * Math.sin(x * 1.7 + s[3]) * t * (1 - rt)); // leaning, and nothing quite level
  }
  p.set(x, y, z + f.z);
}
const seeded = (seed: number) => { const r = mulberry(seed * 7919 + 13), e = r() < .5 ? -1 : 1; return [r() < .5 ? -1 : 1, e, r() - .5, r() * 6.28]; };

/** Reshapes a finished building. */
export function shapely(g: THREE.Group, f: Frame, L: Look, seed = 1): { before: number; after: number } {
  const s = seeded(seed), inv = new THREE.Matrix4(), M = new THREE.Matrix4(); let before = 0, after = 0; const home = g.matrix.clone(); const P = g.parent; if (P) P.remove(g); const pos = g.position.clone(), rot = g.rotation.clone(), sc = g.scale.clone(); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1); g.updateMatrixWorld(true);
  const ms: THREE.Mesh[] = []; g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.isOl && m.name !== 'smoke') ms.push(m); });
  for (const m of ms) before += ((m.geometry as Geo).index || m.geometry.attributes.position).count / 3; if (!L.crook && !L.soft) after = before;
  if (L.crook || L.soft) for (const m of ms) { let geo = m.geometry as Geo; M.copy(m.matrixWorld); inv.copy(M).invert(); const b = geo.type === 'BoxGeometry' && !Array.isArray(m.material) ? (geo as THREE.BoxGeometry).parameters : null;
    if (L.soft > .3 && b) { const small = Math.min(b.width, b.height, b.depth), r = Math.min(.2 * L.soft, small * .42), big = Math.max(b.width, b.height, b.depth); if (big > .9 && small > .08) geo = roundBox(b, r); }
    const groups = Array.isArray(m.material) ? geo.groups : null; if (groups) { after += 12; continue; } // signs with words stay flat: they're moved as a whole below
    const q = finer(geo, .8, M); for (const p of q.pos) bend(p, f, L, s); const n = normals(q.pos, L.soft > .5 ? 72 : 38), out = new THREE.BufferGeometry(), A: number[] = [], B: number[] = []; const nm = new THREE.Matrix3().getNormalMatrix(inv);
    q.pos.forEach((p, i) => { p.applyMatrix4(inv); A.push(p.x, p.y, p.z); const v = n[i].applyMatrix3(nm).normalize(); B.push(v.x, v.y, v.z); });
    out.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(B, 3)); for (const k in q.rest) out.setAttribute(k, new THREE.Float32BufferAttribute(q.rest[k].flat(), q.rest[k][0].length)); after += q.pos.length / 3; m.geometry = out; for (const c of m.children) if (c.userData.isOl) (c as THREE.Mesh).geometry = out; }
  if (L.crook || L.soft) for (const m of ms) if (Array.isArray(m.material)) { const a = new THREE.Vector3(-.5, 0, 0).applyMatrix4(m.matrixWorld), b = new THREE.Vector3(.5, 0, 0).applyMatrix4(m.matrixWorld), c = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld); for (const v of [a, b, c]) bend(v, f, L, s); m.position.add(c.clone().sub(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld))); m.position.z += .05; m.rotation.z += Math.atan2(b.y - a.y, b.x - a.x); }
  if (L.grown) { const e = extras(f, L.grown, seed); e.updateMatrixWorld(true); if (L.crook || L.soft) { const geo = e.geometry, p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as any, i); bend(v, f, L, s); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); } after += e.geometry.attributes.position.count / 3; g.add(e); }
  g.position.copy(pos); g.rotation.copy(rot); g.scale.copy(sc); g.updateMatrixWorld(true); if (P) P.add(g); void home; return { before, after };
}

/* ---------- the things that gather round a house people live in ---------- */
const plantMat = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true });
function extras(f: Frame, _k: number, seed: number): THREE.Mesh {
  const r = mulberry(seed * 31 + 5), list: { g: Geo; c: THREE.Color; M: THREE.Matrix4 }[] = [], front = f.z + f.d, E = new THREE.Euler(), side = seed % 2 ? 1 : -1, hall = f.w > 3;
  const put = (g: Geo, c: string, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], rot: [number, number, number] = [0, 0, 0]) => list.push({ g: g.index ? g.toNonIndexed() : g, c: new THREE.Color(c), M: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(E.set(...rot)), new THREE.Vector3(...s)) });
  const ico = new THREE.IcosahedronGeometry(1, 0), ico1 = new THREE.DodecahedronGeometry(1, 0), box = new THREE.BoxGeometry(1, 1, 1), rod = new THREE.CylinderGeometry(1, 1, 1, 8), S = ['#b3aca2', '#9d968b', '#c7c0b5', '#a8a095'], G = ['#5fae4c', '#4f9a42', '#74b85a', '#86c463'];
  const W = f.w, D = f.d;
  // field stones round the foot of the walls, two rows high and never the same
  const stones = (len: number, at: (u: number) => [number, number, number], skip: (u: number) => boolean) => { for (const row of [0, 1]) for (let u = -len + (row ? .2 : .05); u < len;) { const w = .2 + r() * .17; if (!skip(u + w) && !(row && r() < .3)) { const [x, z, a] = at(u + w); put(ico1, S[Math.floor(r() * 4)], x, .15 + row * .25, z, [w * 1.05, .15 + r() * .05, .13], [0, a, (r() - .5) * .3]); } u += w * 1.9; } };
  const door = hall ? 2.9 : .75; stones(W, u => [u, front, 0], u => Math.abs(u) < door); stones(D, u => [W, f.z + u, Math.PI / 2], () => false); stones(D, u => [-W, f.z + u, Math.PI / 2], () => false);
  // corner stones up the walls, long and short
  for (const e of [-1, 1]) for (let y = .62, i = 0; y < f.eave - .25; y += .3, i++) if (r() < .8) put(box, S[i % 4], e * (W - (i % 2 ? .1 : .04)), y, front - (i % 2 ? .02 : .1), [i % 2 ? .36 : .24, .24, i % 2 ? .2 : .36], [0, (r() - .5) * .12, (r() - .5) * .1]);
  // ivy up one corner and along under the eaves
  const ivy = (x: number, y: number, z: number, s: number) => put(ico, G[Math.floor(r() * 4)], x, y, z, [s, s * .8, s * .55], [r() * 3, r() * 3, r() * 3]);
  for (let i = 0; i < 30; i++) { const y = .15 + i / 30 * (f.eave + .05), sp = .42 * (1 - y / f.eave * .35); ivy(side * (W - r() * sp + .02), y, front + .05, .13 + r() * .1); if (i % 2) ivy(side * (W + .05), y, front - r() * sp * 1.3, .13 + r() * .1); }
  for (let i = 0; i < 12; i++) ivy(side * (W - .15 - i * .075 * (hall ? 2 : 1)), f.eave - .06 - r() * .16 - (i % 4 === 0 ? .15 : 0), front + .07, .1 + r() * .07); for (let i = 0; i < 7; i++) put(ico, ['#ff9ec7', '#fff3a8', '#ffffff'][i % 3], side * (W - r() * .35), .6 + i * .3, front + .16, [.055, .055, .055]);
  // a little roof over the door on two bent posts, or none where there's a porch already
  if (!hall && f.ridge !== 'z') { for (const e of [-1, 1]) { put(rod, '#8b5a3c', e * .78, 1.14, front + .62, [.055, 2.3, .055], [0, 0, e * .05]); put(box, '#a8703f', e * .37, 2.55, front + .32, [.98, .09, .85], [0, 0, -e * .42]); for (let i = 0; i < 3; i++) put(box, i % 2 ? '#8b5a3c' : '#b98458', e * (.16 + i * .28), 2.64 - i * .125, front + .32 + (r() - .5) * .08, [.26, .05, .9], [0, (r() - .5) * .08, -e * .42]); } put(box, '#8b5a3c', 0, 2.37, front + .7, [1.5, .09, .09]); }
  // moss on the roof, flower tubs, a barrel and logs by the wall
  for (const e of [-1, 1]) { const x = hall ? e * 3.3 : e * 1.36, z = front + (hall ? .75 : .34); put(rod, '#a8703f', x, .17, z, [.24, .34, .24]); put(rod, '#6b4a38', x, .28, z, [.255, .05, .255]); for (let i = 0; i < 5; i++) put(ico, G[i % 4], x + Math.cos(i * 1.26) * .13, .43, z + Math.sin(i * 1.26) * .13, [.14, .13, .14], [i, i, 0]); for (let i = 0; i < 5; i++) put(ico, e * side > 0 ? ['#ff7ac6', '#ffc93c'][i % 2] : ['#ff6b5b', '#ffffff'][i % 2], x + Math.cos(i * 1.26 + .5) * .15, .56, z + Math.sin(i * 1.26 + .5) * .13, [.07, .07, .07]); }
  for (let i = 0; i < 6; i++) { const row = i < 3 ? 0 : i < 5 ? 1 : 2, k = i < 3 ? i : i < 5 ? i - 3 + .5 : 1; put(rod, ['#a8703f', '#8b5a3c', '#b98458'][i % 3], -side * (W + .2), .13 + row * .2, f.z - .5 + k * .24, [.115, .6, .115], [0, 0, Math.PI / 2]); }
  const m = mesh(join(list), plantMat); m.name = 'grown'; return m;
}
