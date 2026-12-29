// How the elements look (core/runes.ts has what they do): the slash a runed weapon leaves, the aura along its blade, what bursts out of
// whoever it hits, enemies burning, chilled or frozen solid, and the light over a rune lying in the grass. To stay light on a phone it's
// all drawn with four programs, made while the place loads: one for slashes and auras, one mesh for every flat glow, one for every bit
// of ice and rock, and the blue of a frozen enemy. Nothing is made or thrown away in the middle of a fight.
import * as THREE from 'three';
import { scene } from './scene';
import { parts } from './effects';
import { addPart } from '../entities/critters';
import { groundY } from '../world/terrain';
import { RUNE_IDS, type Rune } from '../core/runes';

const num = (r: Rune) => RUNE_IDS.indexOf(r), rnd = (a: number, b: number) => a + Math.random() * (b - a), uT = { value: 0 };
/** Specks in each element's colours. */
const SPECK: Record<Rune, number[]> = { fire: [0xffe27a, 0xff9a2f, 0xff5a1f], ice: [0xffffff, 0xbfeeff, 0x74cdfb], wind: [0xffffff, 0xd9fff0, 0xa9f0d2], earth: [0xd9a55a, 0x9a6b3c, 0xffc85a] };
const pick = (r: Rune) => SPECK[r][Math.random() * 3 | 0];
/** Half paint, half light: only light would vanish on sunny grass, only paint would look dull at night. */
const MIX = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const NOISE = `float h1(vec2 p){p=fract(p*vec2(.1031,.1030)*7.3);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.65+vn(p*2.3+7.)*.35;}
vec4 flame(float heat){vec3 c=mix(vec3(.82,.1,.03),vec3(1.,.42,.05),smoothstep(.12,.4,heat));c=mix(c,vec3(1.,.82,.25),smoothstep(.4,.68,heat));c=mix(c,vec3(1.,.98,.82),smoothstep(.72,.95,heat));float a=smoothstep(.06,.22,heat);return vec4(c*a,a*.8);}
`;

