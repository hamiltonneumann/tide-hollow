/* The main menu's film (hamilton 2026-12-27): people on your own island, three at a time, facing the camera while it glides past: you and two friends on
   the beach, then others at the town hall, along the sand, by the houses, on the dock and out on the grass. The buttons over it are
   ordinary ones (#signs in index.html). */
import { gW, gH } from '../core/screen';
import { $, clamp, hash, lerp, mulberry } from '../core/util';
import { game } from '../core/state';
import { stage } from '../render/stage';
import { scene } from '../render/scene';
import { view } from '../camera/view';
import { buildChar, animChar } from '../entities/character';
import { slimChar, dropChar } from '../entities/slim';
import { randomApp } from '../entities/appearance';
import { RACES } from '../entities/species';
import { friends } from '../ui/passport';
import { folkOf } from '../town/villagers';
import { DOCK_L, dockW, G_SAND, groundY, isSwim, shapeF } from './terrain';
import { gType } from './grid';
import { bushes } from '../flora/bushes';
import { applyTrees, tKey } from './permits';
import { addHouse } from './houses';
import { addTownhall } from './fence';

/** Where the menu's clock stands, in minutes: a bright morning. */
export const MORNING = 570;
type Spot = { x: number; z: number };
/** Where the camera is, seen from the crew: how far off, how far round from straight ahead, how high, and the height it looks at. */
interface Cam { d: number; turn: number; h: number; look: number }
/** One place the menu visits (mine: your own house, sun: how far the sun is turned there). at: where the crew's middle stands t seconds in, and which way (a, an angle on the map) the camera is from there. */
interface Shot { at(t: number): Spot & { a: number }; from: Cam; to: Cam; walk: boolean; mine?: boolean; sun?: number }
interface Mate { c: any; em: string; wait: number }
interface Crew { crew: Mate[]; key: string; isle: unknown; shots: Shot[]; cast: Look[][]; i: number; t: number; at: number; focus: { x: number; y: number; z: number } }
let crew: Crew | null = null;

/** How long the camera stays in one place, and how long the picture takes to fade out or in between two, in seconds. */
const LEN = 8, FADE = .45, WALK = 1.35;
const STAND = [{ side: 0, fwd: .35 }, { side: -1.45, fwd: -.35 }, { side: 1.5, fwd: -.3 }]; // you, then a friend on each side of you

const off = (p: Spot, a: number, fwd: number, side: number): Spot => ({ x: p.x + Math.cos(a) * fwd - Math.sin(a) * side, z: p.z + Math.sin(a) * fwd + Math.cos(a) * side });
const camAt = (s: Shot, t: number, wide: number): { x: number; y: number; z: number; look: number; p: Spot & { a: number } } => {
  const u = clamp(t / LEN, 0, 1), e = u * u * (3 - 2 * u) * .4 + u * .6, m = (k: keyof Cam) => lerp(s.from[k], s.to[k], e), p = s.at(t), q = off(p, p.a + m('turn'), m('d') * wide, 0), feet = groundY(p.x, p.z);
  return { ...q, y: Math.max(feet + m('h') * (1 + (wide - 1) * .4), Math.max(groundY(q.x, q.z), -.2) + .7), look: feet + m('look'), p };
};
/** Pulls back on squarer screens, so everyone still fits beside the buttons. */
const wide = (): number => Math.max(1, 2.05 * gH() / gW());

const buildings = (): any[] => [...Object.values(game.houses), ...Object.values(game.npcHouses), ...(game.townhall ? [game.townhall] : [])];
/** How far o is from the line between a and b. */
const gap = (o: Spot, a: Spot, b: Spot): number => { const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(o.x - a.x - dx * u, o.z - a.z - dz * u); };
/** The trees and bushes in the way of a shot, or null when it can't be filmed there: no room to stand, or something is between the crew and the camera. */
function inTheWay(s: Shot, posts: Spot[], ground?: number): Set<any> | null {
  const trees = new Set<any>(), town = buildings(), w = wide();
  for (let k = 0; k <= 8; k++) {
    const t = LEN * k / 8, c = camAt(s, t, w), feet = STAND.map(q => off(c.p, c.p.a, q.fwd, q.side)), y = groundY(c.p.x, c.p.z);
    if (feet.some(q => isSwim(q.x, q.z) || Math.abs(groundY(q.x, q.z) - y) > .45 || (ground !== undefined && gType(q.x, q.z) !== ground))) return null;
    if (town.some(o => gap(o, c, c.p) < (o === game.townhall ? 5.5 : 4.4)) || game.objList.some((o: any) => gap(o.d, c, c.p) < (o.d.k === 'cave' ? 4.6 : 2.4))) return null;
    if (posts.some(o => gap(o, c, c.p) < 1.7)) return null;
    for (let u = .2; u < 1; u += .2) if (groundY(lerp(c.p.x, c.x, u), lerp(c.p.z, c.z, u)) > lerp(y + .5, c.y, u)) return null; // a hill hides them
    for (const o of game.trees) if (gap(o, c, c.p) < 2.6) trees.add(o);
    for (const b of bushes) if (gap(b, c, c.p) < 2.5) trees.add(b);
  }
  return trees;
}
const stand = (p: Spot, a: number, from: Cam, to: Cam): Shot => ({ at: () => ({ ...p, a }), from, to, walk: false });
const mirror = (s: Shot): Shot => ({ ...s, from: { ...s.from, turn: -s.from.turn }, to: { ...s.to, turn: -s.to.turn } });

