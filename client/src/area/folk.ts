// Friendly fire (hamilton 2026-12-21): an area's people can be hurt. They run from whoever did it, and so does anyone who
// saw; left alone they walk back and carry on. Beaten, they're gone until you come back from another place. Whoever
// frightened someone runs them, and sends where they are to the others a few times a second.
import { game } from '../core/state';
import { cam } from '../render/scene';
import { $ } from '../core/util';
import { animChar, startAct } from '../entities/character';
import { folk, hurtFx, popFoe, popText, moveBy, send, combat, type Foe } from '../entities/combat';
import { puff } from '../entities/critters';
import { resolve } from '../entities/player';
import { groundY, isSwim } from '../world/terrain';
import { NET } from '../net/room';
import { passable, fallHurts } from './walk';
import { perch, upAt } from './perch';
import { npcs } from './build';
import { isHired } from './merc';
import { movedIn } from '../town/villagers';
import { FOLK_HP } from './doc';
import { AREA, type LiveNpc } from './state';
import { flee, FLEE } from './flee';

interface Person { n: LiveNpc; f: Foe; /** seconds left of running, and of walking home before they're simply there */ run: number; back: number; total: number; /** which way they last ran, and for how long they stick to it */ dir: number; keep: number;
  /** who they run from: '' is you */ by: string; heard: number; to: { x: number; z: number } | null; hitAt: number }
const people = new Map<string, Person>(), gone = new Set<string>();
let visit = '', sendT = 0;
/** Beaten during this visit. */
export const isGone = (id: string): boolean => gone.has(id);
/** Running away, or on the way back: no time to talk. */
export const isScared = (id: string): boolean => { const p = people.get(id); return !!p && (p.run > 0 || p.back > 0); };
const me = () => NET.pid || game.P.id;

function person(n: LiveNpc): Person {
  const bar = document.createElement('div'); bar.className = 'fhp hide'; bar.innerHTML = '<b></b>'; $('#app').appendChild(bar);
  const hp = n.d.hp || FOLK_HP, a = n.c.app || n.d.app || {}, f = { c: n.c, pos: n.pos, yaw: n.yaw, hp, st: 'idle', o: { hp, size: n.d.size }, dodge: 0, block: 0, fl: 0, i: -1, bar, kb: { x: 0, z: 0 }, cols: [n.c.shirt || a.topC || '#ffc93c', '#fff4dc', a.skin || '#f2c9a0', '#fff4dc'] } as unknown as Foe;
  const p: Person = { n, f, run: 0, back: 0, total: 0, dir: 0, keep: 0, by: '', heard: 0, to: null, hitAt: -1e9 };
  f.folk = (dmg, ux, uz) => { p.hitAt = performance.now(); send({ p: [[n.id, 1, dmg, r100(ux), r100(uz)]] }); hurt(p, dmg, ux, uz, ''); };
  return p;
}
const r100 = (v: number) => Math.round(v * 100);
function drop(id: string): void { const p = people.get(id); if (!p) return; p.f.bar.remove(); p.f.st = 'dead'; people.delete(id); }

/** Keeps the list of who can be hurt in step with who's here, and notices when you've come from another place. */
export function folkSync(): void {
  const here = AREA.on ? AREA.id + (AREA.test ? ':' + AREA.rev : '') : ''; if (here !== visit) { visit = here; gone.clear(); for (const id of [...people.keys()]) drop(id); }
  const live = new Set<LiveNpc>(AREA.on && game.mode === 'play' ? npcs : []);
  for (const [id, p] of people) if (!live.has(p.n)) drop(id);
  folk.length = 0;
  for (const n of live) { const moved = movedIn(n.id); if (moved && n.col) { const i = game.colliders.indexOf(n.col); if (i >= 0) game.colliders.splice(i, 1); } if (n.d.safe || n.d.in || gone.has(n.id) || isHired(n.id) || moved) continue; let p = people.get(n.id); if (!p) people.set(n.id, p = person(n)); p.f.yaw = n.yaw; p.f.off = !n.c.g.parent; folk.push(p.f); }
}

