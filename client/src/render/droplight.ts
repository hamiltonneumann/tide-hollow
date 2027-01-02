// The light on things lying on the ground, so you can spot them from across a field (hamilton 2026-12-28): a soft glow behind each
// one, and from Uncommon up a beam standing over it, both in the colour of its rarity (core/rarity.ts), a shade deeper so it holds up on sunny grass. The rarer, the bigger and the taller.
// All of them are one mesh with one program, made with the place itself (render/warm.ts), so a drop in the middle of a fight costs
// one draw call and never stops the game. Something without a rarity of its own only has the glow, faint and warm.
import * as THREE from 'three';
import { scene } from './scene';

/** By rarity: how far the glow reaches and how strong it is, how tall and wide the beam is (metres) and how strong. */
export const DROP_LIGHT = [
  { c: '#ffdf9a', r: .8, a: .85, tall: 0, wide: 0, beam: 0 },
  { c: '#3f97ff', r: 1.05, a: .9, tall: 3.6, wide: .42, beam: .62 },
  { c: '#a45cff', r: 1.15, a: .95, tall: 5, wide: .5, beam: .72 },
  { c: '#ffb81f', r: 1.35, a: 1, tall: 8, wide: .62, beam: .85 },
];
/** How high above the ground a thing floats, in the middle of its glow. */
export const DROP_UP = .62;
/** The most that shine at once. */
const MOST = 96;
const at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), kind = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
at.setUsage(THREE.DynamicDrawUsage); kind.setUsage(THREE.DynamicDrawUsage);
const uT = { value: 0 };

function make(): THREE.InstancedMesh {
  // two squares: the glow (z 0) faces the camera, the beam (z 1) stands upright and only turns
  const g = new THREE.BufferGeometry(), p: number[] = [], ix: number[] = [];
  for (const z of [1, 0]) { const n = p.length / 3; p.push(-1, -1, z, 1, -1, z, 1, 1, z, -1, 1, z); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('aAt', at); g.setAttribute('aKind', kind);
  const v3 = (c: string) => new THREE.Color(c), D = DROP_LIGHT;
  const m = new THREE.ShaderMaterial({
    uniforms: { uT, uC: { value: D.map(d => v3(d.c)) }, uG: { value: D.map(d => new THREE.Vector2(d.r, d.a)) }, uB: { value: D.map(d => new THREE.Vector3(d.tall, d.wide, d.beam)) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    // half paint, half light: only light would turn blue to white on bright grass, only paint would look dull at night
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aAt;attribute vec2 aKind;uniform float uT;uniform vec3 uC[4],uB[4];uniform vec2 uG[4];varying vec3 vQ;varying vec4 vC;varying float vS;
void main(){int k=int(aKind.x+.5);vec3 col=uC[0],b=uB[0];vec2 g=uG[0];if(k==1){col=uC[1];b=uB[1];g=uG[1];}else if(k==2){col=uC[2];b=uB[2];g=uG[2];}else if(k==3){col=uC[3];b=uB[3];g=uG[3];}
 vec3 c=aAt.xyz,to=cameraPosition-c;float far=length(to),grow=1.-pow(1.-clamp(aAt.w/.45,0.,1.),3.),beat=sin(uT*2.1+aKind.y);vec4 p;
 if(position.z<.5){float r=g.x*grow*(1.+beat*.05)*(1.+smoothstep(12.,60.,far)*.8);p=viewMatrix*vec4(c-to/far*.15,1.);p.xy+=position.xy*r;vC=vec4(col,g.y*(.92+beat*.08));}
 else{float w=max(b.y,far*.012)*grow;vec3 side=normalize(vec3(to.z,0.,-to.x)+vec3(1e-4,0.,0.));p=viewMatrix*vec4(c-to/far*.15+side*position.x*w+vec3(0.,(position.y*.5+.5)*b.x*grow,0.),1.);
  /* up close it thins out, so it never fills the screen */vC=vec4(col,b.z*(.93-beat*.07)*mix(.35,1.,smoothstep(2.5,7.,far)));if(b.x<=0.)p=vec4(0.,0.,9.,1.);}
 vQ=position;vS=aKind.y;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float uT;varying vec3 vQ;varying vec4 vC;varying float vS;
void main(){float a,hot;
 if(vQ.z<.5){float d=length(vQ.xy);if(d>=1.)discard;float s=1.-d;hot=s*s*s;a=s*s*(.55+.45*s)+hot*.5;/* gone before it meets the ground, or that would cut it off in a straight line */a*=smoothstep(-.8,-.3,vQ.y);}
 else{float x=1.-abs(vQ.x),y=vQ.y*.5+.5,up=1.-y;hot=smoothstep(.55,1.,x)*up*.6;a=(x*x*.55+smoothstep(.5,1.,x)*.45)*up*(.45+.55*up)*smoothstep(0.,.05,y);a*=.88+.12*sin(y*22.-uT*3.+vS);}
 a=min(1.,a*vC.a);gl_FragColor=vec4(mix(vC.rgb,vec3(1.),hot*.6)*a,a*.86);}`,
  });
  const o = new THREE.InstancedMesh(g, m, MOST), id = new THREE.Matrix4(); for (let i = 0; i < MOST; i++) o.setMatrixAt(i, id);
  o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 3; scene.add(o); return o;
}
const lights = make();

let n = 0;
/** One frame's worth: dropLightStart, a dropLight for each thing that shines, dropLightEnd. */
export function dropLightStart(): void { n = 0; }
/** y: the middle of the thing. rank: 0 to 3. age: seconds it has been there (its light grows as it lands). beat: any number, so neighbours don't pulse together. */
export function dropLight(x: number, y: number, z: number, rank: number, age: number, beat = x + z): void { if (n >= MOST) return; at.setXYZW(n, x, y, z, age); kind.setXY(n++, rank, beat % 6.283); }
/** Other things that shine like this: each is asked for its dropLight calls every frame (fallen stars, world/visits.ts). */
export const alsoLit: (() => void)[] = [];
export function dropLightEnd(t: number): void { for (const f of alsoLit) f(); lights.count = n; if (!n) return; uT.value = t % 628.3185; for (const a of [at, kind]) { a.updateRange.count = n * a.itemSize; a.needsUpdate = true; } }
/** How many shine right now (for the tests). */
export const dropsLit = (): number => lights.count;
