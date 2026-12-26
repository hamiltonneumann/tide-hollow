// The bodies of the enemies that aren't ninjas. Each kind is built once from little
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

const tube = (p: THREE.Object3D, c: string | THREE.Material, pts: V3[], r: number, cast = true) => M(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), 14, r, 7), c, 0, 0, 0, cast);
/** The game's printed eye: a dark oval with a big and a small glint, and a cross brow if mad says which side. */
function look(p: THREE.Object3D, x: number, y: number, z: number, r: number, turn: number, mad = 0): void {
  const e = G(p, x, y, z); e.rotation.y = turn; ball(e, INK, 0, 0, 0, r * .74, r, r * .35, false); ball(e, glow('#ffffff'), r * .24, r * .36, r * .3, r * .24, r * .27, r * .1, false); ball(e, glow('#ffffff'), -r * .22, -r * .36, r * .3, r * .12, r * .13, r * .08, false);
  if (mad) box(e, INK, 0, r * 1.12, r * .2, r * 1.9, r * .38, r * .3).rotation.z = mad * .42;
}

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

/* ---------- Caplings ---------- */
function capling(c: string, mad: boolean): THREE.Group {
  const S = '#f3e3c8', g = G(null), b = G(g, 0, .16, 0, 'b'); lathe(b, S, [[0, .97], [.24, .94], [.27, .6], [.34, .25], [.36, .08], [.28, 0], [0, -.02]], 20); const cap = G(b, 0, .87, 0, 'cap');
  lathe(cap, c, [[0, .62], [.24, .58], [.5, .42], [.7, .16], [.76, -.02], [.7, -.1], [.3, -.03], [0, 0]], 24);
  for (const [an, el, r] of [[.1, .45, .12], [1.2, .7, .13], [-1.1, .68, .12], [2.3, .5, .13], [-2.4, .6, .13], [.55, 1.05, .07], [-.45, 1.02, .08], [3.1, .95, .1]]) { const R = .72 * sin(el), x = sin(an) * R * .97, y = .6 * cos(el) + .02, z = cos(an) * R * .97, m = ball(cap, '#fff6e0', x, y, z, r, r, r * .35, false); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, y * .9, z).normalize()); }
  look(b, -.12, .4, .3, .085, -.3, mad ? -1 : 0); look(b, .12, .4, .3, .085, .3, mad ? 1 : 0); ball(b, '#7a2238', 0, .28, .335, .05, .035, .03, false);
  [-1, 1].forEach((e, i) => { ball(b, '#ff9f8a', e * .22, .31, .245, .05, .03, .03, false); ball(G(g, e * .17, .08, .06, 'f' + i), '#d9bf98', 0, 0, 0, .14, .09, .19); ball(G(b, e * .31, .4, .02, 'a' + i), S, e * .08, -.08, 0, .07, .15, .07).rotation.z = e * .6; });
  return g;
}

/* ---------- Stonewing ---------- */
function stonewing(): THREE.Group {
  const C = '#8f9bb3', D = '#6f7b94', P = '#dfe5f2', E = '#ffb43c', g = G(null), b = G(g, 0, .47, 0, 'b'); ball(b, C, 0, 0, -.05, .42, .46, .38); ball(b, '#a9b4c9', 0, -.02, .16, .29, .34, .22);
  const hd = G(b, 0, .6, .16, 'hd'); ball(hd, C, 0, 0, 0, .37, .33, .33); ball(hd, D, 0, -.13, .22, .25, .15, .18);
  [-1, 1].forEach((e, i) => {
    const l = G(b, e * .32, -.2, .05, 'l' + i); ball(l, C, e * .04, 0, .08, .2, .26, .28); ball(l, D, e * .06, -.22, .28, .15, .08, .2); const s = G(b, e * .38, .24, .08, 'a' + i); ball(s, C, e * .03, -.2, .04, .13, .27, .14); ball(s, D, e * .03, -.46, .12, .13, .1, .14);
    for (let k = -1; k <= 1; k++) { cone(l, P, e * .06 + k * .085, -.24, .48, .035, .12, 6).rotation.x = PI / 2; cone(s, P, e * .03 + k * .08, -.48, .28, .03, .13, 6).rotation.x = PI / 2; }
    ball(hd, INK, e * .15, .05, .29, .1, .08, .05, false); ball(hd, glow(E), e * .15, .04, .325, .055, .045, .03, false); box(hd, D, e * .16, .15, .3, .26, .085, .12).rotation.z = e * .42; tube(hd, P, [[e * .2, .24, 0], [e * .38, .42, -.02], [e * .36, .64, .08]], .055); cone(hd, C, e * .42, .06, -.04, .1, .34, 8).rotation.z = -e * 1.25; cone(hd, '#fffaf0', e * .11, -.24, .36, .03, .11, 6, false).rotation.x = PI;
    const w = G(b, e * .16, .28, -.3, 'w' + i), q = G(w), s2 = new THREE.Shape(); s2.moveTo(0, 0); s2.lineTo(.5, .75); s2.lineTo(1.35, .95); s2.quadraticCurveTo(1.2, .5, 1.3, .1); s2.quadraticCurveTo(1, .22, .85, -.18); s2.quadraticCurveTo(.62, .06, .42, -.32); s2.quadraticCurveTo(.25, -.1, 0, -.25); q.scale.x = e;
    M(q, new THREE.ExtrudeGeometry(s2, { depth: .07, bevelEnabled: false, curveSegments: 5 }), tm(D, true)); tube(q, C, [[0, 0, .05], [.5, .75, .05], [1.35, .95, .05]], .05); tube(q, C, [[.5, .75, .05], [.71, .3, .06], [.85, -.16, .05]], .05); tube(q, C, [[.5, .75, .05], [.93, .43, .06], [1.28, .12, .05]], .05);
  });
  tube(b, glow(E), [[-.2, .15, .33], [-.1, .04, .37], [-.16, -.1, .38]], .014, false); tube(b, glow(E), [[.14, -.12, .37], [.17, -.05, .37], [.2, .02, .34]], .014, false);
  tube(b, C, [[0, -.3, -.35], [.3, -.42, -.6], [.7, -.3, -.5], [.85, 0, -.45]], .06); cone(b, D, .88, .12, -.44, .11, .24, 4); return g;
}

