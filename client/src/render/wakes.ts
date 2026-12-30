// Wakes (hamilton 2026-12-29): whatever moves through water leaves lines on it that carry on the way it was going, spread out to
// both sides and fade. A trail is a chain of short pieces. Each remembers where, when and which way it was made, and the shader
// works out the rest from its age, so only the newest piece of a trail is ever written to and all of them are one draw.
import * as THREE from 'three';
import { PAINT } from '../core/look';
import { AREA, waterAt } from '../area/state';
import { graded, haze, stage } from './stage';

const MOST = 900, SEA = -.45;
/** What makes a wake: half its width where it cuts the water, how fast its lines spread (metres a second), how long they last, how far apart its pieces are. */
export interface WakeKind { half: number; spread: number; life: number; step: number }
export const WAKES = {
  wade: { half: .18, spread: .36, life: 1.7, step: .22 },
  swim: { half: .34, spread: .55, life: 3.2, step: .3 },
  ship: { half: 2.3, spread: 1.15, life: 8, step: 1.1 },
};
/** A boat's own, from half its width. */
export const boatWake = (half: number): WakeKind => ({ half: half * .8, spread: .85, life: 5, step: .5 });

interface Trail { x: number; z: number; dx: number; dz: number; t: number; i: number; run: number; v: number; seen: number }
let trails = new WeakMap<object, Trail>(), now = 0, next = 0, until = 0, m: THREE.Mesh | null = null, a: Record<'pA' | 'pB' | 'dir' | 'way' | 'kind', THREE.InstancedBufferAttribute>;
const uT = { value: 0 }, uLit = { value: new THREE.Color(1, 1, 1) }, c2 = new THREE.Color();

function make(): THREE.Mesh {
  // four lines, two to a side: x is which line, y runs along a piece, z across the line
  const pos: number[] = [], ix: number[] = []; for (const l of [-1, -.5, .5, 1]) { const at = pos.length / 3; for (const y of [0, 1]) for (const z of [-1, 1]) pos.push(l, y, z); ix.push(at, at + 1, at + 2, at + 2, at + 1, at + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.instanceCount = MOST;
  const at = (n: number) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n); q.setUsage(THREE.DynamicDrawUsage); return q; };
  a = { pA: at(4), pB: at(4), dir: at(4), way: at(4), kind: at(3) }; for (const k in a) g.setAttribute(k, a[k as keyof typeof a]); (a.pA.array as Float32Array).fill(-1e3);
  const fog = stage.scene.fog as THREE.Fog;
  const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT, uLit, uFog: { value: fog.color }, uFar: { get value() { return fog.far; } } as any },
    // pA, pB: x, height, z and when; dir: which way it was going at each end; way: metres since the trail began, and how fast it went, at each end; kind: half width, spread, life
    vertexShader: `attribute vec4 pA,pB,dir,way;attribute vec3 kind;uniform float uT;varying float vA,vZ,vL,vD;
void main(){float e=position.y,side=sign(position.x),lane=abs(position.x);vec4 p=mix(pA,pB,e);vec2 d=normalize(mix(dir.xy,dir.zw,e)+1e-5),n=vec2(d.y,-d.x);float age=max(0.,uT-p.w),k=age/kind.z;
 // it slides on the way it was going, slower and slower, while it opens out
 float v=mix(way.z,way.w,e),on=v*.38*(1.-exp(-age*1.6)),out_=kind.x*mix(.55,1.,lane)+kind.y*lane*age*(1.-.32*k);float run=mix(way.x,way.y,e);
 out_+=sin(run*min(2.6,.9/kind.x)+age*2.1+lane*5.)*.05*kind.x*(1.+3.*k);
 vec2 q=p.xz+d*on+n*side*out_;float th=(kind.x*.05+.03)*(1.+1.6*k)*(lane<.9?.75:1.);q+=n*position.z*th;
 vA=k<1.&&pA.x>-900.?min(1.,.3+v*.3)*smoothstep(0.,.06,k)*pow(1.-k,1.1)*(lane<.9?.6:1.):0.;vZ=position.z;vL=run*mix(2.1,1.35,smoothstep(.3,2.,kind.x))+lane*7.+side*1.7;
 vec4 w=viewMatrix*vec4(q.x,p.y,q.y,1.);vD=-w.z;gl_Position=vA>0.?projectionMatrix*w:vec4(2.,2.,2.,1.);vL+=age*.5;vA*=mix(1.,.72+.28*sin(vL),smoothstep(.1,.6,k));}`,
    // soft across, and broken up into dashes as it dies away
    fragmentShader: `uniform vec3 uLit,uFog;uniform float uFar;varying float vA,vZ,vL,vD;
void main(){float a=vA*(1.-vZ*vZ);if(a<.01)discard;vec3 c=vec3(.93,.985,1.)*uLit;${PAINT ? `c=mix(c,uFog,${haze('vD', 'uFar')});c=${graded('c')};` : ''}gl_FragColor=vec4(c,min(1.,a*1.7)*(1.-smoothstep(uFar*.55,uFar,vD)));}` });
  const w = new THREE.Mesh(g, mt); w.frustumCulled = false; w.renderOrder = 2; stage.scene.add(w); return w;
}
const put = (k: keyof typeof a, i: number, ...v: number[]) => { (a[k].array as Float32Array).set(v, i * a[k].itemSize); a[k].needsUpdate = true; };

