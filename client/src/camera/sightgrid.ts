// Which parts of a shape are solid, as a coarse grid of little boxes: enough to tell whether it stands between the camera
// and you, and cheap enough to ask many times a second. A gate's opening stays open, and so does the space under a tower.
import * as THREE from 'three';

export interface SightGrid { min: THREE.Vector3; cell: number; nx: number; ny: number; nz: number; full: Uint8Array }
/** How many boxes the longest side is cut into: about 20 cm each, within reason. */
const fine = (size: number) => Math.max(24, Math.min(48, Math.ceil(size / .2)));

/** Every box a face of the shape passes through. */
export function gridOf(geo: THREE.BufferGeometry): SightGrid { const w = gridBits(geo); for (;;) { const r = w.next(); if (r.done) return r.value; } }
/** The same, stopping for breath every so often. */
export function* gridBits(geo: THREE.BufferGeometry): Generator<void, SightGrid> {
  const p = geo.attributes.position, ix = geo.index, box = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute), size = box.getSize(new THREE.Vector3());
  const most = Math.max(size.x, size.y, size.z, .01), FINE = fine(most), cell = most / FINE, n = (v: number) => Math.min(FINE, Math.floor(v / cell) + 1), nx = n(size.x), ny = n(size.y), nz = n(size.z);
  const g: SightGrid = { min: box.min, cell, nx, ny, nz, full: new Uint8Array(nx * ny * nz) }, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
  const count = ix ? ix.count : p.count, at = (i: number) => ix ? ix.getX(i) : i;
  let spots = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    a.fromBufferAttribute(p as THREE.BufferAttribute, at(i)); b.fromBufferAttribute(p as THREE.BufferAttribute, at(i + 1)); c.fromBufferAttribute(p as THREE.BufferAttribute, at(i + 2));
    const k = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / cell * 1.4)); // spots across the face, closer together than the boxes
    for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { q.copy(a).multiplyScalar((k - u - v) / k).addScaledVector(b, u / k).addScaledVector(c, v / k); mark(g, q); }
    spots += k * k / 2 + 6; if (spots > 1500) { spots = 0; yield; }
  }
  return g;
}
/* ---------- worked out ahead of time, a little in every picture, so walking up to a house never stops the game ---------- */
const first: Generator<void, void>[] = [], then: Generator<void, void>[] = [];
export function ahead(job: Generator<void, void>, soon = false): void { (soon ? first : then).push(job); }
export function workAhead(ms = 1): void { const end = performance.now() + ms; do { const q = first.length ? first : then; if (!q.length) return; if (q[0].next().done) q.shift(); } while (performance.now() < end); }
export function forgetAhead(): void { then.length = 0; }
const slot = (v: number, n: number) => Math.min(n - 1, Math.floor(v));
function mark(g: SightGrid, q: THREE.Vector3): void { g.full[(slot((q.y - g.min.y) / g.cell, g.ny) * g.nz + slot((q.z - g.min.z) / g.cell, g.nz)) * g.nx + slot((q.x - g.min.x) / g.cell, g.nx)] = 1; }

/** Does the straight line from one spot to another (in the shape's own space) meet anything solid? */
export function meets(g: SightGrid, a: THREE.Vector3, b: THREE.Vector3): boolean {
  const s = g.cell, ax = (a.x - g.min.x) / s, ay = (a.y - g.min.y) / s, az = (a.z - g.min.z) / s, dx = (b.x - a.x) / s, dy = (b.y - a.y) / s, dz = (b.z - a.z) / s;
  let t0 = 0, t1 = 1; // only the stretch inside the grid
  for (const [o, d, n] of [[ax, dx, g.nx], [ay, dy, g.ny], [az, dz, g.nz]]) {
    if (Math.abs(d) < 1e-9) { if (o < 0 || o > n) return false; continue; }
    const p = -o / d, q = (n - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) return false;
  }
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) * (t1 - t0) * 2));
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n, x = Math.floor(ax + dx * t), y = Math.floor(ay + dy * t), z = Math.floor(az + dz * t);
    if (x >= 0 && y >= 0 && z >= 0 && x < g.nx && y < g.ny && z < g.nz && g.full[(y * g.nz + z) * g.nx + x]) return true;
  }
  return false;
}

/** The spots on someone that ought to be in view: hips, head, and (for you) an elbow either side as the camera sees them. Each is
    a step nearer the camera than they are, so what they're leaning against doesn't count. */
export function body(C: THREE.Vector3, p: { x: number; y: number; z: number }, out: THREE.Vector3[]): THREE.Vector3[] {
  const d = Math.hypot(p.x - C.x, p.z - C.z) || 1, fx = (C.x - p.x) / d, fz = (C.z - p.z) / d, x = p.x + fx * .3, z = p.z + fz * .3, up = (C.y - p.y) / d * .3;
  out[0].set(x, p.y + .6 + up, z); out[1].set(x, p.y + 1.3 + up, z); if (out.length > 2) { out[2].set(x - fz * .32, p.y + .72 + up, z + fx * .32); out[3].set(x + fz * .32, p.y + .72 + up, z - fx * .32); }
  return out;
}