/* ---------- slashes and auras: one program, told apart by uL (0 a slash, 1 an aura) ---------- */
const bladeMat = (aura: number, e = 0) => new THREE.ShaderMaterial({
  uniforms: { uT, uL: { value: aura }, uE: { value: e }, uK: { value: 0 }, uW: { value: 1 }, uS: { value: 0 }, uZ: { value: 1 } }, ...MIX,
  // an aura is a strip along the blade that always turns its flat side to the camera
  vertexShader: `uniform float uL;uniform float uZ;varying vec2 q;void main(){q=uv;vec4 p;
 if(uL>.5){vec3 a=(modelViewMatrix*vec4(0.,0.,position.z*uZ,1.)).xyz,d=mat3(modelViewMatrix)*vec3(0.,0.,1.);vec3 s=cross(d,a);s*=1./max(.0001,length(s));p=vec4(a+s*position.x*length(d),1.);p.z+=.01;}
 else p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;}`,
  fragmentShader: `uniform float uT,uL,uE,uK,uW,uS;varying vec2 q;${NOISE}
vec4 aura(){float x=abs(q.x*2.-1.),y=q.y,end=smoothstep(0.,.12,y)*smoothstep(1.,.86,y),t=uT;
 if(uE<.5){float n=fb(vec2(q.x*4.,y*5.-t*3.6));return flame((1.-x)*1.25*end+(n-.62)*1.15)*.9;}
 if(uE<1.5){float g=pow(1.-x,2.)*end,c=h1(floor(vec2(q.x*7.,y*22.))+floor(t*5.)*.37),k=step(.93,c)*step(x,.75)*end;float a=g*.55+k*.9;return vec4(mix(vec3(.35,.78,1.),vec3(1.),clamp(k+g*g*.5,0.,1.))*a,a*.7);}
 if(uE<2.5){float a=0.;for(int i=0;i<2;i++){float f=float(i),w=sin(y*9.-t*9.+f*3.14)*.62;a+=smoothstep(.17,.02,abs(q.x*2.-1.-w))*(.55+.45*cos(y*9.-t*9.+f*3.14));}a=min(1.,a*end);return vec4(mix(vec3(.45,.9,.74),vec3(1.),a*.7)*a,a)*.85;}
 float c=h1(floor(vec2(q.x*5.,y*15.-t*1.2))),b=step(.72,c)*step(x,.85)*end,g=pow(1.-x,2.)*end*(.65+.35*sin(t*3.));float a=max(b*.95,g*.6);return vec4(mix(vec3(1.,.66,.18),vec3(.55,.36,.2),b)*a,a*.9);}
void main(){if(uL>.5){vec4 c=aura();if(c.a<.01)discard;gl_FragColor=c;return;}
 float u=uW>0.?q.x:1.-q.x,v=q.y,head=min(1.,uK/.24)*1.02,tail=max(0.,(uK-.1)/.9),al=(u-tail)/max(.02,head-tail);if(al<0.||al>1.)discard;
 float w=pow(al,.55)*(1.-uK*.35);vec4 c=vec4(0.);
 if(uE<.5){float n=fb(vec2(u*7.+uS,v*3.5-uT*4.)),d=v<.7?smoothstep(.7-.62*w,.7,v):1.-smoothstep(.7,.72+.3*w*(n*1.7),v);c=flame(d*(.5+.6*al)-uK*.45+(n-.5)*.75);}
 else if(uE<1.5){float s=u*24.+v*4.,n=h1(vec2(floor(s),floor(v*5.)+uS)),lim=.66+.34*h1(vec2(floor(s),uS+3.)),d=step(.7-.55*w,v)*step(v,lim)*step(uK*1.25-.3,n);vec2 f=fract(vec2(s,v*5.));float l=max(step(.86,f.x),step(.88,f.y));
  vec3 k=mix(vec3(.2,.6,.95),vec3(.72,.95,1.),n);k=mix(k,vec3(1.),max(l*.8,smoothstep(.08,.0,abs(v-.68))));d*=.35+.65*smoothstep(.1,.6,v);c=vec4(k*d,d*.92);}
 else if(uE<2.5){float a=0.,r=0.;for(int i=0;i<5;i++){float f=float(i),m=.2+.17*f+.045*sin(u*7.+f*2.1+uT*11.),z=(.012+.034*w)*(1.+.5*sin(f*4.)),o=smoothstep(f*.05,.35+f*.05,al)*(1.-smoothstep(.55,1.,uK));float b=abs(v-m);a=max(a,smoothstep(z,z*.4,b)*o);r=max(r,smoothstep(z*2.4,z,b)*o);}
  a=max(a,smoothstep(.75,1.,al)*smoothstep(.95,.7,v)*smoothstep(.1,.5,v)*.6*(1.-uK));vec3 k=mix(vec3(.3,.76,.62),vec3(1.),a);float t=max(a,r*.6);c=vec4(k*t,t*.95);}
 else{vec2 g=vec2(u*12.+vn(vec2(v*6.,uS))*1.1,v*3.6+vn(vec2(u*20.,uS))*.7);vec2 i=floor(g),f=fract(g);float n=h1(i+uS),d=smoothstep(.7-.62*w,.75-.62*w,v)*step(v,.76+.24*h1(vec2(i.x,uS)))*step(uK*1.3-.35,n),e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),l=smoothstep(.16,.03,e);
  vec3 k=mix(vec3(.36,.23,.14),vec3(.68,.47,.28),n);k=mix(k,vec3(1.,.74,.2),l*(1.-uK*.8));c=vec4(k*d,d*.96);}
 if(c.a<.01)discard;gl_FragColor=c;}`,
});
const SEG = 40, SPAN = 1.55, arcG = new THREE.BufferGeometry();
{ const p: number[] = [], uv: number[] = [], ix: number[] = []; for (let i = 0; i <= SEG; i++) { const a = (i / SEG * 2 - 1) * SPAN; for (const v of [0, 1]) { const r = .55 + 1.6 * v; p.push(Math.cos(a) * r, Math.sin(a) * r, 0); uv.push(i / SEG, v); } if (i < SEG) { const n = i * 2; ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); } }
  arcG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); arcG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); arcG.setIndex(ix); }
