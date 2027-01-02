// The moment you catch a fish (hamilton 2026-12-28): it jumps into your hands, you turn to the camera with it, the camera
// comes in close (camera/catchcam.ts) and its name comes up. About three seconds, then you turn back to the water. Walking
// off, jumping, being hit or pressing action again cuts it short. Friends hold theirs up too, without the camera.
// A key you get is held up the same way (entities/keyget.ts says when).
import * as THREE from 'three';
import { game } from '../core/state';
import { $ } from '../core/util';
import { stage } from '../render/stage';
import { view } from '../camera/view';
import { frameCatch } from '../camera/catchcam';
import { sternWay } from '../area/boats';
import { inTalk } from '../camera/talkcam';
import { RARE, type Fish } from '../core/fish';
import type { Char } from '../core/types';
import { sfx } from '../audio/sound';
import { addPart, puff } from './critters';

/** Seconds a fish is held up for, how long it takes to get from the water into your hands, and how long before you can cut it short. */
export const HOLD = 3, LEAP = .7; const LEAST = .7;
/** A key that's shown off: its name and colour. */
export interface KeyPrize { key: true; n: string; c: string }
export type Prize = Fish | KeyPrize;
/** Something to decide about a catch before it's put away (the fishing contest): what to say, what the two buttons do, and which one
 *  it is if you don't choose. It's asked once, and always answered: walking into something else, or ASK seconds, decides for you. */
export interface Ask { say: string; keep: string; letGo: string; better: boolean; done: (keep: boolean, chose: boolean) => void }
const ASK = 12;
const isKey = (p: Prize): p is KeyPrize => 'key' in p;
const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), P = new THREE.Vector3(), SIDE = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), UPRIGHT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.12));

/* ---------- a fish, or a key, in somebody's hands ---------- */
interface Held { c: Char; g: THREE.Group; f: Prize; t: number; q: THREE.Quaternion; glint: number }
const held = new Set<Held>();
/** Somebody grabs it out of the air and holds it up in front of them. */
export function holdUp(c: Char, f: Prize, g: THREE.Group): void {
  for (const h of held) if (h.c === c) drop(h);
  c.g.updateMatrixWorld(true); const q = c.rig.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(g.quaternion); c.rig.add(g); g.position.set(0, (isKey(f) ? .66 : .8) * c.h, .52); g.quaternion.copy(q);
  c.show = { t: 0 }; held.add({ c, g, f, t: 0, q, glint: 0 }); puff(c.g.position.x, c.g.position.z, isKey(f) ? f.c : '#d9f3ff', 8);
}
function drop(h: Held): void { held.delete(h); h.c.show = null; h.g.parent?.remove(h.g); }
function heldTick(dt: number): void {
  for (const h of held) {
    h.t += dt; if (h.c.show) h.c.show.t = h.t; const { c, g } = h, u = Math.min(1, h.t / .22);
    if (h.t > HOLD && !(now?.ask && c === game.me?.c) || !c.g.parent || c.swim || c.act || c.air >= 0 || (c.gw || 0) > .5) { drop(h); continue; }
    if (isKey(h.f)) { g.quaternion.copy(h.q).slerp(UPRIGHT, u); g.rotateY(Math.sin(h.t * 3.2) * .5); /* it turns, so it catches the light */ }
    else { g.quaternion.copy(h.q).slerp(SIDE, u); g.rotateX(Math.sin(h.t * 19) * .3 * Math.exp(-h.t * .9)); g.rotateY(Math.sin(h.t * 19 + 1) * .16 * Math.exp(-h.t * .9)); } // it wriggles, less and less
    const col = isKey(h.f) ? h.f.c : h.f.rar === 'common' ? '' : RARE[h.f.rar].col;
    if (col && (h.glint -= dt) <= 0) { h.glint = !isKey(h.f) && h.f.rar === 'uncommon' ? .22 : .07; g.getWorldPosition(P); const y = c.g.rotation.y, o = (Math.random() < .5 ? -1 : 1) * (.65 + Math.random() * .5); /* either side of them, not over their face */ addPart(P.x + Math.cos(y) * o, P.y + (Math.random() - .3) * .8, P.z - Math.sin(y) * o, 0, .5, 0, .6, Math.random() < .3 ? '#ffffff' : col, .7, true); }
  }
}

