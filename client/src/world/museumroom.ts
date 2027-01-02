// Inside the museum (hamilton 2027-01-02): an entrance hall with two rooms either side of it, one long space the camera follows you
// through. Every fish and treasure there is has a stand of its own with its name on it: an empty tank or cushion until somebody gives
// one, and then the thing itself with who it's from. What goes where is core/museum.ts. Nothing here is sent: it follows civic.museum.
import * as THREE from 'three';
import { game } from '../core/state';
import { addOutline, charInk } from '../render/materials';
import { FB, FC, fCanvas, fPut, furnTexture, placeFurn } from '../render/furniture';
import { join, pieceMat } from '../entities/slim';
import { fishMesh } from '../entities/fishing';
import { findMesh } from '../area/findmodels';
import { scene } from '../render/scene';
import { fishName, fishOf } from '../core/fish';
import { findName } from '../core/finds';
import { countIn, EXHIBITS, has, WINGS, type Wing } from '../core/museum';
import { puff } from '../entities/critters';
import { roomShut } from './rooms';
import { MUSR } from './terrain';
import type { Building } from '../core/types';

const H = 3.3, BACK = -MUSR.D / 2, INK = '#3a2342', CREAM = '#fff6e2', WOOD = '#8b5a3c', FOYER = '#f0d9b4', FONT = '"Baloo 2", Fredoka, system-ui, sans-serif';
/** The middle of each room, in the order of WINGS. They're all 8 metres wide, and so is the hall. */
const MID = [-16, -8, 8, 16], WALLS = [-12, -4, 4, 12], /** how far the walls between them come forward */ WALL_TO = 2;
/** Where the stands are in a room: a row along the back wall, then two rows with a way through the middle. */
const ROWS: [number, number][] = [...[-3, -2, -1, 0, 1, 2, 3].map((i): [number, number] => [i * 1.1, -4.4]), ...[-1.7, 1].flatMap(z => [-2.65, -1.55, 1.55, 2.65].map((x): [number, number] => [x, z]))];
/** The most a room can hold. */
export const WING_MOST = ROWS.length;
export const museumName = (k: string): string => fishOf(k) ? fishName(k) : findName(k);
/** The desk in the hall, and the top of a stand. */
export const MUSEUM_DESK = { x: 0, z: -1.9 }, TOP = .72, LABEL = { w: .84, h: .32, px: 256, py: 98, cols: 4 };

interface Stand { k: string; x: number; z: number; i: number; wing: number; /** what's on it */ thing: THREE.Object3D | null; fish: boolean }
interface Hall { g: THREE.Group; cols: { x: number; z: number; r: number }[]; stands: Stand[]; signs: THREE.CanvasTexture[]; labels: THREE.CanvasTexture[]; shown: string[] }
let hall: Hall | null = null;

/** Collects plain pieces and joins them into one, so a room full of stands is a single thing to draw. */
function pieces() {
  const ps: { g: THREE.BufferGeometry; M: THREE.Matrix4; c: THREE.Color }[] = [];
  return { add(g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0) { ps.push({ g, M: new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z), c: new THREE.Color(c) }); }, mesh: () => inked(join(ps)) };
}
function inked(geo: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(geo, pieceMat()), o = new THREE.Mesh(geo, charInk); m.userData.noFelt = m.userData.ol = o.userData.noFelt = o.userData.isOl = true; m.receiveShadow = true; m.add(o); return m; }
/** A fish with all its pieces made into one. */
function oneFish(k: string): THREE.Object3D {
  const g = fishMesh(fishOf(k)!.f), ps: { g: THREE.BufferGeometry; M: THREE.Matrix4; c: THREE.Color }[] = []; g.updateMatrixWorld(true);
  g.traverse((o: any) => { if (o.isMesh && !o.userData.isOl) ps.push({ g: o.geometry, M: o.matrixWorld.clone(), c: o.material.color || new THREE.Color('#fff') }); }); return inked(join(ps));
}
/** The thing itself, turned to the front and made to fit its stand. */
function makeThing(k: string): THREE.Group {
  const q = fishOf(k), o = q ? oneFish(k) : findMesh(k.slice(2)), turn = new THREE.Group(), g = new THREE.Group(); if (q) o.rotation.y = q.f.odd ? Math.PI / 2 : -Math.PI / 2; o.traverse(m => { m.userData.noFelt = true; m.castShadow = false; }); turn.add(o); turn.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(turn), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k1 = q ? Math.min(.78 / s.x, .42 / s.y, .6 / s.z) : Math.min(.62 / Math.max(s.x, s.z), .5 / s.y);
  o.position.sub(q ? c : new THREE.Vector3(c.x, b.min.y, c.z)); turn.scale.setScalar(k1); if (!q) turn.rotation.x = .3; g.add(turn); return g;
}

