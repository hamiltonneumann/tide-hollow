// Your companion in a fight (hamilton 2026-12-26). A Feral one goes for whoever you attack, and nobody else. A Support one tosses you a
// heart every so often, and a big one when you're nearly beaten. Every kind can be caught by an enemy's blade and faint: a fruit in time wakes it up, and without one it's gone
// for good. The numbers are in core/wild.ts. All of this runs in its owner's game; blows it lands go out like hired help's do.
import * as THREE from 'three';
import { game } from '../core/state';
import { store } from '../save/store';
import { clamp } from '../core/util';
import { AREA, inPeace } from '../area/state';
import { have, take } from '../town/villagers';
import { tm } from '../render/materials';
import { scene } from '../render/scene';
import { heartGeo } from './petgear';
import { riding } from '../area/boats';
import { sfx } from '../audio/sound';
import { addPart, puff, toast } from './critters';
import { allyHit, combat, fighting, foes, healMe, hpFull, moveBy, popText, type Foe } from './combat';
import type { Runner } from './fetch';
import { BITE, BITE_CD, CLUTCH, CLUTCH_AT, HEAL, HEAL_EVERY, petMax, REVIVE, WARY, type Pet } from '../core/wild';

const P = () => game.P as any, pet = (): Pet | null => P().pet || null, save = () => store.set('th_player', game.P);
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
/** What it's doing in a fight: who it's after, the time to its next bite and the next healing, how long since it was last hit, and where the blow threw it. */
interface Fight { /** your companion, where it is */ at: Runner | null; foe: Foe | null; lost: number; cd: number; heal: number; calm: number; kx: number; kz: number; stars: number; /** seconds since anyone was fighting near you */ quiet: number; /** the big heart has been used this fight */ spent: boolean; /** seconds left to reach you with it */ rush: number }
const F: Fight = { at: null, foe: null, lost: 0, cd: 0, heal: 4, calm: 99, kx: 0, kz: 0, stars: 0, quiet: 99, spent: false, rush: 0 };

/** Seconds left to wake it up, or 0 while it's well. */
export const downFor = (): number => pet() ? Math.max(0, +P().petDown || 0) : 0;
export const petHp = (): number => { const p = pet(); return p ? clamp(P().petHp ?? petMax(p), 0, petMax(p)) : 0; };
/** A new companion starts out well, and forgets the last one's fights. */
export function freshPet(): void { delete P().petHp; delete P().petDown; F.foe = null; F.heal = 4; F.calm = 99; F.kx = F.kz = F.rush = 0; F.spent = false; F.at = null; }

/** You struck at someone: a Feral companion joins in. */
export function sic(f: Foe): void { if (pet()?.j === 'feral' && !downFor()) { F.foe = f; F.lost = 0; } }
/** An enemy's blow comes round: does it catch your animal? */
export function petHit(x: number, z: number, yaw: number, reach: number, dmg: number): void {
  const p = pet(), q = F.at; if (!p || !q || downFor() || F.calm < .6 || AREA.test || game.indoor || riding()) return;
  const dx = q.pos.x - x, dz = q.pos.z - z, d = Math.hypot(dx, dz) || 1; if (d > reach || Math.cos(Math.atan2(dx, dz) - yaw) < .36 || inPeace(q.pos.x, q.pos.z)) return;
  const n = Math.max(1, Math.round(dmg * .6)); P().petHp = petHp() - n; F.calm = 0; F.kx = dx / d * 5; F.kz = dz / d * 5; q.still = 0;
  popText('-' + n, q.pos.x, q.pos.y + q.s.h + .5, q.pos.z, 'hurt'); sfx('critter', .8, q.s.v * .75); if (P().petHp > 0) return;
  P().petHp = 0; P().petDown = REVIVE; F.foe = null; puff(q.pos.x, q.pos.z, '#fff4dc', 10); sfx('whack', .7, .6); save();
  toast(p.n + (have('fruit') > 0 ? ' fainted! Give it a fruit to wake it up.' : ' fainted! Find a fruit within ' + REVIVE / 60 + ' minutes, or you\'ll lose it for good.'));
}

