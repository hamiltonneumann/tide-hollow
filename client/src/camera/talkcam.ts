// Talking (hamilton 2026-12-26): whoever you talk to fills the left of the screen, their words sit beside them, the HUD
// steps aside, and the camera keeps moving and cuts on its own rhythm (the shots are in shots.ts). It's the same for everyone:
// Thomas, Sam, villagers, merchants, people in areas. Each of them calls closeUp every frame while their words are up.
import * as THREE from 'three';
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { $ } from '../core/util';
import { stage } from '../render/stage';
import { view } from './view';
import { HANDS, choose, lens, slide, type Framed, type Shot } from './shots';
import { solidsNear } from '../world/nearby';
import { HALLR, MUSR, SHOPR, groundY } from '../world/terrain';
import { MOOR, onDeck } from '../world/moor';
import { AREA } from '../area/state';
import { npcs } from '../area/build';
import { mercBodies } from '../area/merc';
import { tappable } from '../entities/wild';
import { villagersHere } from '../town/villagers';

interface Talker { c: any; pos: THREE.Vector3 }
export interface TalkOpts {
  /** Closes the conversation, for when you walk away. Without it you stay put until it's over. */
  end?: () => void;
  /** The way they look, if they don't turn to you (somebody in a chair). */
  face?: number;
  /** For a menu in place of words (the town hall desk): is it still up? */
  menu?: () => boolean;
}
let who: Talker | null = null, opts: TalkOpts = {}, seen = 0, quiet = 0; // when they last spoke up, and frames since
/** The shot, the kind the last one was, seconds into it, from the middle of their face to the top of their head, and the head it's aimed at (steadied, so it doesn't bob as they breathe). */
let shot: Framed | null = null, last: Shot | null = null, t = 0, top = 0;
/** How far in we are: 0 the game's own view, 1 the close-up. */
let k = 0, free = false, since = 0;
/** Seconds of easing back to the game's view, all of it and what's left. */
const BACK = .8; let out = 0;
const ease = (x: number): number => x * x * (3 - 2 * x);
const HEAD = new THREE.Vector3(), H = new THREE.Vector3(), AT = new THREE.Vector3(), SC = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
/** The usual size of a head, from its pivot to the middle of the face, and the tallest top of a head, from there, that fits the shots as they are. */
const SIZE = .83, FACE = .17, TALL = .5, BOX = new THREE.Box3();
/** How high up a head goes, ears, hat and all. */
function crown(head: any): number {
  let y = -Infinity; const walk = (o: any): void => {
    if (!o.visible) return; if (o.isMesh && !o.userData.isOl) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); y = Math.max(y, BOX.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).max.y); }
    o.children.forEach(walk);
  }; walk(head); return y;
}
const CALM = matchMedia('(prefers-reduced-motion:reduce)');

/** Somebody's words are up: called every frame by whoever is talking. */
export function closeUp(w: Talker, o: TalkOpts = {}): void {
  if (!who || who.c !== w.c) { last = null; shot = null; free = false; since = 0; HEAD.set(0, 0, 0); }
  who = w; opts = o; seen = performance.now(); quiet = 0;
}
/** Are you in a conversation? A moment's patience, so the end of one line and the start of the next are the same talk; and never less than a frame, however slow the game runs. */
export function inTalk(): boolean { return !!who && game.mode === 'play' && !game.mapOpen && !game.hall && !view.film && game.P.eq !== 'camera' && (quiet < 2 || performance.now() - seen < 250) && !!who.c.g.parent && (opts.menu ? opts.menu() : !$('#bubble').classList.contains('hide')); }
/** Who the camera is on, for what fades out of its way (seethrough.ts). */
export const talkingTo = (): THREE.Vector3 | null => k > 0 && who ? who.pos : null;
/** Is the camera close to them, rather than on its way there or back? */
export const closeIn = (): boolean => k > .5;
/** Your stick or keys during a talk (push: how hard). True: you stay where you are. Letting go and pushing again walks away. */
export function stay(push: number): boolean {
  if (!inTalk()) return false; if (push < .15) { free = true; return true; }
  if (!free || since < .4 || !opts.end) return true; opts.end(); who = null; return false;
}

