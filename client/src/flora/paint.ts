// The painted look (core/look.ts): the sky, the flowers and rocks on the lawn, and blades of grass on the wind. The haze and the grade are in
// render/stage.ts, and the shapes of trees and bushes in leaves.ts.
import { PAINT } from '../core/look';
import * as THREE from 'three';
import { lin } from './geometry';
import { mulberry } from '../core/util';
import { noise2, smoothstep } from './random';
import { graded, haze, stage } from '../render/stage';
import { TOD, WX, dusk, moon, stars } from '../world/sky';
import { rocks as solidRocks } from '../world/nearby';
import { AREA } from '../area/state';
import { FU } from './shader';
import { landY, shapeF } from '../world/terrain';
import { blocked, lawnAt, type Block } from './lawn';
import { game } from '../core/state';

const V3 = THREE.Vector3, T = new THREE.Color();

/* ---------- sky: a painted gradient, ragged clouds, blue mountains ---------- */
let sky: THREE.Group | null = null;
const cloudTex = (seed: number) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!, r = mulberry(seed), L: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) { const u = (i + .5) / 9; L.push([150 + u * 724, 300 - Math.sin(u * 3.14) * 90 + (r() - .5) * 60, 60 + Math.sin(u * 3.14) * 85 * (.7 + r() * .5)]); }
  const dab = (px: number, py: number, s: number, f: string) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; x.lineTo(px + Math.cos(a) * s * (.6 + r() * .6), py + Math.sin(a) * s * (.6 + r() * .6)); } x.fill(); };
  for (const [px, py, s] of L) for (let i = 0; i < s * 1.5; i++) { const a = r() * 6.28, q = s * (.93 + r() * .13); dab(px + Math.cos(a) * q, py + Math.sin(a) * q * .8, 4 + r() * 9, r() < .6 ? '#f2f9ff' : '#d9ecfb'); }
  for (const [k, f] of [[.97, '#e3f1fc'], [.86, '#cfe5f8'], [.66, '#bedaf4']] as [number, string][]) for (const [px, py, s] of L) { x.fillStyle = f; x.beginPath(); x.ellipse(px, py + (1 - k) * 30, s * k, s * k * .8, 0, 0, 7); x.fill(); }
  // brush marks inside, so it isn't flat rings
  for (const [px, py, s] of L) for (let i = 0; i < s * 1.1; i++) { const a = r() * 6.28, q = s * Math.sqrt(r()) * .95; x.globalAlpha = .1 + r() * .16; dab(px + Math.cos(a) * q, py + Math.sin(a) * q * .8, 12 + r() * 26, r() < .5 ? '#e9f4fd' : '#b3d3f1'); } x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); return t; };