/* ---------- words on canvases ---------- */
function fit(x: CanvasRenderingContext2D, text: string, size: number, wide: number): void { do x.font = `800 ${size}px ${FONT}`; while (x.measureText(text).width > wide && --size > 12); }
function writeLabel(t: THREE.CanvasTexture, i: number, k: string): void {
  const x = t.image.getContext('2d') as CanvasRenderingContext2D, { px: w, py: h, cols } = LABEL, gift = (game.civic.museum || {})[k]; x.save(); x.translate(i % cols * w, Math.floor(i / cols) * h);
  x.fillStyle = gift ? '#fffaf0' : '#cdbfa6'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = gift ? INK : '#8b7a62'; fit(x, museumName(k), 38, w - 20); x.fillText(museumName(k), w / 2, gift ? 36 : h / 2);
  if (gift) { x.fillStyle = '#b0563f'; fit(x, 'from ' + gift.n, 27, w - 24); x.fillText('from ' + gift.n, w / 2, 74); } x.restore(); t.needsUpdate = true;
}
function writeSign(t: THREE.CanvasTexture, n: string, col: string, items: string[]): void {
  const x = t.image.getContext('2d') as CanvasRenderingContext2D, w = t.image.width, h = t.image.height, have = countIn(game.civic.museum, items), full = have === items.length;
  x.fillStyle = full ? '#ffc93c' : col; x.fillRect(0, 0, w, h); x.strokeStyle = full ? '#fffaf0' : '#ffc93c'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = full ? INK : CREAM; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, n, 58, w - 50); x.fillText(n, w / 2, 52);
  x.font = `700 34px ${FONT}`; x.fillText(full ? 'Complete!' : `${have} of ${items.length}`, w / 2, 100); t.needsUpdate = true;
}

