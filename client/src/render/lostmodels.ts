// What your dropped coins and XP look like while they wait for you (core/lost.ts). Gold is your coins and the little stars are your XP.
import * as THREE from 'three';
import { addOutline, mesh, SPH } from './materials';

/** The model, standing on the ground at 0, and what moves it: t is how long it has been there, turn the way to the player, look the way to the camera. */
export interface LostLook { g: THREE.Group; tick(t: number, turn: number, look: number): void }
export type LostStyle = 'pouch' | 'chest' | 'jar' | 'ghost';

const GOLD = '#ffcf4a', STAR = '#8fe3ff', ROPE = '#e9d2a0';
/** Its colours glow a little, or it would be a black shape in the dark. */
const mats: Record<string, THREE.MeshToonMaterial> = {};
const tm = (c: string) => mats[c] ||= new THREE.MeshToonMaterial({ color: c, emissive: c, emissiveIntensity: .3 });
const put = (p: THREE.Object3D, g: THREE.BufferGeometry, c: string | THREE.Material, x = 0, y = 0, z = 0, r: [number, number, number] = [0, 0, 0]): THREE.Mesh => {
  const m = mesh(g, typeof c === 'string' ? tm(c) : c); m.position.set(x, y, z); m.rotation.set(...r); p.add(m); return m;
};
const ball = (p: THREE.Object3D, r: number, c: string | THREE.Material, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]): THREE.Mesh => { const m = put(p, SPH, c, x, y, z); m.scale.set(r * s[0], r * s[1], r * s[2]); return m; };
const COIN = new THREE.CylinderGeometry(.13, .13, .045, 18);
const coin = (p: THREE.Object3D, x: number, y: number, z: number, r: [number, number, number] = [0, 0, 0]): THREE.Mesh => put(p, COIN, GOLD, x, y, z, r);

let starG: THREE.ExtrudeGeometry | null = null;
function starGeo(): THREE.ExtrudeGeometry {
  if (starG) return starG; const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .52 : 1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath(); starG = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelThickness: .16, bevelSize: .16, bevelSegments: 2 }); starG.translate(0, 0, -.15); return starG;
}
/** Stars shine by themselves, so they show at night. */
const starM = new THREE.MeshBasicMaterial({ color: STAR });
const star = (p: THREE.Object3D, r: number, x: number, y: number, z: number): THREE.Mesh => { const m = put(p, starGeo(), starM, x, y, z); m.scale.setScalar(r); return m; };

/** A pool of warm light on the ground and a soft beam above, so you can find your way back to it from far off. */
let beamT: THREE.CanvasTexture | null = null, poolT: THREE.CanvasTexture | null = null;
function fade(w: number, h: number, paint: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); return new THREE.CanvasTexture(c); }
function light(p: THREE.Group, col: string): (t: number, look: number) => void {
  beamT ||= fade(32, 64, x => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(0, 0, 32, 64); const e = x.createLinearGradient(0, 0, 32, 0); for (const [k, v] of [[0, 0], [.25, 130], [.5, 255], [.75, 130], [1, 0]]) e.addColorStop(k, `rgb(${v},${v},${v})`); x.globalCompositeOperation = 'multiply'; x.fillStyle = e; x.fillRect(0, 0, 32, 64); });
  poolT ||= fade(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const glow = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ color: col, map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const bm = glow(beamT), pm = glow(poolT), beam = mesh(new THREE.PlaneGeometry(1.5, 5), bm, false), pool = mesh(new THREE.PlaneGeometry(2.6, 2.6), pm, false);
  beam.position.y = 2.5; pool.rotation.x = -Math.PI / 2; pool.position.y = .04; p.add(beam, pool);
  return (t, look) => { beam.rotation.y = look; bm.opacity = .34 + Math.sin(t * 2) * .07; pm.opacity = .5 + Math.sin(t * 2) * .1; };
}
/** Clear in the middle and bright round the edge, like real glass. */
const glassMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float vE;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vE=1.-abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float vE;void main(){float e=smoothstep(.35,.95,vE);gl_FragColor=vec4(mix(vec3(.72,.92,1.),vec3(.36,.6,.78),smoothstep(.78,.95,vE)),.16+.74*e);}' });
/** Everything solid gets the ink line the characters have; what's called after stays without. */
const ink = (p: THREE.Object3D) => addOutline(p);