/** The sky's colours now: the horizon is the fog's own colour, so what fades into the haze meets it. */
const SK = { uHor: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uSoft: { value: 1 } }, UP = [new THREE.Color(.36, .565, .86), new THREE.Color('#0a1030'), new THREE.Color('#8f7fc4'), new THREE.Color('#8794a3')];
let puffs: THREE.Group;
function makeSky(): THREE.Group {
  const g = new THREE.Group(), vs = 'varying vec3 vD;varying vec2 vU;void main(){vD=position;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 24, 16), new THREE.ShaderMaterial({ uniforms: SK, side: THREE.BackSide, depthWrite: false, vertexShader: vs,
    fragmentShader: `varying vec3 vD;uniform vec3 uHor,uTop;void main(){float y=normalize(vD).y;vec3 c=mix(uHor,uTop,smoothstep(-.02,.32,y)*.72+smoothstep(.2,.8,y)*.28);gl_FragColor=vec4(${graded('c')},1.);}` }));
  dome.renderOrder = -30; dome.frustumCulled = false; g.add(dome); stars.renderOrder = moon.renderOrder = -28.5;
  // mountains: only a step darker than the sky behind them, and gone at their feet
  const pos: number[] = [], ix: number[] = [], r = mulberry(5);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r() * .2, d = 205 + (i % 3) * 8, w = 15 + r() * 16, h = (i % 4 === 0 ? 42 : 16 + r() * 18), at = pos.length / 3;
    const s: [number, number][] = [[-1, 0], [-.86, h * .45], [-.55, h * .6], [-.28, h * .96], [.02, h], [.2, h * .8], [.52, h * .72], [.8, h * .34], [1, 0]];
    s.forEach(([u, y]) => { const e = (u + (r() - .5) * .08) * w; pos.push(Math.cos(a) * d - Math.sin(a) * e, y - 3, Math.sin(a) * d + Math.cos(a) * e); }); for (let j = 1; j < s.length - 1; j++) ix.push(at, at + j, at + j + 1); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setIndex(ix);
  const mt = new THREE.Mesh(mg, new THREE.ShaderMaterial({ uniforms: SK, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: vs,
    fragmentShader: `varying vec3 vD;uniform vec3 uHor,uTop;uniform float uSoft;void main(){vec3 c=mix(uHor,uTop,.62)*.97;gl_FragColor=vec4(${graded('c')},smoothstep(-4.,34.,vD.y)*.8*uSoft);}` }));
  mt.renderOrder = -28; mt.frustumCulled = false; g.add(mt);
  puffs = new THREE.Group(); g.add(puffs); const mats = [3, 8, 21].map(s => new THREE.ShaderMaterial({ uniforms: { ...SK, map: { value: cloudTex(s) } }, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: `varying vec2 vU;uniform sampler2D map;uniform vec3 uCloud;uniform float uSoft;void main(){vec4 t=texture2D(map,vU);vec3 c=t.rgb*uCloud;gl_FragColor=vec4(${graded('c')},t.a*uSoft);}` }));
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + .35, e = .2 + (i * 7 % 5) * .1, w = 95 + (i * 5 % 4) * 28, m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), mats[i % 3]); m.position.set(Math.cos(a) * Math.cos(e) * 200, Math.sin(e) * 200, Math.sin(a) * Math.cos(e) * 200); m.lookAt(0, 0, 0); m.renderOrder = -27; puffs.add(m); }
  stage.scene.add(g); return g;
}
const LIGHT = new THREE.Color(), lc = new THREE.Color();
/** Each frame: the sky follows the hour and the weather. */
export function paintTick(): void {
  if (!PAINT) return; const on = !!game.island && !game.indoor; if (on && !sky) sky = makeSky(); if (flowers) flowers.visible = on; if (rockG) rockG.visible = on && !AREA.on; if (!sky) return; sky.visible = on; if (!on) return;
  sky.position.copy(stage.cam.position); puffs.rotation.y = game.T * .0016 % 6.2832;
  const n = TOD.n || 0, k = WX.k, d = (dusk.visible ? dusk.material as THREE.ShaderMaterial : null)?.uniforms.uA.value || 0, grey = Math.min(1, k.c * .6 + k.s * .35 + k.f * .8), fog = stage.scene.fog as THREE.Fog;
  SK.uHor.value.copy(fog.color); SK.uTop.value.copy(UP[0]).lerp(UP[1], n).lerp(UP[2], d * .5).lerp(lc.copy(UP[3]).multiplyScalar(1 - n * .8), grey * .85); if (WX.flash > 0) SK.uTop.value.lerp(lc.set(0xffffff), WX.flash * .4);
  SK.uCloud.value.setRGB(1, 1, 1).lerp(lc.set('#ffc9b4'), d * .75).lerp(lc.set('#b4bec9'), grey * .8).multiplyScalar(1 - n * .74); SK.uSoft.value = 1 - k.f * .95;
  // how much light falls on things that aren't lit by themselves (flowers, blades on the wind), against a clear day
  LIGHT.copy(stage.hemi.color).multiplyScalar(stage.hemi.intensity).add(lc.copy(stage.sun.color).multiplyScalar(stage.sun.intensity)).multiplyScalar(1 / 1.2); LIGHT.r = Math.min(1, LIGHT.r); LIGHT.g = Math.min(1, LIGHT.g); LIGHT.b = Math.min(1, LIGHT.b);
}

