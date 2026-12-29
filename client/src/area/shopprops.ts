// The shops from outside (hamilton 2026-12-24): a building for each trade that can be told apart from across the square, by its
// roofline, what stands at its door and the big emblem over it. The pack it goes with (o.v) sets what it's built from.
import * as THREE from 'three';
import { SPH, tm, mesh } from '../render/materials';
import { FB, FC, fPut, fCanvas } from '../render/furniture';
import { detailed } from '../render/night';
import { swordMesh } from '../entities/sword';
import type { Kit } from './packprops';
import type { Prop } from './props';
import type { AreaObj } from './doc';
import type { Theme } from './plans';
import { SHOPS, type Trade } from './shops';

const G = () => new THREE.Group();
const WOOD = '#8b5a3c', DARK = '#3a2c34', GOLD = '#ffc93c', CREAM = '#fff6e2', IRON = '#5b5f68', STONE = '#b9b3ab', LEAF = '#5fae4c', PANE = '#ffe08a', COLS = ['#ff5d5d', '#ffc93c', '#7bd36a', '#ff9f43'];
/** What each pack builds with. */
export const STYLES: Record<Theme, { wall: string; beam: string; trim: string; base: string; planks?: boolean }> = {
  cosy: { wall: '#fff1d0', beam: '#a8703f', trim: '#fffaf0', base: STONE }, samurai: { wall: '#fbf3e2', beam: '#4a3230', trim: '#4a3230', base: '#94877f' }, castle: { wall: '#c4beb4', beam: '#6b4a38', trim: '#8d867c', base: '#8d867c' },
  cowboy: { wall: '#d2a06c', beam: WOOD, trim: '#6b4630', base: WOOD, planks: true }, pirate: { wall: '#b98d62', beam: '#6b4a38', trim: '#e0b45c', base: '#7a5640', planks: true }, fishing: { wall: '#bfe0e4', beam: '#fffaf0', trim: '#fffaf0', base: '#8a94a3', planks: true },
};
const ROOFS: Record<Trade, string> = { smith: '#5d6472', cook: '#e8505b', shop: '#4d8fd0', heal: '#5fae6c', merc: '#8a4a8f' };

