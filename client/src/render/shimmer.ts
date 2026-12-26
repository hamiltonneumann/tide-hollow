// The gleam on things you can pick up: a soft band of light that sweeps across each one every few seconds, and never on two
// neighbours at once. One material does all of them; their colours are in their points (area/findmodels.ts).
import * as THREE from 'three';

/** Seconds from one gleam to the next, how long one takes, and how bright it gets. */
export const GLEAM = { every: 6, takes: .75, bright: .8 };
const uT = { value: 0 };
/** t: the game's clock in seconds. Wrapped to a whole number of gleams, so nothing jumps. */
export function shimmerTick(t: number): void { uT.value = t % (GLEAM.every * 100); }
let made: THREE.MeshToonMaterial | null = null;
export function shimmerMat(): THREE.MeshToonMaterial {
  if (made) return made; const m = made = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uGleam = uT;
    // where each point is on the screen from the middle of its own object, in metres, and when that object's turn comes
    s.vertexShader = 'varying vec3 vGleam;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vGleam=vec3(mvPosition.xy-(modelViewMatrix*vec4(0.,.18,0.,1.)).xy,fract(sin(dot(modelMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453));`);
    s.fragmentShader = 'uniform float uGleam;varying vec3 vGleam;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
float gl=fract(uGleam/${GLEAM.every.toFixed(1)}+vGleam.z)*${(GLEAM.every / GLEAM.takes).toFixed(3)};
if(gl<1.){float d=dot(vGleam.xy,vec2(.88,.47))-mix(-.55,.55,gl);gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.99,.92),${GLEAM.bright.toFixed(2)}*max(smoothstep(.085,.03,abs(d)),.8*smoothstep(.03,.012,abs(d+.13))));}`);
  };
  m.customProgramCacheKey = () => 'gleam'; return m;
}