/* ---------- Hexcowl ---------- */
function hexcowl(): THREE.Group {
  const C = '#5b3f9e', D = '#432d7a', Y = '#ffcf4a', E = '#ff5bd0', W = '#6b4630', g = G(null), b = G(g, 0, .3, 0, 'b'); lathe(b, C, [[0, 1.05], [.2, 1.02], [.3, .8], [.4, .4], [.56, .05], [.62, -.06], [0, .1]], 24);
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; cone(b, D, sin(a) * .52, -.1, cos(a) * .52, .15, .34, 7).rotation.x = PI; } ring(b, Y, 0, .16, 0, .5, .035, 24).rotation.x = PI / 2; tube(b, Y, [[0, .9, .3], [0, .5, .4], [0, .16, .5]], .025, false); ball(b, E, 0, .9, .3, .08, .08, .05);
  const hd = G(b, 0, 1.32, 0, 'hd'); ball(hd, C, 0, 0, 0, .44, .42, .42); ball(hd, '#150d24', 0, -.03, .17, .34, .32, .3, false); ring(hd, D, 0, -.02, .31, .34, .055, 24); for (const e of [-1, 1]) { ball(hd, glow(E), e * .13, 0, .46, .075, .095, .03, false).rotation.z = e * .35; ball(hd, glow('#ffffff'), e * .12, .02, .485, .025, .035, .015, false); }
  let q = G(hd, 0, .3, -.06, 'tip'); for (let i = 0; i < 4; i++) { const j = G(q, 0, i ? .22 : 0, 0, 't' + i); cyl(j, C, 0, .12, 0, .3 - (i + 1) * .068, .3 - i * .068, .27); q = j; } ball(q, Y, 0, .3, 0, .075);
  const sl = [-1, 1].map((e, i) => { const p = G(b, e * .62, .72, .22, 'a' + i); cone(p, C, 0, .1, -.1, .19, .42, 12).rotation.x = -.7; ball(p, '#cdb8f2', 0, -.06, .08, .09); for (let k = -1; k <= 1; k++) ball(p, '#cdb8f2', k * .055, -.08, .17, .028, .03, .07); return p; });
  const s = G(sl[1], .02, -.04, .1, 'staff'); tube(s, W, [[0, -.75, 0], [.03, -.2, 0], [-.02, .3, 0], [0, .72, 0]], .04); tube(s, W, [[0, .7, 0], [.2, .8, 0], [.2, 1.05, 0], [.02, 1.14, 0]], .035); tube(s, W, [[0, .7, 0], [-.18, .82, 0], [-.17, 1, 0]], .033); const o = G(s, .01, .92, 0, 'orb'); ball(o, glow(E), 0, 0, 0, .11, .11, .11, false); ball(o, glow('#ff9be6', .4), 0, 0, 0, .2, .2, .2, false);
  return g;
}