interface Arc { g: THREE.Group; tilt: THREE.Group; m: THREE.ShaderMaterial; t: number; l: number; big: number }
const arcs: Arc[] = Array.from({ length: 6 }, () => { const m = bladeMat(0), q = new THREE.Mesh(arcG, m), w = new THREE.Group(), tilt = new THREE.Group(), g = new THREE.Group(); q.rotation.x = -Math.PI / 2; q.renderOrder = 4; q.frustumCulled = false; w.rotation.y = -Math.PI / 2; w.add(q); tilt.add(w); g.add(tilt); g.visible = false; scene.add(g); return { g, tilt, m, t: 9, l: 1, big: 1 }; });
/** How long each element's slash hangs in the air. */
const HANG: Record<Rune, number> = { fire: .46, ice: .5, wind: .42, earth: .5 };
function arc(at: THREE.Vector3, yaw: number, lean: number, way: number, r: Rune, big: number): void {
  const a = arcs.reduce((p, q) => q.t / q.l > p.t / p.l ? q : p); a.t = 0; a.l = HANG[r]; a.big = big; a.g.position.set(at.x, at.y + .8, at.z); a.g.rotation.y = yaw; a.tilt.rotation.z = lean; a.g.scale.setScalar(big); a.g.visible = true;
  const u = a.m.uniforms; u.uE.value = num(r); u.uW.value = way; u.uK.value = 0; u.uS.value = Math.random() * 9;
}
/** A swing with a rune in the blade. n: which of the three. */
export function runeSlash(c: any, n: number): void {
  const r = c.rn as Rune, p = c.g.position, yaw = c.g.rotation.y, big = (n === 3 ? 1.12 : .95) * (c.wk === 'dagger' ? .78 : c.wk === 'greatsword' ? 1.12 : 1), fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (n === 3 && c.sw2In) { arc(p, yaw, .7, 1, r, big); arc(p, yaw, -.7, -1, r, big); } else arc(p, yaw, n === 1 ? .22 : n === 2 ? -.5 : Math.PI / 2, n === 1 ? 1 : -1, r, big);
  if (parts.length > 170) return; // a crowded fight goes without the extras
  for (let i = 0; i < 9; i++) { // off the edge, all along the sweep
    const a = (i / 8 * 2 - 1) * 1.2, up = n === 3, sx = up ? fx * Math.cos(a) : Math.sin(yaw + a), sz = up ? fz * Math.cos(a) : Math.cos(yaw + a), y = p.y + .85 + (up ? Math.sin(a) * 1.3 : 0), d = 1.55 * big, x = p.x + sx * d, z = p.z + sz * d;
    if (r === 'fire') addPart(x, y, z, sx * 1.2, rnd(1, 2.6), sz * 1.2, rnd(.3, .6), pick(r), rnd(.7, 1.3), true);
    else if (r === 'wind') { addPart(x, y, z, sx * 5, rnd(0, .8), sz * 5, rnd(.18, .34), pick(r), rnd(.7, 1.1), true); }
    else if (i % 2) bit(r, x, y, z, sx * rnd(2, 4), rnd(1, 3), sz * rnd(2, 4), rnd(.05, .1), rnd(.35, .55));
  }
}