/* ---------- blades of grass on the wind ---------- */
interface Fly { on: boolean; x: number; y: number; z: number; t: number; life: number; up: number; run: number; a: number; spin: number; turn: number; curl: number; s: number }
const FLIES = 24, flies: Fly[] = Array.from({ length: FLIES }, () => ({ on: false }) as Fly), fM = new THREE.Matrix4(), fQ = new THREE.Quaternion(), fE = new THREE.Euler(), fP = new V3(), fS = new V3(), fC = new THREE.Color();
let flyM: THREE.InstancedMesh | null = null, due = 0;
function makeFlies(): THREE.InstancedMesh {
  const p: number[] = [], ix: number[] = [], n = 5; // one slim, bent blade
  for (let i = 0; i <= n; i++) { const t = i / n, w = .5 * Math.pow(Math.sin(Math.PI * (.1 + t * .9)), .8), bend = .22 * Math.sin(Math.PI * t); p.push(-w * .065, bend, t - .5, w * .065, bend, t - .5); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), FLIES), r = mulberry(4); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = false;
  for (let i = 0; i < FLIES; i++) m.setColorAt(i, fC.set(['#5f9a3c', '#c9e67e', '#b7dc6a', '#4f8a3a', '#d6ee92'][Math.floor(r() * 5)])); stage.scene.add(m); return m;
}
/** Each frame: now and then the wind plucks a blade off the lawn, lifts it, and carries it off, tumbling. More of them in a gust; none while it's raining. */
export function flyTick(dt: number, at: THREE.Vector3, wind: THREE.Vector2, strength: number, T0: number, rain: number): void {
  if (!PAINT) return; if (!flyM) flyM = makeFlies(); const gust = Math.pow(.5 + .5 * Math.sin(T0 * .55 + Math.sin(T0 * .23) * 2), 3); flyM.visible = true; (flyM.material as THREE.MeshBasicMaterial).color.copy(LIGHT);
  due += dt * (1 + gust * 3.2) * strength / .6 * (1 - Math.min(1, rain * 2)); due = Math.min(due, 3);
  for (const f of flies) if (!f.on && due >= 1) { due--; // a spot on the lawn, more often upwind, so they cross in front of you
    const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 13, x = at.x + Math.cos(a) * d - wind.x * 4, z = at.z + Math.sin(a) * d - wind.y * 4; if (lawnAt(x, z) < .9) continue;
    Object.assign(f, { on: true, x, z, y: landY(x, z) + .3, t: 0, life: 3.2 + Math.random() * 2.6, up: .45 + Math.random() * .75, run: 1.5 + Math.random() * 1.7 + gust, a: Math.random() * 6.283, spin: 1.4 + Math.random() * 2.4, turn: Math.random() * 6.283, curl: .35 + Math.random() * .6, s: .2 + Math.random() * .13 }); }
  flies.forEach((f, i) => {
    if (f.on && (f.t += dt) > f.life) f.on = false; if (!f.on) { flyM!.setMatrixAt(i, fM.makeScale(0, 0, 0)); return; }
    const k = f.t / f.life, go = smoothstep(0, .22, k), sw = f.t * f.spin + f.a; // plucked slowly, then away; a loose spiral on the way, and it sinks a little at the end
    f.x += (wind.x * f.run * go - wind.y * Math.cos(sw) * f.curl) * dt; f.z += (wind.y * f.run * go + wind.x * Math.cos(sw) * f.curl) * dt; f.y += (f.up * go * (1 - 1.35 * smoothstep(.55, 1, k)) + Math.sin(sw * 1.3) * .28 * go) * dt; f.y = Math.max(f.y, landY(f.x, f.z) + .2);
    const s = f.s * smoothstep(0, .1, k) * (1 - smoothstep(.82, 1, k)) * smoothstep(1.5, 5, stage.cam.position.distanceTo(fP.set(f.x, f.y, f.z))); /* never a big one across the screen */ flyM!.setMatrixAt(i, fM.compose(fP.set(f.x, f.y, f.z), fQ.setFromEuler(fE.set(Math.sin(sw * .9) * 1.1, Math.atan2(wind.x, wind.y) + Math.sin(sw * .5) * .9, f.turn + sw * .8)), fS.set(s, s, s)));
  });
  flyM.instanceMatrix.needsUpdate = true;
}
export function flyHide(): void { if (flyM) flyM.visible = false; }

