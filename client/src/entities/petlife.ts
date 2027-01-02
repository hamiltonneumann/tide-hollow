// A mind of its own (hamilton 2027-01-02): what your animal gets up to when it isn't fighting, fetching or eating. It runs ahead and waits for
// you, jumps up on rocks, chases butterflies, sniffs at things, says hello to your friends' animals, joins in when you dance or lie down, and
// sleeps in its bed when you're home. What it likes best is its temper (core/temper.ts). Nothing is sent: every game makes it up for itself.
import * as THREE from 'three';
import { game } from '../core/state';
import { RACING } from '../core/races';
import { temperOf, whim, type Whim } from '../core/temper';
import { rockTop } from '../flora/paint';
import { AREA, TOPS } from '../area/state';
import { clear } from '../area/finds';
import { rocks, solidsNear } from '../world/nearby';
import { decorRoom } from '../world/rooms';
import { hostMinutes } from '../world/sky';
import { groundY, isSwim } from '../world/terrain';
import { sfx, sfxVol } from '../audio/sound';
import { addPart, CRIT, puff } from './critters';
import { fighting, foes, moveBy } from './combat';
import { animAnimal } from './animals';
import type { Runner as Away } from './fetch';

type Runner = Away;

type Pose = { sit?: boolean; eat?: boolean; wag?: number; look?: number };
type Stand = (q: Runner, dt: number, v: number, w: Pose) => void;
/** As much as this needs of whoever it belongs to: you, or a friend. */
export interface Owner { pos: THREE.Vector3; yaw: number; /** the emote they're doing */ em: string; /** lying in a bed */ lie: boolean; swim: boolean; /** holding out fruit */ treat: boolean }
interface Mind {
  st: Whim | 'bed' | ''; /** on its way, in the air on the way up, there, or in the air on the way down */ ph: 'go' | 'up' | 'there' | 'down'; /** how long it has been at this part of it */ t: number; /** how long it hasn't got anywhere */ stuck: number;
  x: number; y: number; z: number; /** how it faces once it's there */ face: number; from: THREE.Vector3; /** the bed, butterfly or animal it's about */ ob: any; n: number;
  /** seconds to its next idea */ next: number; /** how fast its friend is going, evened out, and for how long they've walked or stood */ v: number; walked: number; stood: number; ox: number; oz: number; em: string;
  /** how fast asleep it is, 0 to 1, and seconds it's kept awake */ asleep: number; up: number; lids: THREE.Group | null; zs: THREE.Sprite[]; head: number;
}
const minds = new WeakMap<Runner, Mind>();
function mind(q: Runner): Mind {
  const had = minds.get(q); if (had) return had; const m: Mind = { st: '', ph: 'go', t: 0, stuck: 0, x: 0, y: 0, z: 0, face: 0, from: new THREE.Vector3(), ob: null, n: 0, next: 5, v: 0, walked: 0, stood: 0, ox: NaN, oz: NaN, em: '', asleep: 0, up: 0, lids: null, zs: [], head: q.a.head.position.y }; minds.set(q, m); return m;
}
/** For the tests: the one thing it feels like doing, as soon as it can. */
export const urge = (w: Whim | null): void => { force = w; }; let force: Whim | null = null;
/** For the tests: what it's up to. */
export const lifeLook = (q: Runner): string => { const m = minds.get(q); return m?.st ? m.st + ':' + m.ph : ''; };

const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
const off = (q: Runner, x: number, z: number) => Math.hypot(x - q.pos.x, z - q.pos.z);
const say = (q: Runner, up = 1) => sfx('critter', sfxVol(q.pos.x, q.pos.z) * .7, q.s.v * up * (.95 + Math.random() * .1));
const face = (q: Runner, x: number, z: number, dt: number, k = 6) => { q.yaw = turn(q.yaw, Math.atan2(x - q.pos.x, z - q.pos.z), dt * k); };

