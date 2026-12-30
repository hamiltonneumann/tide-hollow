// The main renderer, scene, camera and lights. Values moved out of main.ts unchanged (migration phase 2);
// the day/night cycle in main.ts still changes the lights' colours and intensities as time passes.
import { PAINT } from '../core/look';
import * as THREE from 'three';

// Soft shadows (hamilton, 2026-12-30): an edge melts away gently, and the higher up the thing that throws it, the wider it melts: about
// 25 cm at your feet, nearly half a metre under a tree. Each dot on the screen looks at a round patch of the shadow map, at every tenth square
// of it (those where x - 3y divides by 10, always the same ones, so an edge slides as someone walks and doesn't crawl). Close to
// the ground it looks at every other square instead: the edge there is thin, and the shadow of someone running would shimmer.
// Shadows are the most expensive thing the ground and the grass do, so it looks at 9 of them first: where those agree (nearly
// everywhere) that's the answer, and only the edges pay for another 29, or 66 low down.
/** How wide the edges are, in squares of the shadow map (5 cm): near is for things close to the ground, far for things high up, and
 *  from and to are how many metres up it goes from one to the other. slack: how steep the ground can be, seen from the sun, before it
 *  shades itself. dark: how much of the patch has to be shaded for a full shadow; under 1, so thin things keep theirs. */
const SOFT = { near: 5, far: 9.5, from: 2, to: 5, slack: 1.2, dark: .75 };
{ const S = THREE.ShaderChunk as Record<string, string>, k = 'shadowmap_pars_fragment', a = S[k].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = S[k].indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a), f = (n: number) => n.toFixed(7);
  if (a > 0 && b > a) S[k] = S[k].slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texel = vec2( 1.0 ) / shadowMapSize;
      vec2 at = shadowCoord.xy * shadowMapSize, home = floor( at ) + 0.5;
      #define SHADOW_LIT( x, y, slack ) texture2DCompare( shadowMap, ( home + vec2( x, y ) ) * texel, shadowCoord.z - slack )
      #define SHADOW_4( LOOK, x, y ) LOOK( x, y ) LOOK( -( y ), x ) LOOK( -( x ), -( y ) ) LOOK( y, -( x ) )
      #define SHADOW_IN( x, y ) + SHADOW_LIT( x, y, ${f(SOFT.slack * .0469 / 89 * 2.24)} )
      #define SHADOW_OUT( x, y ) + SHADOW_LIT( x, y, ${f(SOFT.slack * .0469 / 89 * 8.94)} )
      float lit = SHADOW_LIT( 0.0, 0.0, 0.0 ) SHADOW_4( SHADOW_IN, 2.0, -1.0 ) SHADOW_4( SHADOW_OUT, 8.0, -4.0 );
      if ( lit < 0.5 || lit > 8.5 ) shadow = step( 0.5, lit );
      else {
        // from its own square to the nearest of those it looks at
        float row = mod( floor( at.x ) - 3.0 * floor( at.y ), 10.0 );
        home += row < 0.5 ? vec2( 0.0 ) : row < 1.5 ? vec2( -1.0, 0.0 ) : row < 2.5 ? vec2( 1.0, 1.0 ) : row < 3.5 ? vec2( 0.0, 1.0 ) : row < 4.5 ? vec2( -1.0, 1.0 ) : row < 5.5 ? vec2( 1.0, 2.0 ) : row < 6.5 ? vec2( 1.0, -1.0 ) : row < 7.5 ? vec2( 0.0, -1.0 ) : row < 8.5 ? vec2( -1.0, -1.0 ) : vec2( 1.0, 0.0 );
        float near = 0.0, far = 0.0, all = 0.0, gap = 0.0, up, r2, w; vec2 p, off = home - at;
        #define SHADOW_TAP( x, y, size2 ) p = off + vec2( x, y ); r2 = dot( p, p ); up = shadowCoord.z - ${f(SOFT.slack * .0469 / 89)} * sqrt( r2 ) - unpackRGBAToDepth( texture2D( shadowMap, ( home + vec2( x, y ) ) * texel ) ); w = max( 0.0, 1.0 - r2 / size2 ); w *= w; all += w;
        #define SHADOW_FAR( x, y ) SHADOW_TAP( x, y, ${f(SOFT.far ** 2)} ) far += w * step( up, 0.0 ); gap += w * max( up, 0.0 );
        #define SHADOW_NEAR( x, y ) SHADOW_TAP( x, y, ${f(SOFT.near ** 2)} ) near += w * step( up, 0.0 );
        SHADOW_FAR( 0.0, 0.0 ) SHADOW_4( SHADOW_FAR, 3.0, 1.0 ) SHADOW_4( SHADOW_FAR, 4.0, -2.0 ) SHADOW_4( SHADOW_FAR, 6.0, 2.0 ) SHADOW_4( SHADOW_FAR, 5.0, 5.0 ) SHADOW_4( SHADOW_FAR, 7.0, -1.0 )
        SHADOW_4( SHADOW_FAR, 8.0, -4.0 ) SHADOW_4( SHADOW_FAR, 9.0, 3.0 )
        gap = smoothstep( ${f(SOFT.from)}, ${f(SOFT.to)}, 89.0 * gap / max( all - far, 0.001 ) ); far /= all;
        if ( gap < 1.0 ) {
          home = floor( at ) + 0.5; off = home - at;
          if ( mod( floor( at.x ) + floor( at.y ), 2.0 ) > 0.5 ) home += abs( off.x ) > abs( off.y ) ? vec2( off.x > 0.0 ? -1.0 : 1.0, 0.0 ) : vec2( 0.0, off.y > 0.0 ? -1.0 : 1.0 );
          off = home - at; all = 0.0;
          SHADOW_NEAR( 0.0, 0.0 ) SHADOW_4( SHADOW_NEAR, 1.0, 1.0 ) SHADOW_4( SHADOW_NEAR, 2.0, 0.0 ) SHADOW_4( SHADOW_NEAR, 2.0, 2.0 ) SHADOW_4( SHADOW_NEAR, 3.0, 1.0 ) SHADOW_4( SHADOW_NEAR, 3.0, -1.0 )
          SHADOW_4( SHADOW_NEAR, 4.0, 0.0 ) SHADOW_4( SHADOW_NEAR, 3.0, 3.0 ) SHADOW_4( SHADOW_NEAR, 4.0, 2.0 ) SHADOW_4( SHADOW_NEAR, 4.0, -2.0 )
          near /= all;
        }
        shadow = 1.0 - smoothstep( 0.05, ${f(SOFT.dark)}, 1.0 - mix( near, far, gap ) );
      }
      #undef SHADOW_NEAR
      #undef SHADOW_FAR
      #undef SHADOW_TAP
      #undef SHADOW_OUT
      #undef SHADOW_IN
      #undef SHADOW_4
      #undef SHADOW_LIT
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
/** Points the sun, and the square of ground its shadows cover, at a spot. It only ever moves by ten whole squares of the shadow map
 *  at a time, as the sun sees them: the soft edges look at a pattern of squares that repeats every ten, so the shadows of things standing
 *  still are drawn the same each time and don't shimmer as you walk. Only call it when the shadows are about to be drawn anew. */
export function aimSun(sun: THREE.DirectionalLight, x: number, y: number, z: number, dir: readonly number[]): void {
  const c = sun.shadow.camera as THREE.OrthographicCamera, size = (c.right - c.left) / sun.shadow.mapSize.x * 10, at = sun.target.position.set(x, y, z);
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
