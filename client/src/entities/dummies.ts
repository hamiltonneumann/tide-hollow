// Scarecrow test dummies (hamilton 2026-12-29): everything you can do to an enemy works on one: lock-on, combos, jump attacks,
// arrows, runes, sneak attacks, perks and a Feral companion. It never fights back, gives nothing, and doesn't wear your weapon
// out. Beaten, it bursts, and stands again DUMMY.back seconds later. Everyone on the island hits the same one: blows go out as
// they land, and each game keeps count. What it looks like is world/dummy.ts.
import * as THREE from 'three';
import { game } from '../core/state';
import { DUMMY } from '../core/dummy';
import { $, clamp } from '../core/util';
import { AREA } from '../area/state';
import { sfx, sfxVol } from '../audio/sound';
import { DUMMY_COLS } from '../world/dummy';
import { dummies, hurtFx, popFoe, runeFoe, runeOff, send, type Foe } from './combat';
import { puff } from './critters';

interface Straw { id: string; f: Foe; g: THREE.Group; /** how far it leans, and how fast that changes */ lx: number; lz: number; vx: number; vz: number; /** the way the last blow threw it */ ux: number; uz: number; /** 0 to 1 as it stands up again */ grow: number }
const all = new Map<string, Straw>(); let slots = 0;
const r100 = (v: number) => Math.round(v * 100);

function stand(e: any): Straw {
  const c = e.g.userData.dummy, bar = document.createElement('div'); bar.className = 'fhp hide'; bar.innerHTML = '<b></b>'; $('#app').appendChild(bar);
  const f = { c, pos: e.g.position, yaw: e.d.rot || 0, hp: DUMMY.hp, st: 'idle', t: 0, o: { hp: DUMMY.hp, /* an ordinary enemy, as far as runes and perks go */ base: 60, size: 1, name: '' }, dodge: 0, block: 0, fl: 0, jy: 0, stun: 0, i: 200 + slots++ % 100, bar, kb: { x: 0, z: 0 }, vel: { x: 0, z: 0 }, dash: 0, hits: [], cols: DUMMY_COLS } as unknown as Foe;
  const s: Straw = { id: e.d.id, f, g: e.g, lx: 0, lz: 0, vx: 0, vz: 0, ux: 0, uz: 1, grow: 1 };
  f.dummy = { hitT: -1e9, burn: d => blow(s, d, 0, 0, true) }; f.folk = (dmg, ux, uz) => blow(s, dmg, ux, uz, true); return s;
}
function drop(s: Straw): void { runeOff(s.f); s.f.st = 'dead'; s.f.bar.remove(); all.delete(s.id); }

/** A blow landing on it. mine: yours, so the others hear about it. */
function blow(s: Straw, dmg: number, ux: number, uz: number, mine: boolean): void {
  const f = s.f; if (f.st === 'dead') return; f.hp -= dmg; f.dummy!.hitT = game.T;
  if (mine) send({ p: [[s.id, 1, dmg, r100(ux), r100(uz)]] });
  if (ux || uz) { const k = clamp(2.5 + dmg * .09, 3, 8); s.ux = ux; s.uz = uz; s.vx += ux * k; s.vz += uz * k; }
  if (f.hp <= 0) { fall(s); if (mine) send({ p: [[s.id, 2, 0, r100(ux), r100(uz)]] }); }
}
function fall(s: Straw): void { const f = s.f; runeOff(f); f.hp = 0; f.st = 'dead'; f.t = 0; f.down = 0; popFoe(f, s.ux, s.uz); }
/** Is this one on its feet? */
export const strawUp = (id: string): boolean => { const s = all.get(id); return !!s && s.f.st !== 'dead' && !s.f.off; };
/** An islander's blow (town/errands.ts). Every game works those out from the shared clock, so nothing is sent. */
export function strawHit(id: string, dmg: number, ux: number, uz: number): void { const s = all.get(id); if (!s || !strawUp(id)) return; hurtFx(s.f, dmg, ux, uz, 0); sfx('whack', .5 * sfxVol(s.f.pos.x, s.f.pos.z)); blow(s, dmg, ux, uz, false); }
/** What someone else on the island did to one: [which, 1 hit | 2 beaten, damage, direction x and z]. */
export function onDummyMsg(m: any): void {
  if (AREA.on || !Array.isArray(m.p)) return;
  for (const q of m.p.slice(0, 60)) {
    if (!Array.isArray(q)) continue; const s = all.get(String(q[0])), [dmg, x, z] = [+q[2], +q[3] / 100, +q[4] / 100]; if (!s || s.f.st === 'dead' || ![dmg, x, z].every(isFinite)) continue;
    if (q[1] === 1 && dmg > 0 && dmg <= 1000) { hurtFx(s.f, dmg, x, z, 0); blow(s, dmg, x, z, false); } else if (q[1] === 2) { s.ux = x; s.uz = z; fall(s); }
  }
}