/** Made ahead of the first wake, so it's drawn with everything else behind the loading screen (render/warm.ts). */
export function readyWakes(): void { m = m || make(); }
/** Something is in the water here this frame. Whatever it is (a character, a boat, the ship) is its own trail. */
export function wakeAt(who: object, x: number, y: number, z: number, k: WakeKind): void {
  m = m || make(); let t = trails.get(who); const gap = t ? Math.hypot(x - t.x, z - t.z) : 0;
  if (!t || gap > Math.max(3, k.step * 4) || now - t.seen > .4) { trails.set(who, { x, z, dx: 0, dz: 0, t: now, i: -1, run: 0, v: 0, seen: now }); return; } // just got in, or was somewhere else altogether
  t.seen = now; if (gap < .03) { if (now - t.t > .5) { t.t = now; t.i = -1; t.dx = t.dz = 0; } return; }
  let dx = (x - t.x) / gap, dz = (z - t.z) / gap; const fresh = !t.dx && !t.dz, to = Math.min(14, gap / Math.max(.016, now - t.t));
  if (t.i < 0) { t.i = next; next = (next + 1) % MOST; if (fresh) { t.dx = dx; t.dz = dz; t.v = to; } }
  const v = t.v + (to - t.v) * Math.min(1, gap / k.step) * .5; // eased, so one piece runs into the next
  dx = t.dx + (dx - t.dx) * Math.min(1, gap / k.step); dz = t.dz + (dz - t.dz) * Math.min(1, gap / k.step); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  put('pA', t.i, t.x, y, t.z, t.t); put('pB', t.i, x, y, z, now); put('dir', t.i, t.dx, t.dz, dx, dz); put('way', t.i, t.run, t.run + gap, t.v, v); put('kind', t.i, k.half, k.spread, k.life); until = Math.max(until, now + k.life);
  if (gap >= k.step) { t.x = x; t.z = z; t.t = now; t.dx = dx; t.dz = dz; t.run += gap; t.v = v; t.i = -1; }
}
/** A character, swimming or wading: only while their feet are under the surface. */
export function wakeOf(c: any): void {
  const p = c.g.position; if (p.x > 900 || c.g.visible === false || c.air >= 0 || c.emote?.k === 'sit') return; const top = AREA.on ? waterAt(p.x, p.z) : SEA; if (p.y > top - .05 || p.y < top - 4) return;
  wakeAt(c, p.x, top + .025, p.z, c.swim ? WAKES.swim : WAKES.wade);
}
/** Each frame. */
export function wakesTick(dt: number): void {
  now += dt; uT.value = now; if (!m) return; m.visible = now < until; if (!m.visible) return;
  uLit.value.copy(stage.hemi.color).multiplyScalar(stage.hemi.intensity).add(c2.copy(stage.sun.color).multiplyScalar(stage.sun.intensity)).multiplyScalar(1 / 1.2); const l = uLit.value; l.setRGB(Math.min(1, l.r), Math.min(1, l.g), Math.min(1, l.b));
}
/** Somewhere else: nothing on the water there yet. */
export function clearWakes(): void { trails = new WeakMap(); until = 0; if (m) { (a.pA.array as Float32Array).fill(-1e3); a.pA.needsUpdate = true; } }
