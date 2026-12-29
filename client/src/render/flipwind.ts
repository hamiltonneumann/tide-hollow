// The air burst under a player's flip: rings of wind and little clouds where they kicked off, left behind as they go up.
// Every ribbon of wind is drawn in one mesh, which is always in the scene so nothing has to be set up at the first flip.
import * as THREE from 'three';
import { scene } from './scene';
import { addPart } from '../entities/critters';
import { parts } from './effects';

const MOST = 30, SEG = 26, pos = new Float32Array(MOST * (SEG + 1) * 6), col = new Float32Array(MOST * (SEG + 1) * 8), geo = new THREE.BufferGeometry();
{ const uv: number[] = [], ix: number[] = [];
  for (let s = 0; s < MOST; s++) for (let i = 0; i <= SEG; i++) { const a = (s * (SEG + 1) + i) * 2; uv.push(0, .5, 1, .5); if (i < SEG) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.setDrawRange(0, 0); }
/** White air with a pale blue rim, so it reads on bright sand as well as on grass. */
const across = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 1; const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 64, 0); for (const [k, v] of [[0, 'rgba(120,196,236,0)'], [.1, 'rgba(120,196,236,.85)'], [.24, 'rgba(150,214,246,.95)'], [.32, '#fff'], [.68, '#fff'], [.76, 'rgba(150,214,246,.95)'], [.9, 'rgba(120,196,236,.85)'], [1, 'rgba(120,196,236,0)']] as [number, string][]) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, 64, 1); return new THREE.CanvasTexture(c); })();
const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: across, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);

const live: { t: number; x: number; y: number; z: number }[] = [], LAST = .62;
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
/** A player starts a flip. at: where their feet are. */
export function flipWind(at: THREE.Vector3): void {
  live.push({ t: 0, x: at.x, y: at.y, z: at.z }); if (parts.length > 200) return;
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.random() * .3, v = 1.3 + Math.random() * 1.3, x = Math.cos(a), z = Math.sin(a); addPart(at.x + x * .25, at.y + .02, at.z + z * .25, x * v, -.15 - Math.random() * .3, z * v, .5 + Math.random() * .2, i % 3 ? 0xffffff : 0xd6eefa, 2 + Math.random() * 1.6, true); parts[parts.length - 1].swell = true; }
}
/** [how wide it gets, how far it sinks, the ribbon's width, how late it starts, which way it turns, ribbons in it] */
const RINGS = [[1.5, -.1, .26, 0, 1, 3], [.85, -.2, .18, .07, -1, 2]];
export function flipWindTick(dt: number, eye: THREE.Vector3): void {
  if (!live.length) return; n = 0;
  for (let l = live.length - 1; l >= 0; l--) {
    const q = live[l], t = q.t += dt; if (t > LAST) { live.splice(l, 1); continue; }
    const fade = 1 - ease(clamp((t - .22) / .4));
    for (const [r, dy, w, late, way, many] of RINGS) { const u = out(clamp((t - late) / .5)); for (let i = 0; i < many; i++) ribbon((j, o) => { const a = ((i + j * .86) * 6.283 / many + t * 2.6) * way, R = r * u * (1 - .3 * (1 - j)); o.set(q.x + Math.cos(a) * R, q.y + dy * u + .16 * (1 - j) * u, q.z + Math.sin(a) * R); }, 0, 1, w * (1.15 - u * .4), fade, eye); }
  }
  geo.setDrawRange(0, n * SEG * 6); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
}
