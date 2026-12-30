// The main renderer, scene, camera and lights. Values moved out of main.ts unchanged (migration phase 2);
// the day/night cycle in main.ts still changes the lights' colours and intensities as time passes.
import { PAINT } from '../core/look';
import * as THREE from 'three';

// Soft shadows: each dot on the screen blends the 3 x 3 patch of the shadow map around it, so an edge melts over about 7 cm with no
// stair steps, and slides instead of ticking over from one square to the next as someone walks. Shadows are the most expensive
// thing the ground and the grass do, so it looks at the middle and the corners first: where those 5 agree (nearly everywhere)
// that's the answer, and only the edges pay for the other 4. three.js's own version always takes 16.
{ const S = THREE.ShaderChunk as Record<string, string>, k = 'shadowmap_pars_fragment', a = S[k].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = S[k].indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a);
  if (a > 0 && b > a) S[k] = S[k].slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texel = vec2( 1.0 ) / shadowMapSize;
      vec2 at = shadowCoord.xy * shadowMapSize;
      vec2 f = fract( at ) - 0.5;
      vec2 uv = ( floor( at ) + 0.5 ) * texel;
      #define SHADOW_AT( x, y ) texture2DCompare( shadowMap, uv + vec2( x, y ) * texel, shadowCoord.z )
      float mid = SHADOW_AT( 0.0, 0.0 );
      vec4 corner = vec4( SHADOW_AT( -1.0, -1.0 ), SHADOW_AT( 1.0, -1.0 ), SHADOW_AT( -1.0, 1.0 ), SHADOW_AT( 1.0, 1.0 ) );
      float lit = mid + dot( corner, vec4( 1.0 ) );
      if ( lit < 0.5 || lit > 4.5 ) shadow = mid;
      else {
        vec2 lo = 0.5 * ( 0.5 - f ) * ( 0.5 - f ), hi = 0.5 * ( 0.5 + f ) * ( 0.5 + f ), c = 1.0 - lo - hi;
        shadow = mid * c.x * c.y + dot( corner, vec4( lo.x * lo.y, hi.x * lo.y, lo.x * hi.y, hi.x * hi.y ) )
          + ( SHADOW_AT( -1.0, 0.0 ) * lo.x + SHADOW_AT( 1.0, 0.0 ) * hi.x ) * c.y
          + ( SHADOW_AT( 0.0, -1.0 ) * lo.y + SHADOW_AT( 0.0, 1.0 ) * hi.y ) * c.x;
      }
      #undef SHADOW_AT
    ` + S[k].slice(b); }

/** How strong the grade is (hamilton picked this one of three, 2026-12-29): colour, S-curve (deeper darks, brighter brights), brightness, and how far the darks are lifted. */
const TONE = ['1.04', '.3', '.94', '.012', '.014', '.017'];
/** The soft, slightly log-like grade of the painted look: darks lifted a touch, brights held back a little. It's part of each
 *  material, so there's no extra pass over the screen. Only where there's fog, which is the world: pictures in the menus keep their colours. */
export const graded = (c: string): string => { const [sat, curve, gain, r, g, b] = TONE; return `mix(mix(vec3(dot(${c},vec3(.299,.587,.114))),${c},${sat}),smoothstep(vec3(0.),vec3(1.),mix(vec3(dot(${c},vec3(.299,.587,.114))),${c},${sat})),${curve})*${gain}+vec3(${r},${g},${b})`; };
/** Haze over distance: how much of a thing d metres away is lost to the sky's colour. Clear near you, then building up quickly, and
 *  never quite all of it. far: where the weather's own fog ends; the haze closes in with it, and opens up for the maker and the sea chart. */
export const haze = (d: string, far: string): string => `(.72*(1.-exp(-max(0.,${d}*170./${far}-13.)*.024)))`;
if (PAINT) (THREE.ShaderChunk as Record<string, string>).fog_fragment += `
#ifdef USE_FOG
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,${haze('fogDepth', 'fogFar')});
{vec3 gc=gl_FragColor.rgb;gl_FragColor.rgb=${graded('gc')};}
#endif`;

