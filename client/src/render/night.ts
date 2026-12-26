// What changes when the sun goes down: windows that light up, and the glow in the water (hamilton 2026-12-21).
import * as THREE from 'three';

const lamps: { m: THREE.MeshBasicMaterial; day: THREE.Color; night: THREE.Color }[] = [], made: Record<string, THREE.MeshBasicMaterial> = {};
let now = 0;
/** A window or lamp: one shared material per pair of colours, plain by day and bright at night. */
export function nightMat(day: string, night: string): THREE.MeshBasicMaterial {
  const k = day + night; if (made[k]) return made[k];
  const m = new THREE.MeshBasicMaterial({ color: day }); m.userData.toned = 1; m.userData.night = new THREE.Color(night); /* what it shines like (lamplight.ts) */ const l = { m, day: new THREE.Color(day), night: new THREE.Color(night) }; lamps.push(l); m.color.lerpColors(l.day, l.night, now); return made[k] = m;
}
export const GLASS = '#8fd6e4', LAMPLIGHT = '#ffd77a';
/** n: 0 by day, 1 at night. Windows come on early in the dusk. */
export function nightTick(n: number): void { const k = Math.min(1, n * 2.2); if (k === now) return; now = k; for (const l of lamps) l.m.color.lerpColors(l.day, l.night, k); }

/** Shared by the sea and the lakes: uNight is how dark it is, uGlow how strongly this place's water glows. */
export const NIGHT = { uNight: { value: 0 }, uGlow: { value: 0 } };
/** The bright net of light on the bottom of shallow water, and glowing swirls and sparks after dark. Needs wn() and wh(). */
export const WATER_FN = `uniform float uNight,uGlow;
float caust(vec2 v,float t){vec2 p=mod(v*1.9,6.28318)-250.,i=p;float c=1.;for(int n=0;n<3;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x*.005/sin(i.x+k),p.y*.005/cos(i.y+k)));}
 c=1.17-pow(c/3.,1.4);return min(1.,pow(abs(c),8.));}
vec3 seaGlow(vec2 v,float t,float foam){vec2 q=v*.22+2.2*vec2(wn(v*.16+t*.03),wn(v*.16-t*.025+7.));float a=wn(q*1.3)*12.+t*.22,s=pow(1.-abs(sin(a)),7.)*smoothstep(.3,.75,wn(v*.12-t*.02));
 vec2 g=v*2.3,c=floor(g);float h=wh(c),k=smoothstep(.86,.95,h)*pow(.5+.5*sin(t*1.7+h*170.),5.)*smoothstep(.34,.02,length(fract(g)-.5+(vec2(h,fract(h*31.))-.5)*.5));
 return vec3(.05,.55,1.)*s*.85+vec3(.45,.95,1.)*k*1.2+vec3(.1,.7,1.)*foam*.55;}`;
/** Goes where the shader works out what shines by itself. d is the depth, fo the foam. */
export const waterLight = (d: string): string => `#include <emissivemap_fragment>
 float cs=smoothstep(1.6,.35,${d});if(cs>.02)totalEmissiveRadiance+=vec3(.9,1.,.88)*caust(vW,uT*.55)*cs*smoothstep(.02,.22,${d})*mix(.85,.08,uNight);
 if(uGlow>.01)totalEmissiveRadiance+=seaGlow(vW,uT,clamp(fo,0.,1.))*uGlow;`;

