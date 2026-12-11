/* 3D grass blades (hamilton 2026-12-11: "painted, then 3D blades on top", "scattered clumps island-wide").
   One instanced mesh of small blades in tufts scattered over the whole island, placed from the island's seed so every
   player sees the same tufts. The vertex shader
   puts each blade on the ground (height map), hides it off the grass (splat), bends it with the same wind as the painted
   strokes, and pushes it aside around the player. It is lit like the ground (toon), so day, night and shadows match. */
import * as THREE from 'three';
import { GN, GO } from '../world/ground';
import { FN, FW } from '../world/terrain';
import { WU } from '../world/island';

/** Shared uniforms: uP = the player's position (x, z), uWind = wind strength (weather). */
export const BU = { uP: { value: new THREE.Vector2(0, 0) }, uWind: { value: 1 }, uBH: { value: 1 } };

/** How far out tufts are scattered (the land ends near 37 m); one tuft per ~4 m2 of it. */
const REACH = 36, TUFTS = 900, PER = 12;

function bladeGeo(seed: number): THREE.InstancedBufferGeometry {
  /* one blade: a tapered strip, 3 segments and a point. y runs 0..1 up the blade, x is the half width (-1..1) */
  const pos: number[] = [], idx: number[] = [], S = 3;
  for (let s = 0; s <= S; s++) { const y = s / (S + 1), w = 1 - y * .7; pos.push(-w, y, 0, w, y, 0) }
  pos.push(0, 1, 0);
  for (let s = 0; s < S; s++) { const a = s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  idx.push(S * 2, S * 2 + 1, S * 2 + 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(pos.map(() => 1), 3));
  g.setIndex(idx);
  /* instances: where on the island (x, z) and the tuft's centre, then height, facing, lean and tint */
  const N = TUFTS * PER, off = new Float32Array(N * 4), rnd = new Float32Array(N * 4);
  let s = (seed % 2147483646) + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < TUFTS; t++) {
    const ta = r() * 6.283, td = Math.sqrt(r()) * REACH, cx = Math.cos(ta) * td, cz = Math.sin(ta) * td;
    for (let b = 0; b < PER; b++) {
      const n = t * PER + b, a = r() * 6.283, d = Math.sqrt(r()) * .26;
      off[n * 4] = cx + Math.cos(a) * d; off[n * 4 + 1] = cz + Math.sin(a) * d; off[n * 4 + 2] = cx; off[n * 4 + 3] = cz;
      rnd[n * 4] = .55 + r() * .45; rnd[n * 4 + 1] = r() * 6.283; rnd[n * 4 + 2] = r(); rnd[n * 4 + 3] = r();
    }
  }
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  g.instanceCount = N;
  return g;
}

/** The blades, using the ground's splat texture to know where grass is. Add it to the scene once per island. */
export function makeBlades(splat: { value: THREE.Texture | null }, seed: number): THREE.Mesh {
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, BU, { uSplat: splat, uH: WU.uH, uT: WU.uT });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aOff;attribute vec4 aRnd;uniform vec2 uP;uniform float uWind,uBH,uT;uniform sampler2D uSplat,uH;
float bH1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bVn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bH1(i),bH1(i+vec2(1.,0.)),f.x),mix(bH1(i+vec2(0.,1.)),bH1(i+1.),f.x),f.y);}
float bWind(vec2 o){return sin(uT*1.6+o.x*.45+o.y*.25)*.06+(bVn(o*.09-vec2(uT*.35,uT*.12))-.5)*.5;}`)
      .replace('#include <begin_vertex>', `
  vec2 wp=aOff.xy;
  vec2 hu=(wp+${GO}.)/${GN}.;vec4 sp=texture2D(uSplat,hu);float inside=step(0.,hu.x)*step(hu.x,1.)*step(0.,hu.y)*step(hu.y,1.);
  float gw=smoothstep(.6,.85,sp.r)*(1.-smoothstep(.2,.4,sp.g))*(1.-smoothstep(.2,.4,sp.a))*inside;
  float h=.55*aRnd.x*uBH*gw;
  float gy=texture2D(uH,(clamp(hu,0.,1.)*${FN}.+.5)/${FW}.).r*2.-1.5;
  float y=position.y;vec2 fc=vec2(cos(aRnd.y),sin(aRnd.y));
  vec3 transformed=vec3(fc.x*position.x*.065,0.,fc.y*position.x*.065);
  /* a tuft fans out from its middle and leans the way the painted strokes lean; then the wind and the player push the tips over */
  vec2 fo=wp-aOff.zw;vec2 lean=vec2(.38,-.62)*(.25+aRnd.z*.3)+fo/max(length(fo),.001)*(.25+aRnd.z*.5);float wv=bWind(wp)*uWind;lean+=vec2(.9,-.3)*wv*1.6;
  vec2 dp=wp-uP;float pd=length(dp);lean+=dp/max(pd,.001)*smoothstep(.75,.2,pd)*1.4;
  float bend=y*y;transformed.xz+=lean*bend*h;transformed.y=y*h*(1.-.25*min(dot(lean,lean),1.));
  transformed.xz+=wp;transformed.y+=gy;
  vColor=mix(vec3(.36,.66,.42),mix(vec3(.66,.88,.36),vec3(.86,.96,.5),aRnd.w),smoothstep(0.,.8,y));`)
      .replace('#include <color_vertex>', '');
  };
  const mesh = new THREE.Mesh(bladeGeo(seed), m);
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.userData.noFelt = true;
  return mesh;
}
