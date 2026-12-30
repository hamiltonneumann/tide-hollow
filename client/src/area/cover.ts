// What stands behind a hill, a wall or a house can't be seen, so it isn't drawn. Its shadow still is, because that may fall where
// you're looking. From the camera, each direction keeps how high up the view is cut off, further and further out: something is
// hidden when, in every direction it's in, its top is lower than that. It's worked out for the camera's exact place in every picture,
// so nothing pops in when you turn, and when in doubt a thing is drawn.
import * as THREE from 'three';
import { game } from '../core/state';
import { cam, scene, sun } from '../render/scene';
import { fadingNow } from '../camera/seethrough';
import { ahead, forgetAhead, gridBits, type SightGrid } from '../camera/sightgrid';
import { GN, GO } from '../world/ground';
import { tileTops } from '../world/grid';
import { FN, FW, G, GS, landY } from '../world/terrain';
import { AREA, type Live } from './state';
import { live } from './build';

/* ---------- what can hide things: the ground, and the closed insides of walls, rocks and houses ---------- */
/** Four squares to a metre: how high it's closed there, in tenths of a metre above the foot of the thing, and which thing. */
const FINE = 4; let side = 0, high = new Uint8Array(0), whose = new Uint16Array(0);
interface Owner { L: Live; base: number; off: boolean }
let owners: Owner[] = [null as any], seen = new WeakSet<Live>(), doc: unknown = null, scan = 0;
/** Things with openings to walk or look through count only where they're really closed; these move, or lie flat. */
const NEVER = new Set(['o_bridge', 'petals', 'dock', 'fishdock', 'drawbridge']);

interface Inside { x: number; z: number; cell: number; nx: number; nz: number; h: Float32Array }
const insides = new Map<string, Inside | null>(), P = new THREE.Vector3(), M = new THREE.Matrix4(), INV = new THREE.Matrix4();
/** Where a shape is closed all round, from its foot up, and how high. Air that can get in from outside doesn't count, however it gets there. */
function* insideOf(g: THREE.Object3D): Generator<void, Inside | null> {
  const ms: THREE.Mesh[] = []; let key = '';
  g.updateWorldMatrix(true, true); INV.copy(g.matrixWorld).invert();
  g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || o.userData.isOl) return; const t = [m.material].flat()[0] as any; if (!t || t.isShaderMaterial || t.transparent || t.alphaTest) return; ms.push(m); key += m.geometry.uuid + M.multiplyMatrices(INV, m.matrixWorld).elements.map(v => Math.round(v * 50)).join(); });
  if (!ms.length) return null; const was = insides.get(key); if (was !== undefined) return was;
  const pos: number[] = []; for (const m of ms) { M.multiplyMatrices(INV, m.matrixWorld); const a = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : a.count; for (let i = 0; i < n; i++) { P.fromBufferAttribute(a as THREE.BufferAttribute, ix ? ix.getX(i) : i).applyMatrix4(M); pos.push(P.x, P.y, P.z); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  yield; const s: SightGrid = yield* gridBits(geo), { nx, ny, nz, full } = s, row = nx * nz, next: number[] = []; // 2 is outside air
  const go = (i: number) => { if (!full[i]) { full[i] = 2; next.push(i); } };
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) if (!x || !z || !y || x === nx - 1 || z === nz - 1 || y === ny - 1) { if (!y && s.min.y < .1 && x && z && x < nx - 1 && z < nz - 1) continue; /* it stands on the ground: no air from below */ go(y * row + z * nx + x); }
  let n = 0; while (next.length) { if (++n % 8000 === 0) yield; const i = next.pop()!, x = i % nx, z = Math.floor(i % row / nx), y = Math.floor(i / row); if (x) go(i - 1); if (x < nx - 1) go(i + 1); if (z) go(i - nx); if (z < nz - 1) go(i + nx); if (y) go(i - row); if (y < ny - 1) go(i + row); }
  yield; const h = new Float32Array(row); let any = false;
  for (let c = 0; c < row; c++) {
    let top = -1; for (let y = 0; y < ny; y++) { const f = full[y * row + c]; if (f === 2) break; if (!f) top = y; else if (top < 0 && s.min.y + y * s.cell > .5) break; }
    const t = s.min.y + (top + 1) * s.cell; if (top >= 0 && t > 1) { h[c] = t; any = true; }
  }
  const out = any ? { x: s.min.x, z: s.min.z, cell: s.cell, nx, nz, h } : null; insides.set(key, out); return out;
}
/** Is this spot of the thing's own space closed, and up to where? */
const upTo = (i: Inside, x: number, z: number): number => { const a = Math.floor((x - i.x) / i.cell), b = Math.floor((z - i.z) / i.cell); return a < 0 || b < 0 || a >= i.nx || b >= i.nz ? 0 : i.h[b * i.nx + a]; };
/** Big enough to hide anything, and there from far off too (play.ts). */
const blocks = (L: Live): boolean => L.kind === 'obj' && !L.tree && !L.lock && L.r >= 2.2 && L.top! >= 1.5 && L.wide! >= .8 && !NEVER.has(L.k!);
/** Files a thing under the squares it closes off. */
function* put(L: Live): Generator<void, void> {
  const i = yield* insideOf(L.g); if (!i || live.get(L.id) !== L) return; yield; const { x, y, z } = L.g.position, s = L.g.scale.x, n = owners.length, c = Math.cos(L.g.rotation.y) / s, k = Math.sin(L.g.rotation.y) / s, R = Math.hypot(Math.max(Math.abs(i.x), Math.abs(i.x + i.nx * i.cell)), Math.max(Math.abs(i.z), Math.abs(i.z + i.nz * i.cell))) * s; let any = false;
  const lo = (v: number) => Math.max(0, Math.floor((v - R + GO) * FINE)), hi = (v: number) => Math.min(side - 1, Math.ceil((v + R + GO) * FINE)), e = .5 / FINE;
  for (let b = lo(z); b <= hi(z); b++) for (let a = lo(x); a <= hi(x); a++) {
    const wx = (a + .5) / FINE - GO, wz = (b + .5) / FINE - GO; let h = 99; for (const [u, v] of [[0, 0], [-e, -e], [e, -e], [-e, e], [e, e]]) { const dx = wx + u - x, dz = wz + v - z; h = Math.min(h, upTo(i, dx * c - dz * k, dx * k + dz * c)); if (!h) break; }
    if (!h || landY(wx, wz) < y - .3) continue; const q = b * side + a, t = Math.min(255, Math.floor(h * s * 10)), o = whose[q]; if (o && owners[o].base + high[q] * .1 >= y + t * .1) continue; high[q] = t; whose[q] = n; any = true;
  }
  if (any) { owners.push({ L, base: y, off: false }); fresh = true; }
}
/** Takes in what's new here, a little in every picture. */
function survey(): void {
  if (doc !== AREA.doc || side !== GN * FINE) { doc = AREA.doc; side = GN * FINE; if (high.length === side * side) { high.fill(0); whose.fill(0); } else { high = new Uint8Array(side * side); whose = new Uint16Array(side * side); } owners = [null as any]; seen = new WeakSet(); forgetAhead(); scan = 0; lights = new WeakMap(); }
  if (--scan <= 0) { scan = 40; for (const L of live.values()) if (L.top != null && !seen.has(L)) { seen.add(L); if (blocks(L)) ahead(put(L)); } }
}