/** Your beach: from high over the water down to the crew, wherever the most of your town stands behind them. */
function beach(): Shot[] {
  const L: { s: Shot; n: number }[] = [];
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24, r = 31 * shapeF(a), p = { x: Math.cos(a) * r, z: Math.sin(a) * r }; let n = 0;
    for (const o of buildings()) {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), w = Math.atan2(dz, dx) - a, round = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))); if (round > .6) continue;
      n += 14 / Math.max(14, d) * ((Math.sin(o.rot || 0) * dx + Math.cos(o.rot || 0) * dz) / d > .3 ? 1 : .55) * (o === game.townhall ? 1.3 : 1); // more when its door faces us
    }
    L.push({ s: stand(p, a, { d: 9.6, turn: -.55, h: 4, look: 1.3 }, { d: 5.9, turn: .2, h: 1.5, look: 1.75 }), n });
  }
  return L.sort((a, b) => b.n - a.n).map(q => q.s);
}
/** In front of a building, gliding from one side of its door to the other. */
function doorstep(o: any, near: number, from: Cam, to: Cam): Shot[] {
  const L: Shot[] = []; for (const d of [near, near + 1.5, near + 3]) for (const k of [0, .3, -.3, .6, -.6]) { const a = Math.PI / 2 - (o.rot || 0) + k, s = stand(off(o, a, d, 0), a, from, to); L.push(s, mirror(s)); } return L;
}
/** On the dock with the sea behind them, seen from the shore. */
function dock(): Shot[] {
  if (!game.dock) return []; const p = dockW(DOCK_L * .45, 0), q = dockW(0, 0), a = Math.atan2(q.z - p.z, q.x - p.x), s = stand(p, a, { d: 9.5, turn: .6, h: 3.4, look: 1.2 }, { d: 6, turn: -.15, h: 1.6, look: 1.7 });
  return [s, mirror(s)];
}
/** A walk along the sand, the camera backing away in front of them. */
function stroll(): Shot[] {
  const L: Shot[] = [];
  for (let i = 0; i < 32; i++) for (const way of [1, -1]) {
    const a0 = i * Math.PI / 16 + .1, at = (t: number) => { const th = a0 + way * WALK * t / 31, r = 31 * shapeF(th), th2 = th + way * .02, r2 = 31 * shapeF(th2), x = Math.cos(th) * r, z = Math.sin(th) * r; return { x, z, a: Math.atan2(Math.sin(th2) * r2 - z, Math.cos(th2) * r2 - x) }; };
    L.push({ at, from: { d: 7.4, turn: way * .32, h: 1.3, look: 1.6 }, to: { d: 5.8, turn: way * -.12, h: 2, look: 1.5 }, walk: true });
  }
  return L;
}
/** Out on the grass, looking across the island. */
function meadow(): Shot[] {
  const L: Shot[] = [], add = (x: number, z: number) => { for (let k = 0; k < 6; k++) L.push(stand({ x, z }, Math.atan2(z, x) + k * Math.PI / 3, { d: 6, turn: -.6, h: 1.2, look: 1.8 }, { d: 8.5, turn: .35, h: 3.4, look: 1.3 })); };
  for (const r of [16, 21, 11]) for (let i = 0; i < 12; i++) add(Math.cos(i * Math.PI / 6) * r, Math.sin(i * Math.PI / 6) * r);
  return L;
}
/** Turns the sun to light their faces from the side, but not so that it skims along a wall nearby: a shadow there has a saw-toothed edge. */
function sunFor(s: Shot): number {
  const p = s.at(LEN / 2), near = buildings().filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 22); let best = p.a + .2, top = -1;
  for (let k = -8; k <= 6; k++) {
    const turn = p.a + .2 + k * .06, way = turn + .69; let skim = 1; // at half past nine the sun stands .69 round from where it's turned (sunDir)
    for (const o of near) { const q = way + (o.rot || 0); skim = Math.min(skim, Math.abs(Math.sin(q)), Math.abs(Math.cos(q))); }
    const n = Math.min(skim, .55) - Math.abs(k) * .008; if (n > top) { top = n; best = turn; }
  }
  return best;
}
/** Every place the menu visits on this island, in order. It opens on the beach. Trees and bushes in the way go: this island is only
    the menu's picture of yours, and the real one keeps them. */