/* ---------- the aura along a blade ---------- */
const stripG = new THREE.BufferGeometry(); stripG.setAttribute('position', new THREE.Float32BufferAttribute([-.17, 0, 0, .17, 0, 0, .17, 0, 1, -.17, 0, 1], 3)); stripG.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); stripG.setIndex([0, 1, 2, 0, 2, 3]);
const strips = new Map<string, THREE.ShaderMaterial>();
function strip(r: Rune, long: number): THREE.Mesh {
  const k = r + long.toFixed(2); let m = strips.get(k); if (!m) { m = bladeMat(1, num(r)); m.uniforms.uZ.value = long; strips.set(k, m); }
  const o = new THREE.Mesh(stripG, m); o.frustumCulled = false; o.renderOrder = 3; o.userData.isOl = true; /* like an outline: nothing recolours it */ o.userData.aura = true; return o;
}
/** Lights up a weapon, or takes its light away. It lies along z; a bow's reaches both ways. */
export function auraOn(root: any, r: Rune | null | '', bow = false): void {
  if (!root) return; const old = root.userData.aura as THREE.Mesh | undefined; if (old) { old.parent?.remove(old); root.userData.aura = null; } if (!r) return;
  const tip = root.userData.tip?.position.z || .9, o = strip(r, bow ? 1.15 : tip + .04); o.position.z = bow ? -.575 : .08; if (bow) o.position.y = .1; root.add(o); root.userData.aura = o;
}
/** Keeps a character's weapons lit by the rune in them (entities/character.ts, every frame). */
export function dress(c: any): void {
  const k = (c.rn || '') + '|' + (c.kat || ''); if (c.rnOn !== k) { if (c.rnOn || c.rn) { auraOn(c.sword, c.rn); auraOn(c.sword2, c.rn); } c.rnOn = k; c.rnHeld = null; }
  if (!c.rn) return; const held = c.heldK === 'bow' ? c.held : null; if (held && c.rnHeld !== held) { auraOn(held, c.rn, true); c.rnHeld = held; }
  for (const [s, on] of [[c.sword, c.swIn], [c.sword2, c.sw2In]]) if (s?.userData.aura) s.userData.aura.visible = !!on;
}
/** A glint of its element where the tip passes, or behind an arrow. */
export function runeGlint(p: THREE.Vector3, r: Rune): void { addPart(p.x, p.y, p.z, rnd(-.5, .5), r === 'earth' ? -.4 : rnd(.2, 1.2), rnd(-.5, .5), rnd(.22, .42), pick(r), rnd(.9, 1.5), true); }