/* ---------- asleep ---------- */
let Z: THREE.SpriteMaterial | null = null;
function zMat(): THREE.SpriteMaterial {
  if (Z) return Z; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d')!; c.lineJoin = c.lineCap = 'round';
  for (const [w, col] of [[17, '#3a2342'], [8, '#fffaf0']] as const) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(18, 17); c.lineTo(46, 17); c.lineTo(18, 47); c.lineTo(46, 47); c.stroke(); } return Z = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false });
}
const LID = new THREE.SphereGeometry(1, 12, 9), LASH = new THREE.TorusGeometry(1, .17, 5, 12, Math.PI), INK = new THREE.MeshBasicMaterial({ color: '#2a1d30' });
/** Which of its three colours is round its eyes: the main one, unless it says otherwise. */
const ROUND: Partial<Record<string, number>> = { raccoon: 2, hedgehog: 1 };
function lids(q: Runner): THREE.Group {
  const g = new THREE.Group(), e = q.a.eye; q.a.head.add(g); if (!e) return g; const [x, y, z, r] = e, fur = new THREE.MeshToonMaterial({ color: (q.s.coats[q.p.c] || q.s.coats[0]).c[ROUND[q.p.k] ?? 0] });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(LID, fur), k = new THREE.Mesh(LASH, INK); l.scale.set(r * 1.3, r * 1.45, r * 1.05); l.position.set(s * x, y, z); k.scale.set(r, r * .7, r); k.position.set(s * x, y, z + r * .95); k.rotation.z = Math.PI; g.add(l, k); } return g;
}
/** Curls it up when it's asleep, and straightens it out again. Called last thing, once its legs have been moved. */
export function slumber(q: Runner, dt: number): void {
  const m = minds.get(q); if (!m) return; const to = m.ph === 'there' && (m.st === 'bed' || m.st === 'nap') && m.up <= 0 ? 1 : 0, a = q.a;
  if (!to && m.asleep < .01) { if (m.asleep) { m.asleep = 0; a.body.scale.y = 1; for (const l of a.legs) l.scale.y = 1; a.head.position.y = m.head; if (m.lids) m.lids.visible = false; for (const s of m.zs) s.visible = false; } return; }
  const k = m.asleep += (to - m.asleep) * Math.min(1, dt * (to ? 2.5 : 7)), T = game.T, low = a.legY * .66 * k;
  for (const l of a.legs) { l.rotation.x += (-1.4 - l.rotation.x) * k; l.position.y += (a.legY * .34 - l.position.y) * k; l.scale.y = 1 - .55 * k; } // tucked in
  a.body.position.y -= low; a.body.rotation.x *= 1 - k; a.body.scale.y = 1 + Math.sin(T * 1.9) * .03 * k; a.head.position.y = m.head - low * .45; a.head.rotation.x += (.3 - a.head.rotation.x) * k; a.head.rotation.y += (.5 - a.head.rotation.y) * k * .2; a.head.rotation.z += (.14 - a.head.rotation.z) * k; a.tail.rotation.y += (1.15 - a.tail.rotation.y) * k;
  m.lids ||= lids(q); m.lids.visible = k > .6; if (!m.zs.length) for (let i = 0; i < 2; i++) { const s = new THREE.Sprite(zMat()); a.g.add(s); m.zs.push(s); }
  m.zs.forEach((s, i) => { const u = (T * .38 + i * .5) % 1; s.visible = k > .85; s.position.set(.12 + u * .22 + Math.sin(u * 7) * .05, q.s.h / q.s.size * .75 + u * .6, .2); s.scale.setScalar((.1 + u * .13) * Math.min(1, (1 - u) * 5, u * 8) + .001); });
}

