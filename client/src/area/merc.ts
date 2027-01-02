// Hired help: a mercenary who follows the player that hired them, everywhere, and joins their fights. Each player's own
// game runs their mercenary (its blows, its health); everyone else sees it too, because it travels with the player's look.
import { dropChar, slimChar } from '../entities/slim';
import * as THREE from 'three';
import { game } from '../core/state';
import { clamp } from '../core/util';
import { store } from '../save/store';
import { scene } from '../render/scene';
import { buildChar, animChar, startAct } from '../entities/character';
import { SPECIAL_BLADES } from '../entities/appearance';
import { swordToHand, sword2ToHand, swordToBack } from '../entities/sword';
import { petHit } from '../entities/petfight';
import { foes, fighting, allyHit, moveBy, slashFx, popText, type Foe } from '../entities/combat';
import { groundY, isSwim } from '../world/terrain';
import { puff, toast } from '../entities/critters';
import { saveUp } from '../core/afar';
import { sfx } from '../audio/sound';
import { joinIn, leaveOff } from '../entities/joinin';
import { NET } from '../net/room';
import { myId } from '../town/roles';
import { openModal, closeModals } from '../ui/modals';
import { npcApp } from './build';
import { AREA, type LiveNpc } from './state';
import type { Work } from './jobs';

/** The contract, kept with the player. until = when they leave, 0 = not before they're sent home. */
export interface Merc { from: string; name: string; a: any; size: number; wk: string; hp: number; max: number; dmg: number; until: number }
interface Ent { c: any; pos: THREE.Vector3; yaw: number; wk: string; key: string; cd: number; n: number; calm: number; ko: number; kb: { x: number; z: number } }
/** How each blade is swung: its moves, seconds between swings, reach and size in the hand. */
const HOW: Record<string, { pre: string; cd: number; reach: number; scale: number }> = { sword: { pre: 'sw', cd: .95, reach: 2, scale: 1.2 }, katana: { pre: 'sw', cd: 1.1, reach: 2.2, scale: 1.2 }, greatsword: { pre: 'sw', cd: 1.6, reach: 2.3, scale: 1.25 }, cutlass: { pre: 'sw', cd: .85, reach: 1.95, scale: 1.2 }, dual: { pre: 'dw', cd: .7, reach: 1.9, scale: 1.15 }, dagger: { pre: 'dg', cd: .55, reach: 1.7, scale: .7 } };
const REST = 20, ents = new Map<string, Ent>();
export const myMerc = (): Merc | null => (game.P as any).merc || null;
/** Is this person of the area out with you just now? */
export const isHired = (id: string): boolean => myMerc()?.from === (AREA.id || 'test') + '/' + id;
const save = () => store.set('th_player', game.P);

/** Tells the others who's with you (or that nobody is any more). */
function show(): void { const m = myMerc(), A = game.P.app as any; if (m) A.merc = { a: m.a, n: m.name, s: m.size, w: m.wk }; else delete A.merc; if (game.me) NET.send({ t: 'look', app: game.P.app, name: game.P.username }); }
export function hire(n: LiveNpc, w: Work): void {
  const { merc: _, ...a } = npcApp(n.d); drop(myId());
  (game.P as any).merc = { from: (AREA.id || 'test') + '/' + n.id, name: n.d.name, a, size: n.d.size, wk: HOW[w.wk] ? w.wk : 'sword', hp: w.hp, max: w.hp, dmg: w.dmg, until: w.mins ? Date.now() + w.mins * 60e3 : 0 } satisfies Merc;
  save(); show(); toast(n.d.name + ' is with you now!'); sfx('tap', 1, 1.7);
}
export function sendHome(why = ' went home'): void { const m = myMerc(); if (!m) return; (game.P as any).merc = null; save(); show(); drop(myId()); toast(m.name + why); chip(); }
function drop(id: string): void { const e = ents.get(id); if (!e) return; if (e.c.g.parent) puff(e.pos.x, e.pos.z, '#fff4dc', 10); dropChar(e.c); ents.delete(id); }

/** Mercenaries an enemy can go for: whose they are, and where. */
export function mercTargets(): { id: string; pos: THREE.Vector3 }[] { return [...ents].filter(([, e]) => e.ko <= 0).map(([id, e]) => ({ id: 'm:' + id, pos: e.pos })); }
/** An enemy's blade comes round: does it catch yours, or your animal? */
/** Their bodies, for keeping them out of a close-up. */
export function mercBodies(): THREE.Object3D[] { return [...ents.values()].map(e => e.c.g); }
export function mercHit(x: number, z: number, yaw: number, reach: number, dmg: number): void {
  petHit(x, z, yaw, reach, dmg);
  const e = ents.get(myId()), m = myMerc(); if (!e || !m || e.ko > 0) return;
  const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.hypot(dx, dz) || 1, off = Math.atan2(dx, dz) - yaw; if (d > reach || Math.cos(off) < .36) return;
  m.hp = Math.max(0, m.hp - Math.round(dmg)); e.calm = 0; e.kb = { x: dx / d * 5, z: dz / d * 5 }; popText('-' + Math.round(dmg), e.pos.x, e.pos.y + 1.9, e.pos.z, 'hurt'); sfx('whack', .6, .9);
  if (m.hp > 0) { if (!e.c.act) startAct(e.c, 'hurt'); return; }
  e.ko = REST; e.c.act = null; if (e.c.swD) { e.c.swD = false; swordToBack(e.c); } e.c.emote = { k: 'ko', t: 0 }; toast(m.name + ' is knocked out. They need a moment.');
}

