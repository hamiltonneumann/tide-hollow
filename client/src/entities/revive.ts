// Helping a friend up (the rules are in core/revive.ts). Each player's own game runs their own clock and says how long is left;
// whoever helps says so, which stops that clock, and says when they're done. Being knocked out itself is in entities/combat.ts.
import * as THREE from 'three';
import { game } from '../core/state';
import { $, clamp } from '../core/util';
import { gH, gW } from '../core/screen';
import { DOWN, downCode, readDown } from '../core/revive';
import type { Lost } from '../core/lost';
import type { Member } from '../core/types';
import { AREA } from '../area/state';
import { riding } from '../area/boats';
import { stage } from '../render/stage';
import { NET } from '../net/room';
import { HP_BASE, renderMyBars } from '../net/party';
import { store } from '../save/store';
import { gainXP } from '../ui/inventory';
import { sfx } from '../audio/sound';
import { EMOTES } from './actions';
import { addPart, puff, toast } from './critters';
import { ME, purse, setHP, TUNE } from './combat';

/** What being knocked out took from you, to be given back if you're helped up. */
export interface Took { xp: number; coins: number; /** what an earlier ghost was still holding */ lost: Lost | null }
/** You, lying there. */
let mine: { took: Took; at: string; told: number; by: string; /** seconds your clock still waits for whoever is helping */ hold: number } | null = null;
/** You, helping someone. */
let help: { b: Member; t: number; x: number; z: number } | null = null;
let safe = -1;

const now = () => performance.now(), place = () => AREA.on ? 'area:' + AREA.id : 'home';
const say = (m: Parameters<typeof downCode>[0]) => NET.fx(18, downCode(m));
const isDown = (b: Member) => (b.downTo || 0) > now();
const standing = () => game.bots.some(b => b.net && !b.inside && !isDown(b) && !(b.c?.koUntil > now()));

/* ---------- you're the one who's down ---------- */
/** Nothing hurts you while you're down, or just after you've been helped up. */
export const unhurt = (): boolean => ME.ko > 0 || game.T < safe;
/** You've just been knocked out. With a friend who can come, you get the time for it. */
export function goDown(took: Took): void {
  mine = null; help = null; if (!NET.on || !standing()) return;
  ME.ko = DOWN.secs; mine = { took, at: place(), told: DOWN.again, by: '', hold: 0 }; say({ left: ME.ko });
}
/** How much of this frame comes off your clock. */
export function downPace(dt: number): number {
  const d = mine, me = game.me; if (!d || !me) return dt;
  if (me.c.emote?.k !== 'ko') me.c.emote = { k: 'ko', t: 0 };
  if (d.at !== place() || !standing()) { ME.ko = Math.min(ME.ko, DOWN.alone); d.hold = 0; }
  if ((d.told -= dt) <= 0) { d.told = DOWN.again; say({ left: Math.max(1, ME.ko) }); }
  if (d.hold > 0) { d.hold -= dt; return 0; } d.by = ''; return dt;
}
/** Your time ran out: you're about to wake up back at the start. */
export function downOver(): void { if (mine) { mine = null; say({ left: 0 }); } }
function getUp(by: string): void {
  const d = mine, me = game.me; if (!d || !me || ME.ko <= 0 || d.at !== place()) return; mine = null; ME.ko = 0; say({ left: 0 });
  me.c.emote = null; me.wx = me.wz = 0; me.runK = 0; setHP(Math.round((game.P.hpMax || HP_BASE) * DOWN.health)); ME.en = TUNE.enMax; ME.tired = false; me.c.tired = 0; ME.stun = 0; safe = game.T + DOWN.safe;
  game.P.lost = d.took.lost; if (d.took.coins) purse(d.took.coins); if (d.took.xp) gainXP(d.took.xp); store.set('th_player', game.P); renderMyBars();
  cheer(me.pos); toast(by + ' helped you up! You kept everything.');
}
function cheer(p: THREE.Vector3): void {
  puff(p.x, p.z, '#fff4dc', 12); sfx('yay', .8);
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283; addPart(p.x + Math.cos(a) * .3, p.y + .5, p.z + Math.sin(a) * .3, Math.cos(a) * .8, 1.5, Math.sin(a) * .8, 1, i % 3 ? '#ff8fc7' : '#ff5d6c', .9, true); }
}

