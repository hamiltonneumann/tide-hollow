// The catalogue of things that can be placed in an area: everything already built for the islands (trees, houses, the
// town hall, the bridge, furniture...) and a set of new scenery made for building levels.
import * as THREE from 'three';
import { mulberry, hash } from '../core/util';
import { tm, mesh, SPH, addOutline, olMat } from '../render/materials';
import { feltMat, feltify } from '../render/felt';
import { FURN, FB, FC, fPut, furnTexture } from '../render/furniture';
import { TREE_M, dockMesh } from '../world/grid';
import { OBJS, OBJ_COL } from '../world/objects';
import { houseMesh } from '../world/houses';
import { townhallMesh } from '../world/townhall';
import { signTex } from '../world/signs';
import { blobGeometry } from '../flora/geometry';
import type { AreaObj } from './doc';

export type Cat = 'nature' | 'rocks' | 'build' | 'town' | 'props' | 'home' | 'light';
export const CATS: { k: Cat; n: string }[] = [{ k: 'nature', n: 'Trees & plants' }, { k: 'rocks', n: 'Rocks' }, { k: 'build', n: 'Walls & paths' }, { k: 'town', n: 'Buildings' }, { k: 'props', n: 'Scenery' }, { k: 'light', n: 'Lights' }, { k: 'home', n: 'Furniture' }];
/** A surface you can stand on: half length, half width, and the height of its two ends. */
export interface PropDeck { hu: number; hv: number; y0: number; y1: number }
export interface Prop {
  n: string; cat: Cat;
  /** Its colour when none is picked. No colour here means it can't be recoloured. */
  c?: string;
  /** What you bump into: circles as [x, z, radius]. */
  cols?: number[][];
  deck?: PropDeck;
  /** 'tree' and 'bush' grow with the island's plants, 'obj' is a bridge, fountain or lamp; everything else is a plain mesh. */
  how?: 'tree' | 'bush' | 'obj';
  make?: (c: string, r: () => number, o: AreaObj) => THREE.Group;
  /** Moves every frame. */
  tick?: (g: THREE.Object3D, t: number) => void;
  /** Has writing on it. */
  text?: boolean;
  /** Places to sit: x, z, height, facing, lying down. */
  seats?: { x: number; z: number; y: number; yaw: number; lie: boolean }[];
  /** Its mesh depends on more than its colour, so each one is built on its own. */
  solo?: boolean;
}

/* ---------- helpers ---------- */
const G = () => new THREE.Group();
const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
const lump = (q: THREE.Group, r: number, seed: number, c: string, x: number, y: number, z: number, squash = .8, detail = 1) => fPut(q, blobGeometry(r, detail, seed, .34, squash).toNonIndexed(), c, x, y, z);
const sphere = (q: THREE.Group, c: any, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, o: any = {}) => { const m = fPut(q, SPH, c, x, y, z, o); m.scale.set(sx, sy, sz); return m; };
const cone = (r: number, h: number, n = 10) => new THREE.ConeGeometry(r, h, n);
const glow = (c: string, a = .85) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, depthWrite: false });
/** A wall's worth of bumpers along x. */
const row = (half: number, r = .32, z = 0) => { const out: number[][] = []; for (let x = -half + r; x <= half - r + .01; x += r * 1.3) out.push([x, z, r]); return out; };
/** A fire: three flames that flicker (tick finds them by name). */
function flames(q: THREE.Group, y: number, s: number) { ['#ff7a2f', '#ffc93c', '#fff3b0'].forEach((c, i) => { const m = new THREE.Mesh(cone(.22 - i * .06, .7 - i * .16, 8), glow(c, .9)); m.position.y = y + (.32 - i * .07) * s; m.scale.setScalar(s); m.name = 'flame'; m.userData.s = s; m.userData.noFelt = true; q.add(m); }); }
const flicker = (g: THREE.Object3D, t: number) => { let i = 0; g.traverse(o => { if (o.name === 'flame') { const k = o.userData.s, w = t * (7 + i) + g.position.x * 3 + i * 2; o.scale.set(k * (1 + Math.sin(w) * .1), k * (1 + Math.sin(w * 1.4) * .16), k * (1 + Math.cos(w) * .1)); i++; } }); };

