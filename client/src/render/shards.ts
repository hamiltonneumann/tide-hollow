// XP shards: slivers of glowing blue crystal. They tumble out of a beaten enemy, stand upright just off the ground, and then
// turn their point on you and dart in with a streak of light behind them. The path they take is in core/magnet.ts.
import * as THREE from 'three';
import { scene } from './scene';
import { NEEDLE, needleAt, type Needle, type Vec } from '../core/magnet';

/* ---------- the crystal ---------- */
/** Six uneven sides, a short point at the bottom and a long one on top, which is the way it flies (+y). flat: a hard edge between the sides. */
function crystal(wide: number, tall: number, flat: boolean): THREE.BufferGeometry {
  const ps: number[] = [0, -.4 * tall, 0], ix: number[] = [], n = 6, R = [1, .8, 1.08, .86, 1, .76];
  for (const [y, r] of [[-.2, 1], [.12, .82]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ps.push(Math.cos(a) * r * R[i] * wide, (y + (i % 2 ? .035 : -.035)) * tall, Math.sin(a) * r * R[i] * wide); }
  ps.push(0, .6 * tall, 0);
  for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n, c = a + n, d = b + n; ix.push(0, a, b, a, c, b, b, c, d, c, 1 + 2 * n, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setIndex(ix); if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const now = { value: 0 };
/** It isn't lit by the world, so it shines the same by night. Each side catches the light by how it's turned, and a gleam runs up it now and then. */
const gemM = new THREE.ShaderMaterial({
  uniforms: { t: now },
  vertexShader: 'varying vec3 n;varying vec3 e;varying float y;void main(){n=normalize(normalMatrix*normal);y=position.y;vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: `uniform float t;varying vec3 n;varying vec3 e;varying float y;void main(){
    vec3 m=normalize(n);float l=dot(m,normalize(vec3(-.45,.6,.66)))*.5+.5,f=max(dot(m,normalize(e)),0.);
    vec3 c=mix(vec3(.02,.13,.78),vec3(.08,.5,1.),smoothstep(.3,.75,l));c=mix(c,vec3(.5,.93,1.),smoothstep(.78,.96,l));
    c+=vec3(.05,.3,.35)*smoothstep(.0,.12,y);c+=vec3(.0,.22,.3)*pow(1.-f,2.);
    float g=fract(t*.55)*1.2-.45;c+=vec3(.75,.9,.9)*smoothstep(.03,.0,abs(y+m.x*.02-g));
    gl_FragColor=vec4(c,1.);}`,
});
/** A flat, crooked splinter of glass: a sharp point on top (+y), a snapped-off end, bevelled to a thin edge all round. fat: how much bigger all round, for the line. */
function splinter(turn: number, fat = 0): THREE.BufferGeometry {
  const P = [[[0, .19], [.05, .02], [.034, -.1], [-.02, -.075], [-.058, -.03]], [[.012, .17], [.062, -.055], [.0, -.1], [-.036, -.05]], [[-.012, .18], [.03, .05], [.044, -.07], [-.05, -.1]]][turn % 3], n = P.length, ps: number[] = [], ix: number[] = [], z = .014 + fat;
  for (const [x, y] of P) { const d = Math.hypot(x, y) || 1; ps.push(x + x / d * fat * 1.3, y + y / d * fat * 1.6, 0); } for (const q of [1, -1]) for (const [x, y] of P) ps.push(x * .5 + q * .004, y * .55, z * q);
  for (let i = 0; i < n; i++) { const b = (i + 1) % n; ix.push(i, n + i, b, b, n + i, n + b, i, b, 2 * n + i, b, 2 * n + b, 2 * n + i); } for (let i = 1; i < n - 1; i++) ix.push(n, n + i + 1, n + i, 2 * n, 2 * n + i, 2 * n + i + 1);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setIndex(ix); if (!fat) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
/** The three looks to pick from. */
export const LOOK = { k: 0 };
const rimM = new THREE.MeshBasicMaterial({ color: '#0a1f86', side: THREE.BackSide }), glassM = gemM.clone(), edgeM = new THREE.MeshBasicMaterial({ color: '#1546d8', side: THREE.BackSide });
glassM.uniforms.t = now; glassM.fragmentShader = gemM.fragmentShader.replace('gl_FragColor=vec4(c,1.)', 'gl_FragColor=vec4(mix(c,vec3(.62,.95,1.),.42+.3*smoothstep(.55,.9,l)),1.)');
const lightM = new THREE.MeshBasicMaterial({ color: '#2f9bff' }), hotM = new THREE.MeshBasicMaterial({ color: '#eafaff' });
const needleG = [crystal(.02, .34, false), crystal(.009, .25, false)], gemG = [new THREE.OctahedronGeometry(1).scale(.062, .1, .062), new THREE.OctahedronGeometry(1).scale(.077, .122, .077)], glassG = [0, 1, 2].map(i => [splinter(i), splinter(i, .008)]);let made = 0;

function dot(stops: [number, string][]): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, v] of stops) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
/** Painted over what's behind and not added to it: light added to sunny sand or grass wouldn't look blue. */
const glowM = new THREE.SpriteMaterial({ map: dot([[0, 'rgba(90,190,255,.85)'], [.35, 'rgba(50,140,255,.42)'], [1, 'rgba(30,90,255,0)']]), depthWrite: false });
export function shardPiece(size: number): THREE.Group {
  const g = new THREE.Group(), add = (q: THREE.BufferGeometry, m: THREE.Material, o = 0) => { const e = new THREE.Mesh(q, m); e.renderOrder = o; g.add(e); }, glow = new THREE.Sprite(glowM);
  if (LOOK.k === 0) { add(needleG[0], lightM); hotM.depthTest = false; hotM.transparent = true; add(needleG[1], hotM, 2); glow.scale.set(.42, .42, 1); }
  else if (LOOK.k === 1) { const q = glassG[made++ % 3]; add(q[1], edgeM); add(q[0], glassM); glow.scale.setScalar(.34); }
  else { add(gemG[1], rimM); add(gemG[0], gemM); glow.scale.setScalar(.34); }
  g.add(glow); g.scale.setScalar(size); return g;
}

/* ---------- how it's turned ---------- */
const Q = new THREE.Quaternion(), S = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), LEAN = new THREE.Vector3(), W = new THREE.Vector3();
/** Head over heels through the air, then upright, leaning a little and slowly turning. */
export function tumble(g: THREE.Group, dt: number, down: boolean, t: number): void {
  if (!down && !g.userData.up) { g.rotateX(dt * 11); g.rotateY(dt * 5); return; }
  g.userData.up = true; LEAN.set(Math.sin(t * 1.3) * .16, 1, Math.cos(t * 1.1) * .16).normalize(); Q.setFromUnitVectors(UP, LEAN).multiply(S.setFromAxisAngle(UP, t * 1.7)); g.quaternion.slerp(Q, 1 - Math.exp(-dt * 9));
}
/** Points it along `way`. k: 0 as it starts taking aim, 1 and over once it's off. */
export function aimShard(g: THREE.Group, way: THREE.Vector3, k: number): void {
  if (way.lengthSq() < 1e-8) return; Q.setFromUnitVectors(UP, W.copy(way).normalize()); if (k >= 1) g.quaternion.copy(Q); else g.quaternion.slerp(Q, k * k);
}

/* ---------- the streaks: one mesh for all of them ---------- */
const MOST = 24, SEG = 14, LONG = .2, WIDE = .15;
const live: { n: Needle; t: number }[] = [];
const pos = new Float32Array(MOST * (SEG + 1) * 6), streaks = new THREE.BufferGeometry();
{ const uv: number[] = [], col: number[] = [], ix: number[] = [];
  for (let s = 0; s < MOST; s++) for (let i = 0; i <= SEG; i++) { const k = 1 - i / SEG, a = s * (SEG + 1) * 2 + i * 2; uv.push(0, .5, 1, .5); for (let q = 0; q < 2; q++) col.push(.25 + .75 * k, .5 + .5 * k, 1, k); if (i < SEG) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  streaks.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); streaks.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); streaks.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); streaks.setIndex(ix); streaks.setDrawRange(0, 0); }
/** Across a streak: blue at the edges and white-hot down the middle. */
const across = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 1; const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 64, 0); for (const [k, v] of [[0, 'rgba(20,80,255,0)'], [.22, 'rgba(30,110,255,.6)'], [.4, 'rgba(90,200,255,.95)'], [.5, '#fff'], [.6, 'rgba(90,200,255,.95)'], [.78, 'rgba(30,110,255,.6)'], [1, 'rgba(20,80,255,0)']] as [number, string][]) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, 64, 1); return new THREE.CanvasTexture(c); })();
const streakM = new THREE.Mesh(streaks, new THREE.MeshBasicMaterial({ map: across, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); streakM.frustumCulled = false; scene.add(streakM);
/** The light behind a shard that has just been called. */
export function streak(n: Needle): void { if (live.length < MOST) live.push({ n, t: 0 }); }

/* ---------- where one lands ---------- */
const flashM = new THREE.SpriteMaterial({ map: dot([[0, 'rgba(120,215,255,.95)'], [.3, 'rgba(60,160,255,.7)'], [.65, 'rgba(40,110,255,.3)'], [1, 'rgba(30,90,255,0)']]), depthWrite: false, depthTest: false });
const flashes = Array.from({ length: 4 }, () => { const s = new THREE.Sprite(flashM.clone()); s.visible = false; scene.add(s); return { s, t: 9 }; });
/** A blink of blue light on you as it goes in. */
export function shardIn(at: Vec): void { const f = flashes.reduce((a, b) => b.t > a.t ? b : a); f.t = 0; f.s.position.set(at.x, at.y, at.z); }

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), TO = new THREE.Vector3();
/** Moves the streaks and flashes on. to: where you are; eye: where the camera is. */
export function shardTick(dt: number, to: Vec, eye: THREE.Vector3): void {
  now.value += dt;
  for (const f of flashes) { f.t += dt; const k = f.t / .2; f.s.visible = k < 1; if (k < 1) { f.s.position.set(to.x, to.y, to.z); f.s.scale.setScalar(.5 + .9 * k); f.s.material.opacity = .75 * (1 - k); } }
  for (let i = live.length - 1; i >= 0; i--) { live[i].t += dt; if (live[i].t - LONG >= live[i].n.T) live.splice(i, 1); }
  live.forEach((l, s) => {
    for (let i = 0; i <= SEG; i++) {
      const t = Math.max(NEEDLE.aim * .7, l.t - LONG * i / SEG); needleAt(l.n, to, t, A); needleAt(l.n, to, t - .012, B); C.subVectors(A, B); if (C.lengthSq() < 1e-8) C.set(0, 1, 0);
      TO.subVectors(eye, A); C.cross(TO).normalize().multiplyScalar(WIDE * (1 - i / SEG * .85) * .5); const o = (s * (SEG + 1) + i) * 6;
      pos[o] = A.x - C.x; pos[o + 1] = A.y - C.y; pos[o + 2] = A.z - C.z; pos[o + 3] = A.x + C.x; pos[o + 4] = A.y + C.y; pos[o + 5] = A.z + C.z;
    }
  });
  streaks.setDrawRange(0, live.length * SEG * 6); if (live.length) streaks.attributes.position.needsUpdate = true;
}
export function clearStreaks(): void { live.length = 0; streaks.setDrawRange(0, 0); for (const f of flashes) { f.t = 9; f.s.visible = false; } }
{ const g = shardPiece(1); g.visible = false; scene.add(g); } // never seen: it's there so the loading screen gets the graphics chip ready for shards (render/warm.ts)
