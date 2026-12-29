// Wind around a player's flip. Three looks to choose from; every ribbon of air is drawn in one mesh.
import * as THREE from 'three';
import { scene } from './scene';
import { addPart } from '../entities/critters';
import { parts } from './effects';

export type WindLook = 'trails' | 'burst' | 'whirl';
export const WIND: { look: WindLook } = { look: (new URLSearchParams(location.search).get('wind') as WindLook) || 'trails' };

const MOST = 40, SEG = 26, pos = new Float32Array(MOST * (SEG + 1) * 6), col = new Float32Array(MOST * (SEG + 1) * 8), geo = new THREE.BufferGeometry();
{ const uv: number[] = [], ix: number[] = [];
  for (let s = 0; s < MOST; s++) for (let i = 0; i <= SEG; i++) { const a = (s * (SEG + 1) + i) * 2; uv.push(0, .5, 1, .5); if (i < SEG) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.setDrawRange(0, 0); }
/** White air with a pale blue rim, so it reads on bright sand as well as on grass. */
const across = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 1; const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 64, 0); for (const [k, v] of [[0, 'rgba(120,196,236,0)'], [.1, 'rgba(120,196,236,.85)'], [.24, 'rgba(150,214,246,.95)'], [.32, '#fff'], [.68, '#fff'], [.76, 'rgba(150,214,246,.95)'], [.9, 'rgba(120,196,236,.85)'], [1, 'rgba(120,196,236,0)']] as [number, string][]) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, 64, 1); return new THREE.CanvasTexture(c); })();
const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: across, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);

type Gust = { g: THREE.Object3D; h: number; t: number; x: number; y: number; z: number; yaw: number };
const live: Gust[] = [], LAST = .85;
const P = new THREE.Vector3(), Q = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Vector3(), clamp = (v: number) => Math.min(1, Math.max(0, v)), ease = (k: number) => k * k * (3 - 2 * k), out = (k: number) => 1 - (1 - k) ** 3;
let n = 0;
/** One ribbon of air along at(k), from k = a to b. Thin at both ends, and always turned to the camera. */
function ribbon(at: (k: number, o: THREE.Vector3) => void, a: number, b: number, wide: number, alpha: number, eye: THREE.Vector3): void {
  if (n >= MOST || b - a < .01 || alpha <= .01) return;
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG, k = a + (b - a) * u; at(k, P); at(k + .01, Q); W.subVectors(Q, P); E.subVectors(eye, P); W.cross(E).normalize().multiplyScalar(wide * .5 * Math.sin(Math.PI * u ** 1.35) ** .7);
    const v = (n * (SEG + 1) + i) * 6, c = (n * (SEG + 1) + i) * 8; pos[v] = P.x - W.x; pos[v + 1] = P.y - W.y; pos[v + 2] = P.z - W.z; pos[v + 3] = P.x + W.x; pos[v + 4] = P.y + W.y; pos[v + 5] = P.z + W.z; col.fill(1, c, c + 8); col[c + 3] = col[c + 7] = alpha * Math.min(1, u * 2.5);
  }
  n++;
}
/** A player starts a flip. */
export function flipWind(c: { g: THREE.Object3D; h: number }): void {
  const p = c.g.position, yaw = c.g.rotation.y; live.push({ g: c.g, h: c.h, t: 0, x: p.x, y: p.y, z: p.z, yaw });
  if (WIND.look === 'burst') for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.random() * .3, v = 1.3 + Math.random() * 1.3; addPart(p.x + Math.cos(a) * .25, p.y + .02, p.z + Math.sin(a) * .25, Math.cos(a) * v, -.15 - Math.random() * .3, Math.sin(a) * v, .5 + Math.random() * .2, i % 3 ? 0xffffff : 0xd6eefa, 2 + Math.random() * 1.6, true); parts[parts.length - 1].swell = true; }
}
const around = (q: Gust, eye: THREE.Vector3) => {
  const t = q.t, s = Math.sin(q.yaw), c = Math.cos(q.yaw), h = q.h, m = q.g.position;
  /* from beside / up / ahead of them to the world */
  const put = (o: THREE.Vector3, x: number, y: number, z: number, px: number, py: number, pz: number) => o.set(px + x * c + z * s, py + y, pz - x * s + z * c);
  if (WIND.look === 'trails') { // sweeps round with the flip, from the head and from the feet
    const turn = ease(clamp(t / .66)) * 6.283, fade = 1 - ease(clamp((t - .5) / .3)), long = 2.5 * Math.sin(Math.PI * clamp(t / .8)) ** .6;
    for (const [side, from, r, w] of [[-1, 0, 1.12, .2], [1, 0, 1.12, .2], [-1, Math.PI, .98, .14], [1, Math.PI, .98, .14]]) ribbon((k, o) => { const a = from + turn + .25 - long * (1 - k), R = (r + .12 * (1 - k)) * h * (1 + .2 * clamp(t / .8)), x = side * (.34 + .62 * (1 - k) + .18 * Math.sin(a) ** 2); put(o, x, .85 * h + Math.cos(a) * R, Math.sin(a) * R, m.x, m.y, m.z); }, 0, 1, w, fade, eye);
  } else if (WIND.look === 'burst') { // a clap of air under the feet that stays where they jumped from
    const fade = 1 - ease(clamp((t - .22) / .4));
    for (const [r, dy, w, late, way, many] of [[1.5, -.1, .26, 0, 1, 3], [.85, -.2, .18, .07, -1, 2]]) { const u = out(clamp((t - late) / .5)); for (let i = 0; i < many; i++) ribbon((j, o) => { const a = ((i + j * .86) * 6.283 / many + t * 2.6) * way, R = r * u * (1 - .3 * (1 - j)); o.set(q.x + Math.cos(a) * R, q.y + dy * u + .16 * (1 - j) * u, q.z + Math.sin(a) * R); }, 0, 1, w * (1.15 - u * .4), fade, eye); }
  } else { // winds up round them from the feet to over the head
    const fade = 1 - ease(clamp((t - .5) / .32)), head = out(clamp(t / .62)), tail = ease(clamp((t - .16) / .62));
    for (let i = 0; i < 3; i++) ribbon((j, o) => { const a = i * 2.094 + j * 7.2 + t * 5, R = (.45 + .5 * j) * h; o.set(m.x + Math.cos(a) * R, m.y + (-.15 + 2.05 * j + i * .1) * h, m.z + Math.sin(a) * R); }, tail * .8, head, .19, fade, eye);
    if (t < .4 && Math.random() < .55) { const a = Math.random() * 6.283, R = .6; addPart(m.x + Math.cos(a) * R, m.y + .1 + t * 2.4, m.z + Math.sin(a) * R, -Math.sin(a) * 2.2, 1.3, Math.cos(a) * 2.2, .5, Math.random() < .5 ? 0x7bd36a : 0xffb7d5, .8, true); }
  }
};
export function flipWindTick(dt: number, eye: THREE.Vector3): void {
  if (!live.length) return; n = 0;
  for (let i = live.length - 1; i >= 0; i--) { const q = live[i]; q.t += dt; if (q.t > LAST || !q.g.parent) live.splice(i, 1); else around(q, eye); }
  geo.setDrawRange(0, n * SEG * 6); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
}
