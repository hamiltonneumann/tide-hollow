/* The main menu's picture (hamilton 2026-12-27): you and two friends on your own beach, waving, with your town behind you.
   It stands still; the buttons over it are ordinary ones (#signs in index.html). */
import * as THREE from 'three';
import { gW, gH } from '../core/screen';
import { game } from '../core/state';
import { stage } from '../render/stage';
import { scene } from '../render/scene';
import { view } from '../camera/view';
import { buildChar, animChar } from '../entities/character';
import { slimChar, dropChar } from '../entities/slim';
import { friends } from '../ui/passport';
import { G_SAND, groundY, shapeF } from './terrain';
import { gType } from './grid';
import { applyTrees, tKey } from './permits';
import { addHouse } from './houses';
import { addTownhall } from './fence';

/** Where the menu's clock stands, in minutes: a bright morning. */
export const MORNING = 570;
type Spot = { x: number; z: number };
interface Mate { c: any; em: string; wait: number }
interface Crew { crew: Mate[]; key: string; isle: unknown; r: number; out: number; focus: { x: number; y: number; z: number } }
let crew: Crew | null = null;
const V = new THREE.Vector3();

/* The picture is laid out once, on the east beach: the camera at the water's edge looks west, inland. r turns all of it round the
   island to where your town shows best, and out slides it in or out to where the sand is there. */
const CAM = { x: 36, z: 6.2 }, LOOK = { x: 20, z: 2.6 }, STAND = [{ x: 30.5, z: 7.4, yaw: .1 }, { x: 29.8, z: 6, yaw: -.05 }, { x: 29.4, z: 8.8, yaw: .2 }], BEACH = .21, SAND = 32.4; // STAND: you, then a friend on each side of you
const spot = (p: Spot, r: number, out: number): Spot => { const x = p.x * Math.cos(r) - p.z * Math.sin(r), z = p.x * Math.sin(r) + p.z * Math.cos(r), a = r + BEACH; return { x: x + Math.cos(a) * out, z: z + Math.sin(a) * out }; };
const outAt = (r: number): number => SAND * shapeF(r + BEACH) - Math.hypot(STAND[0].x, STAND[0].z);

const buildings = (): any[] => [...Object.values(game.houses), ...Object.values(game.npcHouses), ...(game.townhall ? [game.townhall] : [])];
/** How much of the town the picture shows from there, or null where something stands in the way. */
function rate(r: number): number | null {
  const out = outAt(r), feet = STAND.map(p => spot(p, r, out)), cam = spot(CAM, r, out), look = spot(LOOK, r, out), way = Math.atan2(look.z - cam.z, look.x - cam.x), town = buildings();
  if (!feet.every(q => gType(q.x, q.z) === G_SAND)) return null;
  const clear = [...feet, cam, spot({ x: 33.5, z: 6.5 }, r, out)], near = (o: Spot, d: number) => clear.some(q => Math.hypot(o.x - q.x, o.z - q.z) < d);
  if (town.some(o => near(o, 5)) || game.objList.some((o: any) => near(o.d, 3.5)) || [...game.fenceMap.keys()].some(k => { const [x, z] = k.split(',').map(Number); return near({ x: x + .5, z: z + .5 }, 1.6); })) return null;
  let sum = -Math.abs(r) * .02;
  for (const o of town) {
    const dx = o.x - cam.x, dz = o.z - cam.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx) - way, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (off > .62 || d > 48) continue;
    const front = Math.sin(o.rot || 0) * -dx / d + Math.cos(o.rot || 0) * -dz / d; // 1: its door faces us
    sum += 14 / Math.max(14, d) * (front > .3 ? 1 : .55) * (o === game.townhall ? 1.3 : 1);
  }
  return sum;
}
function findBeach(): number { let best = 0, top = -1e9; for (let i = 0; i < 72; i++) { const r = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI / 36, k = rate(r); if (k !== null && k > top) { top = k; best = r; } } return best; }
/** Trees in front of the camera go. This island is only the menu's picture of yours: the real one keeps them. */
function clearTrees(r: number, out: number): void {
  const m = spot({ x: 30, z: 5.5 }, r, out), near = game.trees.filter((t: any) => Math.hypot(t.x - m.x, t.z - m.z) < 9);
  if (!near.length) return;
  game.treeEd = { rm: [...game.treeEd.rm, ...near.map(tKey)], add: game.treeEd.add.filter((a: any) => !near.some((t: any) => tKey(t) === a[0] + ',' + a[1])) }; for (const t of near) t.planted = false; applyTrees();
}
/** Before your first island there's no town to show, so the picture has one of its own. */
function pictureTown(): void {
  ([[17, 3, '#ff7a6b'], [18, -6, '#4d9bff'], [13, 14, '#ffc93c']] as const).forEach(([x, z, roof], i) => { const h = { id: 'menu' + i, house: { x, z, rot: Math.PI / 2 }, style: { roof, wall: '#fff1d0' } }; game.trees.filter((t: any) => Math.hypot(t.x - x, t.z - z) < 4.5).forEach((t: any) => { game.treeEd.rm.push(tKey(t)); }); addHouse(h); });
  applyTrees(); if (!game.townhall) addTownhall({ x: 8, z: -1, rot: Math.PI / 2 }, false);
}