/* ---------- your own catch, with the camera on you ---------- */
let now: null | { f: Prize; t: number; home: number; face: number; hp: number; free: boolean; tap: number; got: boolean; ask?: Ask } = null;
/** Turning back to the water afterwards. */
let back: null | { yaw: number; t: number } = null;
/** Is your catch being shown off, or are you still turning back from it? */
export const showing = (): boolean => !!now || !!back;
/** You've landed one, or got a key: it's in the air on its way to you. */
export function startCatch(f: Prize, ask?: Ask): void {
  const m = game.me!; endCatch(false); back = null; now = { f, t: 0, home: m.yaw, face: frameCatch(m.pos, stage.cam.position, sternWay()), hp: game.P.hp ?? 1e9, free: false, tap: 0, got: false, ask }; named = false;
  m.wx = m.wz = 0; view.show = { x: m.pos.x, y: m.pos.y, z: m.pos.z }; document.documentElement.classList.add('catching');
}
/** It's in your hands. */
export function gotIt(f: Prize): void {
  if (!now || now.f !== f) return; now.got = named = true; const key = isKey(f), r = key ? { col: f.c, n: 'On your key ring' }  : f.junk ? { col: '#a89c93', n: 'Worth nothing' } : RARE[f.rar], big = key || f.rar === 'rare' || f.rar === 'epic' || f.rar === 'legendary';
  sfx('pop', 1, 1); if (!key && f.junk) sfx('whack', .5, .7); else sfx(big ? 'yaybig' : 'yay', 1, 1, .15); const e = card(); e.style.setProperty('--c', r.col); e.classList.toggle('big', big); e.classList.toggle('long', f.n.length > 13);
  e.replaceChildren(...[['small', key ? 'You got a key' : 'You caught ' + (/^[aeiou]/i.test(f.n) ? 'an' : 'a')], ['b', f.n + '!'], ['i', r.n]].map(([k, s]) => { const q = document.createElement(k); q.textContent = s; return q; })); if (now.ask) e.append(asks(now.ask)); e.classList.remove('hide');
}
function card(): HTMLElement { let e = document.getElementById('catch'); if (!e) { e = document.createElement('div'); e.id = 'catch'; e.className = 'hide'; e.setAttribute('role', 'status'); $('#toasts').after(e); } return e; }
/** The two buttons under its name. */
function asks(a: Ask): HTMLElement {
  const d = document.createElement('div'), p = document.createElement('p'); d.className = 'cask'; p.textContent = a.say; d.append(p);
  for (const keep of [true, false]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (keep === a.better ? ' leaf' : ' alt'); b.textContent = keep ? a.keep : a.letGo; b.onclick = () => { if (now?.ask === a) decide(keep, true); }; d.append(b); } return d;
}
function decide(keep: boolean, chose: boolean): void { const a = now?.ask; if (!a) return; now!.ask = undefined; a.done(keep, chose); if (chose) endCatch(); }
/** Back to the game. turn: face the water again, ready for the next cast. */
export function endCatch(turn = true): void {
  if (!now) return; if (now.ask) decide(now.ask.better, false); const { home, f } = now; now = null; view.show = null; document.documentElement.classList.remove('catching'); card().classList.add('hide');
  for (const h of held) if (h.c === game.me?.c) drop(h); if (turn && game.me && !isKey(f)) back = { yaw: home, t: 0 };
}
/** Did the last one get as far as its name coming up? */
let named = false; export const seen = (): boolean => named;
/** How hard you were last pushing your stick or keys. */
let pushed = 0; export const pushing = (): number => pushed;
/** The action button meanwhile: true if it was meant for this. A press in the flurry that reeled it in doesn't count: only one after a pause. */
export function tapCatch(): boolean { if (!now) return false; const rest = now.t - now.tap; now.tap = now.t; if (!now.ask && rest > .45 && now.t > LEAP + LEAST) endCatch(); return true; }
/** Your stick or keys meanwhile (push: how hard). True: you stay where you are. Letting go and pushing again walks off. */
export function catchStay(push: number): boolean {
  pushed = push;
  if (!now) { if (back && push > .15) back = null; return false; } if (push < .15) { now.free = true; return true; }
  if (!now.free || now.ask || now.t < LEAP + LEAST) return true; endCatch(false); return false;
}
export function catchTick(dt: number): void {
  heldTick(dt); const m = game.me;
  if (back) { if (!m || (back.t += dt) > .6) back = null; else { const d = angle(back.yaw - m.yaw); m.yaw += d * (1 - Math.exp(-dt * 12)); if (Math.abs(d) < .03) { m.yaw = back.yaw; back = null; } } }
  if (!now) return; const hp = game.P.hp ?? 1e9;
  if (!m || game.mode !== 'play' || game.paused || game.indoor || game.mapOpen || game.hall || m.c.swim || m.jy > 0 || m.vy > 0 || m.c.act || hp < now.hp || inTalk()) { endCatch(false); return; }
  now.hp = hp; now.t += dt; view.show = { x: m.pos.x, y: m.pos.y, z: m.pos.z };
  if (now.t > LEAP + .1) m.yaw += angle(now.face - m.yaw) * (1 - Math.exp(-dt * 9)); // grabbed: now turn round with it
  if (now.t > LEAP + (now.ask ? ASK : HOLD)) endCatch();
}
