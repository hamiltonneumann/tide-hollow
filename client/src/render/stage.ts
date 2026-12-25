// The main renderer, scene, camera and lights. Values moved out of main.ts unchanged (migration phase 2);
// the day/night cycle in main.ts still changes the lights' colours and intensities as time passes.
import * as THREE from 'three';

// Soft shadows from 4 looks at the shadow map for every dot on the screen instead of three.js's 16, blended the same way:
// the edge is a few centimetres crisper, and it was the most expensive thing the ground and the grass did.
{ const S = THREE.ShaderChunk as Record<string, string>, k = 'shadowmap_pars_fragment', a = S[k].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = S[k].indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a);
  if (a > 0 && b > a) S[k] = S[k].slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      vec2 uv = shadowCoord.xy;
      vec2 f = fract( uv * shadowMapSize + 0.5 );
      uv -= f * texelSize;
      shadow = mix(
        mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( texelSize.x, 0.0 ), shadowCoord.z ), f.x ),
        mix( texture2DCompare( shadowMap, uv + vec2( 0.0, texelSize.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ), f.y );
    ` + S[k].slice(b); }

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

export function createStage(canvas: HTMLCanvasElement, pixelRatio: number): Stage {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true });
  R.setPixelRatio(pixelRatio); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.shadowMap.autoUpdate = false; // the loop in main.ts asks for new shadows every other frame
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fe3ff); scene.fog = new THREE.Fog(0x8fe3ff, 70, 170);
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 500);
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x6fb6c8, .78); scene.add(hemi);
  const lamp = new THREE.PointLight(0xffcf8a, 0, 10, 1.6); scene.add(lamp);
  const sun = new THREE.DirectionalLight(0xfff0d0, .82); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = 1.2; // metres, see above
  scene.add(sun, sun.target);
  return { R, scene, cam, hemi, lamp, sun };
}

/** The game's one stage, filled in by initStage at start-up so any module can reach the camera or scene. */
export const stage = {} as Stage;
export function initStage(canvas: HTMLCanvasElement, pixelRatio: number): Stage {
  return Object.assign(stage, createStage(canvas, pixelRatio));
}
