/* The main menu (hamilton 2026-12-27): a painted signpost on your own beach at sunset, with your islander waving beside it.
   Each sign is a real button (#signs in index.html), laid over the board it belongs to: a sign's words, and whether it's
   there at all, come from its button, so changing the button changes the board. */
import * as THREE from 'three';
import { $, $$ } from '../core/util';
import { gW, gH } from '../core/screen';
import { game } from '../core/state';
import { stage } from '../render/stage';
import { scene } from '../render/scene';
import { view } from '../camera/view';
import { tm, mesh, addOutline } from '../render/materials';
import { buildChar, animChar } from '../entities/character';
import { slimChar, dropChar } from '../entities/slim';
import { G_SAND, groundY, shapeF } from './terrain';
import { gType } from './grid';
import { applyTrees, tKey } from './permits';

/** Where the title screen's clock stands, in minutes: the pinkest part of the sunset. */
export const SUNSET = 1101;
interface Board { b: HTMLButtonElement; g: THREE.Group; w: number; h: number; dir: number; tilt: number; k: number }
interface Post { g: THREE.Group; boards: Board[]; who: any; key: string; face: string; isle: unknown; size: string; x: number; z: number; r: number; wave: number; focus: { x: number; y: number; z: number } }
let post: Post | null = null;

/* everything is laid out as if the beach faced the camera down -z, then turned by r to stand anywhere round the island */
const turn = (x: number, z: number, r: number) => ({ x: x * Math.cos(r) - z * Math.sin(r), z: x * Math.sin(r) + z * Math.cos(r) });
const CAT = { x: 2.35, z: .1 }, HOME = .36; // your islander's place beside the post; how far round from the dock the post stands, so the ship is in the picture
function at(a: number): { x: number; z: number; r: number } { const d = 32.5 * shapeF(a); return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: a - HOME }; }

/** A stretch of beach with nothing built on it, as near the dock as there is one. */
function findBeach(): { x: number; z: number; r: number } {
  const a0 = (game.dock ? Math.atan2(game.dock.z, game.dock.x) : 0) + HOME;
  const built = [...Object.values(game.houses), ...Object.values(game.npcHouses), ...(game.townhall ? [game.townhall] : []), ...game.objList.map((o: any) => o.d)] as { x: number; z: number }[];
  const fences = [...game.fenceMap.keys()].map(k => { const [x, z] = k.split(',').map(Number); return { x: x + .5, z: z + .5 }; });
  for (let i = 0; i < 60; i++) {
    const p = at(a0 + Math.ceil(i / 2) * (i % 2 ? .1 : -.1)), spot = (x: number, z: number) => { const q = turn(x, z, p.r); return { x: p.x + q.x, z: p.z + q.z }; };
    const feet = [spot(0, 0), spot(CAT.x, CAT.z)], seen = [...feet, spot(.8, 3), spot(1.5, 6)];
    if (feet.every(q => gType(q.x, q.z) === G_SAND) && seen.every(q => built.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 5) && fences.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 1.6))) return p;
  }
  return at(a0);
}
/** Trees that would stand in front of the signs. This island is only the menu's picture of yours: the real one keeps them. */
function clearTrees(p: { x: number; z: number; r: number }): void {
  const m = turn(1.2, 2.5, p.r), near = game.trees.filter((t: any) => Math.hypot(t.x - p.x - m.x, t.z - p.z - m.z) < 9);
  if (near.length) { game.treeEd = { rm: [...game.treeEd.rm, ...near.map(tKey)], add: game.treeEd.add.filter((a: any) => !near.some((t: any) => tKey(t) === a[0] + ',' + a[1])) }; for (const t of near) t.planted = false; applyTrees(); }
}

function label(text: string, ink: string, w: number, h: number, dir: number, big: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d')!, H = c.height;
  x.globalAlpha = .13; x.strokeStyle = '#3a2342'; x.lineWidth = 4; // wood grain
  for (let k = 1; k < 4; k++) { const y = H * k / 4; x.beginPath(); x.moveTo(0, y + Math.sin(k * 3 + w) * 8); x.bezierCurveTo(340, y - 14, 680, y + 16, 1024, y + 4); x.stroke(); }
  let fs = (big ? .33 : .27) / h * H; const font = () => { x.font = `800 ${fs}px "Baloo 2",system-ui,sans-serif`; };
  x.globalAlpha = 1; font(); while (x.measureText(text).width > 850 && fs > 20) { fs -= 2; font(); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const cx = 512 - dir * 40, cy = H * .55;
  if (ink === '#fff') { x.strokeStyle = '#3a2342'; x.lineWidth = fs * .17; x.strokeText(text, cx, cy); }
  x.fillStyle = ink; x.fillText(text, cx, cy); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const TILT = [.02, -.035, .03, -.02, .025];
function board(b: HTMLButtonElement, i: number): Board {
  const big = !i, w = +b.dataset.w!, h = big ? .56 : .44, dir = i % 2 ? -1 : 1, tip = .24, l = -w / 2, r = w / 2, s = new THREE.Shape();
  if (dir > 0) { s.moveTo(l, -h / 2); s.lineTo(r - tip, -h / 2); s.lineTo(r, 0); s.lineTo(r - tip, h / 2); s.lineTo(l, h / 2); } else { s.moveTo(l + tip, -h / 2); s.lineTo(r, -h / 2); s.lineTo(r, h / 2); s.lineTo(l + tip, h / 2); s.lineTo(l, 0); }
  s.closePath();
  const g = new THREE.Group(), wood = mesh(new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2 }), tm(b.dataset.col!));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: label(b.textContent!.trim(), b.dataset.ink || '#fff', w, h, dir, big), transparent: true, fog: false })); face.position.z = .152; face.renderOrder = 3;
  g.add(wood, face); g.rotation.set(0, dir * -.06, TILT[i % TILT.length]); return { b, g, w, h, dir, tilt: g.rotation.z, k: 0 };
}
const buttons = (): HTMLButtonElement[] => $$<HTMLButtonElement>('#signs button').filter(b => !b.classList.contains('hide'));
const keyOf = (l: HTMLButtonElement[]): string => l.map(b => b.id + b.textContent).join('|');