/* ---------- where it is, off the ground as well as on it ---------- */
/** Is it up on something, or in the air? */
const aloft = (m: Mind): boolean => !!m.st && (m.ph === 'up' || m.ph === 'down' || m.ph === 'there' && m.y > -1e8);
/** Puts it where it is this frame: up on its rock or its bed, or on the ground like any other time. */
export function pose(q: Runner, dt: number, v: number, w: Pose, stand: Stand): void {
  const m = mind(q); if (!aloft(m)) { stand(q, dt, v, w); return; }
  if (m.ph === 'there') q.pos.y = m.y; q.a.g.position.copy(q.pos); q.a.g.rotation.y = q.yaw; animAnimal(q.a, dt, game.T, v, w); slumber(q, dt);
}
/** Trots towards a spot. Answers how fast it's really going. */
function trot(q: Runner, m: Mind, x: number, z: number, sp: number, dt: number): number {
  const px = q.pos.x, pz = q.pos.z, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if (d < .05) return 0; const s = Math.min(d, Math.min(q.s.run, sp) * dt); q.yaw = turn(q.yaw, Math.atan2(dx, dz), dt * 10); moveBy(q.pos, dx / d * s, dz / d * s, .25);
  if (!game.indoor && !q.s.swims && isSwim(q.pos.x, q.pos.z) && !isSwim(px, pz)) { q.pos.x = px; q.pos.z = pz; } const v = off(q, px, pz) / Math.max(dt, 1e-4); m.stuck = v < .4 ? m.stuck + dt : 0; return v;
}
const NOWHERE = -1e9;
function begin(q: Runner, m: Mind, st: Mind['st'], x: number, z: number, y = NOWHERE, ob: any = null): void { Object.assign(m, { st, ph: 'go', t: 0, stuck: 0, x, y, z, ob, n: 0, face: q.yaw }); }
function part(m: Mind, ph: Mind['ph']): void { m.ph = ph; m.t = 0; m.stuck = 0; }
function leap(q: Runner, m: Mind, ph: 'up' | 'down', x: number, y: number, z: number): void { m.from.copy(q.pos); m.x = x; m.y = y; m.z = z; part(m, ph); say(q, 1.15); }
/** That's enough of that. Up on something, it jumps down first. */
function done(q: Runner, m: Mind, o?: Owner): void {
  if (o && aloft(m)) {
    if (m.ph === 'down') return; const a = Math.atan2(o.pos.x - q.pos.x, o.pos.z - q.pos.z);
    for (let i = 0; i < 8; i++) for (const d of [1.1, 1.6, 2.1]) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .7, x = q.pos.x + Math.sin(b) * d, z = q.pos.z + Math.cos(b) * d; if (game.indoor ? roomy(x, z) : clear(x, z)) return leap(q, m, 'down', x, groundY(x, z), z); }
  }
  m.st = ''; m.ob = null; m.y = NOWHERE; m.next = temperOf(q.p).every * (.7 + Math.random() * .6); q.still = 0;
}
/** Free floor, indoors. */
const roomy = (x: number, z: number): boolean => { const R = game.RM; return !!R && Math.abs(x - R.x) < R.W / 2 - .5 && Math.abs(z - R.z) < R.D / 2 - .5 && !solidsNear(x, z).some(c => Math.hypot(c.x - x, c.z - z) < c.r + .25); };
/** Something more important has come up. */
export function drop(q: Runner): void { const m = minds.get(q); if (m?.st) done(q, m); }
/** You made a fuss of it, or fed it: it lifts its head, and stays awake for a while. */
export function stir(q: Runner, secs = 5): void { mind(q).up = secs; }
/** So happy it has to run round you. */
export function delight(q: Runner): void { const m = mind(q); if (!m.st && !game.indoor) begin(q, m, 'zoom', 0, 0); }

