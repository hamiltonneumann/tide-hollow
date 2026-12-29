// The bodies of the enemies you take apart (core/beasts.ts, TAKE), made like the others in beastbody.ts: a part that moves or
// comes off has a name, and sits straight under another one that has. 'soft' is what shows once it's down.
import * as THREE from 'three';
import { ball, box, cone, cyl, G, glow, INK, lathe, look, M, ring, tube, type V3 } from './beastbody';

const PI = Math.PI, PINK = '#ff9ec4', sin = Math.sin, cos = Math.cos;
/** A straight limb between two points, with round ends. */
function limb(p: THREE.Object3D, c: string, a: V3, b: V3, r1: number, r2 = r1): void {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), g = G(p, ...a); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize());
  cyl(g, c, 0, L / 2, 0, r2, r1, L, true, 10); ball(g, c, 0, 0, 0, r1 * 1.12); ball(g, c, 0, L, 0, r2 * 1.12);
}

/** Dustail: a scorpion. Claws c0 and c1, with their pincers p0 to p3; legs l0 to l5; the tail t0 to t6, with the stinger at the end. */
export function dustail(): THREE.Group {
  const C = '#e2873b', D = '#a9532b', Y = '#ffd36b', g = G(null), b = G(g, 0, .95, 0, 'b');
  ball(b, C, 0, 0, .35, .86, .46, .82); for (let i = 0; i < 3; i++) { ball(b, i % 2 ? C : D, 0, .06 - i * .02, -.35 - i * .38, .82 - i * .13, .44 - i * .04, .38); ball(b, Y, 0, .46 - i * .06, -.35 - i * .38, .26 - i * .04, .07, .14, false); }
  ball(b, Y, 0, .4, .4, .3, .1, .3, false); look(b, -.25, .2, 1.03, .13, -.2, -1); look(b, .25, .2, 1.03, .13, .2, 1); for (const e of [-1, 1]) cone(b, '#fffaf0', e * .13, -.2, 1.1, .06, .24, 8).rotation.x = PI * .9;
  [-1, 1].forEach((e, s) => {
    for (let i = 0; i < 3; i++) { const p = G(b, e * .62, -.05, .35 - i * .5, 'l' + (s * 3 + i)); p.rotation.y = -e * [.5, 0, -.5][i]; limb(p, D, [0, 0, 0], [e * .7, .42, 0], .1, .09); limb(p, D, [e * .7, .42, 0], [e * 1.15, -.86, 0], .09, .05); }
    const c = G(b, e * .6, 0, .75, 'c' + s), x = e * .65; limb(c, D, [0, 0, 0], [e * .75, .15, .55], .15, .14); limb(c, D, [e * .75, .15, .55], [x, .2, 1.2], .13, .15); ball(c, C, x, .23, 1.5, .4, .3, .44);
    [e, -e].forEach((k, n) => { const f = G(c, x + k * .16, .23, 1.8, 'p' + (s * 2 + n)), q = cone(f, C, k * .06, 0, .32, .17, .8, 12); q.rotation.x = PI / 2; q.rotation.z = k * .22; ball(f, '#fffaf0', k * -.02, 0, .68, .05, .05, .09, false); });
  });
  let t: THREE.Group = b; for (let i = 0; i < 7; i++) { const r = .33 - i * .023, j = i ? G(t, 0, .42, 0, 't' + i) : G(b, 0, .05, -1.35, 't0'); j.rotation.x = i ? .42 : -1.05; ball(j, C, 0, .19, 0, r, .3, r); if (i) ball(j, Y, 0, .2, -(.3 - i * .015), .09, .13, .06, false); t = j; }
  ball(t, D, 0, .54, 0, .3, .34, .3); cone(t, '#5c2540', 0, 1.04, .1, .12, .62, 12).rotation.x = .3; ball(t, '#8df06a', 0, 1.35, .2, .06, .08, .06, false);
  const soft = G(b, 0, -.3, 0, 'soft'); ball(soft, PINK, 0, -.02, .3, .6, .22, .6); ball(soft, PINK, 0, 0, -.45, .5, .2, .45); return g;
}