/** A blade stood on end, h tall, with its middle at 0,0,0. */
export function upright(s: THREE.Group, h: number): THREE.Group {
  const g = new THREE.Group(), turn = new THREE.Group(), box = new THREE.Box3().setFromObject(s), d = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), long = Math.max(d.x, d.y, d.z);
  s.position.sub(c); turn.add(s); if (long === d.z) turn.rotation.x = Math.PI / 2; else if (long === d.x) turn.rotation.z = Math.PI / 2; g.add(turn); g.scale.setScalar(h / long); return g;
}
/** A plain roof behind a tall front: it runs down to the back wall, and the side walls go up to meet it. w by d on walls y high, with its middle at z, and rise higher at the front. */
export function leanTo(q: THREE.Group, wall: string | THREE.Material, roof: string, w: number, d: number, y: number, z: number, rise: number, thick = .14): void {
  const s = new THREE.Shape(), a = Math.atan2(rise, d); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(d / 2, rise + thick / 2); s.lineTo(-d / 2, thick / 2); s.closePath(); // up into the middle of the roof
  const side = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); side.translate(0, 0, -w / 2); side.rotateY(-Math.PI / 2); fPut(q, side, wall, 0, y, z);
  fPut(q, FB(w + .2, thick, d / Math.cos(a) + .3), roof, 0, y + rise / 2 + thick / 2 + .02, z - .1, { rx: -a });
}
/** The words over the door. */
export const words = (t: string, bg = '#fff1d0', fg = '#4a2c2a', w = 512, h = 112): THREE.MeshToonMaterial => new THREE.MeshToonMaterial({ map: fCanvas(w, h, (x: CanvasRenderingContext2D, W: number, H: number) => {
  x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(9, 9, W - 18, H - 18); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = H * .62; const f = () => { x.font = `800 ${fs}px "Baloo 2",Fredoka,Georgia,serif`; }; f(); while (x.measureText(t).width > W - 44 && fs > 12) { fs -= 2; f(); } x.fillText(t, W / 2, H / 2 + 4);
}, .5) });
/** The trade's emblem, about a metre across, facing +z: hammer and anvil, pot and spoon, coin bag, heart and leaves, crossed swords. */
export function emblem(q: THREE.Group, t: Trade, x: number, y: number, z: number, s = 1): void {
  const g = G(); g.position.set(x, y, z); g.scale.setScalar(s); q.add(g); const at = (geo: THREE.BufferGeometry, c: string, a: number, b: number, d: number, o: object = {}) => fPut(g, geo, c, a, b, d, o);
  at(FC(.52, .52, .08, 28), WOOD, 0, 0, 0, { rx: Math.PI / 2 }); at(FC(.44, .44, .1, 28), { smith: '#ffb066', cook: CREAM, shop: '#cfe8ff', heal: '#e4f7dc', merc: '#f3d5d8' }[t], 0, 0, .01, { rx: Math.PI / 2, cast: false });
  if (t === 'smith') { at(FB(.5, .13, .1), '#4a505c', 0, -.08, .1); const h = at(new THREE.ConeGeometry(.065, .2, 8), '#4a505c', -.32, -.07, .1, { rz: Math.PI / 2 }); h.castShadow = false; at(FB(.18, .12, .1), '#4a505c', 0, -.19, .1); at(FB(.34, .08, .1), '#4a505c', 0, -.28, .1); at(FB(.05, .4, .06), WOOD, .1, .17, .12, { rz: -.7 }); at(FB(.22, .13, .1), '#8a94a3', -.03, .3, .12, { rz: -.7 }); }
  else if (t === 'cook') { at(FC(.25, .2, .26, 16), '#4a4e59', 0, -.1, .1); at(FC(.28, .28, .05, 16), '#363a44', 0, .04, .1); for (const e of [-1, 1]) { at(FB(.09, .04, .05), '#363a44', e * .3, -.02, .12); } at(FB(.045, .42, .04), WOOD, .12, .18, .12, { rz: -.45 }); for (const e of [-1, 1]) at(new THREE.TorusGeometry(.05, .018, 5, 8, 4), '#8fb4c8', -.1 + e * .07, .16 + e * .04, .12, { cast: false }); }
  else if (t === 'shop') { const b = at(SPH, '#c98d5a', 0, -.08, .1); b.scale.set(.25, .24, .1); at(FC(.09, .13, .12, 10), '#c98d5a', 0, .16, .12); at(FB(.22, .045, .1), '#e8505b', 0, .12, .14); at(FC(.12, .12, .04, 18), GOLD, 0, -.08, .21, { rx: Math.PI / 2, cast: false }); }
  else if (t === 'heal') { for (const e of [-1, 1]) { const l = at(SPH, '#ff6f86', e * .11, .06, .1); l.scale.set(.15, .15, .07); } const p = at(new THREE.ConeGeometry(.235, .3, 4), '#ff6f86', 0, -.12, .1, { rx: Math.PI }); p.scale.z = .32; for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const l = at(SPH, LEAF, e * (.3 - i * .04 + (i === 1 ? .04 : 0)), -.18 + i * .17, .08, { rz: e * -.5 }); l.scale.set(.05, .1, .03); } }
  else { const s2 = new THREE.Shape(), k = .26; s2.moveTo(-k, k); s2.lineTo(k, k); s2.lineTo(k, 0); s2.quadraticCurveTo(k * .85, -k * .9, 0, -k * 1.35); s2.quadraticCurveTo(-k * .85, -k * .9, -k, 0); at(new THREE.ExtrudeGeometry(s2, { depth: .05, bevelEnabled: false }), '#c8323c', 0, .02, .06); for (const e of [-1, 1]) { at(FB(.05, .78, .04), '#dfe6ef', 0, .03, .14 + e * .02, { rz: e * .75 }); at(FB(.2, .05, .05), GOLD, e * .2, -.18, .15 + e * .02, { rz: e * .75 }); } }
}