/** Rails and posts hide nobody, as long as the lens isn't in one. */
const THIN = .35;
/** Spots on a face that all have to show, across and up from its middle. */
const FACES = [[0, 0], [0, -.34], [.15, -.25], [-.15, -.25], [-.28, 0], [.28, 0], [0, .3]], RAY = new THREE.Raycaster();
/** Everything there is in the room you're in. */
function things(): THREE.Object3D[] {
  const out: THREE.Object3D[] = [], walk = (o: any): void => { if (!o.visible) return; if (o.isMesh && !o.userData.isOl) out.push(o); o.children.forEach(walk); };
  const g = game.RM === HALLR ? game.hallG : game.RM === SHOPR ? game.shopG : game.RM === MUSR ? game.museumG : game.roomG; if (g) for (const o of g.children) if (o !== g.userData.shut) walk(o);
  return out;
}
/** How far the lens can go from their head that way, up to dist, with nothing in between. */
function room(a: number, dist: number, up: number): number {
  const s = Math.sin(a), c = Math.cos(a), R = game.indoor && game.RM; let d = dist;
  if (R) {
    const w = R.W / 2 - .3, l = R.D / 2 - .3; if (s) d = Math.min(d, ((s > 0 ? R.x + w : R.x - w) - H.x) / s); if (c) d = Math.min(d, ((c > 0 ? R.z + l : R.z - l) - H.z) / c);
    if (up > 2.6) return .6; AT.set(H.x + s * d, H.y + up, H.z + c * d); // and nothing hanging or standing in the way: a lamp, a jar on the counter
    const all = things(); for (const [x, y] of FACES) { RAY.ray.origin.set(H.x + c * x, H.y + y, H.z - s * x); RAY.ray.direction.copy(AT).sub(RAY.ray.origin); RAY.far = RAY.ray.direction.length(); RAY.ray.direction.normalize(); const hit = RAY.intersectObjects(all, false)[0]; if (hit) d = Math.min(d, hit.distance - .35); }
    return Math.max(.6, d);
  }
  for (let r = .9; r <= d + .01; r += .3) {
    const x = H.x + s * r, z = H.z + c * r; if (groundY(x, z) > H.y + up * r / dist - .3) return Math.max(.6, r - .5);
    for (const q of solidsNear(x, z)) if (q !== (who as any).col && Math.hypot(q.x - who!.pos.x, q.z - who!.pos.z) > .2 && q.r < 6 && (q.r > THIN || r > d - .6) && Math.hypot(q.x - x, q.z - z) < (r > d - 1 && q.crown || q.r) + .25) return Math.max(.6, r - .5);
  }
  return d;
}