function make(id: string, a: any, name: string, size: number, wk: string, key: string, o: THREE.Vector3, yaw: number): Ent {
  const c = slimChar(buildChar({ ...a, sword: wk !== 'dagger', dual: wk === 'dual', kat: SPECIAL_BLADES.includes(wk) ? wk : '' }, name)), pos = new THREE.Vector3(o.x - Math.sin(yaw) * 1.4, o.y, o.z - Math.cos(yaw) * 1.4);
  c.g.scale.setScalar(clamp(size || 1, .5, 2)); scene.add(c.g); puff(pos.x, pos.z, '#fff4dc', 10); const e: Ent = { c, pos, yaw, wk, key, cd: .5, n: 0, calm: 9, ko: 0, kb: { x: 0, z: 0 } }; ents.set(id, e); return e;
}
const turn = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);
function tickOne(e: Ent, o: THREE.Vector3, oyaw: number, mine: Merc | null, dt: number, far: boolean): void {
  const c = e.c, W = HOW[e.wk], px = e.pos.x, pz = e.pos.z; let vx = 0, vz = 0;
  if (e.ko > 0) { e.ko -= dt; if (e.ko <= 0) { c.emote = null; if (mine) mine.hp = mine.max; } }
  const away = Math.hypot(o.x - px, o.z - pz);
  if (away > 17 && e.ko <= 0) { e.pos.set(o.x - Math.sin(oyaw) * 1.4, 0, o.z - Math.cos(oyaw) * 1.4); puff(e.pos.x, e.pos.z, '#fff4dc', 8); }
  else if (e.ko <= 0) {
    let f: Foe | null = null, bd = 10; for (const q of foes) { if (!fighting(q) || Math.hypot(q.pos.x - o.x, q.pos.z - o.z) > 11) continue; const d = Math.hypot(q.pos.x - px, q.pos.z - pz); if (d < bd) { bd = d; f = q; } }
    e.cd -= dt; if (f) e.calm = 0; else e.calm += dt;
    if (f && !c.swD && !c.act) { c.swD = true; if (e.wk === 'dagger') swordToHand(c, W.scale); else startAct(c, 'draw', () => { swordToHand(c, W.scale); if (e.wk === 'dual') sword2ToHand(c); }); }
    if (!f && c.swD && e.calm > 1.5 && !c.act) { c.swD = false; startAct(c, 'sheathe', () => swordToBack(c)); }
    if (f) {
      const dx = f.pos.x - px, dz = f.pos.z - pz, r = W.reach * Math.max(1, f.o.size * .7); e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 12);
      if (bd > r * .85) { vx = dx / bd * 5.4; vz = dz / bd * 5.4; } else if (bd < 1) { vx = -dx / bd * 2; vz = -dz / bd * 2; }
      if (bd < r && e.cd <= 0 && !c.act && c.swIn) {
        const target = f; e.n = e.n % 2 + 1; e.cd = W.cd * (.9 + Math.random() * .3); slashFx(c, e.n, '#d8ffd0'); sfx('swish', .5, 1.1);
        startAct(c, W.pre + e.n, () => { if (!mine || target.st === 'dead') return; const ux = target.pos.x - e.pos.x, uz = target.pos.z - e.pos.z, l = Math.hypot(ux, uz) || 1; if (l < r + .7) allyHit(target, Math.max(1, Math.round(mine.dmg * (.9 + Math.random() * .2))), ux / l, uz / l); });
      }
    } else {
      const gx = o.x - Math.sin(oyaw) * .5 - Math.cos(oyaw) * 1.7, gz = o.z - Math.cos(oyaw) * .5 + Math.sin(oyaw) * 1.7, dx = gx - px, dz = gz - pz, d = Math.hypot(dx, dz);
      if (d > (c.walkOn ? .35 : 1.5)) { const v = clamp(d * 2.4, 1.2, 9.5); vx = dx / d * v; vz = dz / d * v; c.walkOn = true; e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 9); } else { c.walkOn = false; e.yaw = turn(e.yaw, oyaw, dt * 3); }
      if (mine && e.calm > 6 && mine.hp < mine.max) mine.hp = Math.min(mine.max, mine.hp + mine.max * .05 * dt);
    }
  }
  const fan = e.ko <= 0 && e.calm > 1.5 && away < 5 ? joinIn('m:' + e.key, c, e.pos) : leaveOff(c); if (fan) { vx = vz = 0; e.yaw = turn(e.yaw, Math.atan2(fan.pos.x - e.pos.x, fan.pos.z - e.pos.z), dt * 7); }
  const k = Math.exp(-dt * 9); vx += e.kb.x; vz += e.kb.z; e.kb.x *= k; e.kb.z *= k; if (vx || vz) moveBy(e.pos, vx * dt, vz * dt, .4);
  const speed = Math.hypot(e.pos.x - px, e.pos.z - pz) / Math.max(dt, 1e-4); c.swim = isSwim(e.pos.x, e.pos.z); c.swimMove = speed > .3; e.pos.y = groundY(e.pos.x, e.pos.z);
  c.g.position.copy(e.pos); c.g.rotation.y = e.yaw; c.rig.visible = !far; const t = saveUp(c, dt, far); if (t) animChar(c, t, speed > .3 && speed < 40, clamp(speed / 5, .4, 1.3));
}