/* ---------- how high the view is cut off, direction by direction ---------- */
const ROUND = 256, STEPS: number[] = []; for (let d = 2.5; d < 118; d += Math.max(.35, d * .025)) STEPS.push(d);
const N = STEPS.length, cut = new Float32Array(ROUND * N), ready = new Uint32Array(ROUND), DX = new Float32Array(ROUND), DZ = new Float32Array(ROUND), at = new THREE.Vector3(1e9); let turn = 1, fresh = true, was = '';
for (let a = 0; a < ROUND; a++) { DX[a] = Math.cos((a + .5) / ROUND * Math.PI * 2); DZ[a] = Math.sin((a + .5) / ROUND * Math.PI * 2); }
function look(a: number): void {
  ready[a] = turn; let most = -1e9; const { x, y, z } = at, dx = DX[a], dz = DZ[a];
  const h = G.hf, big = FN - .001, wide = side;
  for (let i = 0, k = a * N; i < N; i++, k++) {
    const d = STEPS[i], px = x + dx * d + GO, pz = z + dz * d + GO, u = Math.floor(px * FINE), v = Math.floor(pz * FINE);
    if (u >= 0 && v >= 0 && u < wide && v < wide) {
      const fx = Math.min(px * GS, big), fz = Math.min(pz * GS, big), p = Math.floor(fx), q = Math.floor(fz), e = fx - p, f = fz - q, w = q * FW + p, o = whose[v * wide + u];
      let y1 = (h[w] * (1 - e) + h[w + 1] * e) * (1 - f) + (h[w + FW] * (1 - e) + h[w + FW + 1] * e) * f; // the ground, as in landY
      if (o && !owners[o].off) { const w1 = owners[o].base + high[v * wide + u] * .1; if (w1 > y1) y1 = w1; }
      const t = (y1 - .15 - y) / d; if (t > most) most = t;
    }
    cut[k] = most;
  }
}
const ring = (d: number): number => { let a = -1, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (STEPS[m] <= d) a = m; else b = m; } return a; };
/** Is something this wide (from its middle) and this high (its top, in the world) quite hidden? */
function covered(x: number, z: number, r: number, top: number): boolean {
  const dx = x - at.x, dz = z - at.z, d = Math.hypot(dx, dz), i = ring(d - r - .3); if (i < 0 || d < r * 1.05) return false;
  const rise = top - at.y, t = rise / (rise > 0 ? d - r : d + r), mid = Math.atan2(dz, dx) / Math.PI / 2 * ROUND, half = Math.asin(Math.min(1, r / d)) / Math.PI / 2 * ROUND;
  for (let a = Math.floor(mid - half) - 1, e = Math.ceil(mid + half) + 1; a <= e; a++) { const q = a & ROUND - 1; if (ready[q] !== turn) look(q); if (cut[q * N + i] < t) return false; }
  return true;
}

