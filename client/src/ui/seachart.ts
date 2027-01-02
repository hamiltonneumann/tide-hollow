/* The Islands menu, as a sea chart (hamilton 2026-12-28): your island and the ones that are open drawn on the water, with the pirate ship on the
   dotted route between them. Each one is a real picture of that island, taken from the air by the game's own camera while the chart
   covers the screen: the town as you last saw it, or the bare island if this phone hasn't been there since the chart arrived. */
import * as THREE from 'three';
import { game } from '../core/state';
import { $, $$, mulberry } from '../core/util';
import { gH } from '../core/screen';
import { store } from '../save/store';
import { DB } from '../save/db';
import { stage, aimSun } from '../render/stage';
import { islandG } from '../world/island';
import { sunDir } from '../world/sky';
import { setCivic } from '../world/fence';
import { setRoles } from '../town/roles';
import { loadIsland } from '../flow/titletown';
import { view } from '../camera/view';

type P = [number, number];
/** Where each island goes, for one to five of them: middle across, middle down and width, as parts of the screen. Your own comes first. */
export const SPOTS: [number, number, number][][] = [
  [[.27, .47, .4]],
  [[.24, .47, .36], [.72, .4, .27]],
  [[.21, .47, .34], [.59, .34, .22], [.85, .5, .22]],
  [[.18, .47, .3], [.48, .31, .18], [.68, .51, .18], [.87, .31, .17]],
  [[.17, .47, .28], [.43, .29, .16], [.58, .6, .16], [.73, .29, .16], [.89, .54, .16]], // four open ones and yours, waiting
];

/* ---------- the camera in the air ---------- */
const WIDE = 520, PAD = 26, COAST = 37.4;
interface Look { cam: THREE.PerspectiveCamera; coast: P[]; w: number; h: number }
/** Points a camera at an island so that it fills a picture of this shape, and finds where its coast lands in it (0 to 1 each way). */
export function lookDown(seed: number, aspect: number): Look {
  const r = mulberry(seed), a = r() * 6.28, b = r() * 6.28, c = r() * 6.28; // the island's outline, as buildIsland rolls it
  const cam = new THREE.PerspectiveCamera(40, aspect, 1, 300); cam.position.set(4, 78, 92); cam.lookAt(0, 0, 1); cam.updateMatrixWorld();
  const pts = Array.from({ length: 120 }, (_, i) => { const t = i / 120 * Math.PI * 2, d = COAST * (1 + .08 * Math.sin(3 * t + a) + .05 * Math.sin(5 * t + b) + .03 * Math.sin(2 * t + c)); return new THREE.Vector3(Math.cos(t) * d, -.3, Math.sin(t) * d); });
  const seen = () => pts.map(p => p.clone().project(cam)), far = Math.max(...seen().map(p => Math.max(Math.abs(p.x), Math.abs(p.y))));
  cam.fov = Math.atan(Math.tan(20 * Math.PI / 180) * far * 1.03) * 360 / Math.PI; cam.updateProjectionMatrix();
  const v = seen(), xs = v.map(p => p.x), ys = v.map(p => p.y), w = (Math.max(...xs) - Math.min(...xs)) * aspect, h = Math.max(...ys) - Math.min(...ys);
  return { cam, coast: v.map(p => [(p.x + 1) / 2, (1 - p.y) / 2]), w, h };
}
/** Draws one island: the shallows, a white edge and, inside the coast, its picture (or plain sand and grass until there is one). */
function draw(cv: HTMLCanvasElement, seed: number, pic?: HTMLCanvasElement): void {
  const src = pic || { width: 1600, height: 900 }, q = lookDown(seed, src.width / src.height), x0 = Math.min(...q.coast.map(p => p[0])), y0 = Math.min(...q.coast.map(p => p[1]));
  const k = WIDE / (q.w / 2 * src.height), W = src.width * k, H = src.height * k; cv.width = WIDE + PAD * 2; cv.height = Math.round(q.h / 2 * H) + PAD * 2;
  const g = cv.getContext('2d')!; g.translate(PAD - x0 * W, PAD - y0 * H); g.lineJoin = 'round';
  const path = (s = 1) => { const mx = (x0 * W + WIDE / 2), my = y0 * H + cv.height / 2 - PAD; g.beginPath(); for (const [x, y] of q.coast) g.lineTo(mx + (x * W - mx) * s, my + (y * H - my) * s); g.closePath(); };
  path(); g.strokeStyle = '#7fe3e0'; g.lineWidth = PAD * 1.9; g.stroke();
  g.save(); g.translate(0, 9); g.strokeStyle = g.fillStyle = 'rgba(58,35,66,.3)'; g.lineWidth = 12; g.stroke(); g.fill(); g.restore();
  g.strokeStyle = '#fff7e8'; g.lineWidth = 12; g.stroke(); g.fillStyle = '#f6dfa8'; g.fill();
  if (pic) { g.save(); g.clip(); g.drawImage(pic, 0, 0, W, H); g.restore(); } else { path(.8); g.fillStyle = '#86d26a'; g.fill(); }
}
/** Photographs the island that's standing, from the air: just the land and what's on it, with one square of shadows over all of it. */
function photograph(seed: number): HTMLCanvasElement {
  const { R, scene, sun } = stage, c = sun.shadow.camera as THREE.OrthographicCamera, fog = scene.fog as THREE.Fog, was = { l: c.left, far: c.far, n: fog.near, f: fog.far };
  const hidden = scene.children.filter(o => o.visible && o !== islandG && !(o as any).isLight && o !== sun.target), src = R.domElement, q = lookDown(seed, src.width / src.height);
  const cover = (s: number, far: number) => { c.left = c.bottom = -s; c.right = c.top = s; c.far = far; c.updateProjectionMatrix(); };
  for (const o of hidden) o.visible = false;
  try {
    fog.near = 900; fog.far = 1000; cover(46, 170); const d = sunDir(); aimSun(sun, 0, 0, 0, [d[0] * 2.4, d[1] * 2.4, d[2] * 2.4]); R.shadowMap.needsUpdate = true; R.render(scene, q.cam);
    const k = Math.min(1, 1400 / src.width), out = document.createElement('canvas'); out.width = Math.round(src.width * k); out.height = Math.round(src.height * k); out.getContext('2d')!.drawImage(src, 0, 0, out.width, out.height); return out;
  } finally { for (const o of hidden) o.visible = true; fog.near = was.n; fog.far = was.f; cover(-was.l, was.far); }
}