/* ---------- a friend is ---------- */
/** The nearest friend you could help up from here. */
function helpNear(): Member | null {
  const me = game.me; if (!me || game.mode !== 'play' || ME.ko > 0 || game.indoor || game.hall || me.c.swim || me.cl || riding()) return null;
  let best: Member | null = null, bd = DOWN.reach;
  for (const b of game.bots) { if (!b.net || !isDown(b) || Math.abs(b.pos.y - me.pos.y) > DOWN.high) continue; const d = Math.hypot(b.pos.x - me.pos.x, b.pos.z - me.pos.z); if (d < bd) { bd = d; best = b; } }
  return best;
}
/** The action button beside a friend who's down. True if that's what it did. */
export function helpUp(): boolean {
  if (help) return true; const b = helpNear(), me = game.me; if (!b || !me) return false;
  me.yaw = Math.atan2(b.pos.x - me.pos.x, b.pos.z - me.pos.z); me.c.act = null; me.c.emote = { k: 'takebow', t: 0 }; NET.fx(6, EMOTES.indexOf('takebow') + 1); // bending down to them
  help = { b, t: 0, x: me.pos.x, z: me.pos.z }; say({ slot: b.slot, step: 'start' }); sfx('blip3', .7); return true;
}
function helpTick(dt: number): void {
  const h = help, me = game.me; if (!h) return;
  if (!me || !isDown(h.b) || !game.bots.includes(h.b)) { help = null; return; }
  if (ME.ko > 0 || ME.stun > 0 || game.mode !== 'play' || Math.hypot(me.pos.x - h.x, me.pos.z - h.z) > .6) { help = null; say({ slot: h.b.slot, step: 'stop' }); return; } // hit, or walked off
  if ((h.t += dt) < DOWN.help) return;
  help = null; say({ slot: h.b.slot, step: 'done' }); toast('You helped ' + h.b.name + ' up!');
}
/** Effect 18 from another player. */
export function netDown(b: Member, n: number): void {
  const m = readDown(n);
  if ('left' in m) {
    const was = isDown(b); b.downAt = now() + m.left * 1000; b.downTo = m.left ? b.downAt + DOWN.late * 1000 : 0; b.c.koUntil = b.downTo; // enemies leave them be
    if (m.left && !was) { toast(b.name + ' is down! Help them up'); sfx('hurt', .6); } else if (!m.left && b.c.emote?.k === 'ko') { b.c.emote = null; if (was) puff(b.pos.x, b.pos.z, '#fff4dc', 10); }
    return;
  }
  if (!mine || m.slot !== NET.slot) return;
  if (m.step === 'done') getUp(b.name || 'A friend'); else if (m.step === 'start') { mine.by = b.name || 'A friend'; mine.hold = DOWN.help + 1.5; } else mine.hold = 0;
}

/* ---------- what you see of it ---------- */
const V = new THREE.Vector3(), tags: HTMLElement[] = [];
let card: HTMLElement | null = null, shown = '';
function drawCard(): void {
  const on = !!mine && ME.ko > 0 && game.mode === 'play'; if (!card) { if (!on) return;
    card = document.createElement('div'); card.id = 'downCard'; card.className = 'card'; card.innerHTML = '<div id="downRing"><b></b></div><div><strong></strong><span></span></div><button class="btn ghost" type="button">Wake up now</button>';
    card.querySelector('button')!.onclick = e => { e.stopPropagation(); if (mine) { ME.ko = Math.min(ME.ko, .01); mine.hold = 0; } }; $('#app').append(card); }
  card.classList.toggle('hide', !on); if (!on) return;
  const ring = card.firstElementChild as HTMLElement; ring.style.setProperty('--p', clamp(ME.ko / DOWN.secs * 100, 0, 100).toFixed(1) + '%');
  const by = mine!.hold > 0 ? mine!.by : '', key = Math.ceil(ME.ko) + by; if (key === shown) return; shown = key;
  ring.firstElementChild!.textContent = String(Math.ceil(ME.ko)); card.querySelector('strong')!.textContent = by ? by + ' is helping you up!' : 'You\'re down!';
  card.querySelector('span')!.textContent = by ? 'Hold on…' : 'A friend can help you up, and you\'ll keep everything.';
}
/** Every frame: the card while you're down, and a tag over each friend who is, at the edge of the screen when they're out of view. */
export function reviveTick(dt: number): void {
  helpTick(dt); drawCard(); let n = 0; const me = game.me, t = now();
  if (me && game.mode === 'play') { const close = helpNear(); for (const b of game.bots) {
    if (!b.net || !isDown(b)) continue; if (b.c.emote?.k !== 'ko') b.c.emote = { k: 'ko', t: 0 };
    if (game.mapOpen || game.paused || game.hall || game.indoor || b.inside) continue;
    V.set(b.pos.x, b.pos.y + 1.5, b.pos.z).project(stage.cam); const back = V.z > 1; let x = back ? -V.x : V.x, y = back ? -1 : V.y; if (back) x = x < 0 ? -1 : 1;
    let e = tags[n]; if (!e) { e = document.createElement('div'); $('#says').appendChild(e); tags.push(e); } n++;
    const left = Math.max(0, Math.ceil((b.downAt - t) / 1000)), far = Math.round(Math.hypot(b.pos.x - me.pos.x, b.pos.z - me.pos.z));
    const s = help?.b === b ? 'Helping ' + b.name + ' up…' : close === b ? (game.touchMode ? 'Tap' : 'E') + ': help ' + b.name + ' up' : `${b.name} is down! ${left}s` + (far > 8 ? ` · ${far} m` : '');
    if (e.textContent !== s) e.textContent = s; e.className = 'atag down'; e.style.left = clamp((x * .5 + .5) * gW(), 110, gW() - 110) + 'px'; e.style.top = clamp((-y * .5 + .5) * gH(), 70, gH() - 60) + 'px';
  } }
  for (let i = n; i < tags.length; i++) tags[i].className = 'atag hide';
}