/* ---------- flat glows, all one mesh: 0 a burst, 1 a flame, 2 a ring running over the ground, 3 a mark on it, 4 the light over a rune ---------- */
const MOST = 80, aP = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), aQ = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); aP.setUsage(THREE.DynamicDrawUsage); aQ.setUsage(THREE.DynamicDrawUsage);
const glows = (() => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', aP); g.setAttribute('aQ', aQ);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT }, ...MIX,
    vertexShader: `attribute vec4 aP,aQ;varying vec2 q;varying vec4 k;void main(){q=position.xy;k=aQ;vec3 c=aP.xyz;float s=aP.w;vec4 p;
 if(aQ.x>1.5&&aQ.x<3.5)p=viewMatrix*vec4(c+vec3(q.x*s,0.,q.y*s),1.);
 else if(aQ.x<.5){p=viewMatrix*vec4(c,1.);p.xy+=q*s;p.z+=.3;}
 else{vec3 to=cameraPosition-c,d=normalize(vec3(to.z,0.,-to.x)+vec3(1e-4,0.,0.));float t=aQ.x>3.5?3.2:1.25;p=viewMatrix*vec4(c+d*q.x*s+vec3(0.,(q.y*.5+.5)*s*t*2.,0.),1.);p.z+=.12;}
 gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float uT;varying vec2 q;varying vec4 k;${NOISE}
void main(){float r=length(q),e=k.y,t=k.z,s=k.w;vec4 c=vec4(0.);vec3 A=e<.5?vec3(1.,.45,.08):e<1.5?vec3(.42,.82,1.):e<2.5?vec3(.55,.95,.78):vec3(1.,.68,.22);
 if(k.x<.5){if(r>1.)discard;float a=atan(q.y,q.x),n=vn(vec2(a*(e<.5?2.5:4.)+s,t*3.)),o=(.35+.65*min(1.,t*3.))*(.55+.45*n);float b=smoothstep(o,o*.2,r)*(1.-t);if(e>.5&&e<1.5)b*=.6+.7*step(.55,vn(vec2(a*5.+s,1.)));if(e<.5)c=flame(b*1.15);else c=vec4(mix(A,vec3(1.),b*b)*b,b*.8);}
 else if(k.x<1.5){float y=q.y*.5+.5,n=fb(vec2(q.x*1.7+s,y*2.2-uT*2.8)),x=abs(q.x)+(n-.5)*.75*y;c=flame(smoothstep(.85*(1.-y*.75),0.,x)*(1.15-y*.85)*smoothstep(0.,.1,y)*(1.-smoothstep(.7,1.,t)));}
 else if(k.x<2.5){if(r>1.)discard;float R=1.-pow(1.-t,3.),n=vn(vec2(atan(q.y,q.x)*4.+s,e*3.)),b=smoothstep(.2,0.,abs(r-R*.9)-.05*n)*(1.-t);if(e<.5)c=flame(b*(.6+.6*n));else c=vec4(mix(A,vec3(1.),b*b*.7)*b,b*.85);}
 else if(k.x<3.5){if(r>1.)discard;float a=atan(q.y,q.x),f=(1.-smoothstep(.65,1.,t))*smoothstep(0.,.06,t);
  if(e<.5){float b=smoothstep(1.,.3,r+vn(q*4.+s)*.35)*f;c=vec4(vec3(.09,.05,.04)*b*.7+vec3(1.,.4,.08)*b*max(0.,1.-t*2.5)*vn(q*7.+s),b*.7);}
  else if(e<1.5){float b=smoothstep(1.,.75,r+.35*vn(vec2(a*5.+s,1.)))*f;float l=smoothstep(.07,0.,abs(sin(a*3.+s))*r)*.6;c=vec4(mix(vec3(.62,.88,1.),vec3(1.),l+.25)*b*.75,b*.75);}
  else if(e<2.5){float b=smoothstep(.09,0.,abs(fract(a/6.283+r*1.4-uT*1.6)-.5)-.05)*smoothstep(1.,.6,r)*smoothstep(.1,.35,r)*f;c=vec4(mix(A,vec3(1.),.6)*b,b)*.8;}
  else{float z=floor(a*1.43+s),j=vn(vec2(r*6.+z*3.,s))-.5,l=smoothstep(.075*(1.1-r),.01,abs(fract(a*1.43+s)-.5+j*.35)*r)*step(r,.55+.45*h1(vec2(z,s)))*f;float w=smoothstep(.5,0.,r)*f*.35;c=vec4(mix(vec3(.16,.09,.05),vec3(1.,.72,.2),max(0.,1.-t*1.8))*l,l)+vec4(vec3(.25,.16,.1)*w,w);}}
 else{float y=q.y*.5+.5,x=abs(q.x),b=pow(max(0.,1.-x),2.)*pow(1.-y,1.5)*smoothstep(0.,.04,y),g=pow(max(0.,1.-length(vec2(q.x,(y-.09)*3.2))),2.);float a=min(1.,(b*.7+g*.75)*(.88+.12*sin(uT*2.4+s)));c=vec4(mix(A,vec3(1.),g*.35)*a,a*.8);}
 if(c.a<.01&&c.r<.01)discard;gl_FragColor=c;}`,
  });
  const o = new THREE.InstancedMesh(g, m, MOST), id = new THREE.Matrix4(); for (let i = 0; i < MOST; i++) o.setMatrixAt(i, id); o.count = 0; o.frustumCulled = false; o.renderOrder = 3; scene.add(o); return o;
})();
interface Glow { k: number; e: number; x: number; y: number; z: number; s: number; t: number; l: number; w: number }
const live: Glow[] = [], still: Glow[] = [];
function glow(k: number, r: Rune, x: number, y: number, z: number, s: number, l: number): void { if (live.length < MOST - 24) live.push({ k, e: num(r), x, y, z, s, t: 0, l, w: Math.random() * 6 }); }
/** For this frame only: whoever has it says so again in the next. */
const show = (k: number, e: number, x: number, y: number, z: number, s: number, w: number, t = .3) => { if (still.length < MOST) still.push({ k, e, x, y, z, s, t, l: 1, w }); };
/** The light over a rune lying in the grass. */
export const runeLight = (r: Rune, x: number, y: number, z: number): void => show(4, num(r), x, y, z, .55, x + z);