/** Sir Clatter: a suit of armour round a ghost (gh). The shield arm s0, the sword arm s1 with its forearm e1 and the sword sw, the helmet and the breastplate come off. */
export function clatter(): THREE.Group {
  const C = '#b7c4da', D = '#7e8ba8', Y = '#ffc93c', R = '#e8433f', GH = '#8ff0e0', g = G(null), b = G(g, 0, 0, 0, 'b'), legs = G(b, 0, 0, 0, 'legs');
  for (const e of [-1, 1]) { cyl(legs, C, e * .33, .62, 0, .2, .25, .75); ball(legs, D, e * .33, 1, .1, .22, .18, .2); ball(legs, C, e * .33, .16, .16, .27, .18, .42); }
  const gh = G(b, 0, 1.05, 0, 'gh'), line = new THREE.SplineCurve([[0, 1.75], [.24, 1.7], [.42, 1.5], [.46, 1.22], [.42, .9], [.5, .55], [.46, .2], [.26, .02], [0, 0]].map(q => new THREE.Vector2(q[0], q[1]))).getPoints(24);
  lathe(gh, GH, line.map(q => [Math.max(0, q.x), q.y] as [number, number])); look(gh, -.16, 1.36, .4, .1, -.25); look(gh, .16, 1.36, .4, .1, .25); ball(G(gh, 0, 1.13, .44, 'mouth'), '#1f6f6a', 0, 0, 0, .08, .06, .04, false); for (const e of [-1, 1]) ball(gh, '#ffb3d1', e * .28, 1.2, .38, .07, .04, .03, false);
  const chest = G(gh, 0, 0, 0, 'chest'); lathe(chest, C, [[.26, 1.02], [.56, .98], [.68, .74], [.62, .42], [.48, .2], [.5, .12], [.34, .1]]); M(chest, new THREE.TorusGeometry(.52, .06, 8, 28), Y, 0, .16, 0).rotation.x = PI / 2;
  for (let i = 0; i < 7; i++) { const q = G(chest); q.rotation.y = i / 7 * PI * 2; box(q, i % 2 ? R : '#fff3e2', 0, -.06, .5, .4, .4, .07, true).rotation.x = -.25; } box(chest, Y, 0, .66, .68, .13, .42, .06).rotation.x = -.12; box(chest, Y, 0, .72, .69, .36, .12, .06).rotation.x = -.12;
  const helm = G(gh, 0, 1.38, 0, 'helm'); lathe(helm, C, [[0, .62], [.24, .56], [.46, .36], [.54, .06], [.52, -.24], [.46, -.32]]); box(helm, INK, 0, .08, .5, .72, .1, .12); box(helm, Y, 0, .04, .53, .09, .6, .12);
  for (const e of [-1, 1]) { ball(helm, glow(GH), e * .17, .08, .57, .09, .045, .03, false); for (let i = 0; i < 3; i++) ball(helm, INK, e * (.14 + i * .1), -.13, .51 - i * .045, .025, .05, .02, false); }
  for (let i = 0, a = -.1, y = .55, z = -.05; i < 5; i++) { ball(helm, R, 0, y + cos(a) * .07, z + sin(a) * .07, .1 + i * .0125, .115, .1 + i * .0125); y += cos(a) * .16; z += sin(a) * .16; a -= .42; } // the plume
  const arm = (e: number, i: number): [THREE.Group, THREE.Group] => { const s = G(gh, e * .68, .86, 0, 's' + i); ball(s, C, 0, .04, 0, .34, .3, .34); ball(s, Y, 0, .18, .2, .08, .08, .08, false); limb(s, D, [0, -.05, 0], [e * .3, -.48, .1], .13); const el = G(s, e * .3, -.48, .1, 'e' + i); limb(el, C, [0, 0, 0], [0, -.05, .5], .15, .18); ball(el, D, 0, -.05, .62, .19); return [s, el]; };
  const [, el] = arm(-1, 0), sh = G(el, 0, -.03, .8); M(sh, new THREE.CylinderGeometry(.7, .7, .12, 30), R).rotation.x = PI / 2; M(sh, new THREE.TorusGeometry(.68, .07, 8, 32), Y, 0, 0, .04); ball(sh, Y, 0, 0, .08, .18, .18, .12); for (const a of [0, PI / 2]) box(sh, '#fff3e2', 0, 0, .065, .12, 1.2, .03).rotation.z = a;
  const [, er] = arm(1, 1), sw = G(er, 0, -.05, .62, 'sw'); cyl(sw, '#5a3446', 0, .02, 0, .05, .05, .46); box(sw, Y, 0, .27, 0, .52, .1, .12, true); box(sw, '#eef3fb', 0, 1.15, 0, .24, 1.7, .06, true); const tip = cone(sw, '#eef3fb', 0, 2.12, 0, .17, .26, 4); tip.scale.z = .3; tip.rotation.y = PI / 4;
  const soft = G(gh, 0, 0, 0, 'soft'); for (const e of [-1, 1]) ball(soft, PINK, e * .09, .68, .5, .13, .13, .08); const h = cone(soft, PINK, 0, .53, .49, .19, .26, 14); h.rotation.x = PI; h.scale.z = .5; return g;
}