/* ---------- roofs and walls ---------- */
const maps: Record<string, HTMLCanvasElement> = {}, mats: Record<string, THREE.MeshToonMaterial> = {};
function draw(kind: 'tiles' | 'planks'): HTMLCanvasElement {
  if (maps[kind]) return maps[kind]; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, g = (v: number) => { const k = Math.round(v * 255); return `rgb(${k},${k},${k})`; };
  x.fillStyle = g(.62); x.fillRect(0, 0, 256, 256);
  if (kind === 'tiles') for (let j = 3; j >= 0; j--) { const row: string[] = []; for (let i = 0; i < 4; i++) row.push(g(.8 + r() * .2)); for (let i = -1; i < 4; i++) { const X = i * 64 + (j % 2) * 32, Y = j * 64; x.fillStyle = row[(i + 4) % 4]; x.beginPath(); x.moveTo(X + 2, Y); x.lineTo(X + 62, Y); x.lineTo(X + 62, Y + 40); x.quadraticCurveTo(X + 62, Y + 61, X + 32, Y + 61); x.quadraticCurveTo(X + 2, Y + 61, X + 2, Y + 40); x.fill(); } }
  else for (let j = 0; j < 4; j++) { x.fillStyle = g(.93 + r() * .07); x.fillRect(0, j * 64, 256, 61); x.strokeStyle = 'rgba(90,70,60,.12)'; x.lineWidth = 2; for (let k = 0; k < 3; k++) { const y = j * 64 + 10 + r() * 42, a = r() * 180; x.beginPath(); x.moveTo(a, y); x.lineTo(a + 30 + r() * 50, y + r() * 3); x.stroke(); } x.fillStyle = 'rgba(80,60,55,.35)'; x.fillRect(r() * 250, j * 64, 3, 61); }
  return maps[kind] = c;
}
/** Paint over roof tiles or planks: rx and ry are how often the picture repeats. */
export function detailed(col: string | number | THREE.Color, kind: 'tiles' | 'planks', rx: number, ry: number): THREE.MeshToonMaterial {
  const C = new THREE.Color(col), k = [C.getHexString(), kind, rx, ry].join(); if (mats[k]) return mats[k];
  const t = new THREE.CanvasTexture(draw(kind)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  return mats[k] = new THREE.MeshToonMaterial({ color: C, map: t });
}

/* ---------- peeling paint ---------- */
const bare = ['#b98f68', '#a67c57', '#c9a27c'];
/** Flakes the paint off the big flat faces of a building in ragged patches, showing the wood under it. */
export function peel(g: THREE.Object3D, r: () => number): void {
  g.updateMatrixWorld(true); const boxes: THREE.Mesh[] = []; g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && isWall(m)) boxes.push(m); });
  for (const m of boxes) { const { width: w, height: h, depth: d } = (m.geometry as THREE.BoxGeometry).parameters;
    for (const [a, b, off, ry] of [[w, h, d / 2, 0], [w, h, d / 2, Math.PI], [d, h, w / 2, Math.PI / 2], [d, h, w / 2, -Math.PI / 2]]) {
      if (a < .3 || a * b < .7) continue; const n = Math.min(22, Math.max(3, Math.round(a * b * 1.5)));
      for (let i = 0; i < n; i++) { const R = Math.min(.1 + r() * r() * .34, a * .3), low = r() < .55, px = (r() - .5) * (a - R * 2.4), py = low ? -b / 2 + R * .8 + r() * b * .2 : (r() - .5) * (b - R * 2), N = 9, s = new THREE.Shape();
        for (let k = 0; k < N; k++) { const q = k / N * 6.283, e = R * (.6 + r() * .55); s[k ? 'lineTo' : 'moveTo'](Math.cos(q) * e * 1.15, Math.max(-b / 2 - py + .01, Math.sin(q) * e * .8)); }
        const f = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshToonMaterial({ color: bare[Math.floor(r() * 3)] })); f.receiveShadow = true; const at = new THREE.Vector3(px, py, off + .012 + i * .0006).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); f.position.copy(at); f.rotation.y = ry; m.add(f); f.castShadow = false; } } }
}
/** A big enough flat piece to have paint on it. */
export function isWall(m: THREE.Mesh): boolean { const p = m.geometry.type === 'BoxGeometry' && (m.geometry as THREE.BoxGeometry).parameters, t = m.material as THREE.MeshToonMaterial; return !!p && !Array.isArray(t) && (t as any).isMeshToonMaterial && p.height > .9 && p.height * Math.max(p.width, p.depth) > .78; }
