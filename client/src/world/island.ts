/* Building the island (phase 2 split from main.ts, code moved verbatim): water, trees, palms, the dock. */
import { PAINT } from '../core/look';
import * as THREE from 'three';
import { NIGHT, WATER_FN, waterLight } from '../render/night';
import { scene } from '../render/scene';
import { game } from '../core/state';
import { shapeF } from './terrain';
import { mesh } from '../render/materials';
import { GN } from './ground';

/* ---------- character ---------- */

/* ---------- islander build (2026-12-06): soft toy head with a printed face, short sweater body, sneakers ---------- */

/* everyone shares the same eyes, nose and smile; girls add one lash at the outer corner of each eye */

/* printed faces: n normal, grin (camera), happy ^^ + grin, soft ^^ + smile, sleep closed + little o, meh half-lidded + flat mouth, oops squeezed > < + wobbly mouth, wow round eyes + o */

/* which face goes with which emote or town hall reaction */

/* ---------- hair (2026-12-06): every style is a shell around the toy head, cut to its own outline, plus a few extra pieces ---------- */

/* profile: how far down (theta, 0 = crown, 1.57 = eye line, 2.3 = chin) the hair reaches at each angle a round the head (0 = front, ±π = back) */

/* point on the hair surface at angle a round the head and height th */

/* ---------- poses: jumps, swings, emotes ---------- */

/* the raised camera sits level between both hands, just in front of the face, lens pointing ahead */

/* idle (hamilton: bigger idle in the arms and body): a slow breath that lifts the chest and swings the arms out a little, plus a lazy weight shift side to side. Added on top of the pose each frame and taken off again first, so nothing drifts */

/* ---------- held items ---------- */

/* builder mode (hamilton 2026-12-07): any permit or building in hand shows as a hammer (a shovel for the shovel permit) plus a yellow hard hat, so others can see you're building */

/* ---------- island ---------- */
export const islandG=new THREE.Group();
scene.add(islandG);
export let wake=new THREE.Vector2();
game.DOCK0=null;
game.dockG=null;
game.colliders=[];
game.trees=[];
game.S={a:0,b:0,c:0};
game.dock=null;
export function blob(r: number,h: number,mat: THREE.Material){const geo=new THREE.CylinderGeometry(r,r*1.05,h,120,1);const p=geo.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);if(Math.hypot(x,z)>.01){const f=shapeF(Math.atan2(z,x));p.setX(i,x*f);p.setZ(i,z*f)}}geo.computeVertexNormals();return mesh(geo,mat,false)}
/* the sea (hamilton 2026-12-07: "make it feel like water, alive"): lighter over shallows, little drifting glints, a foam line that breathes where it meets land (ponds too) */
export const WU={uT:{value:0},uH:{value:null},uOn:{value:0},uGN:{value:GN}};
export const water=(()=>{const g=new THREE.PlaneGeometry(320,320,1,1);g.rotateX(-Math.PI/2);const mt=new THREE.MeshToonMaterial({color:0x26c6da});
 mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,WU,NIGHT);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vW;uniform float uT,uOn,uGN;uniform sampler2D uH;
float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
${WATER_FN}`).replace('#include <emissivemap_fragment>',PAINT?'#include <emissivemap_fragment>':waterLight('dep'))
   .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 hu=vW/uGN+.5;float eg=min(min(hu.x,1.-hu.x),min(hu.y,1.-hu.y));float inG=smoothstep(0.,.12,eg*uGN/96.)*uOn;/* fades out toward the edge of the height map: no hard line in the open sea */
  float hg=texture2D(uH,(clamp(hu,0.,1.)*uGN*2.+.5)/(uGN*2.+1.)).r*2.-1.5;float dep=mix(3.,-.45-hg,inG);
  float n1=wn(vW*.18+vec2(uT*.05,uT*.03)),n2=wn(vW*.55-vec2(uT*.11,-uT*.07));
  float sh=smoothstep(1.1,.0,dep);diffuseColor.rgb*=mix(vec3(.9+n1*.12),vec3(1.25,1.2,1.06),sh*.65);
  float gl=sin(vW.x*1.3+uT*1.4+n2*6.)*sin(vW.y*1.1-uT*1.1+n1*7.);${PAINT?`vec2 sq=vec2(vW.x*.32+n2*.5,vW.y*2.6+n1*2.);float s1=wn(sq+vec2(uT*.12,uT*.25)),s2=wn(sq*vec2(2.2,2.7)-vec2(uT*.2,-uT*.3)),far=smoothstep(140.,20.,distance(vW,cameraPosition.xz));diffuseColor.rgb*=1.+(s1-.5)*.34*far;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.88,1.),smoothstep(.66,.86,s1*.55+s2*.45)*.6*far);`:'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),smoothstep(.9,.97,gl)*.45*(1.-sh*.5));'}
  float fl=.1+.07*sin(uT*1.25+n2*4.);float fo=smoothstep(.05,0.,abs(dep-fl))*.85+smoothstep(.06,.0,dep);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),clamp(fo,0.,1.)*inG*(.6+.4*n2));`)};
 const m=new THREE.Mesh(g,mt);m.position.y=-.45;m.receiveShadow=true;scene.add(m);return m})();
/* the dock (hamilton 2026-12-07: movable with the shovel): dock = {x,z} its land end, rot = which way it points out to sea. u runs along it, v across */

export function setDockPose(d: any){game.dock=d?{x:d.x,z:d.z,rot:d.rot||0,c:Math.cos(d.rot||0),s:Math.sin(d.rot||0)}:null}
