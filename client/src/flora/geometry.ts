// Building plant shapes out of tubes and soft lumpy blobs, from Christian Reed's Forest walk (src/core/geometry.js).
import * as THREE from 'three';
import { noise2 } from './random';

/** A colour from its hex, in linear light. Forest walk mixes its colours that way; build() turns them back for this game's renderer. */
export const lin = (hex: number): THREE.Color => new THREE.Color(hex).convertSRGBToLinear();

/** Everything is gathered as plain position / normal / colour lists and becomes one geometry (one draw call). */
export class GeoBuilder {
  pos: number[] = []; nor: number[] = []; col: number[] = []; idx: number[] = [];
  get count(): number { return this.pos.length / 3; }
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color): number {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c.r, c.g, c.b);
    return this.count - 1;
  }
  tri(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
  addGeometry(geo: THREE.BufferGeometry, colour: (x: number, y: number, z: number, ny: number) => THREE.Color): void {
    const base = this.count, p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
      this.vertex(x, y, z, n.getX(i), ny, n.getZ(i), colour(x, y, z, ny));
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
  }
  build(scale = 1): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), c = new THREE.Color();
    for (let i = 0; i < this.col.length; i += 3) c.setRGB(this.col[i], this.col[i + 1], this.col[i + 2]).convertLinearToSRGB().toArray(this.col, i);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    if (scale !== 1) g.scale(scale, scale, scale);
    g.computeBoundingSphere();
    return g;
  }
}

/** A tapered tube along a list of points, closed at the far end: trunks, roots and branches. */
export function addTube(b: GeoBuilder, pts: THREE.Vector3[], radii: number[], sides: number,
  colour: (t: number, angle: number) => THREE.Color, radiusFn?: (t: number, angle: number) => number): void {
  const n = pts.length, tangent = new THREE.Vector3(), normal = new THREE.Vector3(), binormal = new THREE.Vector3();
  const rings: number[][] = [];
  let prev: THREE.Vector3 | null = null;
  for (let i = 0; i < n; i++) {
    if (i < n - 1) tangent.subVectors(pts[i + 1], pts[i]).normalize(); else tangent.subVectors(pts[i], pts[i - 1]).normalize();
    if (!prev) normal.crossVectors(Math.abs(tangent.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), tangent).normalize();
    else normal.copy(prev).addScaledVector(tangent, -prev.dot(tangent)).normalize(); // carried along, so the tube never twists
    prev = normal.clone();
    binormal.crossVectors(tangent, normal).normalize();
    const ring: number[] = [], t = i / (n - 1);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nx = normal.x * ca + binormal.x * sa, ny = normal.y * ca + binormal.y * sa, nz = normal.z * ca + binormal.z * sa;
      const r = radii[i] * (radiusFn ? radiusFn(t, a) : 1);
      ring.push(b.vertex(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r, nx, ny, nz, colour(t, a)));
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) {
    const a = rings[i][s], c = rings[i][(s + 1) % sides], d = rings[i + 1][s], e = rings[i + 1][(s + 1) % sides];
    b.tri(a, d, c); b.tri(c, d, e);
  }
  const last = pts[n - 1], r = radii[n - 1] * .6, ring = rings[n - 1];
  const tip = b.vertex(last.x + tangent.x * r, last.y + tangent.y * r, last.z + tangent.z * r, tangent.x, tangent.y, tangent.z, colour(1, 0));
  for (let s = 0; s < sides; s++) b.tri(ring[s], tip, ring[(s + 1) % sides]);
}

/** A soft lumpy ball, for canopies and bushes. */
export function blobGeometry(radius: number, detail: number, seed: number, lumpiness = .22, squash = 1): THREE.BufferGeometry {
  const p = new THREE.IcosahedronGeometry(1, detail).attributes.position;
  // weld the corners the triangles share, so the lumps stay seamless
  const seen = new Map<string, number>(), out: number[] = [], idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
    const key = `${Math.round(x * 1e4)}_${Math.round(y * 1e4)}_${Math.round(z * 1e4)}`;
    let id = seen.get(key);
    if (id === undefined) {
      const n = noise2(x * 1.7 + y * .9 + seed, z * 1.7 - y * .6 + seed * .37, seed) + .5 * noise2(x * 3.9 + seed, z * 3.9 + y * 2.1, seed + 3);
      const r = radius * (1 + n * lumpiness);
      id = out.length / 3; out.push(x * r, y * r * squash, z * r); seen.set(key, id);
    }
    idx.push(id);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