function scare(p: Person, by: string): void {
  if (p.run <= 0) { p.total = 0; p.keep = 0; popText('!', p.n.pos.x, p.n.pos.y + 2.15 * p.n.d.size, p.n.pos.z, 'alert'); }
  const c = p.n.col, i = c ? game.colliders.indexOf(c) : -1; if (i >= 0) game.colliders.splice(i, 1);
  p.n.c.emote = null; p.run = FLEE.for; p.back = 0; p.by = by; p.heard = performance.now(); p.to = null;
}
/** by: who did it, '' for you. */
function hurt(p: Person, dmg: number, ux: number, uz: number, by: string): void {
  p.f.hp -= dmg; if (p.f.hp <= 0) { beaten(p, ux, uz); if (!by) send({ p: [[p.n.id, 2, 0, r100(ux), r100(uz)]] }); } else { p.n.c.act = null; startAct(p.n.c, 'hurt'); scare(p, by); p.f.kb = { x: ux * 6, z: uz * 6 }; }
  if (by) return; // whoever did it frightens the others who saw
  for (const q of people.values()) if (q !== p && !gone.has(q.n.id) && q.n.c.g.visible && q.n.pos.distanceTo(p.n.pos) < FLEE.see) scare(q, '');
}
function beaten(p: Person, ux: number, uz: number): void {
  const n = p.n, c = n.col, i = c ? game.colliders.indexOf(c) : -1; if (i >= 0) game.colliders.splice(i, 1);
  gone.add(n.id); if (combat.ME.lockF === p.f) combat.ME.lockF = null; popFoe(p.f, ux, uz); drop(n.id);
}
/** What another player's game says about someone they frightened: [who, 1 hit | 2 beaten | 0 where they are and their health, ...]. */
export function onFolkMsg(m: any): void {
  if (!AREA.on || !Array.isArray(m.p)) return; const by = String(m.by || '?');
  for (const q of m.p.slice(0, 60)) {
    if (!Array.isArray(q)) continue; const p = people.get(String(q[0])); if (!p) continue; const [a, b, c] = [+q[2], +q[3], +q[4]]; if (![a, b, c].every(isFinite)) continue;
    if (q[1] === 1 && a > 0 && a <= 400) { hurtFx(p.f, a, b / 100, c / 100, 0); /* hit by both of you at once: one of you runs them */ const mine = performance.now() - p.hitAt < 600 && me() < by; hurt(p, a, b / 100, c / 100, by); if (mine) p.by = ''; }
    else if (q[1] === 2) beaten(p, b / 100, c / 100);
    else if (q[1] === 0) { if (p.run > 0 && !p.by) continue; if (p.run <= 0) scare(p, by); p.by = by; p.f.hp = Math.min(p.f.o.hp, Math.max(1, c)); p.run = FLEE.for; p.heard = performance.now(); p.to = { x: a / 100, z: b / 100 }; }
  }
}