const AX = new THREE.Vector3();
/** Each frame, before the fighting (combatTick). */
export function dummiesTick(dt: number): void {
  const on = !AREA.on && !!game.island && game.mode === 'play', here = new Map<string, any>(); dummies.length = 0;
  if (on) for (const e of game.objList) if (e.d.k === 'dummy') here.set(e.d.id, e);
  for (const s of [...all.values()]) if (here.get(s.id)?.g !== s.g) drop(s);
  for (const [id, e] of here) {
    let s = all.get(id); if (!s) all.set(id, s = stand(e)); const f = s.f; f.yaw = e.d.rot || 0; f.off = !!game.indoor; if (!game.indoor) dummies.push(f); else f.bar.classList.add('hide');
    if (f.st === 'dead') {
      f.t += dt; if (f.t < DUMMY.back) continue;
      f.st = 'idle'; f.hp = f.o.hp; f.dummy!.hitT = -1e9; s.lx = s.lz = s.vx = s.vz = 0; s.grow = 0; f.c.g.visible = true; puff(f.pos.x, f.pos.z, DUMMY_COLS[0], 12); sfx('blip3', .6 * sfxVol(f.pos.x, f.pos.z));
    }
    runeFoe(f, dt); if ((f.st as string) === 'dead') continue; // a burn can be the end of it
    if (f.hp < f.o.hp && game.T - f.dummy!.hitT > DUMMY.rest) f.hp = Math.min(f.o.hp, f.hp + f.o.hp * dt); // left alone: as good as new
    sway(s, dt);
  }
}
/** It rocks on its post like a spring. Frozen, it holds still; knocked down, it lies there. */
function sway(s: Straw, dt: number): void {
  const f = s.f, b = f.c.g as THREE.Group; s.vx += f.kb.x * .35; s.vz += f.kb.z * .35; f.kb.x = f.kb.z = 0;
  if ((f.frz || 0) <= 0) {
    const down = (f.down || 0) > 0, tx = down ? s.ux * 1.4 : 0, tz = down ? s.uz * 1.4 : 0, slow = (f.slow || 0) > 0 ? .5 : 1, t = dt * slow;
    s.vx += ((tx - s.lx) * 150 - s.vx * 9) * t; s.vz += ((tz - s.lz) * 150 - s.vz * 9) * t; s.lx += s.vx * t; s.lz += s.vz * t;
    const l = Math.hypot(s.lx, s.lz), top = down ? 1.45 : .75; if (l > top) { s.lx *= top / l; s.lz *= top / l; }
  }
  const l = Math.hypot(s.lx, s.lz), c = Math.cos(f.yaw), n = Math.sin(f.yaw), x = s.lx * c - s.lz * n, z = s.lx * n + s.lz * c; // the lean as the dummy itself sees it
  if (l > 1e-4) b.quaternion.setFromAxisAngle(AX.set(z / l, 0, -x / l), l); else b.quaternion.identity();
  s.grow = Math.min(1, s.grow + dt / .4); const k = s.grow, y = k < 1 ? 1 + Math.sin(k * Math.PI) * .18 : 1; b.scale.set(k < 1 ? .4 + .6 * k : 1, k < 1 ? k * y : 1, k < 1 ? .4 + .6 * k : 1);
}