/* ---------- solid bits: ice and rock ---------- */
const BITS = 90, stoneM = new THREE.MeshToonMaterial({ color: 0xffffff }), stone = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), stoneM, BITS);
stoneM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.45;'); }; // a light of their own, or ice is grey at night stone.instanceMatrix.setUsage(THREE.DynamicDrawUsage); stone.setColorAt(0, new THREE.Color()); stone.count = 0; stone.frustumCulled = false; scene.add(stone);
interface Bit { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; c: THREE.Color; t: number; l: number; /** stands where it grew, rather than flying */ up: boolean }
const bits: Bit[] = [], HUE: Record<string, THREE.Color[]> = { ice: ['#c9f3ff', '#8fdcff', '#5fb8f5'].map(c => new THREE.Color(c)), earth: ['#8a5f3c', '#a87a4e', '#6b4a32'].map(c => new THREE.Color(c)) }, hue = (r: Rune) => { const l = HUE[r] || HUE.earth; return l[Math.random() * l.length | 0]; };
const UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), M = new THREE.Matrix4(), S = new THREE.Vector3(), SPIN = new THREE.Quaternion(), AXIS = new THREE.Vector3(.6, .5, .62).normalize();
/** One flying. */
function bit(r: Rune, x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, l: number): void { if (bits.length < BITS) bits.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx, vy, vz), q: new THREE.Quaternion().setFromAxisAngle(AXIS, Math.random() * 6), s: r === 'ice' ? new THREE.Vector3(s * .6, s * 1.9, s * .6) : new THREE.Vector3(s * 1.2, s, s * 1.1), c: hue(r), t: 0, l, up: false }); }
/** A ring of them growing out of the ground, leaning outwards. */
function spikes(r: Rune, x: number, y: number, z: number, n: number, rad: number, tall: number, l: number): void {
  const turn = Math.random() * 6; for (let i = 0; i < n && bits.length < BITS; i++) { const a = turn + i / n * 6.283, k = rnd(.7, 1.1), cx = Math.cos(a), cz = Math.sin(a), wide = r === 'ice' ? tall * .22 : tall * .42; D.set(cx * .45, 1, cz * .45).normalize(); bits.push({ p: new THREE.Vector3(x + cx * rad, y, z + cz * rad), v: new THREE.Vector3(), q: new THREE.Quaternion().setFromUnitVectors(UP, D), s: new THREE.Vector3(wide * k, tall * k, wide * k), c: hue(r), t: -i * .012, l: l * rnd(.85, 1), up: true }); }
}

