// Other islands, far off on the horizon around your home island (hamilton 2026-12-24). They're flat paintings standing in
// the sea at the edge of the world, one small mesh each, that take on the sky's colour: pale by day, warm at sunset, dark
// at night with a few lights in them. Nobody can reach them.
import { PAINT } from '../core/look';
import * as THREE from 'three';
import { game } from '../core/state';
import { mulberry } from '../core/util';
import { stage } from '../render/stage';
import { AREA } from '../area/state';
import { view } from '../camera/view';
import { moon, stars, TOD, WX } from './sky';

type P = [number, number];
/** Paints flat shapes one over the other into a mesh. y is up, x to the side, in metres. */
class Paint {
  pos: number[] = []; col: number[] = []; lamp: number[] = []; ix: number[] = [];
  shape(pts: P[], c: string, lamp = 0): this {
    const k = new THREE.Color(c), at = this.pos.length / 3, v = pts.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(v)) v.reverse();
    for (const p of v) { this.pos.push(p.x, p.y, 0); this.col.push(k.r, k.g, k.b); this.lamp.push(lamp); }
    for (const f of THREE.ShapeUtils.triangulateShape(v, [])) this.ix.push(at + f[0], at + f[1], at + f[2]); return this;
  }
  /** Land from x0 to x1, its top drawn by h(0 to 1). */
  land(x0: number, x1: number, h: (t: number) => number, c: string, n = 44): this { const top: P[] = []; for (let i = 0; i <= n; i++) top.push([x0 + (x1 - x0) * i / n, Math.max(-1, h(i / n))]); return this.shape([[x0, -3], ...top, [x1, -3]], c); }
  box(x: number, y: number, w: number, h: number, c: string, lamp = 0): this { return this.shape([[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], c, lamp); }
  palm(x: number, y: number, s: number, lean: number): this {
    const tx = x + lean * s, ty = y + 4.6 * s; this.shape([[x - .22 * s, y - .5], [x + .22 * s, y - .5], [tx + .14 * s, ty], [tx - .14 * s, ty]], '#8a6748');
    for (const [a, l] of [[.25, 2.3], [-.35, 2.1], [.95, 1.9], [Math.PI - .25, 2.3], [Math.PI + .35, 2.1], [Math.PI - .95, 1.9]]) { const c = Math.cos(a), n = Math.sin(a), L = l * s; this.shape([[tx, ty + .15 * s], [tx + c * L * .55, ty + n * L * .5 + .5 * s], [tx + c * L, ty + n * L * .6 - .45 * s], [tx + c * L * .5, ty + n * L * .45 + .05 * s]], '#4f9a4c'); }
    return this;
  }
  pine(x: number, y: number, s: number): this { for (const [b, w] of [[0, 1.3], [1.1, 1], [2.1, .7]]) this.shape([[x - w * s, y + b * s], [x + w * s, y + b * s], [x, y + (b + 1.9) * s]], '#3f7f5a'); return this; }
  hut(x: number, y: number, s: number, roof: string): this { return this.box(x, y - .6, 2.4 * s, 1.6 * s + .6, '#f3e0bd').shape([[x - 1.7 * s, y + 1.5 * s], [x + 1.7 * s, y + 1.5 * s], [x, y + 2.9 * s]], roof).box(x, y + .35 * s, .8 * s, .85 * s, '#7a5a44', 1); }
}
const hump = (t: number, at: number, w: number, h: number) => h * Math.exp(-(((t - at) / w) ** 2)), edge = (t: number) => Math.min(1, Math.sin(Math.PI * t) * 3);
const SAND = '#f2d9a0', LAWN = '#7cc46a', HILL = '#5fae66', FAR = '#6fae93', ROCK = '#9a8f98', DARK = '#7d7484';