let hud: HTMLButtonElement | null = null, shown = '', saveT = 0;
/** The little card under your coins: who's with you, how they're doing and how long they'll stay. Tap it to send them home. */
function chip(): void {
  const m = game.mode === 'play' ? myMerc() : null; if (!m) { if (hud?.parentNode) hud.remove(); shown = ''; return; }
  if (!hud) { hud = document.createElement('button'); hud.type = 'button'; hud.id = 'mercChip'; hud.innerHTML = '<b></b><i><u></u></i><small></small>'; hud.onclick = ask; }
  const at = document.querySelector('#hud .mecol'); if (at && hud.parentNode !== at) at.append(hud);
  const e = ents.get(myId()), left = m.until ? Math.max(0, m.until - Date.now()) / 60e3 : 0, note = e && e.ko > 0 ? 'Knocked out' : m.until ? (left < 1 ? 'Under a minute left' : Math.ceil(left) + ' min left') : 'With you', s = [m.name, Math.round(m.hp / m.max * 100), note].join('|');
  if (s === shown) return; shown = s; hud.querySelector('b')!.textContent = m.name; hud.querySelector('u')!.style.width = m.hp / m.max * 100 + '%'; hud.querySelector('small')!.textContent = note; hud.setAttribute('aria-label', m.name + ', ' + note + '. Tap to send them home');
}
function ask(): void {
  const m = myMerc(); if (!m) return; let w = document.getElementById('mMerc'); if (!w) { w = document.createElement('div'); w.id = 'mMerc'; w.className = 'modal hide'; document.getElementById('mShare')!.after(w); w.onclick = e => { if (e.target === w) closeModals(); }; }
  w.innerHTML = '<div class="card"><button class="x" data-close aria-label="Close">×</button><h2></h2><p></p><div class="mercB"><button class="btn ghost" data-close type="button">Stay with me</button><button class="btn" type="button">Send home</button></div></div>';
  w.querySelector('h2')!.textContent = m.name; w.querySelector('p')!.textContent = 'Send ' + m.name + ' home? You\'d have to hire them again.'; w.querySelector<HTMLButtonElement>('.mercB .btn:last-child')!.onclick = () => { closeModals(); sendHome(); }; openModal('mMerc');
}

export function mercTick(dt: number): void {
  if (game.mode !== 'play' || !game.me) { for (const id of [...ents.keys()]) { dropChar(ents.get(id)!.c); ents.delete(id); } chip(); return; }
  const m = myMerc(), here = new Set<string>(), one = (id: string, o: THREE.Vector3, yaw: number, a: any, name: string, size: number, wk: string, mine: Merc | null, far = false) => {
    here.add(id); const key = name + wk + (a?.race || '') + (a?.shirt || '') + (a?.topC || ''); let e = ents.get(id); if (e && e.key !== key) { dropChar(e.c); ents.delete(id); e = undefined; } if (!e) e = make(id, a, name, size, HOW[wk] ? wk : 'sword', key, o, yaw); tickOne(e, o, yaw, mine, dt, far);
  };
  if (m && m.until && Date.now() > m.until) sendHome('\'s time is up. They went home.');
  else if (m) { if (!(game.P.app as any).merc) show(); if (!game.indoor && !game.hall) one(myId(), game.me.pos, game.me.yaw, m.a, m.name, m.size, m.wk, m); if ((saveT += dt) > 10) { saveT = 0; save(); } }
  for (const b of game.bots as any[]) { const q = b.app?.merc; if (q && b.net && !game.hall && !b.inside && b.pos && q.a && typeof q.a === 'object') one(b.id, b.pos, b.c.g.rotation.y, q.a, String(q.n || '').slice(0, 20), +q.s || 1, String(q.w), null, !!b.far); }
  for (const id of [...ents.keys()]) if (!here.has(id)) { dropChar(ents.get(id)!.c); ents.delete(id); }
  chip();
}