/* ---------- putting it up ---------- */
function build(): Hall {
  const g = new THREE.Group(), { W, D } = MUSR, cols: Hall['cols'] = [], stands: Stand[] = [], signs: THREE.CanvasTexture[] = [], labels: THREE.CanvasTexture[] = []; g.position.set(MUSR.x, MUSR.y, MUSR.z);
  const solid = (x: number, z: number, r: number) => cols.push({ x: MUSR.x + x, z: MUSR.z + z, r }), flat = (m: THREE.Mesh) => { m.userData.noFelt = true; g.add(m); return m; };
  const floor = (x: number, c: string, d: string) => { const t = fCanvas(512, 640, (q: CanvasRenderingContext2D) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 10; j++) { q.fillStyle = (i + j) % 2 ? c : d; q.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); } }, .5), m = fPut(g, FB(8, .3, D), new THREE.MeshToonMaterial({ map: t }), x, -.15, 0, { cast: false }); m.receiveShadow = true; };
  const wall = (w: any, x: number, z: number, ry: number) => { const q = new THREE.Group(); q.position.set(x, 0, z); q.rotation.y = ry; fPut(q, FB(w, H, .24), FOYER, 0, H / 2, 0, { cast: false }); fPut(q, FB(w, .2, .1), WOOD, 0, .1, .16, { cast: false }); g.add(q); return q; };
  const back = (x: number, c: string, trim: string) => { fPut(g, FB(7.9, H, .1), c, x, H / 2, BACK + .05, { cast: false }); fPut(g, FB(7.9, .14, .16), trim, x, H - .1, BACK + .12, { cast: false }); fPut(g, FB(7.9, .24, .14), WOOD, x, .12, BACK + .12, { cast: false }); };
  const sign = (x: number, n: string, c: string, items: string[]) => { const t = fCanvas(640, 130, () => {}, 0); writeSign(t, n, c, items); signs.push(t); const m = flat(new THREE.Mesh(new THREE.PlaneGeometry(3.6, .73), new THREE.MeshBasicMaterial({ map: t }))); m.position.set(x, 2.45, BACK + .2); fPut(g, FB(3.74, .87, .06), WOOD, x, 2.45, BACK + .15, { cast: false }); };
  wall(W + .24, 0, BACK - .12, 0); wall(D, -W / 2 - .12, 0, Math.PI / 2); wall(D, W / 2 + .12, 0, -Math.PI / 2); g.userData.shut = roomShut(g, wall, W, D, H, MUSR.door, FOYER); g.userData.shut.visible = false;
  for (const e of [-1, 1]) fPut(g, FB(W / 2 - MUSR.door, .3, .24), WOOD, e * (W / 4 + MUSR.door / 2), .15, D / 2 + .12, { cast: false });
  // the walls between the rooms, with a post at the end of each
  for (const x of WALLS) { const l = WALL_TO - BACK; fPut(g, FB(.2, 2.9, l), CREAM, x, 1.45, BACK + l / 2, { cast: false }); fPut(g, FB(.28, .24, l), WOOD, x, .12, BACK + l / 2, { cast: false }); fPut(g, FB(.3, .1, l + .1), '#ffc93c', x, 2.93, BACK + l / 2, { cast: false }); fPut(g, FC(.2, .22, 3, 14), CREAM, x, 1.5, WALL_TO); fPut(g, FB(.56, .16, .56), '#ffc93c', x, 3.02, WALL_TO); fPut(g, FB(.56, .14, .56), WOOD, x, .07, WALL_TO); for (let z = BACK + .2; z <= WALL_TO; z += .35) solid(x, z, .2); solid(x, WALL_TO, .28); }
  // the hall: a desk, somewhere to sit, and how far along it all is
  floor(0, '#e6d2ae', '#cfae7d'); back(0, FOYER, '#ffc93c'); sign(0, 'The museum', '#4f78c9', EXHIBITS);
  fPut(g, FB(2.6, .95, .8), '#a8703f', MUSEUM_DESK.x, .475, MUSEUM_DESK.z); fPut(g, FB(2.8, .1, 1), CREAM, MUSEUM_DESK.x, 1, MUSEUM_DESK.z); for (const i of [-1, 0, 1]) fPut(g, FB(.72, .6, .04), '#4f78c9', MUSEUM_DESK.x + i * .82, .5, MUSEUM_DESK.z + .41, { cast: false }); for (const i of [-.9, 0, .9]) solid(MUSEUM_DESK.x + i, MUSEUM_DESK.z, .5);
  const furn = (id: string, x: number, z: number, ry = 0, o: any = {}) => { const p = placeFurn(g, id, x, z, ry, o); if (o.s) { p.obj.scale.setScalar(o.s); for (const c of p.cols) c.r *= o.s; } cols.push(...p.cols); };
  furn('deskBell', -.9, MUSEUM_DESK.z, 0, { y: 1.05 }); furn('paperStack', .6, MUSEUM_DESK.z, 0, { y: 1.05 }); furn('roundRug', 0, 1.6, 0, { r: 1.6, c1: '#4f78c9', c2: '#ff9fb2', c3: '#ffc93c' }); furn('bench', -3.3, 0, -Math.PI / 2); furn('bench', 3.3, 0, Math.PI / 2); furn('plant', -3.3, -4.2, 0, { s: .85 }); furn('plant', 3.3, -4.2, 0, { s: .85 });
  for (const x of [-2.9, 2.9]) furn('pendantLamp', x, -2.6, 0, { y: H, drop: .5 }); /* none over the stands: they'd hang in front of them */ for (const x of [-12, 12]) { const l = new THREE.PointLight(0xffe2b0, .22, 24, 1.2); l.position.set(x, 3, 1.5); g.add(l); }
  // the rooms
  WINGS.forEach((w: Wing, n) => {
    const X = MID[n], [c, rug, trim] = w.c, all = pieces(), glass = pieces(), t = fCanvas(LABEL.px * LABEL.cols, LABEL.py * Math.ceil(w.items.length / LABEL.cols), () => {}, 0), lm = new THREE.MeshBasicMaterial({ map: t }), rows = Math.ceil(w.items.length / LABEL.cols); labels.push(t); let wet = false;
    floor(X, '#e2d3b8', new THREE.Color(c).lerp(new THREE.Color('#d8c6a4'), .5).getStyle()); back(X, c, trim); sign(X, w.n, rug, w.items);
    fPut(g, FB(1.7, .03, 6), rug, X, .02, .2, { cast: false }); fPut(g, FB(1.4, .035, 5.7), new THREE.Color(rug).lerp(new THREE.Color('#ffffff'), .18).getStyle(), X, .02, .2, { cast: false });
    w.items.slice(0, WING_MOST).forEach((k, i) => {
      const [dx, z] = ROWS[i], x = X + dx, fish = k.startsWith('f:'); stands.push({ k, x, z, i, wing: n, thing: null, fish }); for (const e of [-.2, .2]) solid(x + e, z, .36);
      all.add(FB(.98, .1, .74), WOOD, x, .05, z); all.add(FB(.86, .56, .62), CREAM, x, .38, z); all.add(FB(.98, .08, .74), trim, x, TOP - .04, z);
      if (fish) { wet = true; all.add(FB(.82, .06, .56), '#f2dca8', x, TOP + .03, z); for (const [a, b, r, q] of [[-.3, .14, .05, '#b9a88c'], [.28, -.12, .06, '#a7b3bd'], [.33, .15, .035, '#d9b779']] as const) all.add(new THREE.IcosahedronGeometry(r, 0), q, x + a, TOP + .07, z + b); for (const a of [-.22, .2]) all.add(FC(.008, .018, .2 + a * .2, 6), '#4fae6a', x + a, TOP + .15, z - .2); for (const a of [-.42, .42]) for (const b of [-.29, .29]) all.add(FB(.03, .58, .03), '#8d97a8', x + a, TOP + .29, z + b); for (const b of [-.29, .29]) all.add(FB(.87, .03, .03), '#8d97a8', x, TOP + .58, z + b); for (const a of [-.42, .42]) all.add(FB(.03, .03, .61), '#8d97a8', x + a, TOP + .58, z); glass.add(FB(.82, .5, .56), '#ffffff', x, TOP + .26, z); }
      else { all.add(FB(.66, .1, .5), rug, x, TOP + .05, z); all.add(FB(.54, .06, .4), new THREE.Color(rug).lerp(new THREE.Color('#ffffff'), .25).getStyle(), x, TOP + .1, z); }
      const p = new THREE.PlaneGeometry(LABEL.w, LABEL.h), uv = p.attributes.uv, u = i % LABEL.cols, v = rows - 1 - Math.floor(i / LABEL.cols); for (let j = 0; j < uv.count; j++) uv.setXY(j, (u + uv.getX(j)) / LABEL.cols, (v + uv.getY(j)) / rows); const l = flat(new THREE.Mesh(p, lm)); l.position.set(x, .44, z + .36); l.rotation.x = -.16;
    });
    g.add(all.mesh()); if (wet) { const m = flat(glass.mesh()); m.clear(); m.material = new THREE.MeshBasicMaterial({ color: '#7fd0ee', transparent: true, opacity: .13, depthWrite: false }); m.receiveShadow = false; m.renderOrder = 3; }
  });
  furnTexture(g); const v = flat(new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ color: 0x1d1320 }))); v.rotation.x = -Math.PI / 2; v.position.y = -.32; addOutline(g); return { g, cols, stands, signs, labels, shown: [] };
}

