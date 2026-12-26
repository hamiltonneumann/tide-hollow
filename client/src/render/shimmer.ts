// The gleam on things you can pick up: a soft band of light that sweeps across each one every few seconds, and never on two
// neighbours at once. One material does all of them; their colours are in their points (area/findmodels.ts).
import * as THREE from 'three';
import { OL } from './materials';

/** Seconds from one gleam to the next, how long one takes, how bright it gets, and how many metres away it starts to fade and is gone. */
export const GLEAM = { every: 6, takes: .75, bright: .8, near: 9, far: 16 };
/** Their ink: how wide next to a character's, how dark a shade of the thing's own colour, and where it fades away. From further off there's none, so they blend in until you're close. */
const INK = { wide: .45, shade: .42, near: 4, far: 10 };
const uT = { value: 0 };
/** t: the game's clock in seconds. Wrapped to a whole number of gleams, so nothing jumps. */
export function shimmerTick(t: number): void { uT.value = t % (GLEAM.every * 100); }
let made: THREE.MeshToonMaterial | null = null;
export function shimmerMat(): THREE.MeshToonMaterial {
  if (made) return made; const m = made = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uGleam = uT;
    // where each point is on the screen from the middle of its own object, in metres, and when that object's turn comes
    s.vertexShader = 'varying vec3 vGleam;varying float vNear;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vGleam=vec3(mvPosition.xy-(modelViewMatrix*vec4(0.,.18,0.,1.)).xy,fract(sin(dot(modelMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453));
vNear=1.-smoothstep(${GLEAM.near.toFixed(1)},${GLEAM.far.toFixed(1)},-mvPosition.z);`);
    s.fragmentShader = 'uniform float uGleam;varying vec3 vGleam;varying float vNear;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
float gl=fract(uGleam/${GLEAM.every.toFixed(1)}+vGleam.z)*${(GLEAM.every / GLEAM.takes).toFixed(3)};
if(gl<1.){float d=dot(vGleam.xy,vec2(.88,.47))-mix(-.55,.55,gl);gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.99,.92),${GLEAM.bright.toFixed(2)}*vNear*max(smoothstep(.085,.03,abs(d)),.8*smoothstep(.03,.012,abs(d+.13))));}`);
  };
  m.customProgramCacheKey = () => 'gleam'; return m;
}
let ink: THREE.ShaderMaterial | null = null;
/** A thin line round each, in a darker shade of whatever it goes round. Drawn inside-out behind the thing, like the characters' (materials.ts), and gone at night like theirs. */
export function softInk(): THREE.ShaderMaterial {
  return ink ||= new THREE.ShaderMaterial({
    uniforms: { w: OL.w, asp: OL.asp }, side: THREE.BackSide, vertexColors: true,
    vertexShader: `uniform float w;uniform float asp;varying vec3 vC;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vec4 p=projectionMatrix*m;vC=color*${INK.shade};float k=w*${INK.wide}*(1.-smoothstep(${INK.near.toFixed(1)},${INK.far.toFixed(1)},-m.z));vec2 o=normalize(normalMatrix*normal).xy*k;o.x/=asp;p.xy+=o*p.w;gl_Position=k>0.?p:vec4(2.,2.,2.,1.);}`,
    fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}',
  });
}