function pouch(): LostLook {
  const g = new THREE.Group(), b = new THREE.Group(), l = light(g, '#ffc95e'); g.add(b);
  ball(b, .42, '#b9743f', 0, .36, 0, [1, .88, .95]); put(b, new THREE.CylinderGeometry(.27, .16, .2, 14), '#a5643a', 0, .82, 0); put(b, new THREE.TorusGeometry(.17, .045, 8, 18), ROPE, 0, .72, 0, [Math.PI / 2, 0, 0]);
  for (const e of [-1, 1]) { put(b, new THREE.TorusGeometry(.075, .024, 6, 14), ROPE, e * .1, .71, .2, [0, 0, e * .3]); put(b, new THREE.CylinderGeometry(.02, .02, .16, 6), ROPE, e * .06, .63, .25, [-.5, 0, e * .35]); }
  put(b, new THREE.CylinderGeometry(.17, .17, .05, 20), GOLD, 0, .34, .4, [Math.PI / 2 - .08, 0, 0]); const badge = put(b, starGeo(), '#fff3c4', 0, .345, .435, [-.08, 0, 0]); badge.scale.setScalar(.075);
  coin(g, .5, .03, .22); coin(g, .58, .07, .16, [.3, 0, -.2]); coin(g, -.52, .03, .25); coin(g, -.45, .07, .32, [.25, 0, .15]); coin(g, .2, .03, .6); ink(g);
  const ss = [0, 1, 2].map(() => star(g, .09, 0, 0, 0)); ss.forEach(ink);
  return { g, tick(t, turn, look) { l(t, look - turn); g.rotation.y = turn; const q = 1 + Math.sin(t * 3) * .025; b.scale.set(1 / q, q, 1 / q); ss.forEach((s, i) => { const a = t * 1.3 + i * 2.09; s.position.set(Math.cos(a) * .55, 1.02 + Math.sin(t * 2 + i * 2) * .1, Math.sin(a) * .55); s.rotation.y = t * 2 + i; }); } };
}
function chest(): LostLook {
  const g = new THREE.Group(), l = light(g, '#ffc95e'), W = '#a8643a', B = '#f2b93b', lid = new THREE.Group(); g.add(lid);
  put(g, new THREE.BoxGeometry(.96, .46, .62), W, 0, .25, 0); for (const e of [-1, 1]) put(g, new THREE.BoxGeometry(.11, .5, .66), B, e * .34, .25, 0); put(g, new THREE.BoxGeometry(1, .07, .66), '#7f4729', 0, .04, 0);
  lid.position.set(0, .48, -.31); put(lid, new THREE.CylinderGeometry(.31, .31, .96, 18, 1, false, 0, Math.PI), W, 0, 0, .31, [0, 0, Math.PI / 2]); for (const e of [-1, 1]) put(lid, new THREE.CylinderGeometry(.33, .33, .11, 18, 1, false, 0, Math.PI), B, e * .34, 0, .31, [0, 0, Math.PI / 2]);
  put(lid, new THREE.BoxGeometry(.94, .03, .6), '#7f4729', 0, -.005, .31);
  put(g, new THREE.BoxGeometry(.2, .2, .07), B, 0, .36, .33); ball(g, .035, '#3a2342', 0, .37, .37);
  ball(g, .4, GOLD, 0, .44, .02, [1.02, .32, .66]); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .12 + i % 3 * .1; coin(g, Math.cos(a) * r * 1.2, .55 - r * .1, Math.sin(a) * r * .7 + .04, [Math.sin(i * 3) * .5, 0, Math.cos(i * 5) * .5]); }
  coin(g, .6, .03, .4); coin(g, -.55, .03, .46); coin(g, -.42, .06, .52, [.25, 0, .1]); ink(g);
  const ss = [0, 1, 2].map(() => star(g, .1, 0, 0, 0)); ss.forEach(ink);
  return { g, tick(t, turn, look) { l(t, look - turn); g.rotation.y = turn; lid.rotation.x = -1.15 + Math.sin(t * 2.4) * .05; ss.forEach((s, i) => { const k = (t * .35 + i / 3) % 1; s.position.set(Math.sin(i * 2.1 + t) * .28, .6 + k * .85, .1); s.rotation.y = t * 2 + i; s.scale.setScalar(.1 * Math.sin(Math.PI * k) + .001); }); } };
}
function jar(): LostLook {
  const g = new THREE.Group(), b = new THREE.Group(), l = light(g, '#8fdcff'); g.add(b);
  put(b, new THREE.CylinderGeometry(.2, .17, .16, 16), '#c99a63', 0, 1.0, 0); put(b, new THREE.TorusGeometry(.235, .04, 8, 20), ROPE, 0, .88, 0, [Math.PI / 2, 0, 0]); ball(b, .05, ROPE, .1, .84, .22); ball(b, .05, ROPE, -.02, .82, .24);
  const at: [number, number, number][] = []; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = i % 4 * .075; at.push([Math.cos(a) * r, .08 + Math.floor(i / 5) * .055, Math.sin(a) * r]); } at.forEach(([x, y, z], i) => coin(b, x, y, z, [Math.sin(i * 7) * .35, 0, Math.cos(i * 4) * .35])); ink(b);
  const ss = [0, 1, 2, 3].map(() => star(b, .08, 0, 0, 0)); ss.forEach(ink);
  const P = [[0, 0], [.3, 0], [.38, .07], [.4, .2], [.4, .62], [.35, .76], [.24, .84], [.24, .92]].map(([x, y]) => new THREE.Vector2(x, y)), glass = new THREE.LatheGeometry(P, 28);
  const rim = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false }), G = mesh(glass, glassMat(), false); G.renderOrder = 2; b.add(G);
  for (const [y, h, a] of [[.45, .34, .75], [.68, .06, .75]]) { const s = mesh(new THREE.CylinderGeometry(.405, .405, h, 6, 1, true, a - .12, .22), rim, false); s.position.y = y; s.renderOrder = 3; b.add(s); }
  put(b, new THREE.TorusGeometry(.385, .018, 6, 28), rim, 0, .07, 0, [Math.PI / 2, 0, 0]).castShadow = false;
  return { g, tick(t, turn, look) { l(t, look - turn); g.rotation.y = turn; b.position.y = .12 + Math.sin(t * 2) * .05; b.rotation.z = Math.sin(t * 1.4) * .06; ss.forEach((s, i) => { const a = t * .9 + i * 1.57; s.position.set(Math.cos(a) * .2, .5 + Math.sin(t * 1.6 + i * 1.7) * .16, Math.sin(a) * .2); s.rotation.y = t * 1.5 + i; }); } };
}
function ghost(): LostLook {
  const g = new THREE.Group(), b = new THREE.Group(), l = light(g, '#cfe2ff'), INK = '#3a2342'; g.add(b);
  const P: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; P.push(new THREE.Vector2(Math.sin(a) * .36 + .0001, .62 + Math.cos(a) * .4)); } P.push(new THREE.Vector2(.38, .4), new THREE.Vector2(.43, .16), new THREE.Vector2(.46, .05)); P.reverse();
  const body = new THREE.LatheGeometry(P, 40), ps = body.attributes.position; for (let i = 0; i < ps.count; i++) { const y = ps.getY(i); if (y < .3) { const a = Math.atan2(ps.getZ(i), ps.getX(i)), k = 1 - y / .3; ps.setY(i, y + Math.sin(a * 6) * .07 * k); } } body.computeVertexNormals();
  const white = new THREE.MeshToonMaterial({ color: '#f6f8ff', emissive: '#5d6c9c', emissiveIntensity: .35, side: THREE.DoubleSide }); put(b, body, white);
  const arms = [-1, 1].map(e => ball(b, .1, white, e * .3, .5, .27, [1, .85, 1.25]));
  const face = new THREE.Group(); b.add(face); for (const e of [-1, 1]) { ball(face, .052, INK, e * .125, .74, .325, [.85, 1.25, .5]); ball(face, .018, '#ffffff', e * .125 + .015, .765, .352); ball(face, .055, '#ffb3c4', e * .225, .655, .29, [1, .6, .4]); } ball(face, .035, INK, 0, .645, .36, [1, .8, .5]); face.traverse(o => { o.castShadow = false; });
  const bag = new THREE.Group(); b.add(bag); bag.position.set(0, .36, .42); ball(bag, .2, '#b9743f', 0, 0, 0, [1, .92, .9]); put(bag, new THREE.CylinderGeometry(.13, .08, .1, 12), '#a5643a', 0, .22, 0); put(bag, new THREE.TorusGeometry(.085, .026, 6, 14), ROPE, 0, .175, 0, [Math.PI / 2, 0, 0]); put(bag, new THREE.CylinderGeometry(.09, .09, .03, 16), GOLD, 0, .0, .18, [Math.PI / 2, 0, 0]); ink(b);
  const ss = [0, 1].map(() => star(g, .085, 0, 0, 0)); ss.forEach(ink);
  return { g, tick(t, turn, look) { l(t, look - turn); g.rotation.y = turn; b.position.y = .22 + Math.sin(t * 2.2) * .09; b.rotation.z = Math.sin(t * 1.5) * .07; const q = 1 + Math.sin(t * 2.2 + 1) * .025; b.scale.set(1 / q, q, 1 / q); arms.forEach((a, i) => { a.position.y = .5 + Math.sin(t * 2.2 + i) * .015; }); ss.forEach((s, i) => { const a = t * 1.2 + i * Math.PI; s.position.set(Math.cos(a) * .62, .85 + Math.sin(t * 2 + i * 2) * .12, Math.sin(a) * .62); s.rotation.y = t * 2 + i; }); } };
}
export const LOST_LOOKS: Record<LostStyle, () => LostLook> = { pouch, chest, jar, ghost };