/** What each one looks like. */
const ISLES: ((p: Paint, r: () => number) => void)[] = [
  // a green hill with palms on the beach and a hut
  p => { const a = (t: number) => (hump(t, .42, .2, 13) + hump(t, .7, .16, 8)) * edge(t); p.land(-24, 24, a, HILL).land(-20, 13, t => a((t * 33 + 4) / 48) * .62 * Math.min(1, Math.sin(Math.PI * t) * 1.8), LAWN).land(-30, 30, t => 1.5 * edge(t), SAND).hut(-13, 1.6, 1.1, '#e8705b').palm(-20, 1.2, 1.2, -.5).palm(-17, 1.3, .95, .4).palm(18, 1.2, 1.25, .6).palm(22, 1, .9, -.3); },
  // a sleeping volcano
  p => { const v = (t: number) => { const d = Math.abs(t - .5); return d < .05 ? 21.5 : 24 * Math.pow(Math.max(0, 1 - d * 2.05), 1.75) - .4; }; p.land(-34, 34, v, DARK).shape([[-3.4, 21.6], [3.4, 21.6], [2.3, 20.3], [1.1, 20.9], [-.2, 19.9], [-1.3, 20.8], [-2.5, 20.2]], '#e08a63', .6)
      .shape([[1.6, 20.8], [2.7, 20.6], [4.6, 15.5], [5.2, 11.5], [6.6, 8.2], [5, 9.4], [3.9, 13], [3.2, 16.4]], '#cf7059', .45).shape([[-1.9, 20.6], [-1, 20.7], [-1.7, 16.5], [-1.2, 13.4], [-2.4, 10.8], [-2.5, 14.6], [-2.9, 17.4]], '#cf7059', .45).land(-34, 34, t => (3.4 + Math.sin(t * 19) * .8 + hump(t, .16, .1, 2) + hump(t, .85, .1, 2.4)) * edge(t), HILL); },
  // sea stacks, with a lighthouse on the tallest
  p => { p.land(-15, -3, t => 9 * Math.pow(Math.sin(Math.PI * t), .35), ROCK, 20).land(-14.5, -3.5, t => 9.6 * Math.pow(Math.sin(Math.PI * t), .35), LAWN, 20).land(-15, -3, t => 8.2 * Math.pow(Math.sin(Math.PI * t), .35), ROCK, 20).land(1, 7, t => 5.4 * Math.pow(Math.sin(Math.PI * t), .4), DARK, 14).land(9, 12, t => 3 * Math.pow(Math.sin(Math.PI * t), .5), ROCK, 10); p.shape([[-10.2, 9], [-7.8, 9], [-8.2, 16], [-9.8, 16]], '#fff4e2').shape([[-10, 11], [-8, 11], [-8.12, 13], [-9.88, 13]], '#e8505b').box(-9, 16, 1.5, 1.3, '#ffe9a8', 1.6).shape([[-10.1, 17.3], [-7.9, 17.3], [-9, 18.6]], '#e8505b'); },
  // a long, low island with a village
  (p, r) => { p.land(-36, 34, t => (3 + hump(t, .3, .14, 4) + hump(t, .72, .2, 5) + Math.sin(t * 24) * .3) * edge(t), LAWN).land(-40, 38, t => 1.3 * edge(t), SAND); ['#5b8def', '#e8705b', '#ffc93c', '#9b6bd6'].forEach((c, i) => p.hut(-12 + i * 5.2 + r(), 2.4 + (i % 2) * .8, 1, c)); for (const [x, l] of [[-30, -.4], [-25, .5], [-18, .3], [14, -.5], [21, .4], [28, .6]]) p.palm(x, 1.4, .9 + r() * .4, l); },
  // snowy mountains, furthest off
  p => { const m = (t: number) => (hump(t, .36, .12, 19) + hump(t, .58, .13, 25) + hump(t, .8, .1, 12)) * edge(t); p.land(-38, 38, m, FAR, 60).land(-38, 38, t => { const y = m(t); return y > 15 ? y : -1; }, '#f4f7fb', 90).land(-38, 38, t => { const y = m(t), l = 15.6 + Math.sin(t * 90) * 1.5; return Math.min(y, l); }, FAR, 90).land(-38, 38, t => (3 + Math.sin(t * 17)) * edge(t), HILL); for (let i = 0; i < 9; i++) p.pine(-27 + i * 6.6, 1.8 + (i * 7 % 3) * .5, .8 + (i * 5 % 4) * .12); },
  // a rock arch with one palm
  p => { const o: P[] = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; o.push([Math.cos(a) * 9, Math.sin(a) * 9.5]); } for (let i = 14; i >= 0; i--) { const a = Math.PI * i / 14; o.push([-1 + Math.cos(a) * 4.3, Math.sin(a) * 5.6 - .5]); } p.shape([[9, -3], ...o.slice(0, 15), [-9, -3], [-5.3, -3], ...o.slice(15), [3.3, -3]], ROCK); p.palm(-2, 9.3, .8, .4); },
];
/** Which one lies where: the angle round the island, how far off, how big, and turned the other way or not. The east stays open: that's where the ship first comes from. */
const PLACES: [number, number, number, number, number][] = [[0, -.62, 142, 1, 1], [4, -1.22, 156, 1.1, 1], [2, -1.75, 138, 1, 1], [3, -2.35, 148, .95, 1], [1, -2.95, 154, 1.15, 1], [5, 2.75, 136, .9, 1], [0, 2.25, 152, .8, -1], [4, 1.62, 157, .9, -1], [3, 1.05, 146, .85, -1], [2, .55, 144, .8, -1]];

