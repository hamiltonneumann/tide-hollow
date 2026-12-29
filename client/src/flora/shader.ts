// The plants' materials: one wind for grass, bushes and trees, cloud shadows that match the ground's, sunlight glowing
// through leaves, and a dotted dissolve for a tree that stands in front of you. From Christian Reed's Forest walk
// (src/render/shaderLib.js), rewritten for the three.js version this game uses (r128) and its lights.
import { PAINT } from '../core/look';
import * as THREE from 'three';
import { makeNoiseData } from './random';

const noise = new THREE.DataTexture(makeNoiseData(128) as Uint8Array<ArrayBuffer>, 128, 128, THREE.RGBAFormat);
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter;
noise.generateMipmaps = true; noise.needsUpdate = true;

/** Shared by every plant: set once a frame (flora.ts). */
export const FU = {
  uTime: { value: 0 },
  uNoise: { value: noise },
  uWindDir: { value: new THREE.Vector2(.8, .6) },
  uWind: { value: .6 },
  /** Cloud shadows: x, z and size of each, and how dark they are (the same ones the ground draws). */
  uCS: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, .001)) },
  uCK: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  /** Where the grass is centred, how far it reaches, how much of it is drawn, and how tall it stands. */
  uCenter: { value: new THREE.Vector3() },
  uRadius: { value: 36 },
  uThin: { value: 1 },
  uTall: { value: 1 },
  /** Small things lying in the grass, which is pressed flat around them so they show: x, z and how flat, 0 to 1 (area/finds.ts). */
  uNest: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
};

/** The line from the camera to you: bushes on it thin out (camera/seethrough.ts sets it). */
export const SIGHT = { uEye: { value: new THREE.Vector3() }, uMe: { value: new THREE.Vector3() }, uSeeOn: { value: 0 } };
/** An even sprinkle of dots, for dissolving things without blending them. */
export const DOTS = 'float flB2(vec2 a){a=floor(a);return fract(dot(a,vec2(.5,a.y*.75)));}\n';

