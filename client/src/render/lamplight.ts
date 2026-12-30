// Lamplight (hamilton 2026-12-26: lamps, homes and lanterns lit nothing around them): at night they light the ground, plants,
// walls and people near them. A real light for each would be far too much for a phone, so they share one small picture of
// where the light falls (core/lamplight.ts) that every toon and plant material looks up. world/lamplight.ts finds the lamps.
import * as THREE from 'three';
import { field, N, paint, SIZE, type Glow } from '../core/lamplight';

const f = field(), half = () => {
  const t = new THREE.DataTexture(new Uint16Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.clone = () => t; // three.js gives each material its own copy of its uniforms; everything shares these
  return t;
};
const colour = half(), from = half();
/** The picture's corner (x, z), one over its size, and how bright the lamps are now (0 by day). */
const at = new THREE.Vector4(0, 0, 1 / SIZE, 0); at.clone = () => at;

const FN = /* glsl */ `
uniform sampler2D uLampC,uLampF;uniform vec4 uLampAt;
/* p and n as three.js has them, from the camera; the answer is how much lamplight falls there */
vec3 lampLight(vec3 p,vec3 n){
 if(uLampAt.w<=0.)return vec3(0.);
 vec3 w=cameraPosition+p*mat3(viewMatrix);vec2 uv=(w.xz-uLampAt.xy)*uLampAt.z,e=min(uv,1.-uv);float edge=min(e.x,e.y);
 if(edge<=0.)return vec3(0.);
 vec4 f=texture2D(uLampF,uv);if(f.w<.003)return vec3(0.);
 float up=f.z/f.w-w.y,far=clamp(1.-up*up/49.,0.,1.);
 float side=dot(n*mat3(viewMatrix),normalize(vec3(f.x/f.w,clamp(up*.4,-1.,1.)+.12,f.y/f.w)));
 return texture2D(uLampC,uv).rgb*far*far*(.55+.45*side)*smoothstep(0.,.06,edge)*uLampAt.w;}
`;
{
  const L = THREE.ShaderLib as Record<string, THREE.Shader>, own = { uLampC: { value: colour }, uLampF: { value: from }, uLampAt: { value: at } };
  const { toon, lambert } = L; Object.assign(toon.uniforms, own); Object.assign(lambert.uniforms, own);
  toon.fragmentShader = toon.fragmentShader.replace('#include <common>', '#include <common>' + FN).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse+=lampLight(geometry.position,geometry.normal)*diffuseColor.rgb;');
  // plants work their light out at their points, not at every dot on the screen. PI is as bright as the ground; they get some more, as light
  // shines through leaves. It goes with the light from all around, which the moon's shadows leave alone
  lambert.vertexShader = lambert.vertexShader.replace('#include <common>', '#include <common>' + FN).replace('#include <lights_lambert_vertex>', `#include <lights_lambert_vertex>
vIndirectFront+=4.4*lampLight(geometry.position,geometry.normal);
#ifdef DOUBLE_SIDED
vIndirectBack+=4.4*lampLight(geometry.position,-geometry.normal);
#endif`);
}

let strength = 0;
/** How bright the lamps are, 0 to 1. */
export function lampStrength(k: number): void { strength = k; }
/** Only the world has lamps in it: portraits and menus are drawn with the same materials. */
export function lampsIn(scene: THREE.Scene): void { const was = scene.onBeforeRender, after = scene.onAfterRender; scene.onBeforeRender = (...a) => { was.apply(scene, a); at.w = strength; }; scene.onAfterRender = (...a) => { at.w = 0; after.apply(scene, a); }; } // others look in here too (area/batch.ts), and any of them can be first

/** Paints these lamps, with the picture's middle at x, z. */
export function paintLamps(glows: Glow[], x: number, z: number): void {
  at.x = x - SIZE / 2; at.y = z - SIZE / 2; const h = (THREE as any).DataUtils.toHalfFloat as (v: number) => number, C = colour.image.data as unknown as Uint16Array, F = from.image.data as unknown as Uint16Array;
  for (const k of paint(f, glows, at.x, at.y)) for (let a = k * 4; a < k * 4 + 4; a++) { C[a] = h(f.colour[a]); F[a] = h(f.from[a]); }
  colour.needsUpdate = from.needsUpdate = true;
}

/* ---------- what shines ---------- */
const WARM = new THREE.Color('#ffb85c'), FIRE = new THREE.Color('#ff8f3c'), inn = new THREE.Vector3(), sz = new THREE.Vector3(), ax = new THREE.Vector3(), C = new THREE.Color();
/** Everything that shines inside a thing, in the thing's own measure. A mesh shines when its material comes from nightMat, or its
 *  userData.shine is set: true for a lamp, or the size of a fire. Thin ones are windows, and light what's in front of them. */
export function glowsOf(root: THREE.Object3D): Glow[] {
  const out: Glow[] = [];
  const look = (o: THREE.Object3D, m: THREE.Matrix4) => {
    const mesh = o as THREE.Mesh, s = o.userData.shine as boolean | number | undefined, night = mesh.isMesh && !Array.isArray(mesh.material) ? mesh.material.userData.night as THREE.Color | undefined : undefined;
    if (mesh.isMesh && (s || night)) {
      const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); g.boundingBox!.getCenter(inn).applyMatrix4(m); g.boundingBox!.getSize(sz);
      const e = m.elements, d = [0, 1, 2].map(i => sz.getComponent(i) * Math.hypot(e[i * 4], e[i * 4 + 1], e[i * 4 + 2])), thin = d.indexOf(Math.min(...d)), flat = d[thin] < .2 && Math.min(...d.filter((_, i) => i !== thin)) > d[thin] * 2;
      let r: number, i: number;
      if (typeof s === 'number') { C.copy(FIRE); r = 4.5 + 3.5 * s; i = Math.min(1.2, .35 + .65 * s); }
      else {
        C.copy(night || (mesh.material as THREE.MeshBasicMaterial).color).lerp(WARM, .6); ax.setFromMatrixColumn(m, thin).normalize();
        if (flat && Math.abs(ax.y) < .7) { // a window
          if (ax.x * inn.x + ax.z * inn.z < 0) ax.negate(); inn.addScaledVector(ax, .7); const area = d.reduce((a, v, k) => k === thin ? a : a * v, 1); r = 4.4 + Math.min(1.6, area); i = Math.min(.75, .4 + area * .25);
        } else { const k = Math.min(1.3, Math.max(.2, d[thin] / .3)); r = 4 + 3.2 * k; i = .85 * k; }
      }
      out.push({ x: inn.x, y: Math.min(inn.y, 3.5), z: inn.z, r, i, c: [C.r, C.g, C.b] }); // one high up still reaches the ground
    }
    for (const c of o.children) { c.updateMatrix(); look(c, new THREE.Matrix4().multiplyMatrices(m, c.matrix)); }
  };
  look(root, new THREE.Matrix4());
  // the parts of one lamp count once
  return out.sort((a, b) => b.i - a.i).filter((g, n, all) => !all.slice(0, n).some(q => Math.hypot(q.x - g.x, q.y - g.y, q.z - g.z) < .7));
}