/* ---------- what there is to do ---------- */
/** Something near there to jump up on: a rock on an island, or anything solid and not too tall out in a world. */
function ledge(x: number, z: number, far: number): { x: number; y: number; z: number } | null {
  const fits = (px: number, pz: number, y: number) => { const up = y - groundY(px + .01, pz); return up > .2 && up < 1.5; }, out: { x: number; y: number; z: number }[] = [];
  if (!AREA.on) for (const r of rocks) { if (r.r < .38 || Math.hypot(r.x - x, r.z - z) > far) continue; const y = rockTop(r.x, r.z); if (y !== null && fits(r.x, r.z, y)) out.push({ x: r.x, y, z: r.z }); }
  else for (const c of solidsNear(x, z)) { if (!c.hop || c.r < .3 || Math.hypot(c.x - x, c.z - z) > far || out.length > 3) continue; const y = TOPS.at(c.x, c.z, groundY(c.x, c.z) + 1.6); if (fits(c.x, c.z, y)) out.push({ x: c.x, y, z: c.z }); }
  return out.length ? out[Math.floor(Math.random() * out.length)] : null;
}
const flying = (b: any, o: Owner): boolean => b.on && b.q.visible && Math.hypot(b.x - o.pos.x, b.z - o.pos.z) < 10;
/** A clear run ahead of them, as far as there is one. */
function ahead(o: Owner, v: number): { x: number; z: number } | null {
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw); let at: { x: number; z: number } | null = null;
  for (let d = 2; d <= 4.5 + v; d += 1.2) { const x = o.pos.x + s * d, z = o.pos.z + c * d; if (!clear(x, z) || Math.abs(groundY(x, z) - o.pos.y) > 1.6) break; if (d > 4) at = { x, z }; } return at;
}
/** Something worth a sniff, and where to stand for it. */
function smell(q: Runner, o: Owner): { x: number; z: number; ob: any } | null {
  const all = [...solidsNear(o.pos.x, o.pos.z), ...game.trees].filter(c => Math.hypot(c.x - o.pos.x, c.z - o.pos.z) < 7); for (let i = 0; i < 6 && all.length; i++) {
    const c = all[Math.floor(Math.random() * all.length)], a = Math.atan2(q.pos.x - c.x, q.pos.z - c.z), r = Math.min(1.6, c.r || .4) + .6, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (clear(x, z)) return { x, z, ob: { x: c.x, z: c.z } };
  } return null;
}
function idea(q: Runner, m: Mind, o: Owner, others: Iterable<Runner>): void {
  const can: Whim[] = [], t = temperOf(q.p), walking = m.walked > 1.2, ax = walking ? o.pos.x + Math.sin(o.yaw) * 6 : o.pos.x, az = walking ? o.pos.z + Math.cos(o.yaw) * 6 : o.pos.z;
  const up = ledge(ax, az, walking ? 4.5 : 7.5), on = walking && q.s.run > m.v + .8 ? ahead(o, m.v) : null, fly = CRIT.bf.find(b => flying(b, o)), nose = walking ? null : smell(q, o); let pal: Runner | null = null; for (const p of others) if (p !== q && off(q, p.pos.x, p.pos.z) < 8 && !minds.get(p)?.st) pal = p;
  if (up) can.push('rock'); if (on) can.push('ahead'); if (!walking) { if (fly) can.push('fly'); if (nose) can.push('sniff'); if (pal) can.push('greet'); can.push('zoom'); if (m.stood > 14) can.push('nap'); }
  const w = force ? can.includes(force) ? force : null : whim(t, can, Math.random()); m.next = 2; if (!w) return;
  if (w === 'rock') begin(q, m, w, up!.x, up!.z, up!.y); else if (w === 'ahead') begin(q, m, w, on!.x, on!.z); else if (w === 'sniff') begin(q, m, w, nose!.x, nose!.z, NOWHERE, nose!.ob); else begin(q, m, w, q.pos.x, q.pos.z, NOWHERE, w === 'fly' ? fly : pal);
  if (w === 'ahead' || w === 'zoom' || w === 'fly') { say(q, 1.25); puff(q.pos.x, q.pos.z, '#fff4dc', 4); }
}

/* ---------- its bed ---------- */
/** Where it can sleep in the house you're in, the best first: a pet bed, a hay bed, or the foot of the big one. x and z are from the middle of the thing. */
const BEDS: Record<string, { x: number; y: number; z: number; turn: number }> = { petBed: { x: 0, y: .13, z: 0, turn: .35 }, 'p:hay': { x: 0, y: 1.2, z: 0, turn: .5 }, bed: { x: .3, y: .63, z: .82, turn: -Math.PI / 2 } };
const taken = new WeakMap<THREE.Object3D, Runner>();
const sleeps = (b: THREE.Object3D, q: Runner): boolean => { const w = taken.get(b), m = w && minds.get(w); return !!w && w !== q && !!w.a.g.parent && m!.st === 'bed' && m!.ob === b; };
const atHome = (): boolean => { const h = game.indoor?.h as any; return !!h && !h.npc && !h.townhall && !h.shop; };
function bedtime(q: Runner, m: Mind): boolean {
  const room = decorRoom(); if (!room || !atHome()) return false;
  for (const k of Object.keys(BEDS)) for (const b of room.children) {
    if (b.userData.furn !== k || sleeps(b, q)) continue; const at = BEDS[k], s = b.scale.x, c = Math.cos(b.rotation.y), n = Math.sin(b.rotation.y);
    begin(q, m, 'bed', room.position.x + b.position.x + (at.x * c + at.z * n) * s, room.position.z + b.position.z + (at.z * c - at.x * n) * s, room.position.y + b.position.y + at.y * s, b); m.face = b.rotation.y + at.turn; taken.set(b, q); return true;
  } return false;
}