/* ---------- the chart ---------- */
$<HTMLImageElement>('#cShip').src = new URL('./ship.webp', import.meta.url).href;
const pics = new Map<string, HTMLCanvasElement>();
let turn = 0, away = false, home = () => {};
/** Everything known about an island's town: kept on this phone when you were last there. */
function townOf(tile: HTMLElement): any { const code = tile.dataset.isle!; const i = DB.islands()[code], t = (store.get<any>('th_towns', {}) || {})[code], last = store.get<any>('th_town', null); return last?.code === code ? last : t || (i ? { ...i, members: Object.values(i.members || {}) } : { code, name: '', seed: +tile.dataset.seed! }); }
const nap = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** Lays out the islands, then takes the pictures it doesn't have yet, one at a time so a tap never waits long. rowing: you've picked one, so stop. back: puts the menu's own town back. */
export async function openChart(rowing: () => boolean, back: () => void): Promise<void> {
  const me = ++turn, tiles = $$('#recent .isle'); home = back; view.chart = true; arrange();
  const todo: { cv: HTMLCanvasElement; tw: any; key: string }[] = [];
  for (const t of tiles) { const tw = townOf(t), cv = t.querySelector('canvas')!; if (tw?.seed == null) continue; const key = tw.code + (tw.at || 0), pic = pics.get(key); draw(cv, tw.seed, pic); if (!pic) todo.push({ cv, tw, key }); }
  for (const { cv, tw, key } of todo) {
    await nap(80); while (rowing() && turn === me) await nap(200);
    if (turn !== me || game.mode !== 'title') return;
    try {
      if (game.island?.code !== tw.code) { away = true; loadIsland({ code: tw.code, name: tw.name, seed: tw.seed, items: [], title: true }, true); setRoles(tw.owner, tw.members || []); setCivic(tw.civic || {}); await nap(50); if (turn !== me || game.mode !== 'title' || rowing()) { if (turn !== me) return; continue; } }
      const pic = photograph(tw.seed); pics.set(key, pic); draw(cv, tw.seed, pic);
    } catch (e) { console.warn('chart picture', e); }
  }
  if (away && turn === me && !rowing()) { away = false; game.island = null; home(); }
}
/** The chart is going away. True when the menu's own town has to be put back. */
export function closeChart(): boolean {
  turn++; view.chart = false; if (!away) return false;
  away = false; if (game.island?.title) game.island = null; return true;
}
/** Puts everything in its place for this screen, with the route from island to island and the ship on its first leg. */
function arrange(): void {
  const H = gH(), tiles = $$('#recent .isle'), n = Math.min(tiles.length, 5); if (!n) return;
  const left = $('#cHead').offsetLeft - 16, W = $('#recentWrap').offsetWidth - ($('#cHead').offsetLeft - 16) - left; // clear of the phone's notch
  const at = SPOTS[n - 1].map(([x, y, w]) => ({ x: left + x * W, y: y * H, w: Math.min(w * W, H * .82 * w / SPOTS[n - 1][0][2]) }));
  tiles.forEach((t, i) => { t.style.left = at[i].x + 'px'; t.style.top = at[i].y + 'px'; t.style.width = at[i].w + 'px'; });
  const a = at[0], b = at[1] || { x: left + W * .97, y: H * .72, w: 0 }, wide = Math.min(W * .14, H * .3); // with one island, the route leads out to sea
  const sail = n === 1 ? { x: left + W * .64, y: H * .42 } : { x: (a.x + a.w / 2 + b.x - b.w / 2) / 2 + (n === 2 ? 0 : W * .045), y: H * (n === 2 ? .5 : .62) };
  let d = `M${a.x} ${a.y}Q${(a.x + sail.x) / 2} ${sail.y + H * .04} ${sail.x} ${sail.y + wide * .3}T${b.x} ${b.y}`;
  at.slice(2).forEach((q, i) => { const p = at[i + 1]; d += `M${p.x} ${p.y}Q${(p.x + q.x) / 2} ${(p.y + q.y) / 2 + (i % 2 ? -1 : 1) * H * .05} ${q.x} ${q.y}`; }); $('#cRoute').setAttribute('d', d);
  const s = $('#cShip'); s.style.width = wide + 'px'; s.style.left = sail.x + 'px'; s.style.top = sail.y + 'px';
}
addEventListener('resize', () => { if (view.chart) setTimeout(arrange, 60); });