/* ---------- waking it up ---------- */
/** Your fainted companion, if you're beside it with a fruit. */
export function reviveNear(): boolean { const q = F.at; return !!q && downFor() > 0 && !!game.me && combat.ME.ko <= 0 && !riding() && Math.hypot(q.pos.x - game.me.pos.x, q.pos.z - game.me.pos.z) < 2.2 && have('fruit') > 0; }
export const reviveLabel = (): string => 'give ' + (pet()?.n || 'it') + ' a fruit';
export function revive(): void {
  const p = pet(), q = F.at; if (!p || !q || !downFor()) return; if (!take({ k: 'fruit', n: 1 })) { toast(p.n + ' needs a fruit. Shake one from a tree!'); return; }
  P().petDown = 0; P().petHp = Math.round(petMax(p) * .6); F.calm = 0; q.a.hop = 1; q.still = 0; save(); sfx('munch', .9, 1.2); sfx('blip3', .8, 1, .2); toast(p.n + ' is awake again!');
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283; addPart(q.pos.x + Math.cos(a) * .3, q.pos.y + .4, q.pos.z + Math.sin(a) * .3, Math.cos(a) * .7, 1.3, Math.sin(a) * .7, 1, i % 3 ? '#ff8fc7' : '#ff5d6c', .9, true); }
}
/** The clock while it lies there. True on the frame its time is up. */
export function faintClock(dt: number): boolean { const l = downFor(); if (!l || game.hall) return false; P().petDown = l - dt; if (Math.floor(l / 10) !== Math.floor((l - dt) / 10)) save(); if (l - dt > 0) return false; P().petDown = 0; return true; }