/* no friends saved yet: two cheerful islanders keep you company */
const COMPANY = [{ race: 'rabbit', eyes: 1, mouth: 1, ears: 0, pattern: 0, pal: 0, topC: '#ffc93c', botC: '#4d9bff', shoeC: '#ffffff' }, { race: 'dog', eyes: 2, mouth: 0, ears: 1, pattern: 0, pal: 1, topC: '#ff5d5d', botC: '#f4e9d8', shoeC: '#4d9bff' }];
/** You, and the two friends you saw last. */
function looks(): any[] { const f = (game.P.friends || []).length ? [...friends()].filter((q: any) => q.app).sort((a: any, b: any) => (b.seen || b.added || 0) - (a.seen || a.added || 0)).slice(0, 2).map((q: any) => q.app) : []; return [game.P.app, ...f, ...COMPANY.slice(f.length)]; }
const EM = ['wave', 'dance', 'clap'], REST = [5, 3, 4];
function dress(p: Crew, l: any[]): void {
  for (const m of p.crew) dropChar(m.c);
  p.crew = l.map((app, i) => { const c = slimChar(buildChar(app, ' ')), q = spot(STAND[i], p.r, p.out); c.g.position.set(q.x, groundY(q.x, q.z), q.z); c.g.rotation.y = Math.PI / 2 - p.r + STAND[i].yaw; c.g.traverse((o: any) => { if (o.isSprite) o.visible = false; }); scene.add(c.g); c.emote = { k: EM[i], t: i * .4 }; return { c, em: EM[i], wait: 4 + i }; });
}

/** Sets the picture up on the title screen's island. */
export function showCrew(): void {
  if (!crew || crew.isle !== game.island) {
    clearCrew(); const own = game.island?.code !== 'DEMO'; if (!own) pictureTown(); const r = own ? findBeach() : 0, out = outAt(r), at = spot(LOOK, r, out); clearTrees(r, out);
    crew = { crew: [], key: '', isle: game.island, r, out, focus: { x: at.x, y: 0, z: at.z } }; view.focus = crew.focus;
  }
  refresh(crew);
}
/** Off to an island, or into the world maker. */
export function clearCrew(): void { if (!crew) return; for (const m of crew.crew) dropChar(m.c); if (view.focus === crew.focus) view.focus = null; crew = null; }
function refresh(p: Crew): void { const l = looks(), k = JSON.stringify(l); if (k !== p.key) { p.key = k; dress(p, l); } }

/** The menu's camera, every frame. False when the picture isn't up. */
export function crewCam(dt: number): boolean {
  if (!crew || crew.isle !== game.island) return false;
  const p = crew, c = stage.cam; if (Math.abs(c.fov - view.baseFov) > .01) { c.fov = view.baseFov; c.updateProjectionMatrix(); }
  const k = Math.max(1, 2.05 * gH() / gW()) * .384 / Math.tan(c.fov * Math.PI / 360) - 1, back = { x: CAM.x + (CAM.x - 30) * k, z: CAM.z + (CAM.z - 7.4) * k }, a = spot(back, p.r, p.out), l = spot(LOOK, p.r, p.out); // squarer screens stand further back, so everyone fits
  c.position.set(a.x, 1.55 + k * .5, a.z); c.lookAt(l.x, 2, l.z);
  c.updateMatrixWorld(); const e = V.copy(p.crew[2].c.g.position).project(c).x + .82; if (e < 0) c.setViewOffset(gW(), gH(), e * gW() / 2, 0, gW(), gH()); // nobody is cut off at the edge
  p.crew.forEach((m, i) => { if ((m.wait -= dt) <= 0) { if (m.c.emote) { m.c.emote = null; m.wait = REST[i]; } else { m.c.emote = { k: m.em, t: 0 }; m.wait = 4; } } animChar(m.c, dt, false, 0); });
  return true;
}
/** How far the morning sun is turned, so it always lights their faces. */
export const sunTurn = (): number => crew && game.mode === 'title' ? crew.r : 0;