const VERT = /* glsl */ `
uniform float uTime,uWind,uCK,uRadius,uThin,uTall,uStiff,uWindH;
uniform sampler2D uNoise;
uniform vec2 uWindDir;
uniform vec3 uCS[8],uCenter,uNest[6];
varying vec3 vFW;
varying float vCloud;
#ifdef FL_GRASS
attribute vec4 aOffset,aParams;
varying float vBladeH,vGust;
#endif
/* a slow gust field travelling with the wind (you see it cross the grass) plus a flutter of its own at every spot */
float flGust(vec2 p){vec2 uv=(p-uWindDir*uTime*5.5)*.011;float g=texture2D(uNoise,uv).r*.7+texture2D(uNoise,uv*2.7+.37).g*.3;return smoothstep(.42,.78,g);}
vec3 flWind(vec3 wp,float h,float k){float gust=flGust(wp.xz),ph=dot(wp.xz,vec2(.61,.43));
 float sway=sin(uTime*1.7+ph)*.55+sin(uTime*2.9+ph*1.7)*.3;
 float amt=uWind*(.28+1.25*gust+sway*(.18+.3*gust))*k*h;
 vec2 d=uWindDir*amt+vec2(-uWindDir.y,uWindDir.x)*sin(uTime*3.1+ph*2.3)*.12*k*h*uWind;
 return vec3(d.x,-.35*dot(d,d)/max(h,.05),d.y);}
`;
const FRAG = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uSunDir,uSunCol;
uniform float uLeaf;
varying vec3 vFW;
varying float vCloud;
#ifdef FL_GRASS
varying float vBladeH,vGust;
#endif
${DOTS}`;

export interface FloraOpts {
  /** How far it sways, in metres at `windH` high. */
  wind: number; windH?: number; curve?: number;
  /** Sunlight through the leaves, 0 to 1 (and lighter and darker clumps of leaves). */
  leaf?: number;
  grass?: boolean; fade?: boolean;
  /** Drawn many at once (bushes): each one thins out by itself when it stands between the camera and you. */
  sight?: boolean;
}

function patch(m: THREE.Material, o: FloraOpts): void {
  const key = 'flora' + JSON.stringify(o);
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FU, o.sight ? SIGHT : {}, { uStiff: { value: o.wind }, uWindH: { value: o.windH || 1 }, uLeaf: { value: o.leaf || 0 } });
    const defs = o.grass ? '#define FL_GRASS\n' : '';
    let vs = defs + VERT + sh.vertexShader, fs = defs + FRAG + sh.fragmentShader;
    if (o.grass) {
      // a blade: x across, y up (0 to 1). aOffset = where it stands and which way it turns; aParams = height, width, lean, rank
      vs = vs.replace('#include <begin_vertex>', /* glsl */ `
        float fD=distance(aOffset.xz,uCenter.xz);
        /* the grass thins with distance by leaving out blades by rank; each one shrinks away first, so nothing pops */
        float fDens=(1.-smoothstep(uRadius*.35,uRadius,fD)*.85)*uThin;
        float fVis=(1.-smoothstep(fDens-.12,fDens,aParams.w))*(1.-smoothstep(uRadius-6.,uRadius,fD));
        float fNest=1.;for(int i=0;i<6;i++)fNest=min(fNest,1.-uNest[i].z*.84*smoothstep(.85,.3,distance(aOffset.xz,uNest[i].xy)));
        float fH=position.y,fT=aParams.x*uTall*fVis*fNest,cs=cos(aOffset.w),sn=sin(aOffset.w);
        vec3 transformed=vec3(position.x*aParams.y*mix(1.45,1.,uThin)*step(.001,fVis),fH*fT,aParams.z*fH*fH*fT);
        transformed=vec3(transformed.x*cs-transformed.z*sn,transformed.y,transformed.x*sn+transformed.z*cs)+aOffset.xyz;
        vBladeH=fH;vGust=flGust(aOffset.xz);`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);');
      // a blade is lit like the ground it grows from, whichever side of it you see
      fs = fs.replace('( gl_FrontFacing ) ? vIndirectFront : vIndirectBack', 'vIndirectFront').replace('( gl_FrontFacing ) ? vLightFront : vLightBack', 'vLightFront');
    }
    if (o.sight) { // how near its middle is to the line of sight, against its size
      vs = 'uniform vec3 uEye,uMe;uniform float uSeeOn;varying float vSee;\n' + vs.replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
      vSee=1.;
      #ifdef USE_INSTANCING
      float sR=length(instanceMatrix[1].xyz);vec3 sP=(modelMatrix*instanceMatrix*vec4(0.,.55,0.,1.)).xyz,sD=uMe-uEye;
      float sT=clamp(dot(sP-uEye,sD)/dot(sD,sD),0.,1.);vSee=mix(1.,mix(.28,1.,smoothstep(.95,1.5,distance(uEye+sD*sT,sP)/sR)),uSeeOn);
      #endif`);
      fs = 'varying float vSee;\n' + fs.replace('#include <clipping_planes_fragment>', 'if(vSee<.995&&flB2(.5*gl_FragCoord.xy)*.25+flB2(gl_FragCoord.xy)+.03125>vSee)discard;');
    }
    if (PAINT && o.leaf) fs = fs.replace('( gl_FrontFacing ) ? vIndirectFront : vIndirectBack', 'vIndirectFront').replace('( gl_FrontFacing ) ? vLightFront : vLightBack', 'vLightFront');
    vs = vs.replace('#include <project_vertex>', /* glsl */ `
      vec4 fW=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      fW=instanceMatrix*fW;
      #endif
      fW=modelMatrix*fW;
      ${o.grass ? 'float fWh=pow(fH,1.6)*fT*.55;' : `float fWh=pow(clamp(position.y/uWindH,0.,1.5),${(o.curve || 1.5).toFixed(2)});`}
      fW.xyz+=flWind(fW.xyz,fWh,uStiff);
      vFW=fW.xyz;
      float fC=0.;for(int i=0;i<8;i++)fC=max(fC,smoothstep(uCS[i].z,uCS[i].z*.35,distance(fW.xz,uCS[i].xy)));vCloud=1.-fC*uCK;
      vec4 mvPosition=viewMatrix*fW;
      gl_Position=projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>', `
      #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP )
      vec4 worldPosition=${PAINT && o.grass ? 'vec4(aOffset.xyz+vec3(0.,.05,0.),1.)' : 'fW'};
      #endif`);
    if (o.fade) fs = fs.replace('#include <clipping_planes_fragment>', 'if(opacity<.995&&flB2(.5*gl_FragCoord.xy)*.25+flB2(gl_FragCoord.xy)+.03125>opacity)discard;')
      .replace('vec4( diffuse, opacity )', 'vec4( diffuse, 1. )');
    if (o.grass) fs = fs.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      diffuseColor.rgb*=mix(${PAINT ? '.97' : '.62'},1.,smoothstep(0.,.85,vBladeH));/* darker down between the blades */
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.05,.92),smoothstep(.55,1.,vBladeH)*.6);/* warm dry tips */
      diffuseColor.rgb*=1.+vGust*vBladeH*.1;/* a sheen as a gust passes */`)
      .replace('#include <aomap_fragment>', /* glsl */ `
      float fBack=pow(max(dot(normalize(vFW-cameraPosition),uSunDir),0.),3.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*${PAINT ? '(.02+fBack*.15)' : '(.1+fBack*.4)'}*vBladeH;
      reflectedLight.directDiffuse*=vCloud;reflectedLight.indirectDiffuse*=vCloud;`);
    else if (o.leaf) fs = fs.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      /* lighter and darker clumps of leaves, printed from whichever side the surface faces so they never stretch */
      vec3 fN=abs(normalize(cross(dFdx(vFW),dFdy(vFW))));fN/=fN.x+fN.y+fN.z;
      vec4 fL=texture2D(uNoise,vFW.zy*.6)*fN.x+texture2D(uNoise,vFW.xz*.6)*fN.y+texture2D(uNoise,vFW.xy*.6)*fN.z;
      diffuseColor.rgb*=${PAINT ? '.9+.2*' : '.78+.42*'}mix(fL.b,fL.g,.4);`)
      .replace('#include <aomap_fragment>', /* glsl */ `
      float fBack=pow(max(dot(normalize(vFW-cameraPosition),uSunDir),0.),2.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*(.08+fBack*.3)*uLeaf;
      reflectedLight.directDiffuse*=vCloud;reflectedLight.indirectDiffuse*=vCloud;`);
    sh.vertexShader = vs; sh.fragmentShader = fs;
  };
}

/** A plant material. Its clones (a tree fading out of the way, or the see-through one you're about to plant) dissolve in
    dots as their opacity drops instead of blending, so a canopy's layers never show through each other. */
export function floraMat(o: FloraOpts, tint = 0xffffff, bright = 1): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: tint, vertexColors: true, side: o.grass || PAINT && o.leaf ? THREE.DoubleSide : THREE.FrontSide });
  m.color.multiplyScalar(bright);
  if (o.leaf) (m as any).extensions = { derivatives: true }; // for WebGL 1
  patch(m, o);
  m.clone = function (this: THREE.MeshLambertMaterial) {
    const c = floraMat({ ...o, fade: true }, tint, bright); c.opacity = this.opacity; c.userData.dither = true;
    return c as any;
  };
  return m;
}