/* ---------- what's in it ---------- */
/** Puts out what has been given and takes away what hasn't (another island has a museum of its own). pop: with a little puff. */
export function fillMuseum(pop = false): void {
  const h = hall; if (!h || !h.g.parent) return; const gifts = game.civic.museum || {};
  for (const s of h.stands) {
    const key = has(gifts, s.k) ? gifts[s.k].n + '|' : '', n = EXHIBITS.indexOf(s.k); if (h.shown[n] === key) continue; const first = h.shown[n] === undefined; h.shown[n] = key; writeLabel(h.labels[s.wing], s.i, s.k);
    if (!key) { if (s.thing) { h.g.remove(s.thing); s.thing = null; } } else if (!s.thing) { s.thing = makeThing(s.k); s.thing.position.set(s.x, TOP + (s.fish ? .31 : .13), s.z); h.g.add(s.thing); if (pop && !first) puff(MUSR.x + s.x, MUSR.z + s.z, '#ffc93c', 18); }
  }
  writeSign(h.signs[0], 'The museum', '#4f78c9', EXHIBITS); WINGS.forEach((w, i) => writeSign(h.signs[i + 1], w.n, w.c[1], w.items));
}
/** Through the door (world/rooms.ts). It's built the first time anybody goes in, and put away while you're outside. */
export function openMuseum(h: Building): void {
  hall ||= build(); game.museumG = hall.g; if (!hall.g.parent) scene.add(hall.g); for (const c of hall.cols) if (!game.colliders.includes(c)) game.colliders.push(c); fillMuseum();
  (h as any).left = () => { scene.remove(hall!.g); const mine = new Set<any>(hall!.cols); game.colliders = game.colliders.filter((c: any) => !mine.has(c)); };
}
export const inMuseum = (): boolean => !!game.indoor && game.indoor.h.npc === 'museum';
/** What you're standing in front of: the desk, or the stand of one exhibit. */
export function museumSpot(): 'desk' | string | null {
  const me = game.me; if (!me || !hall || !inMuseum()) return null; const x = me.pos.x - MUSR.x, z = me.pos.z - MUSR.z; if (Math.abs(x - MUSEUM_DESK.x) < 1.7 && z > MUSEUM_DESK.z && z < MUSEUM_DESK.z + 1.8) return 'desk';
  let best: string | null = null, bd = 1.35; for (const s of hall.stands) { const d = Math.hypot(s.x - x, (s.z - z) * (z < s.z ? 1.5 : 1)); if (d < bd) { bd = d; best = s.k; } } return best; // rather the one whose label faces you
}
/** Each frame: the fish hang in their water, swaying a little. */
export function museumTick(): void { if (hall && inMuseum()) for (const s of hall.stands) if (s.thing && s.fish) { const t = game.T + s.i * 1.7; s.thing.position.y = TOP + .31 + Math.sin(t * 1.3) * .025; s.thing.rotation.y = Math.sin(t * .6) * .22; } }
/** For the browser tests: what's on show, as drawn. */
export const museumLook = (): string[] => hall ? hall.stands.filter(s => s.thing).map(s => s.k) : [];
