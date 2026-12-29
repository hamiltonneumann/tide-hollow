// Painted things (hamilton 2026-12-29): buildings, objects and characters are shaded the way the trees are. Instead of one hard
// line between a bright and a dark side, the light melts round a shape into a cool shade, and broad brush strokes run through the
// colour, darker and cooler or lighter and warmer. It's done once for every toon material that has no shader of its own.
import { PAINT } from '../core/look';
import * as THREE from 'three';

const uBrush: { value: THREE.Texture | null } = { value: null };
/** A tile of soft strokes, mostly running up and down. */
function brush(): THREE.Texture {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!; x.fillStyle = '#808080'; x.fillRect(0, 0, S, S);
  let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) {
    const w = 7 + r() * 22, h = w * (1.8 + r() * 3), px = r() * S, py = r() * S, a = (r() - .5) * .9, v = r() < .5 ? 40 : 216;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { // over the edges, so it tiles
      if (px + ox < -h || px + ox > S + h || py + oy < -h || py + oy > S + h) continue;
      x.save(); x.translate(px + ox, py + oy); x.rotate(a); const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, `rgba(${v},${v},${v},0)`); g.addColorStop(.25, `rgba(${v},${v},${v},.17)`); g.addColorStop(1, `rgba(${v},${v},${v},.03)`);
      x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); x.fill(); x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

if (PAINT) {
  const S = THREE.ShaderChunk as Record<string, string>, was = 'return ( coord.x < 0.7 ) ? vec3( 0.7 ) : vec3( 1.0 );';
  if (S.gradientmap_pars_fragment.includes(was)) S.gradientmap_pars_fragment = S.gradientmap_pars_fragment.replace(was, 'return mix( vec3( 0.6, 0.64, 0.72 ), vec3( 1.0 ), smoothstep( 0.26, 0.84, coord.x ) );');
  // where a stroke lies goes by the thing's own shape, in metres, so strokes stay put on whatever moves and are the same size on everything
  THREE.MeshToonMaterial.prototype.onBeforeCompile = function (sh: THREE.Shader) {
    uBrush.value = uBrush.value || brush(); sh.uniforms.uBrush = uBrush;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn,vOwnN;').replace('#include <begin_vertex>', `#include <begin_vertex>
{mat4 tm=modelMatrix;
#ifdef USE_INSTANCING
tm=tm*instanceMatrix;
#endif
vOwn=position*vec3(length(tm[0].xyz),length(tm[1].xyz),length(tm[2].xyz));vOwnN=normal;}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn,vOwnN;uniform sampler2D uBrush;').replace('#include <color_fragment>', `#include <color_fragment>
{vec3 an=abs(vOwnN);vec2 at=an.y>max(an.x,an.z)?vOwn.xz:an.x>an.z?vOwn.zy:vOwn.xy;
float st=(texture2D(uBrush,at*.33).r-.5)*1.1+(texture2D(uBrush,at*1.15+.37).r-.5)*.7;
st*=mix(1.,.36,smoothstep(.3,.75,dot(diffuseColor.rgb,vec3(.33))));/* gently on pale things, or they'd look grubby */
diffuseColor.rgb*=1.+st*vec3(.62,.54,.36);}`);
  };
}