/** Duchess Honeysting: a wasp. Wings w0 to w3 (front pair, back pair), each beating by its flap f0 to f3; her head, her abdomen (ab) and a row of legs on each side. */
export function duchess(): THREE.Group {
  const Y = '#ffc02e', K = '#4a2b33', W = '#fffaf0', g = G(null), b = G(g, 0, 2.25, 0, 'b');
  ball(b, '#ffdc7a', 0, 0, 0, .62, .58, .6); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; ball(b, '#fff0b8', sin(a) * .44, .16, .28 + cos(a) * .2, .2, .18, .2); }
  const hd = G(b, 0, .3, .68, 'hd'); ball(hd, Y, 0, 0, 0, .46, .43, .4);
  for (const e of [-1, 1]) {
    ball(hd, K, e * .3, .06, .2, .17, .25, .16); ball(hd, glow('#ffffff'), e * .3, .16, .35, .055, .06, .03, false); tube(hd, K, [[e * .13, .36, .1], [e * .24, .68, .22], [e * .42, .72, .42]], .035); ball(hd, K, e * .42, .72, .42, .075);
    const m = cone(hd, K, e * .1, -.32, .3, .055, .24, 8); m.rotation.x = PI * .95; m.rotation.z = -e * .35; box(hd, INK, e * .24, .33, .33, .3, .06, .06).rotation.z = e * .42;
  }
  const cr = G(hd, 0, .42, -.04); cyl(cr, W, 0, .05, 0, .2, .22, .12); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; ball(cr, i % 2 ? '#ff6bb0' : W, sin(a) * .17, .16, cos(a) * .17, .055, .08, .055); }
  const ab = G(b, 0, -.12, -.5, 'ab'); ab.rotation.x = .5; [.56, .72, .74, .62, .4].forEach((r, i) => ball(ab, i % 2 ? K : Y, 0, 0, -.2 - i * .36, r, r * .94, .36)); cone(ab, W, 0, 0, -2.2, .13, .85, 12).rotation.x = -PI / 2;
  ([[-1, 0], [1, 0], [-1, 1], [1, 1]] as const).forEach(([e, i], n) => {
    const f = G(G(b, e * .34, .42, -.05 - i * .3, 'w' + n), 0, 0, 0, 'f' + n), q = ball(f, '#d9f6ff', e * (i ? .72 : .98), .05, i ? -.28 : 0, i ? .74 : 1, .035, i ? .36 : .44); q.rotation.y = e * (i ? .5 : -.12);
    for (const k of [-.12, .1]) box(f, '#6fc3dc', e * (i ? .66 : .86), .092, (i ? -.25 : 0) + k, i ? 1 : 1.5, .02, .035).rotation.y = e * (i ? .5 : -.12) + k;
  });
  [-1, 1].forEach((e, s) => { const l = G(b, e * .36, -.4, 0, 'l' + s); for (let i = 0; i < 3; i++) { const z = .25 - i * .26; limb(l, K, [0, 0, z], [e * .32, -.28, z + .08], .05); limb(l, K, [e * .32, -.28, z + .08], [e * .26, -.72, z - .05], .045, .03); } });
  const soft = G(ab, 0, -.34, 0, 'soft'); for (const [z, r] of [[-.35, .46], [-.85, .52], [-1.35, .4]]) ball(soft, PINK, 0, -.16, z, r, .3, .3); return g;
}