/* ---------- each frame ---------- */
type Stand = (q: Runner, dt: number, v: number, w: { sit?: boolean; eat?: boolean; wag?: number }) => void;
const near = (f: Foe, x: number, z: number) => Math.hypot(f.pos.x - x, f.pos.z - z);
/** What your companion does about a fight, or about having fainted in one. True when that's all it does this frame. */
export function petFight(q: Runner, dt: number, stand: Stand): boolean {
  F.at = q; const p = q.p, me = game.me!, px = q.pos.x, pz = q.pos.z, gap = Math.hypot(me.pos.x - px, me.pos.z - pz); F.calm += dt; F.cd -= dt;
  if (downFor() > 0) {
    if (gap > 24 || game.indoor && gap > 6) { q.pos.x = me.pos.x + Math.cos(me.yaw); q.pos.z = me.pos.z - Math.sin(me.yaw); moveBy(q.pos, 0, 0, .25); } // you carried it along
    push(q, dt); stand(q, dt, 0, {}); const g = q.a.g; g.rotation.set(0, q.yaw, 1.45); g.position.y += .13 * g.scale.x;
    if ((F.stars -= dt) <= 0) { F.stars = .5; const a = game.T * 3; addPart(q.pos.x + Math.cos(a) * .3, q.pos.y + .6, q.pos.z + Math.sin(a) * .3, 0, .25, 0, .8, '#ffe27a', .6, true); } return true;
  }
  q.a.g.rotation.z = 0; if (F.calm > 6 && petHp() < petMax(p)) P().petHp = petHp() + petMax(p) * .05 * dt;
  if (game.indoor || game.hall || me.c.swim) { F.foe = null; return false; }
  let foe: Foe | null = null, bd = 13; for (const f of foes) if (fighting(f)) { const d = near(f, me.pos.x, me.pos.z); if (d < bd) { bd = d; foe = f; } }
  F.quiet = foe ? 0 : F.quiet + dt; if (F.quiet > 8) { F.spent = false; F.rush = 0; } // that fight's over
  if (p.j === 'support' && foe) {
    const hp = game.P.hp ?? 1; F.heal -= dt;
    if (!F.spent && hp > 0 && hp <= (game.P.hpMax || 100) * CLUTCH_AT && gap < 18) { F.spent = true; F.rush = 2.5; popText('!', px, q.pos.y + q.s.h + .5, pz, 'alert'); sfx('critter', 1, q.s.v * 1.4); }
    if (F.rush > 0) return rush(q, gap, dt, stand);
    if (F.heal <= 0 && !hpFull() && hp > 0 && gap < 12) { F.heal = HEAL_EVERY; toss(q, HEAL[p.r], false); }
  }
  if (p.j === 'feral') {
    const f = F.foe; if (f) { F.lost = fighting(f) || f.st === 'heap' ? 0 : F.lost + dt; if (f.st === 'dead' || F.lost > 2 || near(f, me.pos.x, me.pos.z) > 15 || gap > 18 || inPeace(px, pz)) F.foe = null; }
    if (F.foe) return bite(q, F.foe, dt, stand); return push(q, dt) && (stand(q, dt, 0, {}), true);
  }
  if (push(q, dt)) { stand(q, dt, 0, {}); return true; }
  if (!foe || bd > 9 || p.j !== 'support' || p.r < WARY) return false;
  // the rarer Support ones keep out of it, on your far side from the nearest enemy
  const ax = me.pos.x - foe.pos.x, az = me.pos.z - foe.pos.z, al = Math.hypot(ax, az) || 1, tx = me.pos.x + ax / al * 3.6, tz = me.pos.z + az / al * 3.6, dx = tx - px, dz = tz - pz, d = Math.hypot(dx, dz); if (gap > 13) return false;
  if (d > 1.1) { const s = Math.min(d, clamp(d * 2.4, 1.5, q.s.run) * dt); moveBy(q.pos, dx / d * s, dz / d * s, .25); q.yaw = turn(q.yaw, Math.atan2(dx, dz), dt * 10); } else q.yaw = turn(q.yaw, Math.atan2(foe.pos.x - px, foe.pos.z - pz), dt * 6);
  q.still = 0; stand(q, dt, Math.hypot(q.pos.x - px, q.pos.z - pz) / Math.max(dt, 1e-4), { wag: 0 }); return true;
}
/** You're nearly beaten: it comes running, with the biggest heart it has. */
function rush(q: Runner, gap: number, dt: number, stand: Stand): boolean {
  push(q, dt); const me = game.me!, px = q.pos.x, pz = q.pos.z, dx = me.pos.x - px, dz = me.pos.z - pz; F.rush -= dt; q.yaw = turn(q.yaw, Math.atan2(dx, dz), dt * 14);
  if (gap > 1.5 && F.rush > 0) { const s = Math.min(gap, Math.max(9, q.s.run) * dt); moveBy(q.pos, dx / gap * s, dz / gap * s, .25); } else { F.rush = 0; F.heal = HEAL_EVERY; toss(q, CLUTCH[q.p.r], true); }
  q.still = 0; stand(q, dt, Math.hypot(q.pos.x - px, q.pos.z - pz) / Math.max(dt, 1e-4), { wag: 0 }); return true;
}
/** A heart on its way from the satchel to you. The health comes when it lands. */
interface Heart { m: THREE.Mesh; n: number; big: boolean; t: number; x: number; y: number; z: number }
const hearts: Heart[] = [];
function toss(q: Runner, n: number, big: boolean): void {
  const m = new THREE.Mesh(heartGeo(), tm('#ff3f55')); m.scale.setScalar(big ? .3 : .17); hearts.push({ m, n, big, t: 0, x: q.pos.x, y: q.pos.y + q.s.h * .7, z: q.pos.z }); m.position.set(q.pos.x, q.pos.y + q.s.h * .7, q.pos.z); scene.add(m); q.a.hop = .7; sfx('critter', .8, q.s.v * 1.3);
}
export function heartsTick(dt: number): void {
  const me = game.me; for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i], k = Math.min(1, (h.t += dt) / .55), p = h.m.position; if (me) { p.set(h.x + (me.pos.x - h.x) * k, h.y + (me.pos.y + 1.1 - h.y) * k + Math.sin(k * Math.PI) * 1.1, h.z + (me.pos.z - h.z) * k); h.m.rotation.y += dt * 9; addPart(p.x, p.y, p.z, 0, .2, 0, .7, '#ff8fc7', .4, true); }
    if (k < 1 && me) continue; scene.remove(h.m); hearts.splice(i, 1); if (!me || (game.P.hp ?? 1) <= 0) continue; // too late
    healMe(h.n); popText('+' + h.n, me.pos.x, me.pos.y + 2.2, me.pos.z, 'found'); sfx(h.big ? 'blip5' : 'blip3', .8); for (let j = 0; j < (h.big ? 18 : 8); j++) { const a = Math.random() * 6.283; addPart(me.pos.x + Math.cos(a) * .35, me.pos.y + .9, me.pos.z + Math.sin(a) * .35, Math.cos(a) * .9, 1.1, Math.sin(a) * .9, 1, j % 3 ? '#ff8fc7' : '#ff3f55', .8, true); }
  }
}
/** Thrown back by a blow, for a moment. */
function push(q: Runner, dt: number): boolean { if (Math.hypot(F.kx, F.kz) < .6) return false; moveBy(q.pos, F.kx * dt, F.kz * dt, .25); const k = Math.exp(-dt * 9); F.kx *= k; F.kz *= k; return true; }
function bite(q: Runner, f: Foe, dt: number, stand: Stand): boolean {
  push(q, dt); const px = q.pos.x, pz = q.pos.z, dx = f.pos.x - px, dz = f.pos.z - pz, d = Math.hypot(dx, dz) || 1, r = .95 + .35 * f.o.size; q.yaw = turn(q.yaw, Math.atan2(dx, dz), dt * 12);
  if (d > r) { const s = Math.min(d - r + .05, Math.max(6, q.s.run) * dt); moveBy(q.pos, dx / d * s, dz / d * s, .25); } // even a turtle gets there
  else if (F.cd <= 0 && f.st !== 'dead' && f.st !== 'heap') { F.cd = BITE_CD * (.9 + Math.random() * .2); q.a.hop = .35; sfx('critter', .8, q.s.v * .85); sfx('whack', .5, 1.5); allyHit(f, Math.max(1, Math.round(BITE[q.p.r] * (.9 + Math.random() * .2))), dx / d, dz / d); }
  q.still = 0; stand(q, dt, Math.hypot(q.pos.x - px, q.pos.z - pz) / Math.max(dt, 1e-4), { wag: 0 }); return true;
}
