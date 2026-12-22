// Ways in and what shuts them: the haze that hangs in a doorway, padlocks, a gate's bars, and which buildings have a door.
import * as THREE from 'three';
import { FB, FC, fPut } from '../render/furniture';
import { addOutline } from '../render/materials';
import { NIGHT } from '../render/night';
import { KEY_COLS, type Key, type Lock } from '../core/locks';
import { catalogue, propMesh } from './props';

/** Gates: how wide the way through is, and how tall its bars. */
export const GATES: Record<string, { w: number; h: number }> = { gate: { w: 2.5, h: 2.9 }, castlegate: { w: 2.6, h: 3 }, torii: { w: 3, h: 2.9 } };
const HOUSES = new Set(['house', 'townhall', 'tent', 'dojo', 'pagoda', 'tower', 'saloon', 'sheriff', 'store', 'mine', 'keep', 'castletower', 'dockhut', 'beachhut', 'skullrock', 'baitshop', 'lighthouse']);
export const hasDoor = (k: string): boolean => HOUSES.has(k);
export const isGate = (k: string): boolean => k in GATES;

/** Open-fronted ones, where a look from outside would find the back wall: how far forward the opening is. */
const MOUTH: Record<string, number> = { tent: 1.3, mine: .9, skullrock: 1.1 };
const fronts = new Map<string, { face: number; stand: number }>();
/** Where a building's front wall is, and where you'd stand before it: found by looking at it from outside. */
export function frontOf(k: string): { face: number; stand: number } {
  let f = fronts.get(k); if (f) return f; const p = catalogue()[k], g = propMesh({ i: 'x', k, x: 0, z: 0 }), solid = Math.max(.5, ...(p?.cols || []).filter(q => Math.abs(q[0]) < q[2]).map(q => q[1] + Math.sqrt(q[2] * q[2] - q[0] * q[0])));
  let face = solid; if (g) { g.updateMatrixWorld(true); const h = new THREE.Raycaster(new THREE.Vector3(0, 1.15, 20), new THREE.Vector3(0, 0, -1)).intersectObject(g, true).find(q => !(q.object as any).userData.isOl); if (h) face = h.point.z; }
  face = Math.max(face, MOUTH[k] ?? -9); f = { face, stand: Math.max(face, solid) + .45 }; fronts.set(k, f); return f;
}

/* ---------- the haze ---------- */
const VERT = 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const FRAG = `uniform float uT,uL,uS,uF;uniform vec3 uC;varying vec2 vU;varying vec3 vW;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float m(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15;}
void main(){vec2 p=vU*2.-1.;float d=m(vec2(vU.x*2.2+uS*9.+sin(uT*.21+uS)*.5,vU.y*2.6-uT*.16+uS*4.)),a;
if(uF>.5){a=smoothstep(1.,.15,length(p))*(.25+d*.75);}
else{float e=p.y>0.?length(vec2(p.x,p.y*1.02)):abs(p.x);a=smoothstep(1.02,.78,e)*smoothstep(-1.,-.93,p.y)*(.42+d*.75);a*=mix(1.,.8,vU.y);}
vec3 c=mix(uC,vec3(1.),clamp(d*1.15-.15,0.,1.)*.75);gl_FragColor=vec4(c*uL,clamp(a,0.,1.)*mix(.8,.62,uF));}`;
const CLOCK = { value: 0 }, LIGHT = { value: 1 };
/** Soft fog drifting in a doorway w wide and h tall, and curling out over the ground in front and behind. */
export function haze(col: string, w: number, h: number): THREE.Group {
  const g = new THREE.Group(), c = new THREE.Color(col).lerp(new THREE.Color('#ffffff'), .35);
  const sheet = (geo: THREE.BufferGeometry, s: number, floor: boolean) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uT: CLOCK, uL: LIGHT, uS: { value: s }, uF: { value: floor ? 1 : 0 }, uC: { value: c } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.userData.noFelt = true; m.renderOrder = 3; g.add(m); return m; };
  [-.22, 0, .22].forEach((z, i) => sheet(new THREE.PlaneGeometry(w, h), i + 1, false).position.set(0, h / 2, z));
  for (const z of [-.75, .75]) { const m = sheet(new THREE.PlaneGeometry(w * 1.35, 1.9), z + 5, true); m.rotation.x = -Math.PI / 2; m.position.set(0, .16, z); }
  return g;
}
/** Every haze drifts by the same clock, and dims a little after dark. */
export function hazeTick(t: number): void { CLOCK.value = t; LIGHT.value = 1 - .45 * NIGHT.uNight.value; }

/* ---------- padlocks and bars ---------- */
const IRON = '#5b6272';
export const lockColour = (l: Lock, keys: Key[]): string => l.k === 'key' ? keys.find(k => k.i === l.key)?.c || KEY_COLS[0] : l.k === 'coin' ? '#ffc93c' : '#7cc0ff';
function padlock(col: string): THREE.Group {
  const q = new THREE.Group(); fPut(q, FB(.52, .44, .2), col, 0, 0, 0); fPut(q, new THREE.TorusGeometry(.17, .05, 8, 16, Math.PI), '#dfe6ef', 0, .22, 0);
  for (const e of [-1, 1]) { fPut(q, FC(.065, .065, .03, 12), '#3a2342', 0, .04, e * .105, { rx: Math.PI / 2, cast: false }); fPut(q, FB(.05, .15, .03), '#3a2342', 0, -.05, e * .105, { cast: false }); } return q;
}
/** What shows that something is locked: a padlock on a door, or bars with a padlock across a gate. Placed in its owner's own space. */
export function lockMesh(l: Lock, keys: Key[], o: { k?: string; door?: boolean }): { g: THREE.Group; high: number; cols: number[][] } {
  const g = new THREE.Group(), p = padlock(lockColour(l, keys)), gate = o.k ? GATES[o.k] : undefined;
  if (gate) {
    const { w, h } = gate, n = Math.round(w / .36); for (let i = 0; i <= n; i++) fPut(g, FC(.05, .05, h, 8), IRON, -w / 2 + i * w / n, h / 2, 0); for (const y of [.45, h * .5, h - .35]) fPut(g, FB(w, .1, .09), IRON, 0, y, 0);
    p.position.set(0, h * .5, 0); p.scale.set(1.25, 1.25, 1.7); g.add(p); addOutline(g); return { g, high: h + .3, cols: Array.from({ length: 6 }, (_, i) => [-w / 2 + w * i / 5, 0, .34]) };
  }
  if (o.door) p.position.set(0, 1.62, 0); else p.position.set(0, 1.2, frontOf(o.k!).face + .1);
  p.scale.setScalar(1.15); g.add(p); addOutline(g); return { g, high: 0, cols: [] };
}