/* ---------- flowers and mossy rocks ---------- */
let flowers: THREE.InstancedMesh | null = null, rockG: THREE.Group | null = null, stones: { m: THREE.Mesh; x: number; z: number; r: number }[] = [];
const FAR = 34, CELL = 5, MOST = 520, HUES = ['#d8402c', '#f2cf4a', '#4f6fd8', '#f7f4ec'], seen = new V3(1e9, 0, 0); let list: Block[] = [], stale = true;
/** Flowers always turn their face to you, as painted dabs of colour. */
function makeFlowers(): THREE.InstancedMesh {
  const pos: number[] = [0, .012, 0], col: number[] = [.12, .05, .06], ix: number[] = [], n = 15; // five round petals and a dark eye
  for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = .7 + .3 * Math.abs(Math.sin(a * 2.5)); pos.push(Math.cos(a) * .14, 0, Math.sin(a) * .14, Math.cos(a) * .15, 0, Math.sin(a) * .15, Math.cos(a) * q, 0, Math.sin(a) * q); col.push(.12, .05, .06, 1, 1, 1, 1, 1, 1); const e = i * 3 + 1, f = (i + 1) % n * 3 + 1; ix.push(0, f, e, e + 1, f + 1, e + 2, f + 1, f + 2, e + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); const fog = stage.scene.fog as THREE.Fog;
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { uFog: { value: fog.color }, uFar: { get value() { return fog.far; } } as any, uLight: { value: LIGHT }, uCenter: FU.uCenter, uTall: FU.uTall },
    vertexShader: `uniform vec3 uFog,uLight,uCenter;uniform float uFar,uTall;varying vec3 vC;void main(){vec3 at=instanceMatrix[3].xyz;vec4 c=modelViewMatrix*vec4(at,1.);float eye=1.-step(.5,color.r),pale=step(.6,min(instanceColor.r,instanceColor.b));vC=mix(mix(color*mix(vec3(1.),instanceColor,1.-eye),vec3(.93,.68,.16),eye*pale)*uLight,uFog,${haze('-c.z', 'uFar')});
 float s=length(instanceMatrix[0].xyz)*(1.-smoothstep(${FAR - 6}.,${FAR}.,distance(at.xz,uCenter.xz)))*step(.6,uTall),a=at.x*9.;vec2 q=position.xz*vec2(1.,.82+.18*sin(a*3.));c.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*s;gl_Position=projectionMatrix*c;}`,
    fragmentShader: `varying vec3 vC;void main(){gl_FragColor=vec4(${graded('vC')},1.);}` }), MOST);
  m.setColorAt(0, new THREE.Color()); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; stage.scene.add(m); return m;
}
/** Clumps of flowers on the lawn around you. Where they grow only depends on the spot, so everyone sees the same ones; they keep off whatever is built, painted or planted. */
function growFlowers(at: THREE.Vector3): void {
  flowers = flowers || makeFlowers(); const M = new THREE.Matrix4(), C = new THREE.Color(), near = list.filter(b => Math.hypot(b.x - at.x, b.z - at.z) < b.r + FAR + 6); let k = 0;
  const R = Math.ceil((FAR + 4) / CELL), ci = Math.floor(at.x / CELL), cj = Math.floor(at.z / CELL);
  for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
    const r = mulberry((i * 73856093) ^ (j * 19349663) ^ 0x9a17), go = r(), hue = r(); if (go > .5) continue; const cx = (i + r()) * CELL, cz = (j + r()) * CELL; if (Math.hypot(cx - at.x, cz - at.z) > FAR + 4) continue;
    const c = hue < .4 ? 0 : hue < .74 ? 3 : hue < .9 ? 1 : 2; // red, white, yellow, blue
    for (let n = 2 + r() * 5; n > 0 && k < MOST; n--) { const x = cx + (r() - .5) * 2.4, z = cz + (r() - .5) * 2.4, s = (c === 3 ? .095 : c ? .05 : .088) * (.8 + r() * .5), up = .3 + r() * .16, tone = (r() - .5) * .05; if (lawnAt(x, z) < .95 || blocked(near, x, z, .25)) continue;
      flowers.setMatrixAt(k, M.makeScale(s, s, s).setPosition(x, landY(x, z) + up, z)); flowers.setColorAt(k++, C.set(HUES[c]).offsetHSL(0, 0, tone)); }
  }
  flowers.count = k; flowers.instanceMatrix.needsUpdate = true; flowers.instanceColor!.needsUpdate = true;
}
/** Something was built, painted, planted or taken away. */
export function groundChanged(b: Block[]): void { list = b; stale = true; }
/** Each frame: flowers follow you a few metres at a time, and rocks make way for whatever is put on their spot. */
export function groundTick(at: THREE.Vector3): void {
  if (!PAINT || !stale && Math.hypot(at.x - seen.x, at.z - seen.z) < 5) return; const moved = stale; stale = false; seen.copy(at); growFlowers(at); if (!moved) return;
  solidRocks.length = 0; if (AREA.on || !rockG) return; const put = new Map(game.treeEd.add.filter(a => a[2] === 'rock').map(a => [a[0] + ',' + a[1], a]));
  for (const o of stones) { const k = Math.floor(o.x) + ',' + Math.floor(o.z); o.m.visible = lawnAt(o.x, o.z) > .95 && !blocked(list, o.x, o.z, o.r + .15) && !put.has(k) && !game.treeEd.rm.includes(k); if (o.m.visible) { o.m.position.y = landY(o.x, o.z) + o.r * .16; solidRocks.push({ x: o.x, z: o.z, r: o.r * .85, top: topOn(o.m) }); } }
  // the ones somebody placed (world/permits.ts): on any dry ground, until something is built over them
  for (const [k, m] of placed) if (!put.has(k)) { rockG.remove(m); placed.delete(k); }
  for (const [k, [x, z, , rot]] of put) { let m = placed.get(k); if (!m) { m = rockFor(x, z); placed.set(k, m); rockG.add(m); } const px = x + .5, pz = z + .5, r = m.userData.r; m.rotation.y = rot || 0; m.position.set(px, landY(px, pz) + r * .16, pz); m.visible = !blocked(list, px, pz, .05); if (m.visible) solidRocks.push({ x: px, z: pz, r: r * .85, put: true, top: topOn(m) }); }
}
const placed = new Map<string, THREE.Mesh>();
/** The rock that goes on a square. Its shape and size come from the square, so everyone sees the same one. */
export function rockFor(x: number, z: number): THREE.Mesh {
  const r = mulberry((x * 73856093) ^ (z * 19349663) ^ 0x70c4), i = Math.floor(r() * 3), s = .42 + r() * .2, m = new THREE.Mesh(rockGeos[i] || (rockGeos[i] = rockGeo(40 + i)), rockMat = rockMat || new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.scale.set(s * (1 + r() * .25), s * (.8 + r() * .5), s); m.castShadow = m.receiveShadow = true; m.userData.r = s; return m;
}
function rockGeo(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, col: number[] = [], A = lin(0xa89c92), B = lin(0x71655f), M1 = lin(0x6aa53a), M2 = lin(0x3f7a35), v = new V3(), r = mulberry(seed), cuts = Array.from({ length: 9 }, () => ({ n: new V3(r() - .5, r() * .5 - .05, r() - .5).normalize(), d: .62 + r() * .2 }));
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i).normalize(); for (const c of cuts) { const o = v.dot(c.n) - c.d; if (o > 0) v.addScaledVector(c.n, -o * .85); } const l = 1 + noise2(v.x * 2 + seed, v.z * 2 + v.y, seed) * .06; p.setXYZ(i, v.x * l, v.y * .72 * l, v.z * l); }
  g.computeVertexNormals(); const n = g.attributes.normal; { const S = new Map<string, THREE.Vector3>(), K = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(3)).join(); for (let i = 0; i < n.count; i++) { const q = S.get(K(i)) || new V3(); q.add(new V3(n.getX(i), n.getY(i), n.getZ(i))); S.set(K(i), q); } for (let i = 0; i < n.count; i++) { const q = S.get(K(i))!.clone().normalize(); n.setXYZ(i, q.x, q.y, q.z); } }
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i), a = Math.atan2(z, x), st = noise2(a * 5 + y * .8, y * 1.1, seed + 4), moss = smoothstep(.6, .74, ny + noise2(x * 4, z * 4, seed) * .22 + (y - .3) * .3);
    T.copy(A).lerp(B, smoothstep(-.25, .5, st) * .7 + smoothstep(.25, -.3, y) * .35).lerp(new THREE.Color().copy(M1).lerp(M2, smoothstep(-.3, .5, noise2(x * 3 + 9, z * 3, seed))), moss).convertLinearToSRGB(); col.push(T.r, T.g, T.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** A new island: its mossy rocks come from its code. Areas have the rocks their maker placed. */
export function paintGround(seed: number): void {
  if (!PAINT) return; stale = true; list = []; if (rockG) stage.scene.remove(rockG); rockG = null; stones = []; placed.clear(); solidRocks.length = 0; if (AREA.on) return;
  rockG = new THREE.Group(); const r = mulberry(seed ^ 0x9a17), mat = rockMat = rockMat || new THREE.MeshLambertMaterial({ vertexColors: true });
  for (let i = 0; i < 13; i++) { const a = r() * 6.283, d = (5 + Math.sqrt(r()) * 20) * shapeF(a), x = Math.cos(a) * d, z = Math.sin(a) * d, s = .4 + r() * r() * .75, m = new THREE.Mesh(rockGeos[i % 3] || (rockGeos[i % 3] = rockGeo(40 + i % 3)), mat);
    m.position.set(x, 0, z); m.rotation.y = r() * 6; m.scale.set(s * (1 + r() * .35), s * (.8 + r() * .5), s); m.castShadow = m.receiveShadow = true; m.visible = false; rockG.add(m); stones.push({ m, x, z, r: s }); }
  stage.scene.add(rockG);
}
let rockMat: THREE.MeshLambertMaterial | null = null; const rockGeos: THREE.BufferGeometry[] = [];
const onTop = new THREE.Raycaster(), over = new V3(), DOWN = new V3(0, -1, 0);
/** Measures how high a rock is at a spot; null beside it. */
const topOn = (m: THREE.Mesh) => (x: number, z: number): number | null => { if (Math.hypot(x - m.position.x, z - m.position.z) > m.scale.x * 1.1) return null; m.updateMatrixWorld(); onTop.set(over.set(x, m.position.y + 5, z), DOWN); return onTop.intersectObject(m)[0]?.point.y ?? null; };
/** How high the top of the mossy rock at a spot is, for an animal to jump up on, or null if there's none. */
export function rockTop(x: number, z: number): number | null {
  const m = [...stones.map(q => q.m), ...placed.values()].find(q => q.visible && Math.hypot(q.position.x - x, q.position.z - z) < .01); return m ? topOn(m)(x, z) : null;
}