/* ---------- the catalogue ---------- */
export const PROPS: Record<string, Prop> = {
  oak: { n: 'Oak tree', cat: 'nature', how: 'tree' }, beech: { n: 'Beech tree', cat: 'nature', how: 'tree' }, birch: { n: 'Birch tree', cat: 'nature', how: 'tree' }, pine: { n: 'Pine tree', cat: 'nature', how: 'tree' }, palm: { n: 'Palm tree', cat: 'nature', how: 'tree' },
  bush: { n: 'Bush', cat: 'nature', how: 'bush' },
  flowers: { n: 'Flowers', cat: 'nature', c: '#ff7ac6', make: (c, r) => { const q = G(); for (let i = 0; i < 7; i++) { const x = (r() - .5) * 1.1, z = (r() - .5) * 1.1, h = .25 + r() * .2; fPut(q, FC(.015, .02, h, 5), '#4fae4a', x, h / 2, z, { cast: false }); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; sphere(q, i % 3 ? c : '#fffaf0', x + Math.cos(a) * .07, h, z + Math.sin(a) * .07, .05, .03, .05, { cast: false }); } sphere(q, '#ffd93d', x, h + .02, z, .04, .04, .04, { cast: false }); } return q; } },
  mushroom: { n: 'Mushrooms', cat: 'nature', c: '#e8505b', make: c => { const q = G(); for (const [x, z, s] of [[0, 0, 1], [.42, .16, .6], [-.25, .36, .45]]) { fPut(q, FC(.09 * s, .13 * s, .5 * s), '#fff3df', x, .25 * s, z); sphere(q, c, x, .5 * s, z, .34 * s, .24 * s); for (let k = 0; k < 4; k++) sphere(q, '#fffaf0', x + Math.cos(k * 1.7) * .2 * s, .67 * s, z + Math.sin(k * 1.7) * .2 * s, .05 * s, .03 * s, .05 * s, { cast: false }); } return q; } },
  bigshroom: { n: 'Giant mushroom', cat: 'nature', c: '#9b6bd6', cols: [[0, 0, .45]], make: c => { const q = G(); fPut(q, FC(.3, .48, 2.6), '#fff3df', 0, 1.3, 0); sphere(q, c, 0, 2.6, 0, 1.7, 1, 1.7); sphere(q, '#ffe9d0', 0, 2.42, 0, 1.45, .35, 1.45, { cast: false }); for (let k = 0; k < 8; k++) { const a = k * 2.4, d = .5 + (k % 3) * .35; sphere(q, '#fffaf0', Math.cos(a) * d, 2.6 + Math.sqrt(Math.max(0, 1 - d * d / 2.9)) * .98, Math.sin(a) * d, .18, .08, .18, { cast: false }); } return q; } },
  reeds: { n: 'Reeds', cat: 'nature', make: (_c, r) => { const q = G(); for (let i = 0; i < 9; i++) { const x = (r() - .5) * .9, z = (r() - .5) * .9, h = .9 + r() * .7; fPut(q, FC(.015, .03, h, 5), '#6fae4c', x, h / 2, z, { rz: (r() - .5) * .16, cast: false }); if (i % 2) fPut(q, FC(.05, .05, .26, 7), '#8a5a3c', x, h, z); } return q; } },
  lily: { n: 'Lily pads', cat: 'nature', c: '#ff9ec7', make: c => { const q = G(); for (const [x, z, s] of [[0, 0, .5], [.8, .3, .36], [-.4, .7, .4]]) fPut(q, new THREE.CylinderGeometry(s, s, .04, 18, 1, false, .3, 5.7), '#5dbb55', x, .03, z); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; sphere(q, c, Math.cos(a) * .1, .13, Math.sin(a) * .1, .09, .05, .05).rotation.y = -a; } sphere(q, '#ffd93d', 0, .16, 0, .06); return q; } },
  stump: { n: 'Tree stump', cat: 'nature', cols: [[0, 0, .45]], make: () => { const q = G(); fPut(q, FC(.42, .55, .5, 12), '#9a6a45', 0, .25, 0); fPut(q, FC(.36, .36, .03, 12), '#e8c79a', 0, .51, 0); fPut(q, FC(.2, .2, .035, 12), '#cfa371', 0, .515, 0, { cast: false }); return q; } },
  log: { n: 'Fallen log', cat: 'nature', cols: row(1.3, .36), make: () => { const q = G(); fPut(q, FC(.34, .38, 2.6, 12), '#9a6a45', 0, .34, 0, { rz: Math.PI / 2 }); for (const e of [-1, 1]) fPut(q, FC(.3, .3, .04, 12), '#e8c79a', e * 1.3, .34, 0, { rz: Math.PI / 2 }); lump(q, .22, 5, '#6fbf5a', .3, .66, .05, .4); lump(q, .16, 8, '#6fbf5a', -.6, .64, -.08, .4); return q; } },
  pumpkin: { n: 'Pumpkins', cat: 'nature', c: '#ff9f43', cols: [[0, 0, .4]], make: c => { const q = G(); for (const [x, z, s] of [[0, 0, .42], [.6, .25, .26]]) { for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; sphere(q, c, x + Math.cos(a) * s * .45, s * .72, z + Math.sin(a) * s * .45, s * .62, s * .75, s * .62); } fPut(q, FC(.04, .06, .18, 6), '#5d8a3c', x, s * 1.5, z); } return q; } },

  pebbles: { n: 'Pebbles', cat: 'rocks', c: '#a59b95', make: (c, r) => { const q = G(); for (let i = 0; i < 6; i++) lump(q, .1 + r() * .13, i * 7 + 1, i % 2 ? c : shade(c, .88), (r() - .5) * 1.3, .05, (r() - .5) * 1.3, .7); return q; } },
  rock: { n: 'Rock', cat: 'rocks', c: '#a59b95', cols: [[0, 0, .6]], make: (c, r) => { const q = G(), s = Math.floor(r() * 90); lump(q, .68, s, c, 0, .32, 0); lump(q, .34, s + 3, shade(c, .9), .58, .14, .3); return q; }, solo: true },
  boulder: { n: 'Boulder', cat: 'rocks', c: '#94877f', cols: [[0, 0, 1.45]], make: (c, r) => { const q = G(), s = Math.floor(r() * 90); lump(q, 1.6, s, c, 0, .85, 0, .85, 2); lump(q, .55, s + 9, shade(c, .9), 1.35, .25, .7); return q; }, solo: true },
  cliff: { n: 'Cliff rock', cat: 'rocks', c: '#94877f', cols: [[-1.1, 0, 1.2], [1.1, 0, 1.2]], make: (c, r) => { const q = G(), s = Math.floor(r() * 90); lump(q, 1.7, s, c, -.9, 1.5, 0, 1.4, 2); lump(q, 1.5, s + 4, shade(c, .93), 1.1, 1.05, .1, 1.2, 2); lump(q, .9, s + 7, shade(c, 1.07), .2, 2.7, -.1, .9); return q; }, solo: true },
  spire: { n: 'Rock spire', cat: 'rocks', c: '#94877f', cols: [[0, 0, .9]], make: (c, r) => { const q = G(), s = Math.floor(r() * 90); lump(q, 1.05, s, c, 0, .9, 0, 1.3, 2); lump(q, .8, s + 2, shade(c, 1.05), .1, 2.2, .05, 1.4, 2); lump(q, .5, s + 5, c, -.02, 3.5, 0, 1.7); return q; }, solo: true },
  arch: { n: 'Rock arch', cat: 'rocks', c: '#94877f', cols: [[-1.9, 0, .85], [1.9, 0, .85]], make: c => { const q = G(); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; lump(q, .85 - Math.sin(a) * .18, i * 5 + 2, i % 2 ? c : shade(c, .93), Math.cos(a) * 1.95, .5 + Math.sin(a) * 2.7, 0, 1.05); } return q; } },
  crystal: { n: 'Crystals', cat: 'rocks', c: '#8f6bff', cols: [[0, 0, .6]], make: c => { const q = G(); for (const [x, z, h, a, b] of [[0, 0, 1.7, 0, .06], [.38, .1, 1.05, -.4, .1], [-.36, .16, 1.2, .35, .2], [.05, -.36, .8, .1, -.4]]) { const m = fPut(q, new THREE.CylinderGeometry(.03, .22, h, 6), c, x, h / 2, z, { rz: a, rx: b }); m.material = tm(shade(c, .9 + h * .12)); } lump(q, .45, 4, '#7d747a', 0, .02, 0, .4); return q; } },
  bones: { n: 'Old bones', cat: 'rocks', make: () => { const q = G(); for (let i = 0; i < 5; i++) fPut(q, new THREE.TorusGeometry(.5 - Math.abs(i - 2) * .06, .05, 6, 12, Math.PI), '#fbf3e2', 0, 0, i * .36 - .7); fPut(q, FC(.06, .06, 1.9, 7), '#fbf3e2', 0, .06, 0, { rx: Math.PI / 2 }); sphere(q, '#fbf3e2', 0, .24, 1.25, .27, .24, .3); for (const e of [-1, 1]) sphere(q, '#3a2342', e * .11, .27, 1.5, .06, .07, .05, { cast: false }); return q; } },

  wall: { n: 'Stone wall', cat: 'build', c: '#b9b3ab', cols: row(1), make: c => { const q = G(); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const o = y % 2 ? .17 : 0, w = x === 2 && y % 2 ? .5 : .64; fPut(q, FB(w, .38, .52), (x + y) % 2 ? c : shade(c, .92), -.68 + x * .66 + o * (x === 2 ? .4 : 1), .2 + y * .39, 0); } return q; } },
  tower: { n: 'Wall tower', cat: 'build', c: '#b9b3ab', cols: [[0, 0, 1.05]], make: c => { const q = G(); fPut(q, FC(.95, 1.1, 3.4, 12), c, 0, 1.7, 0); fPut(q, FC(1.2, 1.05, .4, 12), shade(c, .9), 0, 3.5, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; fPut(q, FB(.42, .42, .3), c, Math.cos(a) * 1, 3.9, Math.sin(a) * 1, { ry: -a + Math.PI / 2 }); } fPut(q, FB(.3, .7, .1), '#3a2342', 0, 1.9, 1.02, { cast: false }); return q; } },
  gate: { n: 'Stone gateway', cat: 'build', c: '#b9b3ab', cols: [[-1.65, 0, .5], [1.65, 0, .5]], make: c => { const q = G(); for (const e of [-1, 1]) { fPut(q, FB(.8, 3, .8), c, e * 1.65, 1.5, 0); fPut(q, FB(.98, .22, .98), shade(c, .9), e * 1.65, .11, 0); } fPut(q, FB(4.5, .5, 1), shade(c, .93), 0, 3.2, 0); fPut(q, FB(3.4, .3, .8), c, 0, 3.6, 0); return q; } },
  platform: { n: 'Platform (stand on it)', cat: 'build', c: '#c98d5a', deck: { hu: 1.5, hv: 1.5, y0: 1, y1: 1 }, make: c => { const q = G(); for (let i = 0; i < 5; i++) fPut(q, FB(.58, .14, 3), i % 2 ? c : shade(c, .9), -1.2 + i * .6, .93, 0); for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) fPut(q, FC(.11, .13, 2.4, 8), shade(c, .7), x, -.3, z); return q; } },
  block: { n: 'Stone block (stand on it)', cat: 'build', c: '#b9b3ab', deck: { hu: 1, hv: 1, y0: 1, y1: 1 }, make: c => { const q = G(); fPut(q, FB(2, 2.4, 2), c, 0, -.2, 0); fPut(q, FB(1.7, .05, 1.7), shade(c, 1.08), 0, 1, 0, { cast: false }); return q; } },
  stairs: { n: 'Steps (walk up them)', cat: 'build', c: '#b9b3ab', deck: { hu: 1, hv: .9, y0: 0, y1: 1 }, make: c => { const q = G(); for (let i = 0; i < 5; i++) fPut(q, FB(.4, .2 * (i + 1) + 1, 1.8), i % 2 ? c : shade(c, .93), -.8 + i * .4, .1 * (i + 1) - .5, 0); return q; } },
  pillar: { n: 'Old pillar', cat: 'build', c: '#e8dcc6', cols: [[0, 0, .42]], make: c => { const q = G(); fPut(q, FC(.32, .36, 2.6, 12), c, 0, 1.4, 0); fPut(q, FB(.95, .22, .95), shade(c, .9), 0, .11, 0); fPut(q, FB(.9, .2, .9), shade(c, .93), 0, 2.78, 0); return q; } },
  broken: { n: 'Broken pillar', cat: 'build', c: '#e8dcc6', cols: [[0, 0, .42]], make: c => { const q = G(); fPut(q, FC(.33, .36, 1.1, 12), c, 0, .65, 0); fPut(q, FB(.95, .22, .95), shade(c, .9), 0, .11, 0); lump(q, .33, 3, c, .04, 1.2, 0, .5); fPut(q, FC(.32, .32, 1.1, 12), c, .95, .32, .5, { rz: Math.PI / 2, ry: .5 }); return q; } },
  dock: { n: 'Dock', cat: 'build', deck: { hu: 8, hv: 1.5, y0: .42, y1: .42 }, make: () => { const q = G(), d = dockMesh(false); d.position.x = -8; q.add(d); return q; } },

  house: { n: 'House', cat: 'town', c: '#e8705b', cols: [[0, 0, 2.35]], make: c => houseMesh(c) },
  townhall: { n: 'Town hall', cat: 'town', cols: [...[-.75, .35].flatMap(z => Array.from({ length: 11 }, (_, i) => [-3.1 + i * .62, z, .95])), ...Array.from({ length: 12 }, (_, i) => [-3.3 + i * .6, 1.6, .4])], make: () => townhallMesh(false) },
  tent: { n: 'Tent', cat: 'town', c: '#ff9f43', cols: [[0, -.4, 1.1]], make: c => { const q = G(); for (const e of [-1, 1]) { const m = fPut(q, FB(2, .07, 2.6), e > 0 ? c : shade(c, .92), e * .62, .92, 0); m.rotation.z = -e * .96; } fPut(q, FC(.05, .05, 2.8, 8), '#8b5a3c', 0, 1.75, 0, { rx: Math.PI / 2 }); const b = new THREE.Shape(); b.moveTo(-1.12, 0); b.lineTo(1.12, 0); b.lineTo(0, 1.7); fPut(q, new THREE.ShapeGeometry(b), tm('#fff1d0', true), 0, .02, -1.15); return q; } },
  stall: { n: 'Market stall', cat: 'town', c: '#e8505b', cols: row(1.2, .45), make: c => { const q = G(); fPut(q, FB(2.4, .85, .8), '#c98d5a', 0, .43, 0); fPut(q, FB(2.6, .1, 1), '#a8703f', 0, .9, 0); for (const x of [-1.2, 1.2]) fPut(q, FC(.05, .05, 2.4, 8), '#8b5a3c', x, 1.2, -.35); for (let i = 0; i < 6; i++) fPut(q, FB(.46, .07, 1.5), i % 2 ? '#fffaf0' : c, -1.15 + i * .46, 2.35, .15, { rx: .3 }); for (let i = 0; i < 7; i++) sphere(q, ['#ff5d5d', '#ffc93c', '#7bd36a'][i % 3], -.9 + i * .3, 1.05, .1, .13); return q; } },
  well: { n: 'Well', cat: 'town', c: '#e8705b', cols: [[0, 0, .9]], make: c => { const q = G(); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; fPut(q, FB(.5, .7, .24), k % 2 ? '#b9b3ab' : '#a59f97', Math.cos(a) * .75, .35, Math.sin(a) * .75, { ry: -a + Math.PI / 2 }); } fPut(q, FC(.66, .66, .05, 16), '#3fb3d6', 0, .45, 0, { cast: false }); for (const e of [-1, 1]) fPut(q, FC(.06, .06, 1.8, 8), '#8b5a3c', e * .75, 1.4, 0); fPut(q, FC(.07, .07, 1.5, 8), '#a8703f', 0, 1.75, 0, { rz: Math.PI / 2 }); for (const e of [-1, 1]) fPut(q, FB(2, .08, .85), c, 0, 2.4, e * .34, { rx: e * .7 }); return q; } },
  sign: { n: 'Sign', cat: 'town', text: true, solo: true, cols: [[0, 0, .25]], make: (_c, _r, o) => { const q = G(), wood = tm('#c98d5a'), face = new THREE.MeshToonMaterial({ map: signTex(o.t || 'Hello!') }); fPut(q, FB(.14, 1.1, .14), '#8b5a3c', 0, .55, 0); const b = mesh(FB(1.1, .66, .1), [wood, wood, wood, wood, face, wood]); b.position.set(0, 1.12, .06); b.userData.noFelt = true; q.add(b); return q; } },
  mailbox: { n: 'Mailbox', cat: 'town', c: '#2ec4b6', cols: [[0, 0, .28]], make: c => { const q = G(); fPut(q, FC(.07, .09, 1, 8), '#8b5a3c', 0, .5, 0); fPut(q, FB(.4, .36, .6), c, 0, 1.12, 0); fPut(q, FB(.32, .28, .04), '#fff1d0', 0, 1.12, .31); return q; } },
  statue: { n: 'Hero statue', cat: 'town', c: '#c9c4bb', cols: [[0, 0, .75]], make: c => { const q = G(); fPut(q, FB(1.4, .5, 1.4), shade(c, .85), 0, .25, 0); fPut(q, FB(1.1, .35, 1.1), c, 0, .67, 0); for (const e of [-1, 1]) { fPut(q, FC(.13, .15, .6), c, e * .17, 1.12, 0); fPut(q, FC(.1, .11, .62), c, e * .42, 1.78, e > 0 ? .12 : 0, { rz: e * .35 }); } fPut(q, FC(.24, .34, .75), c, 0, 1.72, 0); sphere(q, c, 0, 2.42, 0, .42, .38, .4); fPut(q, FB(.1, 1.3, .04), shade(c, 1.1), .58, 1.6, .3); fPut(q, FB(.36, .08, .1), shade(c, .8), .58, 1.2, .3); return q; } },

  crate: { n: 'Crate', cat: 'props', c: '#c98d5a', cols: [[0, 0, .5]], make: c => { const q = G(); fPut(q, FB(.8, .8, .8), c, 0, .4, 0); const d = shade(c, .76); for (const y of [.05, .75]) for (const e of [-1, 1]) { fPut(q, FB(.88, .1, .08), d, 0, y, e * .4); fPut(q, FB(.08, .1, .88), d, e * .4, y, 0); } for (const x of [-1, 1]) for (const z of [-1, 1]) fPut(q, FB(.1, .8, .1), d, x * .4, .4, z * .4); return q; } },
  barrel: { n: 'Barrel', cat: 'props', c: '#a8703f', cols: [[0, 0, .42]], make: c => { const q = G(); fPut(q, FC(.36, .32, .45, 14), c, 0, .72, 0); fPut(q, FC(.32, .36, .01, 14), c, 0, .945, 0); fPut(q, FC(.36, .32, .5, 14), c, 0, .25, 0, { rx: Math.PI }); for (const y of [.2, .74]) fPut(q, FC(.375, .375, .07, 14), '#5b5f68', 0, y, 0); return q; } },
  hay: { n: 'Hay bale', cat: 'props', c: '#f2c94c', cols: [[0, 0, .65]], make: c => { const q = G(); fPut(q, FC(.6, .6, 1, 16), c, 0, .6, 0, { rz: Math.PI / 2 }); fPut(q, FC(.38, .38, 1.02, 14), shade(c, .88), 0, .6, 0, { rz: Math.PI / 2 }); for (const x of [-.28, .28]) fPut(q, FC(.615, .615, .05, 16), '#c98d5a', x, .6, 0, { rz: Math.PI / 2 }); return q; } },
  cart: { n: 'Wooden cart', cat: 'props', c: '#c98d5a', cols: [[-.45, 0, .7], [.45, 0, .7]], make: c => { const q = G(); fPut(q, FB(1.8, .1, 1), c, 0, .62, 0); for (const e of [-1, 1]) { fPut(q, FB(1.8, .4, .08), shade(c, .9), 0, .85, e * .48); fPut(q, FC(.45, .45, .1, 16), shade(c, .7), 0, .45, e * .62, { rx: Math.PI / 2 }); fPut(q, FC(.12, .12, .14, 10), '#5b5f68', 0, .45, e * .64, { rx: Math.PI / 2 }); fPut(q, FB(1.1, .07, .07), shade(c, .8), 1.35, .62, e * .35); } fPut(q, FB(.08, .4, 1), shade(c, .9), -.88, .85, 0); return q; } },
  boat: { n: 'Rowing boat', cat: 'props', c: '#4d9bff', cols: [[-.8, 0, .6], [0, 0, .7], [.8, 0, .6]], make: c => { const q = G(); const m = sphere(q, new THREE.MeshToonMaterial({ color: new THREE.Color(c), side: THREE.DoubleSide }), 0, .5, 0, 1); m.geometry = new THREE.SphereGeometry(1, 18, 8, 0, 6.283, Math.PI / 2, Math.PI / 2); m.scale.set(1.6, .55, .75); fPut(q, new THREE.TorusGeometry(1, .05, 6, 28), '#fffaf0', 0, .5, 0, { rx: Math.PI / 2 }).scale.set(1.6, .75, 1); for (const x of [-.5, .45]) fPut(q, FB(.28, .06, 1.2), '#c98d5a', x, .4, 0); return q; } },
  grave: { n: 'Gravestone', cat: 'props', c: '#a59b95', cols: [[0, 0, .4]], make: c => { const q = G(); fPut(q, FB(.75, .75, .2), c, 0, .4, 0); fPut(q, FC(.375, .375, .2, 16), c, 0, .77, 0, { rx: Math.PI / 2 }); fPut(q, FB(1, .14, .4), shade(c, .85), 0, .07, 0); fPut(q, FB(.08, .4, .03), shade(c, .7), 0, .72, .105, { cast: false }); fPut(q, FB(.28, .08, .03), shade(c, .7), 0, .78, .105, { cast: false }); return q; } },
  flag: { n: 'Banner flag', cat: 'props', c: '#e8505b', cols: [[0, 0, .2]], make: c => { const q = G(); fPut(q, FC(.05, .06, 3.2, 8), '#8b5a3c', 0, 1.6, 0); sphere(q, '#ffc93c', 0, 3.25, 0, .1); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.95, 0); s.lineTo(.95, -1.5); s.lineTo(.475, -1.15); s.lineTo(0, -1.5); const m = fPut(q, new THREE.ShapeGeometry(s), tm(c, true), .06, 3, 0); m.name = 'wave'; return q; }, tick: (g, t) => g.traverse(o => { if (o.name === 'wave') o.rotation.y = Math.sin(t * 1.8 + g.position.x) * .22; }) },
  scarecrow: { n: 'Scarecrow', cat: 'props', c: '#5b8def', cols: [[0, 0, .3]], make: c => { const q = G(); fPut(q, FC(.05, .06, 1.9, 8), '#8b5a3c', 0, .95, 0); fPut(q, FC(.05, .05, 1.5, 8), '#8b5a3c', 0, 1.3, 0, { rz: Math.PI / 2 }); fPut(q, FC(.22, .32, .75), c, 0, 1.1, 0); sphere(q, '#f2d9a0', 0, 1.78, 0, .3, .28, .28); fPut(q, FC(.5, .5, .04, 16), '#e0a83c', 0, 1.98, 0); fPut(q, cone(.28, .4, 12), '#e0a83c', 0, 2.18, 0); for (const e of [-1, 1]) { sphere(q, '#3a2342', e * .1, 1.8, .27, .035, .05, .03, { cast: false }); sphere(q, '#f2c94c', e * .75, 1.3, 0, .12, .1, .12); } return q; } },
  waterfall: { n: 'Waterfall', cat: 'props', c: '#7fd6ff', make: c => { const q = G(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.62, 4, 1, 1), glow(i % 2 ? '#e8fbff' : c, i % 2 ? .6 : .85)); (m.material as THREE.Material).side = THREE.DoubleSide; m.position.set(-1 + i * .5, 2, (i % 2) * .06); m.name = 'fall'; m.userData.noFelt = true; q.add(m); } for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(SPH, glow('#ffffff', .7)); m.position.set(-1.1 + i * .44, .06, .25); m.scale.set(.34, .16, .3); m.name = 'foam'; m.userData.noFelt = true; q.add(m); } return q; },
    tick: (g, t) => { let i = 0; g.traverse(o => { if (o.name === 'fall') { (o as any).material.opacity = .62 + Math.sin(t * 5 + i * 1.9) * .2; i++; } else if (o.name === 'foam') { o.position.y = .06 + Math.abs(Math.sin(t * 3.4 + i)) * .1; i++; } }); } },

  campfire: { n: 'Campfire', cat: 'light', cols: [[0, 0, .5]], tick: flicker, make: () => { const q = G(); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; lump(q, .16, k * 3, '#a59b95', Math.cos(a) * .5, .08, Math.sin(a) * .5, .8); } for (let k = 0; k < 3; k++) fPut(q, FC(.07, .08, .85, 8), '#8b5a3c', 0, .16, 0, { rz: Math.PI / 2 - .15, ry: k * 1.05 }); flames(q, .18, 1.15); return q; } },
  torch: { n: 'Torch', cat: 'light', cols: [[0, 0, .18]], tick: flicker, make: () => { const q = G(); fPut(q, FC(.06, .05, 1.5, 8), '#8b5a3c', 0, .75, 0); fPut(q, FC(.13, .08, .22, 10), '#5b5f68', 0, 1.55, 0); flames(q, 1.6, .75); return q; } },
  lantern: { n: 'Stone lantern', cat: 'light', c: '#b9b3ab', cols: [[0, 0, .35]], make: c => { const q = G(); fPut(q, FC(.36, .42, .2, 8), c, 0, .1, 0); fPut(q, FC(.13, .16, .7, 8), c, 0, .5, 0); fPut(q, FC(.36, .26, .16, 8), c, 0, .92, 0); const m = new THREE.Mesh(FB(.36, .34, .36), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); m.position.y = 1.17; m.userData.noFelt = true; q.add(m); for (const x of [-1, 1]) for (const z of [-1, 1]) fPut(q, FB(.07, .36, .07), shade(c, .8), x * .2, 1.17, z * .2); fPut(q, cone(.5, .34, 8), shade(c, .85), 0, 1.52, 0); return q; } },
};
/** Furniture that hangs on a wall or from a ceiling starts at this height outdoors. */
const HANG: Record<string, number> = { window: 1.6, banner: 3, frame: 1.6, noticeBoard: 1.4, fishPainting: 1.4, pendantLamp: 2.6 };