/* ---------- leaving out what's hidden ---------- */
export let covering = false;
/** off draws everything, so a test can compare the two; out is how many things the last picture left out. */
export const COVER = { off: false, out: 0 };
export const ballCovered = (b: THREE.Sphere): boolean => covered(b.center.x, b.center.z, b.radius, b.center.y + b.radius);
let lights = new WeakMap<THREE.Object3D, boolean>(), sizes = new WeakMap<THREE.Object3D, THREE.Box3>(); const out: THREE.Object3D[] = [];
/** A lamp in it lights what's around it, so it has to stay. */
const shines = (g: THREE.Object3D): boolean => { let l = lights.get(g); if (l == null) { l = false; g.traverse(o => { if ((o as any).isLight) l = true; }); lights.set(g, l); } return l; };
const leave = (g: THREE.Object3D): void => { g.visible = false; out.push(g); };
/** Everything back, before the shadows are drawn or once the picture is. */
export function uncover(): void { if (out.length) COVER.out = out.length; for (const g of out) g.visible = true; out.length = 0; }
let ground: ReturnType<typeof tileTops> = [], drawn = -1; const EYE = new THREE.Frustum(), PV = new THREE.Matrix4(), BALL = new THREE.Sphere();
const seenAt = (x: number, y: number, z: number, r: number): boolean => { BALL.center.set(x, y, z); BALL.radius = r; return EYE.intersectsSphere(BALL); };
/** Works out what blocks the view from here, when the camera or something in the way has changed. */
function blocking(): boolean {
  if (!AREA.on || !AREA.doc || game.mode !== 'play' || game.indoor) return false;
  survey(); const c = cam.position; let faded = ''; for (const g of fadingNow()) faded += g.id + ',';
  if (fresh || at.distanceToSquared(c) > 1e-6 || faded !== was) {
    fresh = false; was = faded; at.copy(c); turn++; const thin = new Set(fadingNow()); // you can see through these
    const u = Math.floor((c.x + GO) * FINE), v = Math.floor((c.z + GO) * FINE), o = u >= 0 && v >= 0 && u < side && v < side ? whose[v * side + u] : 0;
    for (let i = 1; i < owners.length; i++) { const w = owners[i]; w.off = thin.has(w.L.g) || !w.L.g.parent || i === o && c.y < w.base + high[v * side + u] * .1 + .5; } // from inside a wall you look right out of it
  }
  return c.y >= landY(c.x, c.z);
}
/** Just before a picture: what can't be seen in it is left out. */
export function cover(eye: THREE.Camera): void {
  uncover(); covering = false; if (eye !== cam || COVER.off) return; EYE.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  if (drawn !== game.mapV) { drawn = game.mapV; ground = tileTops(); }
  covering = blocking(); // the ground goes by the corners of its squares: three.js goes by a ball around each, which touches the picture long before the square does
  for (const t of ground) if (!t.q.some(q => EYE.intersectsBox(q.box) && !(covering && covered(q.x, q.z, q.r, q.top + .05)))) leave(t.m);
  if (!covering) return;
  for (const L of live.values()) if (L.kind !== 'npc' && L.g.visible && L.top != null && seenAt(L.x, L.g.position.y + L.top / 2, L.z, Math.max(L.top, L.wide! * 1.45)) && covered(L.x, L.z, L.wide! * 1.45 + .3, L.g.position.y + L.top + (L.tick ? 2 : .4)) && !shines(L.g)) leave(L.g);
  for (const g of scene.children) if (g.userData.blink && g.visible) { // people and creatures
    let b = sizes.get(g); if (!b) { b = new THREE.Box3().setFromObject(g); b.translate(P.copy(g.position).negate()); sizes.set(g, b); } const r = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.5 + .5; // arms and tails swing about
    if (seenAt(g.position.x, g.position.y + b.max.y / 2, g.position.z, r + b.max.y) && covered(g.position.x, g.position.z, r, g.position.y + b.max.y * 1.3 + .5) && !shines(g)) leave(g);
  }
}
{ // three.js decides what's in the picture first, then draws the shadows, and asks the sun where they fall in between
  const s = sun.shadow, go = s.updateMatrices; s.updateMatrices = function (l: any) { uncover(); return go.call(this, l); };
  const after = scene.onAfterRender; scene.onAfterRender = (...a) => { uncover(); after.apply(scene, a); };
}