/* ---------- what bursts out of whoever is hit ---------- */
/** x, y, z: their middle. ux, uz: which way the blow went. */
export function runeHit(r: Rune, x: number, y: number, z: number, ux: number, uz: number, big: boolean, size = 1): void {
  const g = groundY(x, z), k = (big ? 1.35 : 1) * size, busy = parts.length > 170; glow(0, r, x, y, z, 1.05 * k, .26);
  if (r === 'fire') { for (let i = 0; i < 3; i++) glow(1, r, x + rnd(-.3, .3) * size, g + .1, z + rnd(-.3, .3) * size, rnd(.4, .6) * k, rnd(.3, .45)); glow(3, r, x, g + .07, z, .9 * k, 1.1); if (!busy) for (let i = 0; i < 12; i++) addPart(x, y, z, ux * 3 + rnd(-2.5, 2.5), rnd(1.5, 4.5), uz * 3 + rnd(-2.5, 2.5), rnd(.35, .7), pick(r), rnd(.7, 1.4), true); }
  else if (r === 'ice') { spikes(r, x, g, z, big ? 8 : 5, .5 * size, (big ? .6 : .38) * size, .6); glow(3, r, x, g + .07, z, 1 * k, 1.2); for (let i = 0; i < 6; i++) bit(r, x, y, z, ux * 3 + rnd(-3, 3), rnd(1.5, 4), uz * 3 + rnd(-3, 3), rnd(.05, .09), rnd(.4, .6)); }
  else if (r === 'wind') { glow(2, r, x, g + .1, z, 1.9 * k, .4); glow(3, r, x, g + .09, z, 1.3 * k, .5); if (!busy) for (let i = 0; i < 14; i++) { const s = rnd(-.5, .5), v = rnd(6, 13); addPart(x - uz * s, y + rnd(-.7, .5), z + ux * s, ux * v, rnd(-.2, .8), uz * v, rnd(.2, .4), pick(r), rnd(.8, 1.5), true); } }
  else { spikes(r, x, g - .05, z, big ? 8 : 5, .62 * size, (big ? .5 : .34) * size, .7); glow(3, r, x, g + .07, z, 1.35 * k, 1.5); for (let i = 0; i < 7; i++) bit(r, x, g + .3, z, ux * 2 + rnd(-2.5, 2.5), rnd(3, 6), uz * 2 + rnd(-2.5, 2.5), rnd(.06, .13), rnd(.5, .8)); if (!busy) for (let i = 0; i < 6; i++) addPart(x, g + .1, z, rnd(-3, 3), rnd(.4, 1.6), rnd(-3, 3), rnd(.4, .7), 0xc9a878, rnd(1.4, 2.4), true); }
}
/** The jump attack coming down: the ground itself answers. */
export function runeSlam(r: Rune, x: number, y: number, z: number, reach: number): void {
  glow(2, r, x, y + .1, z, reach * 1.15, .5); glow(3, r, x, y + .08, z, reach * .85, 1.6);
  if (r === 'fire') for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; glow(1, r, x + Math.cos(a) * reach * .6, y + .05, z + Math.sin(a) * reach * .6, rnd(.45, .75), rnd(.4, .65)); }
  else if (r === 'wind') for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; addPart(x + Math.cos(a) * .5, y + .3, z + Math.sin(a) * .5, Math.cos(a) * 9 - Math.sin(a) * 4, rnd(.2, 1.6), Math.sin(a) * 9 + Math.cos(a) * 4, .4, pick(r), 1.6, true); }
  else { spikes(r, x, y - .05, z, 9, reach * .42, r === 'ice' ? .6 : .45, .8); spikes(r, x, y - .05, z, 12, reach * .78, r === 'ice' ? .85 : .6, .85); }
}