/** Where someone's feet are: on the ground, up on whatever they were put on, or on the way down from it. Every screen works this out the same way. */
export function feet(n: LiveNpc, dt: number): number {
  const y = n.d.y || 0; if (!y || n.sit) return groundY(n.pos.x, n.pos.z);
  if (!n.up) n.up = upAt(n.pos.x, n.pos.z, y);
  const m = perch(n.up, n.pos.x, n.pos.z, dt), k = fallHurts(m); if (m > 1) puff(n.pos.x, n.pos.z, '#e8dcc0', Math.min(14, 2 + Math.round(m)));
  const p = k ? people.get(n.id) : null; if (p) { const dmg = Math.max(3, Math.round(p.f.o.hp * k)); n.pos.y = n.up.y; hurtFx(p.f, dmg, 0, 0, 0); p.f.hp -= dmg; if (p.f.hp <= 0) beaten(p, 0, 0); else { n.c.act = null; startAct(n.c, 'hurt'); } }
  return n.up.y;
}
const turn = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);
const open = (x0: number, z0: number, x: number, z: number) => { const [a, b] = resolve(x, z, .4); return Math.hypot(a - x, b - z) < .15 && !isSwim(x, z) && passable(x0, z0, x, z); };
/** Someone frightened, each frame. False: nothing's the matter, they can get on with their day. */
export function folkTick(n: LiveNpc, dt: number, home: () => { x: number; z: number }): boolean {
  const p = people.get(n.id); if (!p || (p.run <= 0 && p.back <= 0)) return false;
  const x0 = n.pos.x, z0 = n.pos.z; let speed = 0;
  if (p.run > 0) {
    if (p.by) { // someone else's doing: go where they say
      if (performance.now() - p.heard > 1500) p.run = 0;
      else if (p.to) { const dx = p.to.x - x0, dz = p.to.z - z0, d = Math.hypot(dx, dz), k = d > 6 ? 1 : Math.min(1, dt * 7); n.pos.x += dx * k; n.pos.z += dz * k; }
    } else if (!game.me) p.run = 0;
    else {
      const dx = x0 - game.me.pos.x, dz = z0 - game.me.pos.z, near = Math.hypot(dx, dz) < FLEE.near; p.total += dt; p.run -= near && p.total < FLEE.max ? dt * .3 : dt; p.keep -= dt;
      if (p.keep <= 0) { p.dir = n.up && n.up.y - groundY(x0, z0) > .7 ? Math.atan2(dx, dz) : flee(x0, z0, Math.atan2(dx, dz), open, p.dir); p.keep = .25; /* up on a roof: straight off it */ }
      const v = p.n.c.act ? 1.5 : FLEE.speed; const mx = (Math.sin(p.dir) * v + p.f.kb.x) * dt, mz = (Math.cos(p.dir) * v + p.f.kb.z) * dt; if (n.up && n.up.y - groundY(x0, z0) > .7) { n.pos.x += mx; n.pos.z += mz; } else moveBy(n.pos, mx, mz, .38); const k = Math.exp(-dt * 9); p.f.kb.x *= k; p.f.kb.z *= k;
      tell();
    }
    if (p.run <= 0) { p.run = 0; p.back = n.d.y ? 4 : 45; p.by = ''; }
  } else {
    const h = home(), dx = h.x - x0, dz = h.z - z0, d = Math.hypot(dx, dz); p.back -= dt; const seen = Math.hypot(x0 - cam.position.x, z0 - cam.position.z) < 50;
    if ((d < .5 && !n.d.y) || p.back <= 0 || !seen) {
      if (d > 2 && seen) { puff(x0, z0, '#fff4dc', 8); puff(h.x, h.z, '#fff4dc', 8); }
      p.back = 0; p.f.hp = p.f.o.hp; n.pos.x = h.x; n.pos.z = h.z; if (n.d.y) n.up = upAt(h.x, h.z, n.d.y); if (n.col && !game.colliders.includes(n.col)) game.colliders.push(n.col); n.pose();
    } else if (!n.d.y) { p.keep -= dt; if (p.keep <= 0) { p.dir = flee(x0, z0, Math.atan2(dx, dz), open, p.dir); p.keep = .3; } moveBy(n.pos, Math.sin(p.dir) * 2.6 * dt, Math.cos(p.dir) * 2.6 * dt, .38); }
  }
  speed = Math.hypot(n.pos.x - x0, n.pos.z - z0) / Math.max(dt, 1e-4); if (speed > .4) n.yaw = turn(n.yaw, Math.atan2(n.pos.x - x0, n.pos.z - z0), dt * 12);
  n.pos.y = feet(n, dt); if (gone.has(n.id)) return true; n.x = n.pos.x; n.z = n.pos.z; n.c.g.position.copy(n.pos); n.c.g.rotation.y = n.yaw; animChar(n.c, dt, speed > .4, Math.min(1.3, Math.max(.45, speed / 4.5)));
  return true;
}
/** Where the ones running from you are, for everyone else here. */
function tell(): void {
  const t = performance.now(); if (t < sendT || !NET.on || !game.bots.some((b: any) => b.net)) return; sendT = t + 200;
  const rows = [...people.values()].filter(p => p.run > 0 && !p.by).map(p => [p.n.id, 0, r100(p.n.pos.x), r100(p.n.pos.z), p.f.hp]); for (let k = 0; k < rows.length; k += 25) send({ p: rows.slice(k, k + 25) });
}
