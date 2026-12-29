// A character is built from 40 to 60 little pieces, each with an inked outline, and every piece used to be its own draw (and
// another for its shadow). Only a few parts actually move: the head, the body, two legs, two arms. This joins the pieces of
// each moving part into one, with the colours stored in the points, so it looks the same and a crowd draws several times faster.
import * as THREE from 'three';
import { charInk } from '../render/materials';
import { grainCharMat } from '../render/grainmat';
import type { Char } from '../core/types';

/** One of the original pieces, kept so a beaten enemy can still burst into them. */
export interface Bit { g: THREE.BufferGeometry; m: THREE.Material; at: THREE.Object3D; M: THREE.Matrix4; r: number }
interface Piece { g: THREE.BufferGeometry; M: THREE.Matrix4; c: THREE.Color | null }

const mats: (THREE.Material | null)[] = [null, null];
const matOf = (two: boolean): THREE.Material => mats[+two] || (mats[+two] = grainCharMat(new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, side: two ? THREE.DoubleSide : THREE.FrontSide })));

/** What joined pieces are drawn with: their colours are in their points. */
export const pieceMat = (two = false): THREE.Material => matOf(two);

/** Joins pieces into one geometry in their part's own space. */
export function join(ps: Piece[]): THREE.BufferGeometry {
  let n = 0, ni = 0; for (const p of ps) { const c = p.g.attributes.position.count; n += c; ni += p.g.index ? p.g.index.count : c; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = ps[0].c ? new Float32Array(n * 3) : null, idx = new (n > 65535 ? Uint32Array : Uint16Array)(ni);
  const v = new THREE.Vector3(), N = new THREE.Matrix3(); let a = 0, b = 0;
  for (const p of ps) {
    const P = p.g.attributes.position, Q = p.g.attributes.normal, own = p.g.attributes.color, ix = p.g.index, cnt = ix ? ix.count : P.count, flip = p.M.determinant() < 0; N.getNormalMatrix(p.M);
    for (let i = 0; i < P.count; i++) {
      const k = (a + i) * 3; v.fromBufferAttribute(P, i).applyMatrix4(p.M).toArray(pos, k); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize().toArray(nor, k);
      if (col) { p.c!.toArray(col, k); if (own) { col[k] *= own.getX(i); col[k + 1] *= own.getY(i); col[k + 2] *= own.getZ(i); } } // fur has colours of its own
    }
    for (let i = 0; i < cnt; i++) { const j = flip ? i - i % 3 + 2 - i % 3 : i; idx[b + i] = a + (ix ? ix.getX(j) : j); }
    a += P.count; b += cnt;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
}

/** How long the legs are, from the hip to the sole: measured while the pieces are still separate, kept at the size the character ends up (animChar plants the feet with it). */
export function measureLegs(c: any): void {
  if (c.hipY != null) return; if (c.leg1) { c.hipY = c.legs[0].position.y; c.footL = c.leg1 * c.g.scale.y; return; }
  c.g.updateMatrixWorld(true);
  const l = c.legs[0], lo = l.children.reduce((a: any, m: any) => m.position.y < a.position.y ? m : a), A = new THREE.Vector3(), B = new THREE.Vector3();
  l.getWorldPosition(A); lo.getWorldPosition(B); c.leg1 = A.distanceTo(B) / c.g.scale.y; measureLegs(c);
}

/** Joins up a character that was just built. Call it before anything is put in its hands. */
export function slimChar<T extends Char>(ch: T): T {
  const c = ch as any; if (c.slim) return ch; measureLegs(c); c.hipY = null; const made: THREE.Mesh[] = c.slim = [], bits: Bit[] = c.bits = [], shape: THREE.Object3D = c.head.children[0];
  const parts: THREE.Object3D[] = [c.lower, ...c.legs, ...(c.grip || c.arms)]; parts.push(shape); if (c.tail) parts.push(c.tail); // Thomas's
  for (const [S, B] of [[c.sword, c.swBack], [c.sword2, c.swBack2]]) if (S && B) { const sets = S.userData.sets; if (sets) for (const q of Object.values<any>(sets)) parts.push(q.blade, q.sheath); else parts.push(S, B); }
  const own = new Set<THREE.Object3D>([...parts, ...c.legs, ...c.arms, c.head, c.sword, c.sword2, c.swBack, c.swBack2, c.cape].filter(Boolean));
  for (const part of parts) {
    const groups = new Map<string, Piece[]>(), body = part === c.lower || part === shape || c.legs.includes(part) || (c.grip || c.arms).includes(part);
    const add = (k: string, p: Piece) => { const l = groups.get(k); if (l) l.push(p); else groups.set(k, [p]); }, gone: THREE.Object3D[] = [];
    const walk = (o: THREE.Object3D, M: THREE.Matrix4, tuft: boolean) => {
      for (const k of o.children) {
        if (own.has(k) || !k.visible) continue; k.updateMatrix(); const L = new THREE.Matrix4().multiplyMatrices(M, k.matrix), m = k as THREE.Mesh, mt = m.material as THREE.MeshToonMaterial;
        // spikes, buns and ears tuck away under a hard hat (setHat), so they stay a piece of their own
        const t = tuft || (o === shape && part === shape && (k.userData.ear || m.isMesh && part.children.indexOf(k) > 1) && k.position.y > .2 && !(mt && mt.map));
        if (m.isMesh) {
          if (m.userData.isOl) { add('o' + +t, { g: m.geometry, M: L, c: null }); gone.push(m); }
          else if (!Array.isArray(mt) && (mt as any).isMeshToonMaterial && !mt.map && !mt.transparent && !(m as any).isInstancedMesh) {
            add((mt.side === THREE.DoubleSide ? 'd' : 's') + (part === shape && !m.castShadow ? 'n' : 'c') + +t, { g: m.geometry, M: L, c: mt.color }); gone.push(m);
            if (body) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); bits.push({ g: m.geometry, m: mt, at: part, M: L, r: m.geometry.boundingSphere!.radius * L.getMaxScaleOnAxis() }); }
          }
        }
        walk(k, L, t);
      }
    };
    walk(part, new THREE.Matrix4(), false);
    for (const o of gone) { const p = o.parent!; p.remove(o); for (const k of [...o.children]) if (!gone.includes(k)) { k.applyMatrix4(o.matrix); p.add(k); } }
    // groups with nothing left in them
    const prune = (o: THREE.Object3D) => { for (const k of [...o.children]) if ((k as any).isGroup && !own.has(k)) { prune(k); if (!k.children.length) o.remove(k); } }; prune(part);
    for (const [k, ps] of groups) {
      const ol = k[0] === 'o', m = new THREE.Mesh(join(ps), ol ? charInk : matOf(k[0] === 'd')); m.castShadow = !ol && k[1] === 'c'; m.receiveShadow = !ol; m.matrixAutoUpdate = false;
      if (ol) m.userData.isOl = true; else { m.userData.ol = true; m.userData.slim = true; }
      if (k.endsWith('1')) (c.hatBits = c.hatBits || []).push(m); part.add(m); made.push(m);
    }
  }
  return ch;
}
/** Takes a character out of the scene and frees what slimChar made for it. */
export function dropChar(c: any): void { if (!c) return; if (c.g.parent) c.g.parent.remove(c.g); for (const m of c.slim || []) m.geometry.dispose(); }