function findShots(): Shot[] {
  const out: Shot[] = [], gone = new Set<any>(), taken: Spot[] = [], posts = [...game.fenceMap.keys()].map(k => { const [x, z] = k.split(',').map(Number); return { x: x + .5, z: z + .5 }; });
  const pick = (L: Shot[], ground?: number, apart = 0): void => {
    let best: Shot | null = null, trees: Set<any> | null = null;
    for (const s of L) { const p = s.at(LEN / 2); if (taken.some(q => Math.hypot(q.x - p.x, q.z - p.z) < apart)) continue; const w = inTheWay(s, posts, ground); if (w && (!trees || w.size < trees.size - 2)) { best = s; trees = w; if (w.size < 3) break; } } // the first good one, unless a later one spares a good few trees
    if (best) { out.push(best); taken.push(best.at(LEN / 2)); for (const t of trees!) gone.add(t); }
  };
  const own = game.houses[game.P.id], homes = [...(own ? [own] : []), ...Object.values(game.houses).filter((h: any) => h !== own), ...Object.values(game.npcHouses)] as any[];
  const home = (h: any) => doorstep(h, 5.2, { d: 6, turn: -.55, h: 1.3, look: 1.8 }, { d: 6.8, turn: .4, h: 2.2, look: 1.6 });
  pick(beach(), G_SAND);
  if (game.townhall) pick(doorstep(game.townhall, 6.6, { d: 6.2, turn: .55, h: 1.1, look: 2.2 }, { d: 8.6, turn: -.35, h: 3, look: 1.8 }));
  pick(stroll(), G_SAND, 14);
  if (homes[0]) pick(home(homes[0]).map(s => ({ ...s, mine: homes[0] === own })), undefined, 5);
  pick(dock(), undefined, 5);
  if (homes[1]) pick(home(homes[1]), undefined, 7);
  pick(meadow(), undefined, 9);
  if (gone.size) {
    const trees = game.trees.filter((t: any) => gone.has(t)), keys = [...trees.map(tKey), ...bushes.filter(b => gone.has(b)).map(b => Math.floor(b.x) + ',' + Math.floor(b.z))];
    game.treeEd = { rm: [...game.treeEd.rm, ...keys], add: game.treeEd.add.filter((a: any) => !keys.includes(a[0] + ',' + a[1])) }; for (const t of trees) t.planted = false; applyTrees();
  }
  if (!out.length) out.push(beach()[0]);
  for (const s of out) s.sun = sunFor(s);
  return out;
}
/** Before your first island there's no town to show, so the picture has one of its own. */
function pictureTown(): void {
  ([[17, 3, '#ff7a6b'], [18, -6, '#4d9bff'], [13, 14, '#ffc93c']] as const).forEach(([x, z, roof], i) => { const h = { id: 'menu' + i, house: { x, z, rot: Math.PI / 2 }, style: { roof, wall: '#fff1d0' } }; game.trees.filter((t: any) => Math.hypot(t.x - x, t.z - z) < 4.5).forEach((t: any) => { game.treeEd.rm.push(tKey(t)); }); addHouse(h); });
  applyTrees(); if (!game.townhall) addTownhall({ x: 8, z: -1, rot: Math.PI / 2 }, false);
}