let ready = false;
/** The catalogue with the furniture added. It's filled in on first use, once every module has loaded. */
export function catalogue(): Record<string, Prop> {
  if (ready) return PROPS; ready = true;
  for (const [k, cat] of [['bridge', 'build'], ['fountain', 'town'], ['lamp', 'light']] as [string, Cat][]) PROPS['o_' + k] = { n: OBJS[k].name, cat, c: OBJS[k].c, how: 'obj' };
  for (const [k, f] of Object.entries(FURN) as [string, any][]) {
    PROPS['f_' + k] = { n: f.name, cat: 'home', c: ['armchair', 'banner', 'teacup', 'doormat'].includes(k) ? '#e8705b' : undefined, cols: f.foot,
      make: c => { const q = f.make(c ? { color: c } : {}); const g = G(); q.position.y = HANG[k] || 0; g.add(q); furnTexture(g); return g; },
      seats: f.seats && f.seats.map(([x, z]: number[]) => ({ x, z, y: f.seatY, yaw: f.seatYaw, lie: !!f.lie })) };
  }
  return PROPS;
}
export const propCols = (): string[] => [...OBJ_COL, '#b9b3ab', '#94877f', '#e8705b', '#ff7ac6', '#8f6bff', '#6fbf5a'];

/* ---------- meshes ---------- */
/** Melts a group's plain parts into one mesh and their outlines into another, so a hundred crates cost two hundred draws, not two thousand. */
function slim(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], hull: number[] = [], kill: THREE.Mesh[] = [], v = new THREE.Vector3(), n = new THREE.Vector3(), N = new THREE.Matrix3();
  g.traverse(o => {
    const m = o as THREE.Mesh, mt = m.material as any;
    if (!m.isMesh || m.name || m.userData.noFelt || Array.isArray(mt) || !mt.isMeshToonMaterial || mt.transparent || mt.map || mt.side !== THREE.FrontSide) return;
    const src = m.geometry as THREE.BufferGeometry, q = src.index ? src.toNonIndexed() : src, p = q.attributes.position, nn = q.attributes.normal, u = q.attributes.uv, box = src.type === 'BoxGeometry';
    N.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p as THREE.BufferAttribute, i); if (box) n.copy(v).normalize().applyMatrix3(N).normalize();
      const w = v.clone().applyMatrix4(m.matrixWorld), k = new THREE.Vector3().fromBufferAttribute(nn as THREE.BufferAttribute, i).applyMatrix3(N).normalize();
      pos.push(w.x, w.y, w.z); nor.push(k.x, k.y, k.z); if (!box) n.copy(k); hull.push(n.x, n.y, n.z); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); col.push(mt.color.r, mt.color.g, mt.color.b);
    }
    kill.push(m);
  });
  if (kill.length < 2) { addOutline(g); feltify(g); return g; }
  for (const m of kill) m.parent!.remove(m);
  const f = (a: number[], s: number) => new THREE.Float32BufferAttribute(a, s), body = new THREE.BufferGeometry(), line = new THREE.BufferGeometry();
  body.setAttribute('position', f(pos, 3)); body.setAttribute('normal', f(nor, 3)); body.setAttribute('uv', f(uv, 2)); body.setAttribute('color', f(col, 3));
  line.setAttribute('position', body.attributes.position); line.setAttribute('normal', f(hull, 3));
  addOutline(g); feltify(g);
  const b = mesh(body, feltMat(TREE_M, 1.5)), l = new THREE.Mesh(line, olMat); l.userData.isOl = b.userData.ol = true; b.userData.noFelt = true; b.add(l); g.add(b);
  return g;
}
const templates = new Map<string, THREE.Group>();
/** The mesh for a placed thing. Ones that look the same share their shapes. */
export function propMesh(o: AreaObj): THREE.Group | null {
  const p = catalogue()[o.k]; if (!p || !p.make) return null;
  const c = o.c || p.c || '';
  if (p.solo) return slim(p.make(c, mulberry(hash(o.i)), o));
  const key = o.k + '|' + c; let t = templates.get(key);
  if (!t) { t = p.make(c, mulberry(hash(o.k)), o); t = o.k.startsWith('f_') ? (addOutline(t), t) : slim(t); templates.set(key, t); }
  return t.clone();
}