/** After the game has placed its camera: move to the talk's shot, or ease back out of it. */
export function talkCam(dt: number): void {
  quiet++;
  const on = inTalk(), cam = stage.cam, root = document.documentElement; root.classList.toggle('talking', on || !!view.pen); dt = Math.min(dt, .1);
  if (!on) {
    if (k > 0) { // the usual camera glides on from the last picture
      if (game.mode === 'play' && !view.film && game.P.eq !== 'camera') { view.glide = { p: LAST.p.clone(), q: LAST.q.clone(), t: 0, len: BACK }; cam.position.copy(LAST.p); cam.quaternion.copy(LAST.q); out = BACK; }
      k = 0; shot = null; who = null; cam.clearViewOffset();
    }
    if (out > 0) {
      out -= dt; if (!view.glide || out <= 0) { out = 0; cam.clearViewOffset(); cam.fov = view.baseFov; cam.updateProjectionMatrix(); return; }
      const e = ease(out / BACK); cam.fov = view.baseFov + (LAST.fov - view.baseFov) * e; cam.setViewOffset(gW(), gH(), LAST.x * gW() * e, LAST.y * gH() * e, gW(), gH());
    }
    return;
  }
  const w = who!, me = game.me!; since += dt; t += dt; w.c.head.updateMatrixWorld(true); // somebody who only just walked in hasn't been drawn yet, and would be measured wrong
  w.c.head.getWorldPosition(H); w.c.head.getWorldScale(SC); const u = SC.y / SIZE; H.y += FACE * u;
  if (HEAD.distanceTo(H) > 1) { HEAD.copy(H); shot = null; } else HEAD.lerp(H, 1 - Math.exp(-dt * 5)); H.copy(HEAD);
  if (!shot || (t >= shot.shot.hold && !CALM.matches)) {
    const gap = Math.hypot(me.pos.x - w.pos.x, me.pos.z - w.pos.z), face = opts.face ?? Math.atan2(me.pos.x - w.pos.x, me.pos.z - w.pos.z);
    top = Math.max(.3 * u, crown(w.c.head) - H.y); // a tall hat is filmed from further back, so it fits in too
    shot = choose(last, face, gap, u * Math.min(1.6, Math.max(1, (top / u + HANDS) / (TALL + HANDS))), gW() / gH(), room); last = shot.shot; t = 0;
  }
  const p = lens(shot, H, u, CALM.matches ? 0 : t); if (!game.indoor) p.y = Math.max(p.y, groundY(p.x, p.z) + .5);
  if (!k) { FROM.p.copy(cam.position); FROM.q.copy(cam.quaternion); view.glide = null; }
  k = Math.min(1, k + dt / .7); const e = ease(k); // in from the usual view on the first line; after that it only cuts
  AT.set(p.x, p.y, p.z); Q.setFromRotationMatrix(M.lookAt(AT, H, UP));
  cam.position.lerpVectors(FROM.p, AT, e); cam.quaternion.slerpQuaternions(FROM.q, Q, e); LAST.p.copy(cam.position); LAST.q.copy(cam.quaternion);
  LAST.fov = view.baseFov + (shot.fov - view.baseFov) * e; LAST.x = (.5 - shot.shot.x) * e;
  LAST.y = slide(Math.hypot(p.x - H.x, p.z - H.z), p.y - H.y, top, shot.fov) * e;
  cam.fov = LAST.fov; cam.setViewOffset(gW(), gH(), LAST.x * gW(), LAST.y * gH(), gW(), gH());
}
const pose = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 42, x: 0, y: 0 }), FROM = pose(), LAST = pose();

/** Everyone else who could be standing about. */
function* others(): Iterable<any> {
  for (const b of game.bots) if (b.c) yield b.c.g;
  if (game.thomas) yield game.thomas.c.g;
  for (const n of AREA.on ? npcs : villagersHere()) yield n.c.g;
  for (const a of tappable()) yield a.c.g;
  yield* mercBodies();
}
/** Just before the picture is drawn: whoever stands in the way of the close-up is left out of it, and so are you, unless the
 *  shot is over your shoulder. Gives back what puts them all back. */
export function clearShot(): () => void {
  const at = view.pen || view.show; if (at) { // up close at a pen, or on you with your catch: whoever is between the lens and that
    const c = stage.cam.position, dx = at.x - c.x, dz = at.z - c.z, L = Math.hypot(dx, dz) || 1, gone: any[] = [];
    for (const g of others()) { const gx = g.position.x - c.x, gz = g.position.z - c.z, f = (gx * dx + gz * dz) / L; if (g.visible && (Math.hypot(gx, gz) < 1.2 || (f > 0 && f < L - .5 && Math.abs(gx * dz - gz * dx) / L < 1.1))) { g.visible = false; gone.push(g); } }
    return () => { for (const g of gone) g.visible = true; };
  }
  if (k < .5 || !who || !shot || !game.me) return () => {}; const gone: any[] = [], c = stage.cam.position, hide = (g: any) => { if (g && g.visible) { g.visible = false; gone.push(g); } };
  if (!shot.shot.both) hide(game.me.c.g);
  const dx = H.x - c.x, dz = H.z - c.z, L = Math.hypot(dx, dz) || 1;
  for (const g of others()) {
    if (g === who.c.g) continue; const gx = g.position.x - c.x, gz = g.position.z - c.z, f = (gx * dx + gz * dz) / L; if (Math.hypot(gx, gz) < 1.3 || (f > 0 && f < L + .4 && Math.abs(gx * dz - gz * dx) / L < .9)) hide(g);
  }
  if (MOOR.rig && !AREA.on && onDeck(who.pos.x, who.pos.z)) hide(MOOR.rig); // the ship's sails hang right across the deck
  return () => { for (const g of gone) g.visible = true; };
}