function hang(p: Post): void {
  for (const o of p.boards) { p.g.remove(o.g); dispose(o.g); }
  const l = buttons(); p.key = keyOf(l); p.boards = l.map(board); let y = 3.08;
  for (const o of p.boards) { o.g.position.set(o.dir * .24, y - o.h / 2, .1); y -= o.h + .1; p.g.add(o.g); }
  addOutline(p.g); p.size = '';
}
function dispose(g: THREE.Object3D): void { g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const t = m.material; if (t instanceof THREE.MeshBasicMaterial) { t.map?.dispose(); t.dispose(); } }); }
function dress(p: Post): void {
  dropChar(p.who); p.face = JSON.stringify(game.P.app); const c = p.who = slimChar(buildChar(game.P.app, ' ')), q = turn(CAT.x, CAT.z, p.r), x = p.x + q.x, z = p.z + q.z;
  c.g.position.set(x, groundY(x, z), z); c.g.rotation.y = -p.r - .05; c.g.traverse((o: any) => { if (o.isSprite) o.visible = false; }); scene.add(c.g); hello();
}
/** Your islander waves. */
function hello(): void { if (post) { post.wave = 2.6; post.who.emote = { k: 'wave', t: 0 }; } }

/** Puts up the signpost on the title screen's island. */
export function showSignpost(): void {
  if (post && post.isle === game.island) { refresh(post); return; }
  clearSignpost(); const s = findBeach(); clearTrees(s);
  const g = new THREE.Group(), pole = mesh(new THREE.CylinderGeometry(.11, .14, 3.5, 10), tm('#8b5a3c')), knob = mesh(new THREE.SphereGeometry(.17, 14, 10), tm('#ffc93c')); pole.position.y = 1.75; knob.position.y = 3.56; g.add(pole, knob);
  g.position.set(s.x, groundY(s.x, s.z) - .05, s.z); g.rotation.y = -s.r; scene.add(g);
  post = { g, boards: [], who: null, key: '', face: '', isle: game.island, size: '', ...s, wave: 0, focus: { x: s.x, y: 0, z: s.z } }; view.focus = post.focus; refresh(post);
}
/** Off to an island, or into the world maker. */
export function clearSignpost(): void { if (!post) return; scene.remove(post.g); dispose(post.g); dropChar(post.who); if (view.focus === post.focus) view.focus = null; post = null; }

function refresh(p: Post): void { if (p.key !== keyOf(buttons()) || !p.boards.length && buttons().length) hang(p); if (p.face !== JSON.stringify(game.P.app)) dress(p); aim(p); }
const V = new THREE.Vector3();
/** Points the camera at the signs and lays each button over its board. The picture stands still, so this only happens when something changed. */
function aim(p: Post): void {
  const c = stage.cam, w = gW(), h = gH(), size = w + 'x' + h; if (c.view && c.view.enabled) c.clearViewOffset();
  if (Math.abs(c.fov - view.baseFov) > .01) { c.fov = view.baseFov; c.updateProjectionMatrix(); }
  const tn = Math.tan(c.fov * Math.PI / 360), D = 2.34 / tn * Math.max(1, 1.75 * h / w), off = D * tn * 2 * (w / h) * .195, y = p.g.position.y; // squarer screens stand further back, so the signs and your islander both fit
  let q = turn(off - .4, D, p.r); c.position.set(p.x + q.x, y + 1.72, p.z + q.z); q = turn(off, 0, p.r); c.lookAt(p.x + q.x, y + 1.8, p.z + q.z);
  if (p.size === size) return; p.size = size; c.updateMatrixWorld(); p.g.updateMatrixWorld(true);
  for (const o of p.boards) {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.set(sx * o.w / 2, sy * (o.h / 2 + .05), .15).applyMatrix4(o.g.matrixWorld).project(c); const X = (V.x + 1) / 2 * w, Y = (1 - V.y) / 2 * h; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y); }
    Object.assign(o.b.style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: b - t + 'px' });
  }
}
/** The title screen's camera, every frame. False when there's no signpost to look at. */
export function signCam(dt: number): boolean {
  if (!post || post.isle !== game.island) return false;
  const p = post, c = p.who; refresh(p);
  p.wave -= dt; if (p.wave <= 0 && c.emote) c.emote = null; if (p.wave < -6) hello(); animChar(c, dt, false, 0);
  for (const o of p.boards) { // a pressed sign dips and swings back; one under the mouse leans out a little
    const down = o.b.classList.contains('down'); if (down) o.k = 1; else o.k = Math.max(0, o.k - dt * 1.6);
    const s = down ? .95 : o.b.matches(':hover') ? 1.04 : 1; o.g.scale.setScalar(o.g.scale.x + (s - o.g.scale.x) * Math.min(1, dt * 16)); o.g.rotation.z = o.tilt + (down ? 0 : Math.sin((1 - o.k) * 22) * o.k * o.k * .07);
  }
  return true;
}
$('#signs').addEventListener('pointerdown', e => { (e.target as Element).closest('button:not(:disabled)')?.classList.add('down'); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => $$('#signs .down').forEach(b => b.classList.remove('down')));
