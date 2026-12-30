// Shared materials and mesh helpers: toon colours, the ink outline on characters, and the felt texture.
// Moved out of main.ts unchanged (migration phase 2).
import { PAINT } from '../core/look';
import * as THREE from 'three';

/* ---------- ink outline on characters ---------- */
/** Outline width and aspect, updated on resize (and while drawing the small portrait renders). */
let wide = 0;
/** The painted world has no ink, so there w is 0 and the lines aren't drawn at all; portraits and pictures of things set their own width and still have it. */
export const OL = { w: { get value() { return wide; }, set value(v: number) { wide = v; if (PAINT) { for (const m of inks) m.visible = v > 0; inkShows(); } } }, asp: { value: 1 } };
/** Every ink material there is. */
export const inks: THREE.Material[] = [];
let full = 0;
/** The outline's width in the world by day. */
export function olSize(w: number, asp: number): void { full = OL.w.value = PAINT ? 0 : w; OL.asp.value = asp; }
/** The ink isn't lit, so in the dark it would shine purple: it thins away at dusk and is gone by night (n: 0 by day, 1 at night). Portraits set their own width. */
export function olNight(n: number): void { OL.w.value = full * Math.max(0, 1 - n * 1.8); day = Math.max(0, 1 - n * 1.8); inkShows(); }
export const olMat = new THREE.ShaderMaterial({
  uniforms: { w: OL.w, asp: OL.asp, col: { value: new THREE.Color('#3a2342') } }, side: THREE.BackSide,
  vertexShader: 'uniform float w;uniform float asp;void main(){vec4 q=vec4(position,1.);vec3 m=normal;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;m=mat3(instanceMatrix)*m;\n#endif\nvec4 p=projectionMatrix*modelViewMatrix*q;vec3 n=normalize(normalMatrix*m);vec2 o=n.xy*w;o.x/=asp;p.xy+=o*p.w;gl_Position=w>0.?p:vec4(2.,2.,2.,1.);}',
  fragmentShader: 'uniform vec3 col;void main(){gl_FragColor=vec4(col,1.);}',
});

/** The ink round people (hamilton 2026-12-29: characters like the app icon), which the painted world has too. It's INK_W wide (1 is half the
 *  screen's height) up to INK_D metres away and thinner beyond, so someone far off isn't a blot. Pictures set their own width (OL.w), and by night it's gone. */
const INK_W = .015, INK_D = 6; let day = 1;
export const charInk = new THREE.ShaderMaterial({ uniforms: { w: { get value() { return PAINT && !wide ? INK_W * day : wide; } }, far: { value: INK_D }, asp: OL.asp, col: { value: new THREE.Color('#2b1836') } }, side: THREE.BackSide,
  vertexShader: 'uniform float w;uniform float asp;uniform float far;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vec2 o=n.xy*w;o.x/=asp;p.xy+=o*min(p.w,far);gl_Position=w>0.?p:vec4(2.,2.,2.,1.);}',
  fragmentShader: olMat.fragmentShader });
/** By night there's no ink, so it isn't drawn: that was a third of all the pieces people are made of. warm.ts draws it all the same, to have it ready by dawn. */
export function inkShows(always = false): void { charInk.visible = always || charInk.uniforms.w.value > 0; }
inks.push(olMat); OL.w.value = PAINT ? 0 : .004;

/** A copy whose points that share a spot also share a normal, so its outline has no gaps at sharp edges. */
function rounded(from: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = from.clone(), p = g.attributes.position, n = g.attributes.normal, sum = new Map<string, THREE.Vector3>(), v = new THREE.Vector3(), keys: string[] = [];
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 1e4)).join(); keys.push(k); v.fromBufferAttribute(n as THREE.BufferAttribute, i); const s = sum.get(k); if (s) s.add(v); else sum.set(k, v.clone()); }
  keys.forEach((k, i) => { v.copy(sum.get(k)!); if (v.lengthSq() > 1e-6) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } }); return g;
}

/** Each solid part gets a slightly fattened black-plum copy drawn inside-out behind it. Small face pieces stay unlined. */
export function addOutline(root: THREE.Object3D, ink: THREE.Material = olMat): void {
  const ms: THREE.Mesh[] = [];
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.castShadow !== false && !m.userData.ol && !m.userData.isOl && !(m.material && (m.material as THREE.Material).transparent)) ms.push(m);
  });
  for (const o of ms) {
    let geo = o.geometry as THREE.BufferGeometry;
    if (geo.type === 'BoxGeometry') {
      geo = geo.clone();
      const ps = geo.attributes.position, nm = geo.attributes.normal, v = new THREE.Vector3();
      for (let i = 0; i < ps.count; i++) { v.set(ps.getX(i), ps.getY(i), ps.getZ(i)).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
    }
    else if (ink === charInk && (geo.type === 'CylinderGeometry' || geo.type === 'ConeGeometry')) geo = rounded(geo); // or the line breaks at the rim
    const l = new THREE.Mesh(geo, ink);
    l.userData.isOl = true; l.castShadow = false; l.receiveShadow = false; o.userData.ol = true; o.add(l);
  }
}

/* ---------- toon colours ---------- */
const MC: Record<string, THREE.MeshToonMaterial> = {};
/** One shared toon material per colour (ds = double-sided). Shared with characters: clone before changing one. */
export const tm = (c: string | number | THREE.Color, ds?: boolean): THREE.MeshToonMaterial => {
  const k = c + (ds ? 'd' : '');
  return MC[k] || (MC[k] = new THREE.MeshToonMaterial({ color: c, side: ds ? THREE.DoubleSide : THREE.FrontSide }));
};
/** A unit sphere shared by many small round parts. */
export const SPH = new THREE.SphereGeometry(1, 18, 14);

export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], cast = true): THREE.Mesh {
  const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o;
}
export function clearGroup(g: THREE.Object3D): void {
  for (let i = g.children.length - 1; i >= 0; i--) g.remove(g.children[i]);
}

/* ---------- felt ---------- */
/** The felt fibre texture for the island (one shared 128px canvas; fibres are short so it tiles without visible seams). */
export function feltCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!; x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5000; i++) {
    const v = Math.random();
    x.strokeStyle = v < .5 ? `rgba(255,255,255,${.1 + Math.random() * .2})` : `rgba(60,60,60,${.06 + Math.random() * .12})`;
    x.lineWidth = .5 + Math.random() * .6;
    const px = Math.random() * 128, py = Math.random() * 128, a = Math.random() * 6.28, l = 2 + Math.random() * 7;
    x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(a + 1) * l * .5, py + Math.sin(a + 1) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  return c;
}
