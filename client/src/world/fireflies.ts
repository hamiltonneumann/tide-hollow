// Fireflies (hamilton 2026-12-24): once it's dark they come out over the land around you, drifting low and blinking softly.
// They stay in when it rains. Only on your screen, like the butterflies, and all of them are one draw.
import * as THREE from 'three';
import { game } from '../core/state';
import { blink, flyTime } from '../core/fireflies';
import { stage } from '../render/stage';
import { critSpot } from '../entities/critters';
import { groundY } from './terrain';
import { TOD, WX } from './sky';

const N = 34, /** they're let go beyond this, and a new one comes out nearer by */ FAR = 23;
interface Fly { x: number; z: number; y: number; ground: number; ph: number; sp: number; dir: number; /** how far it has faded in */ a: number; on: boolean }
const flies: Fly[] = Array.from({ length: N }, () => ({ x: 0, z: 0, y: 0, ground: 0, ph: Math.random() * 40, sp: .8 + Math.random() * .5, dir: Math.random() * 6.283, a: 0, on: false }));
const at = new Float32Array(N * 3), light = new Float32Array(N), size = new THREE.Vector2();
let cloud: THREE.Points | null = null;
function build(): THREE.Points {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('light', new THREE.BufferAttribute(light, 1).setUsage(THREE.DynamicDrawUsage));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 1 } },
    vertexShader: 'attribute float light;uniform float uH;varying float vL;void main(){vL=light;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=light<.01?0.:max(5.,.62*uH*projectionMatrix[1][1]*.5/-p.z);}',
    // a bright little body in a wide soft glow
    fragmentShader: 'varying float vL;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||vL<.01)discard;float halo=(1.-d)*(1.-d),body=smoothstep(.24,.1,d);gl_FragColor=vec4(vec3(.72,1.,.28)*halo*.55+vec3(1.,1.,.72)*body,1.)*vL;}',
  }));
  p.frustumCulled = false; p.renderOrder = 3; stage.scene.add(p); return p;
}
export function fireflyTick(dt: number): void {
  const me = game.me, k = flyTime(TOD.n || 0, WX.k.r), show = !!me && !!game.island && !game.indoor && (game.mode === 'play' || game.mode === 'film') && (k > 0 || flies.some(f => f.a > .01));
  if (cloud) cloud.visible = show; if (!show || !me) { for (const f of flies) f.on = false; return; }
  cloud = cloud || build(); cloud.visible = true; let looks = 2; // a couple of new ones a frame at most: finding a spot isn't free
  flies.forEach((f, i) => {
    const out = i < k * N, away = f.on && Math.hypot(f.x - me.pos.x, f.z - me.pos.z) > FAR;
    if (!f.on || away) { f.on = false; f.a = 0; light[i] = 0; if (!out || looks-- <= 0) return; const p = critSpot(2.5, FAR - 3, .2); if (!p) return; f.on = true; f.x = p.x; f.z = p.z; f.ground = groundY(p.x, p.z); f.y = f.ground + .4 + Math.random() * 1.2; }
    f.a += ((out ? 1 : 0) - f.a) * Math.min(1, dt * 1.2); if (!out && f.a < .02) { f.on = false; light[i] = 0; return; }
    f.dir += (Math.sin(game.T * .7 + f.ph) * 1.3 + Math.sin(game.T * 1.9 + f.ph * 3)) * dt; const v = f.sp * .55 * dt; f.x += Math.sin(f.dir) * v; f.z += Math.cos(f.dir) * v;
    f.ground += (groundY(f.x, f.z) - f.ground) * Math.min(1, dt * 2); f.y += (f.ground + 1 + Math.sin(game.T * .5 + f.ph) * .65 - f.y) * Math.min(1, dt * .9);
    at[i * 3] = f.x; at[i * 3 + 1] = Math.max(f.ground + .25, f.y); at[i * 3 + 2] = f.z; light[i] = f.a * blink(game.T * f.sp * 1.5 + f.ph);
  });
  const g = cloud.geometry; g.attributes.position.needsUpdate = true; g.attributes.light.needsUpdate = true;
  (cloud.material as THREE.ShaderMaterial).uniforms.uH.value = stage.R.getDrawingBufferSize(size).y;
}
/** For the browser test: how many are out, and how many are lit right now. */
export const fireflies = (): { out: number; lit: number } => ({ out: flies.filter(f => f.on).length, lit: light.filter(l => l > .3).length });