/* ---------- Grumbolt ---------- */
function grumbolt(): THREE.Group {
  const C = '#e09a72', D = '#c47d58', B = '#f2bf98', T = '#5a3446', g = G(null), b = G(g, 0, 1, 0, 'b'); ball(b, C, 0, .72, 0, 1, .98, .86); ball(b, B, 0, .55, .3, .76, .74, .62); ball(b, D, 0, .42, .9, .06, .06, .03, false); ball(b, C, 0, 1.4, -.06, .86, .5, .62);
  lathe(b, '#7d5a40', [[0, .12], [.94, .12], [1, -.05], [.92, -.4], [0, -.3]]).scale.z = .88; const bt = ring(b, T, 0, .12, 0, .97, .085, 28); bt.rotation.x = PI / 2; bt.scale.y = .88; const sk = G(b, 0, .08, .9); ball(sk, BN, 0, 0, 0, .2, .19, .13); for (const e of [-1, 1]) ball(sk, INK, e * .08, .01, .115, .055, .06, .03, false); for (const [x, y, z, s] of [[-.55, 1.62, .3, .09], [-.7, 1.5, .22, .06], [.6, .95, .62, .07]]) ball(b, D, x, y, z, s, s, s * .5, false);
  const hd = G(b, 0, 1.92, .34, 'hd'), jw = G(hd, 0, -.2, .12, 'jaw'); ball(hd, C, 0, .02, 0, .46, .42, .42); ball(jw, B, 0, -.02, .16, .47, .22, .34); ball(hd, D, 0, -.03, .42, .12, .1, .1); tube(jw, INK, [[-.2, .11, .4], [0, .14, .47], [.2, .11, .4]], .018, false); ball(hd, T, 0, .42, -.06, .1, .22, .1); ball(hd, '#e8433f', 0, .38, -.05, .12, .05, .12);
  [-1, 1].forEach((e, i) => {
    cone(jw, '#fffaf0', e * .24, .2, .38, .065, .3, 8); look(hd, e * .16, .1, .385, .075, e * .2, e); ball(hd, C, e * .48, .04, -.04, .15, .12, .07).rotation.z = e * .4; tube(hd, '#fff2cf', [[e * .26, .32, .05], [e * .42, .5, .05], [e * .4, .72, .14]], .065);
    const l = G(g, e * .5, .85, 0, 'l' + i); cyl(l, C, 0, -.35, 0, .32, .28, .8); ball(l, D, 0, -.74, .14, .33, .14, .42); for (let k = -1; k <= 1; k++) ball(l, '#fff2cf', k * .18, -.76, .5, .08, .07, .07, false);
    const s = G(b, e * .98, 1.38, .02, 'a' + i); ball(s, C, e * .06, -.32, 0, .3, .5, .3); const el = G(s, e * .1, -.68, 0, 'e' + i); ball(el, C, 0, -.28, .03, .25, .42, .26); ring(el, T, 0, -.5, .03, .23, .06).rotation.x = PI / 2; ball(el, C, 0, -.72, .06, .28, .25, .28);
    if (!i) return; const c = G(el, 0, -.72, .06, 'club'); c.rotation.x = 1.25; cyl(c, '#8a5a3c', 0, .75, 0, .36, .17, 2.2, true, 10); cyl(c, '#d9b98a', 0, 1.86, 0, .31, .31, .03, false, 18); for (const [a, y] of [[.6, 1.5], [2.4, 1.2], [4.2, 1.6]]) cyl(c, W2, sin(a) * .38, y, cos(a) * .38, .07, .09, .3, true, 8).rotation.set(cos(a) * 1.2, 0, -sin(a) * 1.2); for (const [a, y, s] of [[-.6, 1.3, .2], [1.6, .9, .16]]) ball(c, '#6fae5a', sin(a) * .3, y, cos(a) * .3, s, s * .8, s * .6);
  });
  return g;
}
const W2 = '#6b4630';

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
          const mt = m.material as THREE.MeshToonMaterial, ol = !!m.userData.isOl, key = ol ? 'o' : mt.transparent ? '' : mt.type === 'MeshBasicMaterial' ? 'b' : mt.side === THREE.DoubleSide ? 'd' : m.castShadow ? 'c' : 'n';
          if (key) { const l = sets.get(key) || []; l.push({ g: m.geometry, M: L, c: ol ? null : mt.color }); sets.set(key, l); } else keep.push([m, L]);
          if (key === 'c' || key === 'n' || key === 'd') { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); bits.push({ g: m.geometry, m: mt, at: part.name, M: L, r: m.geometry.boundingSphere!.radius * L.getMaxScaleOnAxis() }); }
        }
        walk(k, L);
      }
      if (o === part) gone.push(...o.children.filter(k => !k.name));
    };
    walk(part, new THREE.Matrix4()); for (const o of gone) part.remove(o);
    for (const [m, L] of keep) { for (const k of [...m.children]) m.remove(k); L.decompose(m.position, m.quaternion, m.scale); part.add(m); }
    for (const [key, ps] of sets) { const m = new THREE.Mesh(join(ps), key === 'o' ? olMat : key === 'b' ? flat : pieceMat(key === 'd')); m.castShadow = key === 'c' || key === 'd'; m.receiveShadow = key !== 'o' && key !== 'b'; m.matrixAutoUpdate = false; m.userData = key === 'o' ? { isOl: true } : { ol: true, slim: true }; part.add(m); }
  }
  return { g, bits };
}

const made = new Map<string, Made>();
function template(k: BeastKind, part: BeastPart): Made {
  const id = k + (part === 'mini' ? '' : part); let t = made.get(id); if (t) return t;
  t = fuse({ puddlet, bones, grubbin: () => grubbin(part !== 'sack'), capling: () => capling(part === 'orange' ? '#ff9f43' : part === 'gold' ? '#ffc93c' : '#e8504a', !part), stonewing, hexcowl, grumbolt }[k]());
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