/* ---------- what stays on an enemy ---------- */
/** Burning, this frame. size: how big it is; w: a number of its own, so two don't flicker together. */
export function burning(x: number, y: number, z: number, size: number, w: number): void {
  for (let i = 0; i < 3; i++) { const a = w * 2 + i * 2.1; show(1, 0, x + Math.cos(a) * .3 * size, y + .1 + i * .3 * size, z + Math.sin(a) * .3 * size, (.5 - i * .07) * size, w + i * 1.7); } if (Math.random() < .25 && parts.length < 200) addPart(x + rnd(-.3, .3), y + rnd(.4, 1.4) * size, z + rnd(-.3, .3), 0, rnd(1, 2), 0, .5, pick('fire'), rnd(.5, .9), true);
}
/** Chilled, this frame. */
export function chilled(x: number, y: number, z: number, size: number, w: number): void { show(3, 1, x, y + .07, z, .75 * size, w, .4); if (Math.random() < .12 && parts.length < 200) addPart(x + rnd(-.4, .4), y + rnd(.8, 1.7) * size, z + rnd(-.4, .4), 0, -.7, 0, .7, pick('ice'), rnd(.4, .7), true); }
const FROST = new THREE.MeshToonMaterial({ color: '#a9e6ff', emissive: '#1d5f96', emissiveIntensity: .55 });
/** Frozen solid for this long: blue all over, in a ring of ice. */
export function freeze(c: any, x: number, y: number, z: number, size: number, l: number): void {
  c.g.traverse((o: any) => { if (!o.isMesh || o.userData.isOl || o.userData.ice0) return; if (o.userData.m0) { o.userData.ice0 = o.userData.m0; o.userData.m0 = FROST; } /* lit up white from the blow: that wears off first */ else { o.userData.ice0 = o.material; o.material = FROST; } });
  spikes('ice', x, y - .05, z, 7, .48 * size, .8 * size, l); glow(3, 'ice', x, y + .07, z, 1.3 * size, l);
}
export function thaw(c: any): void { c.g.traverse((o: any) => { const m = o.userData.ice0; if (!m) return; o.userData.ice0 = null; if (o.userData.m0) o.userData.m0 = m; else o.material = m; }); }
/** The ice breaking off again. */
export function shatter(x: number, y: number, z: number, size: number): void { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; bit('ice', x + Math.cos(a) * .3, y + rnd(.2, 1.3) * size, z + Math.sin(a) * .3, Math.cos(a) * rnd(2, 4), rnd(1, 4), Math.sin(a) * rnd(2, 4), rnd(.06, .12), rnd(.4, .7)); } }

/** Everything above moves on. Once a frame. */
export function runeTick(dt: number): void {
  uT.value = (uT.value + dt) % 600;
  for (const a of arcs) if (a.g.visible) { a.t += dt; const k = a.t / a.l; if (k >= 1) { a.g.visible = false; continue; } a.m.uniforms.uK.value = k; a.g.scale.setScalar(a.big * (1 + k * .16)); }
  for (let i = live.length - 1; i >= 0; i--) if ((live[i].t += dt) >= live[i].l) live.splice(i, 1);
  let n = 0; for (const l of [live, still]) for (const q of l) { if (n >= MOST) break; aP.setXYZW(n, q.x, q.y, q.z, q.s); aQ.setXYZW(n++, q.k, q.e, q.t / q.l, q.w); } still.length = 0; glows.count = n; if (n) for (const a of [aP, aQ]) { a.updateRange.count = n * 4; a.needsUpdate = true; }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t >= b.l) { bits[i] = bits[bits.length - 1]; bits.pop(); } }
  bits.forEach((b, i) => {
    const u = Math.max(0, b.t) / b.l; let k: number; if (b.up) { const g = Math.min(1, Math.max(0, b.t) / .09); k = g * (2 - g) * (u > .75 ? (1 - u) * 4 : 1); D.copy(b.p); } else { b.v.y -= 13 * dt; b.p.addScaledVector(b.v, dt); b.q.multiply(SPIN.setFromAxisAngle(AXIS, dt * 9)); k = Math.min(1, (1 - u) * 2.5); D.copy(b.p); }
    stone.setMatrixAt(i, M.compose(D, b.q, S.copy(b.s).multiplyScalar(Math.max(.001, k)))); stone.setColorAt(i, b.c);
  });
  stone.count = bits.length; if (bits.length) { stone.instanceMatrix.needsUpdate = true; stone.instanceColor!.needsUpdate = true; }
}
/** How much of it is going on (for the tests). */
export const runesLit = () => ({ arcs: arcs.filter(a => a.g.visible).length, glows: glows.count, bits: bits.length });
// never seen: they're there so the loading screen gets the graphics chip ready for frozen enemies and lit blades (render/warm.ts)
for (const on of [true, false]) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.1), FROST); m.receiveShadow = on; m.visible = false; scene.add(m); }
{ const m = strip('fire', 1); m.visible = false; scene.add(m); }