export function shopProps({ shade, cone, lump, sphere, lit, flames, flicker, tiled }: Kit): Record<string, Prop> {
  const board = (q: THREE.Group, t: string, w: number, h: number, x: number, y: number, z: number, bg?: string, fg?: string) => { const wood = tm(WOOD), b = mesh(FB(w, h, .1), [wood, wood, wood, wood, words(t, bg, fg, 512, Math.round(512 * h / w)), wood]); b.position.set(x, y, z); b.userData.noFelt = true; q.add(b); };
  /** Puffs that climb out of a chimney and thin out (tick finds them by name). */
  const smoke = (q: THREE.Group, x: number, y: number, z: number, c: string) => { for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .6, depthWrite: false })); m.name = 'smoke'; m.userData = { noFelt: true, i, x, y, z }; m.position.set(x, y + i * .4, z); m.scale.setScalar(.16 + i * .05); q.add(m); } };
  const tick = (g: THREE.Object3D, t: number) => { flicker(g, t); g.traverse(o => { if (o.name === 'smoke') { const d = o.userData, k = (t * .28 + d.i / 4) % 1; o.position.set(d.x + Math.sin(t * .8 + d.i * 2) * .12 * k + k * .35, d.y + k * 1.7, d.z); o.scale.setScalar((.13 + k * .26) * Math.min(1, k * 6) * Math.min(1, (1 - k) * 3)); } }); };
  const chimney = (q: THREE.Group, x: number, z: number, w: number, top: number, c: string) => { fPut(q, FB(w, top, w), c, x, top / 2, z); fPut(q, FB(w + .16, .18, w + .16), shade(c, .82), x, top, z); fPut(q, FB(w * .6, .06, w * .6), DARK, x, top + .1, z, { cast: false }); for (let i = 0; i < 7; i++) fPut(q, FB(w * .42, .14, .04), i % 2 ? shade(c, .88) : shade(c, 1.07), x + (i % 2 ? .2 : -.2) * w, .5 + i * (top - .7) / 7, z + w / 2 + .01, { cast: false }); };
  const window = (q: THREE.Group, x: number, y: number, w: number, h: number, trim: string, glow = PANE) => { fPut(q, FB(w + .16, h + .16, .08), trim, x, y, 1.06); lit(q, FB(w, h, .08), glow, x, y, 1.085); fPut(q, FB(.05, h, .1), trim, x, y, 1.09, { cast: false }); fPut(q, FB(w, .05, .1), trim, x, y, 1.09, { cast: false }); fPut(q, FB(w + .3, .08, .24), trim, x, y - h / 2 - .1, 1.12); };
  const awning = (q: THREE.Group, c: string, w: number, y: number, deep = .95) => { const n = Math.round(w / .36), s = w / n; for (let i = 0; i < n; i++) { const k = i % 2 ? CREAM : c, x = -w / 2 + s * (i + .5); fPut(q, FB(s, .06, deep), k, x, y, 1.05 + deep / 2 - .04, { rx: .42 }); fPut(q, FC(s / 2, s / 2, .05, 12), k, x, y - deep * .21 - .02, 1.02 + deep * .93, { rx: Math.PI / 2, cast: false }); } };
  const crate = (q: THREE.Group, x: number, z: number, s: number, fill?: string[]) => { fPut(q, FB(s, s * .7, s), '#c98d5a', x, s * .35, z); fPut(q, FB(s + .05, .07, s + .05), '#9a6a45', x, s * .7, z); if (fill) for (let i = 0; i < 5; i++) sphere(q, fill[i % fill.length], x + [-.26, .24, 0, -.22, .25][i] * s, s * .8, z + [-.24, -.22, .02, .25, .24][i] * s, s * .2); };
  const barrel = (q: THREE.Group, x: number, z: number, s = 1) => { fPut(q, FC(.27 * s, .22 * s, .66 * s, 12), '#a8703f', x, .33 * s, z); for (const y of [.14, .52]) fPut(q, FC(.27 * s, .27 * s, .05, 12), IRON, x, y * s, z); };

  /** The building itself, 3.3 wide and 2.6 deep with its door in the middle of the front, and its roof. Everything else is hung on it. */
  const shell = (t: Trade, c: string, o: AreaObj): THREE.Group => {
    const q = G(), v: Theme = o.v || 'cosy', S = STYLES[v], W = 3.3, D = 2.6, H = 2.5, Z = -.25, F = Z + D / 2, sign = o.t || SHOPS[t].sign;
    fPut(q, FB(W, H, D), S.planks ? detailed(S.wall, 'planks', 1.6, 2) : S.wall, 0, H / 2, Z); fPut(q, FB(W + .14, .3, D + .14), S.base, 0, .15, Z); fPut(q, FB(1.5, .1, .6), shade(S.base, 1.1), 0, .05, F + .3);
    for (const e of [-1, 1]) for (const z of [Z - D / 2, F]) fPut(q, FB(.18, H, .18), S.beam, e * W / 2, H / 2, z); fPut(q, FB(W + .1, .15, .12), S.beam, 0, H - .1, F + .02);
    if (v === 'castle') for (let i = 0; i < 12; i++) fPut(q, FB(.4, .17, .05), shade(S.wall, i % 2 ? .88 : 1.08), (i % 4 - 1.5) * .92 + (i % 3) * .1, .5 + Math.floor(i / 4) * .68 + (i % 2) * .2, F + .01, { cast: false });
    const E = v === 'cowboy' ? 3.75 : v === 'samurai' ? 3.3 : 3.32; // where the emblem hangs
    if (v === 'samurai') { fPut(q, FB(W + .14, .24, D + .14), S.beam, 0, H + .1, Z); tiled(q, c, 4.4, 3.7, H, 1.25, .34); fPut(q, FB(2.5, .8, .5), S.wall, 0, H + .55, F - .1); fPut(q, FB(2.8, .1, .9), shade(c, .85), 0, H + 1.02, F - .05); }
    else if (v === 'cowboy') { fPut(q, FB(W + .2, 1.95, .16), shade(S.wall, 1.06), 0, H + .92, F + .02); fPut(q, FB(1.5, .5, .16), shade(S.wall, 1.06), 0, H + 2.05, F + .02); fPut(q, FB(1.7, .13, .32), c, 0, H + 2.33, F + .02); for (const e of [-1, 1]) fPut(q, FB(.95, .13, .32), c, e * 1.3, H + 1.93, F + .02); for (let i = 0; i < 4; i++) fPut(q, FB(W + .2, .03, .18), shade(S.wall, .82), 0, H + .3 + i * .45, F + .02, { cast: false }); leanTo(q, detailed(S.wall, 'planks', .6, .8), S.trim, W, D, H, Z, .36); }
    else { // a gable over the door
      const up = 1.65, half = W / 2 + .32, a = Math.atan2(up, half), L = Math.hypot(up, half) + .1, tri = new THREE.Shape(), on = (x: number) => up * (1 - x / half) - .08; /* the middle of the roof's boards, so the wall under them always reaches */ tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(W / 2, on(W / 2)); tri.lineTo(0, on(0)); tri.lineTo(-W / 2, on(W / 2)); fPut(q, new THREE.ExtrudeGeometry(tri, { depth: D - .02, bevelEnabled: false }), S.wall, 0, H, Z - D / 2 + .01);
      for (const e of [-1, 1]) { const m = fPut(q, FB(L, .16, D + .7), v === 'pirate' ? S.trim : detailed(c, v === 'fishing' ? 'planks' : 'tiles', 2, 2), e * half / 2, H + up / 2 - .08, Z + .05); m.rotation.z = -e * a; const b = fPut(q, FB(L, .2, .1), v === 'pirate' ? shade(S.trim, .85) : S.beam, e * half / 2, H + up / 2 - .1, F + .4); b.rotation.z = -e * a; if (v === 'pirate') for (let i = 0; i < 6; i++) { const m2 = fPut(q, cone(.16, .5, 5), shade(S.trim, i % 2 ? .92 : 1.05), e * (half + .02), H - .16, Z - 1.3 + i * .52); m2.rotation.set(Math.PI, 0, -e * .3); } }
      fPut(q, FB(.2, .2, D + .8), v === 'pirate' ? shade(S.trim, .8) : shade(c, .8), 0, H + up - .02, Z + .05);
    }
    // the door
    const dc = { smith: '#5a4636', cook: '#e08a4a', shop: '#4d8fd0', heal: '#7cc79a', merc: '#8c2f3a' }[t]; fPut(q, FB(1.16, 2.1, .1), S.trim, 0, 1.05, F + .02); const n = q.children.length; fPut(q, FB(.94, 1.98, .1), dc, 0, .99, F + .05); for (const y of [.55, 1.42]) fPut(q, FB(.66, y < 1 ? .6 : .7, .04), shade(dc, .86), 0, y, F + .1, { cast: false }); if (t !== 'smith' && t !== 'merc') lit(q, FB(.5, .5, .04), PANE, 0, 1.48, F + .125); sphere(q, GOLD, .34, 1, F + .14, .05); for (const o of q.children.slice(n)) o.name = 'leaf';
    emblem(q, t, 0, E, F + (v === 'samurai' ? .62 : v === 'cowboy' ? .16 : .48), v === 'cowboy' ? 1.15 : 1.05); board(q, sign, 2.5, .5, 0, 2.42, F + (t === 'cook' || t === 'shop' ? .55 : .17), t === 'smith' ? '#4a4452' : t === 'merc' ? '#6e2430' : undefined, t === 'smith' || t === 'merc' ? '#ffe2a8' : undefined); return q;
  };
  const cols = [[-.95, -.75, .85], [0, -.75, .85], [.95, -.75, .85], [-.9, .2, .85], [0, .2, .85], [.9, .2, .85]];
  const shop = (t: Trade, more: number[][], dress: (q: THREE.Group, c: string, v: Theme, trim: string) => void): Prop => ({ n: SHOPS[t].n, cat: 'shops', c: ROOFS[t], text: true, solo: true, cols: [...cols, ...more], deck: { hu: .75, hv: .3, y0: .1, y1: .1, z: 1.35 }, tick, make: (c, _r, o) => { const q = shell(t, c, o); dress(q, c, o.v || 'cosy', STYLES[o.v || 'cosy'].trim); return q; } });

  return {
    [SHOPS.smith.k]: shop('smith', [[-1.3, 1.45, .42], [1.25, 1.5, .36]], q => {
      chimney(q, 1.15, -.95, .95, 4.7, '#8d867c'); smoke(q, 1.15, 4.8, -.95, '#8f8a94'); lit(q, FB(.62, .1, .62), '#ff8a3c', 1.15, 4.79, -.95); window(q, -1.08, 1.45, .62, .62, '#5a4636', '#ff9a4a'); window(q, 1.08, 1.45, .62, .62, '#5a4636', '#ff9a4a');
      fPut(q, FB(.9, .62, .66), '#8d867c', -1.3, .31, 1.45); fPut(q, FB(.98, .1, .74), '#6e685f', -1.3, .64, 1.45); for (let i = 0; i < 7; i++) lump(q, .1, i * 7, i % 2 ? '#ff7a2f' : DARK, -1.58 + i * .095, .7, 1.45 + (i % 3 - 1) * .15, .7); lit(q, FB(.6, .04, .4), '#ffb03c', -1.3, .69, 1.45); const f = G(); f.name = 'fire'; f.position.set(-1.3, .68, 1.45); flames(f, 0, .55); q.add(f);
      fPut(q, FC(.26, .3, .4, 12), WOOD, 1.25, .2, 1.5); fPut(q, FB(.22, .16, .18), '#535a66', 1.25, .47, 1.5); fPut(q, FB(.56, .16, .26), '#6b7280', 1.27, .62, 1.5); fPut(q, cone(.11, .28, 8), '#6b7280', .87, .63, 1.5, { rz: Math.PI / 2 }); lit(q, FB(.24, .03, .06), '#ff9a3c', 1.28, .715, 1.5); fPut(q, FB(.05, .5, .05), WOOD, 1.62, .25, 1.62, { rz: .3 }); fPut(q, FB(.24, .13, .13), IRON, 1.7, .5, 1.62, { rz: .3 });
      for (const [i, x] of [-.98, -1.2].entries()) { fPut(q, new THREE.TorusGeometry(.11, .032, 6, 14, 4.4), '#8a94a3', x + (i ? -.1 : .12), 2.02 - i * .02, 1.1, { rz: 2.5 }); } }),
    [SHOPS.cook.k]: shop('cook', [[-1.3, 1.45, .36], [1.3, 1.5, .34]], (q, c, _v, trim) => {
      chimney(q, -1.1, -.85, .56, 4.4, '#c98d5a'); smoke(q, -1.1, 4.5, -.85, '#fffaf0'); awning(q, c, 3.5, 2.12); window(q, -1.08, 1.4, .7, .62, trim); window(q, 1.08, 1.4, .7, .62, trim);
      for (const [x, k] of [[-1.24, '#d9a05a'], [-.94, '#e8b46a'], [.94, '#ff9f43'], [1.24, '#d9a05a']] as const) { const l = sphere(q, k, x, 1.1, 1.18, .13, .08, .09); l.castShadow = true; }
      crate(q, -1.35, 1.5, .56, ['#ff5d5d', '#7bd36a', '#ff9f43']); fPut(q, FB(.62, .95, .07), WOOD, 1.32, .52, 1.58, { rx: -.18 }); fPut(q, FB(.5, .8, .08), '#3f4a45', 1.32, .54, 1.59, { rx: -.18, cast: false }); for (let i = 0; i < 4; i++) fPut(q, FB(.34 - (i % 2) * .1, .035, .09), i ? CREAM : GOLD, 1.29, .8 - i * .15, 1.59 - i * .012 + (i * .15 - .26) * .16, { rx: -.18, cast: false }); }),
    [SHOPS.shop.k]: shop('shop', [[-1.3, 1.5, .4], [1.3, 1.45, .4]], (q, c, _v, trim) => {
      awning(q, c, 3.6, 2.12, 1.05); for (const e of [-1, 1]) { window(q, e * 1.08, 1.35, .76, .86, trim); fPut(q, FB(.9, .07, .3), '#c98d5a', e * 1.08, .96, 1.2); }
      for (const [i, x] of [-1.32, -1.06, -.82, .84, 1.08, 1.32].entries()) { if (i % 2) fPut(q, FC(.07, .09, .24, 10), ['#8f6bff', '#2ec4b6', '#ff7ac6'][i % 3], x, 1.12, 1.24); else fPut(q, FB(.17, .19, .15), COLS[i % 4], x, 1.09, 1.24, { ry: .3 }); }
      crate(q, -1.42, 1.52, .5, ['#ff5d5d']); crate(q, -.96, 1.66, .34, ['#ffc93c']); barrel(q, 1.38, 1.48); fPut(q, FC(.2, .26, .34, 12), '#e6d2a6', 1.0, .17, 1.68); fPut(q, FC(.13, .18, .05, 12), '#fff3df', 1.0, .36, 1.68, { cast: false }); fPut(q, FB(.05, .7, .05), WOOD, 1.42, .95, 1.48, { rz: .15 }); fPut(q, FB(.05, .6, .05), WOOD, 1.3, .9, 1.44, { rz: -.2 }); }),
    [SHOPS.heal.k]: shop('heal', [[-1.25, 1.45, .36], [1.25, 1.45, .36]], (q, _c, _v, trim) => {
      window(q, -1.08, 1.42, .66, .66, trim); window(q, 1.08, 1.42, .66, .66, trim); for (const e of [-1, 1]) {
        fPut(q, FB(.84, .34, .5), '#c98d5a', e * 1.25, .17, 1.45); fPut(q, FB(.76, .06, .42), '#6b4630', e * 1.25, .35, 1.45, { cast: false }); for (let i = 0; i < 6; i++) { const x = e * 1.25 - .3 + i * .12, z = 1.45 + (i % 2 ? .1 : -.08); lump(q, .12, i * 3 + 1, i % 2 ? LEAF : '#7cc45e', x, .45, z, 1); if (i % 2) sphere(q, ['#c9a2ff', '#fff3a8', '#ff9ec7'][(i >> 1) % 3], x, .6, z + .04, .055, .055, .055, { cast: false }); }
        for (let i = 0; i < 9; i++) lump(q, .12 + (i % 3) * .03, i * 5 + 2, i % 2 ? LEAF : '#74b85a', e * (1.52 + (i % 3 - 1) * .07), .5 + i * .24, 1.1, .9); for (let i = 0; i < 3; i++) sphere(q, '#ffb3cf', e * (1.5 + (i % 2) * .08), .95 + i * .55, 1.22, .06, .06, .04, { cast: false });
        fPut(q, FC(.035, .035, .3, 6), IRON, e * .74, 1.98, 1.22, { rx: Math.PI / 2 }); lit(q, SPH, '#b8ffce', e * .74, 1.8, 1.32).scale.set(.1, .13, .1); fPut(q, FC(.11, .08, .05, 10), WOOD, e * .74, 1.95, 1.32); }
      for (const [i, x] of [-1.24, -1.06, -.9, .92, 1.08, 1.26].entries()) { fPut(q, FC(.06, .075, .15, 10), ['#ff7ac6', '#6dd6ff', '#8f6bff', '#7be08a'][i % 4], x, 1.12, 1.2); fPut(q, FC(.026, .026, .08, 8), CREAM, x, 1.23, 1.2, { cast: false }); } }),
    [SHOPS.merc.k]: shop('merc', [[-1.3, 1.45, .36], [1.32, 1.5, .34]], (q, c) => {
      for (const e of [-1, 1]) { fPut(q, FC(.03, .03, .8, 8), WOOD, e * 1.12, 2.22, 1.17, { rz: Math.PI / 2 }); fPut(q, FB(.6, 1.15, .05), c, e * 1.12, 1.62, 1.14); fPut(q, cone(.3, .3, 4), c, e * 1.12, .93, 1.14, { rx: Math.PI }).scale.set(1.41, 1, .1); fPut(q, FB(.62, .07, .06), GOLD, e * 1.12, 2.1, 1.145, { cast: false }); for (const r of [-1, 1]) fPut(q, FB(.05, .55, .03), GOLD, e * 1.12, 1.6, 1.18, { rz: r * .7, cast: false }); }
      fPut(q, FB(.95, .08, .1), WOOD, -1.3, .75, 1.38); for (const x of [-1.72, -.88]) fPut(q, FB(.08, .9, .3), WOOD, x, .45, 1.45); fPut(q, FB(.95, .1, .34), WOOD, -1.3, .12, 1.45); for (let i = 0; i < 3; i++) { const s = upright(swordMesh(), .95); s.position.set(-1.58 + i * .28, .62, 1.52); s.rotation.x = -.12; q.add(s); }
      fPut(q, FC(.05, .06, 1.1, 8), WOOD, 1.32, .55, 1.5); fPut(q, FC(.24, .2, .6, 12), '#e0c080', 1.32, .92, 1.5); for (const y of [.75, 1.05]) fPut(q, FC(.245, .245, .05, 12), '#a8703f', 1.32, y, 1.5); sphere(q, '#e0c080', 1.32, 1.38, 1.5, .18); fPut(q, FB(.95, .08, .08), WOOD, 1.32, 1.1, 1.5); fPut(q, FC(.17, .17, .05, 16), '#e8505b', 1.32, .92, 1.72, { rx: Math.PI / 2, cast: false }); fPut(q, FC(.09, .09, .06, 14), CREAM, 1.32, .92, 1.73, { rx: Math.PI / 2, cast: false }); fPut(q, FC(.2, .22, .08, 12), IRON, 1.32, .04, 1.5); }),
  };
}