/* once your friends and villagers have had their turn: two cheerful islanders, then one of every other kind */
const COMPANY = [{ race: 'rabbit', eyes: 1, mouth: 1, ears: 0, pattern: 0, pal: 0, topC: '#ffc93c', botC: '#4d9bff', shoeC: '#ffffff' }, { race: 'dog', eyes: 2, mouth: 0, ears: 1, pattern: 0, pal: 1, topC: '#ff5d5d', botC: '#f4e9d8', shoeC: '#4d9bff' }];
const TOPS = ['#ff7a6b', '#4d9bff', '#ffc93c', '#5fcf52', '#ff7ac6', '#9b6bd6', '#2ec4b6', '#ff9a3c'], LEGS = ['#3a3a4a', '#f4e9d8', '#4d9bff', '#7a5a43'];
type Look = { app: any; size: number };
/** Three people for every place: you and the friends you saw last on the beach, then different ones each time. You're at your own house too. */
function casts(shots: Shot[]): Look[][] {
  const pals = (game.P.friends || []).length ? [...friends()].filter((q: any) => q.app).sort((a: any, b: any) => (b.seen || b.added || 0) - (a.seen || a.added || 0)) : [], me = { app: game.P.app, size: 1 };
  const pool: Look[] = [...pals.map((q: any) => ({ app: q.app, size: 1 })), ...(pals.length < 2 ? COMPANY.slice(pals.length).map(app => ({ app, size: 1 })) : []), ...Object.values(folkOf()).map(v => ({ app: v.app, size: v.s || 1 }))];
  const r = mulberry(hash('menu')), kinds = RACES.map(q => q.k).sort(() => r() - .5); let n = 0;
  const next = (): Look => pool.shift() || { app: { ...randomApp(r, kinds[n % kinds.length]), topC: TOPS[n % 8], botC: LEGS[n++ % 4] }, size: 1 };
  return shots.map((s, i) => [!i || s.mine ? me : next(), next(), next()]);
}
const EM = ['wave', 'dance', 'clap'], REST = [5, 3, 4];
/** Cuts to a place: the people there are in position already, mid-wave. */
function go(p: Crew, i: number, t = 0): void {
  for (const m of p.crew) dropChar(m.c);
  p.i = i % p.shots.length; p.t = t; const s = p.shots[p.i];
  p.crew = p.cast[p.i].map((l, n) => { const c = slimChar(buildChar(l.app, ' ')); c.g.scale.setScalar(l.size); c.g.traverse((o: any) => { if (o.isSprite) o.visible = false; }); scene.add(c.g); const em = EM[(n + p.i) % EM.length]; if (!s.walk) c.emote = { k: em, t: n * .4 }; return { c, em, wait: 4 + n }; });
  place(p, s, t, 1); const q = s.at(LEN / 2), f = off(q, q.a, -4, 0); p.focus.x = f.x; p.focus.z = f.z;
}
/** Puts everyone on their spot, turned toward the camera (or the way they're walking). turn: how much of the way round they get this frame. */
function place(p: Crew, s: Shot, t: number, turn: number): void {
  const c = camAt(s, t, wide());
  p.crew.forEach((m, i) => {
    const g = m.c.g, q = off(c.p, c.p.a, STAND[i].fwd, STAND[i].side), a = s.walk ? c.p.a : Math.atan2(c.z - q.z, c.x - q.x), d = Math.PI / 2 - a - g.rotation.y; g.position.set(q.x, groundY(q.x, q.z), q.z);
    g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * turn;
  });
}

/** Sets the menu up on the title screen's island. */
export function showCrew(): void {
  if (!crew || crew.isle !== game.island) {
    clearCrew(); if (game.island?.code === 'DEMO') pictureTown();
    crew = { crew: [], key: '', isle: game.island, shots: findShots(), cast: [], i: 0, t: 0, at: performance.now(), focus: { x: 0, y: 0, z: 0 } }; view.focus = crew.focus;
  }
  refresh(crew);
}
/** Off to an island, or into the world maker. */
export function clearCrew(): void { if (!crew) return; for (const m of crew.crew) dropChar(m.c); if (view.focus === crew.focus) view.focus = null; crew = null; $('#cut').style.opacity = '0'; }
function refresh(p: Crew): void { const l = casts(p.shots), k = JSON.stringify(l); if (k !== p.key) { p.key = k; p.cast = l; go(p, p.i, p.t); } }

/** The menu's camera, every frame. False when the crew isn't up. */
export function crewCam(dt: number): boolean {
  if (!crew || crew.isle !== game.island) return false;
  const p = crew, c = stage.cam; const now = performance.now(), real = Math.min((now - p.at) / 1000, .5); p.at = now; // by the clock, not the frames: a slow phone glides just as fast
  if ((p.t += real) >= LEN) go(p, p.i + 1); // on phones set to reduce motion too: holding still there looked broken (hamilton 2026-12-27)
  const s = p.shots[p.i], q = camAt(s, p.t, wide() * .384 / Math.tan(view.baseFov * Math.PI / 360));
  if (Math.abs(c.fov - view.baseFov) > .01) { c.fov = view.baseFov; c.updateProjectionMatrix(); }
  c.position.set(q.x, q.y, q.z); c.lookAt(q.p.x, q.look, q.p.z); c.setViewOffset(gW(), gH(), gW() * .19, 0, gW(), gH()); // the buttons are on the right, so the crew is on the left
  $('#cut').style.opacity = clamp(1 - Math.min(p.t, LEN - p.t) / FADE, 0, 1).toFixed(2);
  place(p, s, p.t, 1 - Math.exp(-dt * 4));
  p.crew.forEach((m, i) => { if (!s.walk && (m.wait -= dt) <= 0) { if (m.c.emote) { m.c.emote = null; m.wait = REST[i]; } else { m.c.emote = { k: m.em, t: 0 }; m.wait = 4; } } m.c.stepN = null; animChar(m.c, dt, s.walk, WALK / 4); }); // stepN: no footsteps to hear in the menu
  return true;
}
/** How far the morning sun is turned, so it always lights their faces. */
export const sunTurn = (): number => (crew && game.mode === 'title' && crew.shots[crew.i].sun) || 0;