/** Klonk: a tin robot. Each arm (a0, a1) turns at s, its spring (r) is a metre long and gets stretched, and the fist (h) is at the end. The key's wings (kt) turn, and the hatch opens on its works. */
export function klonk(): THREE.Group {
  const C = '#e0564a', D = '#8b98ad', S = '#cfd8e6', Y = '#ffc93c', K = '#3a4252', g = G(null), b = G(g, 0, 1.15, 0, 'b');
  lathe(b, C, [[0, 1.62], [.62, 1.58], [.86, 1.4], [.92, 1.1], [.92, .35], [.84, .1], [.6, -.02], [0, -.05]], 32); for (const y of [.28, 1.36]) M(b, new THREE.TorusGeometry(.92, .06, 8, 32), Y, 0, y, 0).rotation.x = PI / 2;
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; if (cos(a) < .75) ball(b, S, sin(a) * .93, .62, cos(a) * .93, .06, .06, .06, false); }
  [-1, 1].forEach((e, i) => { const p = G(b, e * .42, 0, 0, 'l' + i); for (let k = 0; k < 4; k++) ring(p, k % 2 ? D : S, 0, -.1 - k * .16, 0, .17, .055, 16).rotation.x = PI / 2; ball(p, K, 0, -.9, .12, .36, .26, .52); });
  const disc = (p: THREE.Object3D, c: string | THREE.Material, x: number, y: number, z: number, r: number, h: number, low = r) => { const m = M(p, new THREE.CylinderGeometry(r, low, h, 26), c, x, y, z, typeof c === 'string'); m.rotation.x = PI / 2; return m; };
  disc(b, K, 0, .82, .87, .47, .1); const soft = G(b, 0, .82, .74, 'soft'); ball(soft, PINK, 0, 0, .18, .32, .32, .2); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; ball(soft, PINK, sin(a) * .3, cos(a) * .3, .16, .09, .09, .12); }
  const hatch = G(b, -.44, .82, .86, 'hatch'); disc(hatch, S, .44, 0, .02, .46, .14, .48); disc(hatch, '#fffaf0', .44, 0, .1, .36, .04); for (let i = 0; i < 5; i++) { const a = -1.2 + i * .6; ball(hatch, i > 3 ? '#e8433f' : K, .44 + sin(a) * .28, cos(a) * .28, .125, .03, .03, .012, false); }
  const nd = G(hatch, .44, -.04, .14, 'nd'); box(nd, '#e8433f', 0, .13, 0, .045, .3, .02); ball(nd, K, 0, 0, 0, .05, .05, .03, false);
  const hd = G(b, 0, 1.62, 0, 'hd'); cyl(hd, D, 0, .06, 0, .3, .34, .16); lathe(hd, S, [[0, .98], [.3, .95], [.52, .8], [.6, .55], [.6, .2], [.52, .1], [0, .08]], 28);
  for (const e of [-1, 1]) { disc(hd, Y, e * .24, .5, .52, .17, .14); disc(hd, glow('#8ff6ff'), e * .24, .5, .61, .12, .03); box(hd, K, e * .25, .7, .58, .32, .08, .1).rotation.z = e * .36; cyl(hd, C, e * .62, .45, 0, .16, .16, .14).rotation.z = PI / 2; }
  for (let i = -2; i <= 2; i++) box(hd, K, i * .09, .24, .585, .055, .14, .04); tube(hd, K, [[0, .95, 0], [.05, 1.15, 0], [-.04, 1.32, 0], [0, 1.45, 0]], .03); ball(hd, C, 0, 1.52, 0, .11);
  [-1, 1].forEach((e, i) => { const p = G(b, e * .92, 1.12, 0, 'a' + i); ball(p, Y, 0, 0, 0, .24); const s = G(p, e * .12, 0, 0, 's' + i), r = G(s, 0, 0, .1, 'r' + i); for (let k = 0; k < 14; k++) ring(r, k % 2 ? D : S, 0, 0, k / 13, .13, .045, 14); const h = G(s, 0, 0, 1, 'h' + i); fist(h, e); });
  const key = G(b, 0, .85, -.92, 'key'); cyl(key, Y, 0, 0, -.3, .08, .08, .6).rotation.x = PI / 2; const kt = G(key, 0, 0, -.62, 'kt'); for (const e of [-1, 1]) ring(kt, Y, e * .36, 0, 0, .3, .1, 20); ball(kt, Y, 0, 0, 0, .16, .16, .12); return g;
}
/** Klonk's fist; its thumb is on this side. */
export function fist(h: THREE.Object3D, e: number): void { ball(h, '#e0564a', 0, 0, .18, .36, .34, .4); ball(h, '#e0564a', -e * .28, .12, .08, .14, .15, .2); ring(h, '#fffaf0', 0, 0, -.16, .2, .08, 18); }