const U = { uSky: { value: new THREE.Color() }, uN: { value: 0 }, uHaze: { value: .4 }, uA: { value: 1 }, uT: { value: 0 } };
let group: THREE.Group | null = null;
function build(): THREE.Group {
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 tint;attribute float lamp;varying vec3 vC;varying float vL,vY;void main(){vC=tint;vL=lamp;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vC;varying float vL,vY;uniform vec3 uSky;uniform float uN,uHaze,uA,uT;void main(){vec3 c=vC*mix(vec3(1.),vec3(.2,.25,.46),uN);
 c=mix(c,uSky,clamp(uHaze+.3*exp(-max(0.,vY)*.45),0.,1.));c*=mix(1.,.86,uN);float on=vL>1.2?.55+.45*sin(uT*1.6):1.;c=mix(c,vec3(1.,.82,.45),min(1.,vL)*uN*on);gl_FragColor=vec4(c,uA);}` });
  const g = new THREE.Group(), r = mulberry(11), made = ISLES.map(f => { const p = new Paint(); f(p, r); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); b.setAttribute('tint', new THREE.Float32BufferAttribute(p.col, 3)); b.setAttribute('lamp', new THREE.Float32BufferAttribute(p.lamp, 1)); b.setIndex(p.ix); return b; });
  for (const [k, a, d, s, flip] of PLACES) { const q = new THREE.Mesh(made[k], m); q.position.set(Math.cos(a) * d, -.5, Math.sin(a) * d); q.scale.set(s * flip, s, 1); q.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); q.renderOrder = -10 - d * .01; g.add(q); } // further ones first
  // painted after the sky's sunset, stars and moon, and before everything else you can see through
  stars.renderOrder = moon.renderOrder = -15; stage.scene.add(g); return g;
}
export function horizonTick(): void {
  const show = !PAINT && !!game.island && !AREA.on && !game.indoor && !view.maker; if (group) group.visible = show; if (!show) return; group = group || build(); group.visible = true;
  const w = WX.k; U.uSky.value.copy(stage.scene.background as THREE.Color); U.uN.value = TOD.n || 0; U.uHaze.value = .36 + w.c * .12 + w.r * .22; U.uA.value = Math.max(0, 1 - w.f * 1.15) * (1 - w.r * .3); U.uT.value = game.T % 1000;
}