/* ---------- each frame ---------- */
/** Its own business this frame, if it has any. True while it does, so it isn't following. */
export function lifeTick(q: Runner, o: Owner, others: Iterable<Runner>, dt: number, stand: Stand): boolean {
  const m = mind(q), mv = Number.isFinite(m.ox) ? Math.min(12, Math.hypot(o.pos.x - m.ox, o.pos.z - m.oz) / Math.max(dt, 1e-3)) : 0; m.ox = o.pos.x; m.oz = o.pos.z; m.v += (mv - m.v) * Math.min(1, dt * 6); m.up = Math.max(0, m.up - dt);
  if (m.v > 1) { m.walked += dt; m.stood = 0; } else { m.stood += dt; if (m.stood > .5) m.walked = 0; }
  const gap = off(q, o.pos.x, o.pos.z), em = o.lie ? 'sleep' : o.em, news = em !== m.em; m.em = em;
  if (gap > 14 || RACING.on || AREA.test || o.swim || foes.some(f => fighting(f) && Math.hypot(f.pos.x - o.pos.x, f.pos.z - o.pos.z) < 18) || m.st && m.st !== 'bed' && m.st !== 'nap' && game.indoor || m.st === 'bed' && !(m.ob.parent && m.ob.parent === decorRoom())) { if (m.st) done(q, m); return false; }
  // it joins in with you
  if (news && em && em !== 'sit') { if (em === 'sleep') { if (m.st !== 'bed') { if (aloft(m)) done(q, m, o); else if (!bedtime(q, m)) { begin(q, m, 'nap', 0, 0); part(m, 'there'); } } } else if (!m.st) { q.a.hop = em === 'wave' || em === 'takebow' ? .7 : 1.4; q.still = 0; say(q, 1.2); if (!game.indoor && (em === 'dance' || em === 'spin' || em === 'cheer')) begin(q, m, 'zoom', 0, 0); } }
  if (o.treat && m.st && m.ph !== 'down' && m.st !== 'bed') done(q, m, o); // is that for me?
  if (!m.st) {
    if (o.treat || (m.next -= dt) > 0 && !force && !(game.indoor && em === 'sleep')) return false; const late = hostMinutes() < 330 || hostMinutes() > 1230;
    if (game.indoor) { if (!late && m.stood < 2 && em !== 'sleep' || !bedtime(q, m)) m.next = 2; } else if (m.walked > 1.2 || m.stood > 2.5) { if (late && m.stood > 9) { begin(q, m, 'nap', 0, 0); part(m, 'there'); } else idea(q, m, o, others); }
    if (!m.st) return false;
  }
  live(q, m, o, gap, dt, stand); return !!m.st;
}
function live(q: Runner, m: Mind, o: Owner, gap: number, dt: number, stand: Stand): void {
  m.t += dt; q.still = 0; let v = 0; const w: Pose = { wag: .6 }, there = m.ph === 'there';
  if (m.ph === 'up' || m.ph === 'down') {
    const k = Math.min(1, m.t / .42), f = m.from, top = m.ph === 'up' ? .45 : .25; q.pos.set(f.x + (m.x - f.x) * k, f.y + (m.y - f.y) * k + Math.sin(k * Math.PI) * top, f.z + (m.z - f.z) * k); face(q, m.x, m.z, dt, 14); pose(q, dt, 4, w, stand); if (k < 1) return;
    if (m.ph === 'down') { puff(q.pos.x, q.pos.z, '#fff4dc', 3); return done(q, m); } part(m, 'there'); if (m.st === 'rock') q.a.hop = .35; return;
  }
  const look = () => { const a = Math.atan2(o.pos.x - q.pos.x, o.pos.z - q.pos.z) - q.yaw; w.look = Math.max(-.9, Math.min(.9, Math.atan2(Math.sin(a), Math.cos(a)))); };
  switch (m.st) {
    case 'rock': case 'bed': {
      const d = off(q, m.x, m.z), bed = m.st === 'bed';
      if (!there) { v = trot(q, m, m.x, m.z, bed ? 2.6 : Math.max(5, m.v + 3), dt); if (d < 1.35 || m.stuck > .5 && d < 2.6) return leap(q, m, 'up', m.x, m.y, m.z); if (m.stuck > 1.2 || m.t > 9 || gap > 12) return done(q, m); break; }
      if (bed) { q.yaw = turn(q.yaw, m.face, dt * 3); if (m.up > 0) { look(); w.wag = 1; } else w.wag = 0; break; }
      // up there it sits and waits, and comes down once you've come by, gone on, or been long about it
      face(q, o.pos.x, o.pos.z, dt, 4); w.sit = m.t > .6 && q.a.hop <= 0; w.wag = gap < 4 ? 1 : .3; if (m.t > 1 && m.n < 1 && gap > 3) { m.n = 1; q.a.hop = .7; say(q, 1.2); }
      if (gap > 9.5 || m.t > 2 && m.walked > .4 && gap < 2.2 || m.t > 16) done(q, m, o); break;
    }
    case 'ahead':
      if (!there) { v = trot(q, m, m.x, m.z, m.v + 3.5, dt); if (off(q, m.x, m.z) < .4 || m.stuck > .5 || m.t > 4) { part(m, 'there'); q.a.hop = .7; say(q, 1.25); } break; }
      face(q, o.pos.x, o.pos.z, dt, 9); w.wag = 1; w.sit = m.t > 1.6; if (gap < 2 || gap > 9.5 || m.t > 7) { if (gap < 2) q.a.hop = .5; done(q, m); } break;
    case 'fly': {
      const b = m.ob; if (!flying(b, o) || m.t > 11 || m.n >= 3 || m.walked > 1) return done(q, m); const d = off(q, b.x, b.z);
      if (m.up > 0) { face(q, b.x, b.z, dt); w.eat = false; } else if (d > .55) { v = trot(q, m, b.x, b.z, 3.6, dt); if (m.stuck > 1) return done(q, m); }
      else { m.n++; m.up = .9; q.a.hop = .7; say(q, 1.35); const a = Math.random() * 6.283; b.y += .5; b.tx = b.x + Math.cos(a) * 3.5; b.tz = b.z + Math.sin(a) * 3.5; } break; // it jumps, and the butterfly is off again
    }
    case 'sniff':
      if (!there) { v = trot(q, m, m.x, m.z, 2.4, dt); if (off(q, m.x, m.z) < .3 || m.stuck > .5) part(m, 'there'); else if (m.t > 6) done(q, m); break; }
      face(q, m.ob.x, m.ob.z, dt); w.eat = m.t < 2.2; if (m.t > 2.2 && !m.n) { m.n = 1; if (Math.random() < .35) { q.a.hop = .5; say(q); addPart(q.pos.x, q.pos.y + q.s.h, q.pos.z, 0, .7, 0, .9, '#ffe27a', .8, true); } } if (m.t > 3 || m.walked > 1) done(q, m); break;
    case 'zoom': {
      const a = Math.atan2(q.pos.x - o.pos.x, q.pos.z - o.pos.z) + .75; v = trot(q, m, o.pos.x + Math.sin(a) * 2.3, o.pos.z + Math.cos(a) * 2.3, 7, dt); if (m.t > 3.2 || m.stuck > .6) { q.a.hop = .7; done(q, m); } break;
    }
    case 'greet': {
      const p = m.ob as Runner, d = off(q, p.pos.x, p.pos.z); if (!p.a.g.parent || d > 11 || m.walked > 1) return done(q, m);
      if (!there) { if (d > .95) { v = trot(q, m, p.pos.x, p.pos.z, 3.2, dt); if (m.stuck > 1 || m.t > 7) return done(q, m); } else { part(m, 'there'); q.a.hop = .6; say(q, 1.2); p.a.hop = .6; p.still = 0; for (let i = 0; i < 4; i++) addPart((q.pos.x + p.pos.x) / 2, q.pos.y + .6, (q.pos.z + p.pos.z) / 2, Math.random() - .5, .9, Math.random() - .5, .9, '#ff8fc7', .8, true); } }
      else { face(q, p.pos.x, p.pos.z, dt); w.wag = 1; if (m.t > 2) done(q, m); } break;
    }
    case 'nap': w.wag = 0; if (m.v > 1 || gap > 6) { q.a.hop = .4; return done(q, m); } break; // it wakes up when you get going
  }
  pose(q, dt, v, w, stand);
}