// Toon shading keeps the side of a thing that faces away from the sun nearly as bright as its sunny side, so a shadow it throws
// on itself there shows: stair-stepped notches down rocks, and a bear's ear printed through its head onto the far side. Those
// sides look their shadow up nearer to the sun, by the light's normalBias in metres, past the thing they belong to. Trees and
// houses further off still shade them, and sides in the sun are left alone, so shadows still start right at your feet.
{ const S = THREE.ShaderChunk as Record<string, string>, k = 'shadowmap_vertex', was = 'worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );';
  if (S[k].includes(was)) S[k] = S[k].replace(was, `worldPosition;
		{
			vec3 sunward = - normalize( vec3( directionalShadowMatrix[ i ][ 0 ].z, directionalShadowMatrix[ i ][ 1 ].z, directionalShadowMatrix[ i ][ 2 ].z ) );
			float turnedAway = 1.0 - smoothstep( 0.0, 0.3, dot( shadowWorldNormal, sunward ) );
			shadowWorldPosition.xyz += sunward * turnedAway * directionalLightShadows[ i ].shadowNormalBias;
		}`); }

export interface Stage {
  R: THREE.WebGLRenderer;
  scene: THREE.Scene;
  cam: THREE.PerspectiveCamera;
  hemi: THREE.HemisphereLight;
  /** A soft glow around you at night. */
  lamp: THREE.PointLight;
  sun: THREE.DirectionalLight;
}

/** three.js works out where everything in the scene is before each picture, hidden things too, and most of what's in the scene is hidden: shut eyes, other
 *  weapons, people far away. So a hidden thing, and all that's in it, waits until it shows. Only for the picture: asking where something is still works. */
function restHidden(scene: THREE.Scene): void {
  let picture = false; const P = THREE.Object3D.prototype, go = P.updateMatrixWorld;
  P.updateMatrixWorld = function (force?: boolean) { if (picture && !this.visible) { this.matrixWorldNeedsUpdate = true; return; } go.call(this, force); };
  scene.updateMatrixWorld = function (force?: boolean) { picture = true; try { go.call(this, force); } finally { picture = false; } };
}
export function createStage(canvas: HTMLCanvasElement, pixelRatio: number): Stage {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true });
  R.setPixelRatio(pixelRatio); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.shadowMap.autoUpdate = false; // the loop in main.ts asks for new shadows (every frame, unless the phone can't keep up)
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fe3ff); scene.fog = new THREE.Fog(0x8fe3ff, 70, 170);
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 500);
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x6fb6c8, .78); scene.add(hemi);
  const lamp = new THREE.PointLight(0xffcf8a, 0, 10, 1.6); scene.add(lamp);
  const sun = new THREE.DirectionalLight(0xfff0d0, .82); sun.castShadow = true; sun.shadow.mapSize.set(PAINT ? 1024 : 2048, PAINT ? 1024 : 2048); // about 2 cm to a square
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = 1.2; // metres, see above
  scene.add(sun, sun.target);
  restHidden(scene);
  return { R, scene, cam, hemi, lamp, sun };
}

const across = new THREE.Vector3(), along = new THREE.Vector3(), toSun = new THREE.Vector3();
/** Points the sun, and the square of ground its shadows cover, at a spot. The square only ever moves by whole squares of the shadow
 *  map as the sun sees them, so the shadows of things standing still are drawn the same each time and don't shimmer as you walk. */
export function aimSun(sun: THREE.DirectionalLight, x: number, y: number, z: number, dir: readonly number[]): void {
  const c = sun.shadow.camera as THREE.OrthographicCamera, size = (c.right - c.left) / sun.shadow.mapSize.x, at = sun.target.position.set(x, y, z);
  toSun.set(dir[0], dir[1], dir[2]).normalize(); across.crossVectors(c.up, toSun).normalize(); along.crossVectors(toSun, across);
  const u = at.dot(across), v = at.dot(along);
  at.addScaledVector(across, Math.round(u / size) * size - u).addScaledVector(along, Math.round(v / size) * size - v);
  sun.position.set(at.x + dir[0], at.y + dir[1], at.z + dir[2]);
}

/** The game's one stage, filled in by initStage at start-up so any module can reach the camera or scene. */
export const stage = {} as Stage;
export function initStage(canvas: HTMLCanvasElement, pixelRatio: number): Stage {
  return Object.assign(stage, createStage(canvas, pixelRatio));
}
