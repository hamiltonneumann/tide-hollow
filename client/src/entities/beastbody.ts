// The bodies of the enemies that aren't ninjas: Rattlebones, the Puddlets and the Grubbins. Each kind is built once from little
// pieces, like a character, and the pieces of every moving part are joined into one (slim.ts). Each enemy is then a copy that
// shares those shapes, so a crowd of them costs next to nothing to make and little to draw. A part that moves has a name.
// They stand on the ground at the origin, facing +z, in metres.
import * as THREE from 'three';
import { addOutline, olMat, SPH, tm } from '../render/materials';
import { join, pieceMat, type Bit } from './slim';
import type { BeastKind, BeastPart } from '../core/beasts';

type V3 = [number, number, number];
const INK = '#21141f', PI = Math.PI, SMALL = new THREE.SphereGeometry(1, 10, 8), sin = Math.sin, cos = Math.cos;
const glow = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1 });
const G = (p: THREE.Object3D | null, x = 0, y = 0, z = 0, name = ''): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); g.name = name; if (p) p.add(g); return g; };
const M = (p: THREE.Object3D, geo: THREE.BufferGeometry, mat: string | THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh => { const m = new THREE.Mesh(geo, typeof mat === 'string' ? tm(mat) : mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = cast; p.add(m); return m; };
const ball = (p: THREE.Object3D, c: string | THREE.Material, x: number, y: number, z: number, a: number, b = a, d = a, cast = true) => { const m = M(p, Math.max(a, b, d) < .12 ? SMALL : SPH, c, x, y, z, cast); m.scale.set(a, b, d); return m; };
const cyl = (p: THREE.Object3D, c: string, x: number, y: number, z: number, top: number, low: number, h: number, cast = true, n = 14) => M(p, new THREE.CylinderGeometry(top, low, h, n), c, x, y, z, cast);
const cone = (p: THREE.Object3D, c: string, x: number, y: number, z: number, r: number, h: number, n = 10, cast = true) => M(p, new THREE.ConeGeometry(r, h, n), c, x, y, z, cast);
const box = (p: THREE.Object3D, c: string, x: number, y: number, z: number, w: number, h: number, d: number, cast = false) => M(p, new THREE.BoxGeometry(w, h, d), c, x, y, z, cast);
const ring = (p: THREE.Object3D, c: string, x: number, y: number, z: number, r: number, t: number, n = 20) => M(p, new THREE.TorusGeometry(r, t, 7, n), c, x, y, z);
/** A turned shape; its profile is listed from the top down. */
const lathe = (p: THREE.Object3D, c: string, pts: [number, number][], n = 26) => M(p, new THREE.LatheGeometry(pts.slice().reverse().map(q => new THREE.Vector2(...q)), n), c);

/* ---------- Puddlet ---------- */
/** Drawn after the body: its face, and with inside (its own radius) what's in it, as if it were at the front of the body, so the body doesn't hide it and everything else still does. */
function over(m: THREE.Mesh, order: number, inside = 0): void {
  const q = m.material = (m.material as THREE.Material).clone(); q.transparent = true; q.depthWrite = false; m.renderOrder = order; m.castShadow = false; if (!inside) return;
  const by = (.62 / inside).toFixed(3); q.customProgramCacheKey = () => 'inside' + by;
  q.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvec4 nearer=projectionMatrix*(mvPosition+vec4(0.,0.,length(modelMatrix[0].xyz)*${by},0.));if(nearer.w>.05)gl_Position.z=nearer.z/nearer.w*gl_Position.w;`); };
}
function eye(p: THREE.Object3D, x: number, y: number, z: number, r: number, turn: number): void {
  const e = G(p, x, y, z); e.rotation.y = turn;
  over(ball(e, INK, 0, 0, 0, r * .74, r, r * .35, false), 5); over(ball(e, glow('#ffffff'), r * .24, r * .36, r * .3, r * .24, r * .27, r * .1, false), 5); over(ball(e, glow('#ffffff'), -r * .22, -r * .36, r * .3, r * .12, r * .13, r * .08, false), 5);
}
function puddlet(): THREE.Group {
  const g = G(null), b = G(g, 0, 0, 0, 'b');
  // a solid core with the ink line round it, the pearl drawn over that, then a clear skin on top
  const core = lathe(b, '#1b9fd0', [[0, 1.02], [.22, .98], [.45, .84], [.6, .6], [.68, .34], [.7, .14], [.62, .02], [0, 0]]);
  const skin = M(b, core.geometry, new THREE.MeshToonMaterial({ color: '#7be6fb', transparent: true, opacity: .42, depthWrite: false }), 0, 0, 0, false); skin.scale.setScalar(1.015); skin.renderOrder = 3;
  ball(b, glow('#bff4ff', .55), -.28, .72, .32, .13, .19, .08, false).renderOrder = 4; ball(b, glow('#eafcff', .8), -.16, .88, .28, .05, .06, .04, false).renderOrder = 4;
  const pearl = G(b, 0, .3, -.05, 'pearl'); over(ball(pearl, glow('#ffd6ea', .55), 0, 0, 0, .23), 1, .23); over(ball(pearl, '#fff3f8', 0, 0, 0, .165), 2, .165); over(ball(pearl, glow('#ffffff'), -.06, .08, .15, .05), 2, .05);
  eye(b, -.2, .52, .6, .1, -.3); eye(b, .2, .52, .6, .1, .3); const m = G(b, 0, .36, .655, 'mouth'); over(ball(m, '#0d5d86', 0, 0, 0, .075, .05, .03, false), 5);
  return g;
}

/* ---------- Rattlebones ---------- */
const BN = '#dfcdaa', BD = '#b99e7a', LIT = '#7dffd0';
/** A long bone between two points, with knobbly ends. */
function bone(p: THREE.Object3D, a: V3, b: V3, r: number, c = BN): void {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), g = G(p, ...a); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize());
  cyl(g, c, 0, L / 2, 0, r * .72, r * .72, L, true, 8); for (const y of [0, L]) for (const e of [-1, 1]) ball(g, c, e * r * .6, y, 0, r * .95, r * .85, r * .85);
}
function skull(p: THREE.Object3D, y: number, r: number): void {
  const g = G(p, 0, y, 0, 'skull'); ball(g, BN, 0, r * .12, 0, r * 1.04, r * .94, r * .98); ball(g, BN, 0, -r * .5, r * .32, r * .62, r * .4, r * .56);
  for (const e of [-1, 1]) {
    const s = G(g, e * r * .4, r * .02, r * .86); s.rotation.y = e * .42; ball(s, INK, 0, 0, 0, r * .3, r * .33, r * .13, false); ball(s, glow(LIT), 0, -r * .02, r * .1, r * .12, r * .14, r * .06, false);
    box(s, BN, 0, r * .33, r * .07, r * .7, r * .13, r * .16).rotation.z = e * .38; ball(g, INK, e * r * .06, -r * .27, r * .87, r * .05, r * .1, r * .05, false).rotation.z = e * .4;
  }
  const jaw = G(g, 0, -r * .62, r * .1, 'jaw'); ball(jaw, BN, 0, -r * .2, r * .32, r * .52, r * .2, r * .46);
  for (let i = 0; i < 5; i++) { const a = (i - 2) * .34; for (const [q, yy, z, k] of [[g, -r * .73, .36, .5], [jaw, -r * .06, .28, .5]] as const) box(q, '#fffaf0', sin(a) * r * .56, yy, r * z + cos(a) * r * k, r * .15, r * .17, r * .08).rotation.y = a; }
  ball(g, INK, 0, -r * .74, r * .5, r * .5, r * .13, r * .32, false);
  // a sailor's red kerchief, knotted behind
  const k = M(g, new THREE.SphereGeometry(.425, 18, 8, 0, PI * 2, 0, 1.12), '#e8433f', 0, .055, -.01); k.scale.set(1, .96, 1); for (const e of [-1, 1]) ball(g, '#e8433f', e * .08, .12, -.46, .05, .11, .04).rotation.z = e * .5;
}
function bones(): THREE.Group {
  const g = G(null), b = G(g, 0, .56, 0, 'b'), t = G(b, 0, 0, 0, 'trunk'); ball(t, BN, 0, 0, 0, .19, .11, .13); cyl(t, BD, 0, .22, -.06, .045, .05, .42);
  for (let i = 0; i < 3; i++) { const m = ring(t, BN, 0, .16 + i * .105, 0, .185 + i * .018, .032, 18); m.rotation.x = PI / 2; m.scale.y = .8; }
  ball(t, glow(LIT), 0, .27, .02, .085, .1, .085, false); const halo = G(t, 0, .27, .02, 'halo'); ball(halo, glow(LIT, .3), 0, 0, 0, 1, 1.1, 1, false); halo.scale.setScalar(.16); bone(t, [-.24, .47, 0], [.24, .47, 0], .045);
  [-1, 1].forEach((e, i) => {
    const s = G(b, e * .29, .45, 0, 'a' + i); bone(s, [0, 0, 0], [e * .05, -.23, 0], .042); const el = G(s, e * .05, -.25, 0, 'e' + i); bone(el, [0, 0, 0], [0, -.2, .02], .038); ball(el, BN, 0, -.27, .02, .07, .075, .07);
    if (i) { const c = G(el, 0, -.27, .04); c.rotation.x = 1.35; bone(c, [0, -.12, 0], [0, .62, 0], .075, BD); ball(c, BN, 0, .66, 0, .13, .12, .12); } // the leg bone
    const l = G(b, e * .11, -.05, 0, 'l' + i); bone(l, [0, 0, 0], [e * .02, -.22, .03], .045); bone(l, [e * .02, -.24, .03], [e * .02, -.42, 0], .04); ball(l, BN, e * .02, -.46, .05, .085, .05, .13);
  });
  skull(G(b, 0, .56, .03, 'hd'), .32, .39); return g;
}

/* ---------- the Grubbins ---------- */
function grubbin(lid: boolean): THREE.Group {
  const C = '#8cc152', D = '#6f9f3d', g = G(null), b = G(g, 0, .42, 0, 'b'); ball(b, C, 0, .1, 0, .26, .27, .22);
  lathe(b, lid ? '#a8643c' : '#5b7fb0', [[0, .33], [.2, .3], [.27, .1], [.34, -.12], [0, -.08]], 20).scale.z = .88; ring(b, '#ffc93c', 0, .06, 0, .275, .035).rotation.x = PI / 2;
  const hd = G(b, 0, .62, .04, 'hd'); ball(hd, C, 0, 0, 0, .44, .34, .36);
  [-1, 1].forEach((e, i) => {
    const l = G(b, e * .13, -.1, 0, 'l' + i); cyl(l, D, 0, -.12, 0, .07, .065, .22, true, 10); ball(l, C, 0, -.27, .07, .1, .06, .18);
    const r = G(hd, e * .38, .04, -.02); r.rotation.set(0, e * .25, -e * 1.2); cone(r, C, 0, .28, 0, .16, .66, 12).scale.z = .45; cone(r, '#e88f8f', 0, .24, .05, .09, .46, 10, false).scale.z = .3;
    ball(hd, '#ffe45c', e * .17, .06, .3, .12, .13, .07, false); ball(hd, INK, e * .155, .05, .365, .045, .06, .03, false); box(hd, D, e * .17, .19, .33, .24, .05, .06).rotation.z = e * .38;
    const a = G(b, e * .27, .24, .02, 'a' + i); cyl(a, C, 0, -.13, 0, .06, .055, .28, true, 10); ball(a, C, 0, -.31, 0, .085);
  });
  ball(hd, D, 0, -.05, .42, .085, .08, .15).rotation.x = .3; ball(hd, '#4a1c28', 0, -.18, .29, .2, .06, .07, false);
  for (const [x, up] of [[-.1, 1], [.02, 0], [.12, 1]]) { const c = cone(hd, '#fffaf0', x, up ? -.14 : -.2, .36, .028, .09, 6, false); if (!up) c.rotation.x = PI; }
  const pot = G(hd, 0, .2, -.02), hand = G(g.getObjectByName('a1')!, 0, -.31, 0); hand.rotation.x = 1.3;
  if (lid) { // your saucepan on its head, your fork in one hand and the lid in the other
    pot.rotation.set(-.12, .5, .1); cyl(pot, '#7d8a9c', 0, .13, 0, .33, .37, .3, true, 18); ring(pot, '#94a2b5', 0, -.01, 0, .375, .035).rotation.x = PI / 2; cyl(pot, '#5a3446', .6, .1, 0, .04, .04, .5, true, 8).rotation.z = PI / 2;
    cyl(hand, '#8a5a34', 0, .28, 0, .035, .035, .85, true, 8); box(hand, '#aab6c4', 0, .72, 0, .3, .05, .05, true); for (const e of [-1, 0, 1]) cone(hand, '#c9d3e0', e * .125, .87, 0, .035, .28, 6);
    const q = G(g.getObjectByName('a0')!, 0, -.29, .1, 'lid'); cyl(q, '#94a2b5', 0, 0, 0, .34, .34, .05, true, 22).rotation.x = PI / 2; cyl(q, '#7d8a9c', 0, 0, .03, .2, .2, .05, false, 22).rotation.x = PI / 2; ball(q, '#5a3446', 0, 0, .1, .06);
  } else { // a stocking cap, a wooden spoon and the sack
    ball(pot, '#c9483f', 0, .04, 0, .3, .2, .28); cone(pot, '#c9483f', .12, .25, 0, .12, .34).rotation.z = -.8; cyl(hand, '#c98f4e', 0, .2, 0, .035, .045, .5, true, 8); ball(hand, '#c98f4e', 0, .5, 0, .13, .17, .06);
    const s = G(b, .05, .05, -.3, 'sack'); ball(s, '#c98f4e', 0, .15, -.08, .36, .4, .32); ball(s, '#e8505b', 0, .53, -.08, .1, .06, .1); for (const [x, y, z] of [[0, .61, -.08], [.08, .63, -.03]]) cyl(s, '#ffcf4a', x, y, z, .08, .08, .03, true, 12).rotation.x = 1;
  }
  return g;
}

/* ---------- joining the pieces, and copies ---------- */
const flat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
interface Made { g: THREE.Group; bits: { g: THREE.BufferGeometry; m: THREE.Material; at: string; M: THREE.Matrix4; r: number }[] }
/** Joins what each named part is made of, colours and all. See-through pieces stay as they are. */
function fuse(g: THREE.Group): Made {
  addOutline(g); const bits: Made['bits'] = [], named: THREE.Object3D[] = []; g.traverse(o => { if (o === g || o.name) named.push(o); });
  for (const part of named) {
    const sets = new Map<string, Parameters<typeof join>[0]>(), gone: THREE.Object3D[] = [], keep: [THREE.Mesh, THREE.Matrix4][] = [];
    const walk = (o: THREE.Object3D, at: THREE.Matrix4) => {
      for (const k of o.children) {
        if (k.name) continue; k.updateMatrix(); const L = new THREE.Matrix4().multiplyMatrices(at, k.matrix), m = k as THREE.Mesh;
        if (m.isMesh) {
          const mt = m.material as THREE.MeshToonMaterial, ol = !!m.userData.isOl, key = ol ? 'o' : mt.transparent ? '' : mt.type === 'MeshBasicMaterial' ? 'b' : m.castShadow ? 'c' : 'n';
          if (key) { const l = sets.get(key) || []; l.push({ g: m.geometry, M: L, c: ol ? null : mt.color }); sets.set(key, l); } else keep.push([m, L]);
          if (key === 'c' || key === 'n') { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); bits.push({ g: m.geometry, m: mt, at: part.name, M: L, r: m.geometry.boundingSphere!.radius * L.getMaxScaleOnAxis() }); }
        }
        walk(k, L);
      }
      if (o === part) gone.push(...o.children.filter(k => !k.name));
    };
    walk(part, new THREE.Matrix4()); for (const o of gone) part.remove(o);
    for (const [m, L] of keep) { for (const k of [...m.children]) m.remove(k); L.decompose(m.position, m.quaternion, m.scale); part.add(m); }
    for (const [key, ps] of sets) { const m = new THREE.Mesh(join(ps), key === 'o' ? olMat : key === 'b' ? flat : pieceMat()); m.castShadow = key === 'c'; m.receiveShadow = key === 'c' || key === 'n'; m.matrixAutoUpdate = false; m.userData = key === 'o' ? { isOl: true } : { ol: true, slim: true }; part.add(m); }
  }
  return { g, bits };
}

const made = new Map<string, Made>();
function template(k: BeastKind, part: BeastPart): Made {
  const id = k + (k === 'grubbin' && part === 'sack' ? 'sack' : ''); let t = made.get(id); if (t) return t;
  t = fuse(k === 'puddlet' ? puddlet() : k === 'bones' ? bones() : grubbin(part !== 'sack'));
  if (k === 'puddlet') { // water bursts into drops, and out rolls the pearl
    const at = (x: number, y: number, z: number, s: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); t.bits = [{ g: SPH, m: tm('#fff3f8'), at: 'b', M: at(0, .3, 0, .165), r: .17 }];
    for (let i = 0; i < 16; i++) { const a = i * 2.4, s = .07 + i % 4 * .035; t.bits.push({ g: SPH, m: tm(['#5fd6f0', '#1b9fd0', '#bff4ff'][i % 3]), at: 'b', M: at(sin(a) * .4, .15 + i * .045, cos(a) * .4, s), r: s }); }
  }
  made.set(id, t); return t;
}
/** One of them, ready to stand in the world: its parts by name, and the pieces it bursts into (what a character has, as far as the fights need). */
export function beastBody(k: BeastKind, part: BeastPart = ''): { g: THREE.Group; n: Record<string, THREE.Object3D>; bits: Bit[]; act: null } {
  const t = template(k, part), g = t.g.clone(true) as THREE.Group, n: Record<string, THREE.Object3D> = {}; g.traverse(o => { if (o.name) n[o.name] = o; });
  return { g, n, bits: t.bits.map(b => ({ ...b, at: n[b.at] || g })), act: null };
}
