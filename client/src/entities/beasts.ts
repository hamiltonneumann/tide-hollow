// How the enemies that aren't ninjas move and fight (what they are is in core/beasts.ts, their bodies in beastbody.ts).
// combat.ts runs them with the others: it notices you, chases, knocks back, pays out. What's special to each is here. As with
// every enemy, the player in the lowest slot decides what they do and tells the rest (ev), and each player checks the blows
// against themselves.
import * as THREE from 'three';
import { game } from '../core/state';
import { BEASTS, BOLT, CLOUD, HEAP, LAMP, LID, MINI, QUAKE, QUEEN, STONE, TAKE, TAKE_ACTS, AIMED, TIDE, grabs, lampOf, stageOf, type BeastKind, type BeastPart, type How } from '../core/beasts';
import { clamp } from '../core/util';
import { store } from '../save/store';
import { scene } from '../render/scene';
import { view } from '../camera/view';
import { groundY, isSwim } from '../world/terrain';
import { walkable } from '../world/grid';
import { inPeace } from '../area/state';
import { mercHit } from '../area/merc';
import { sfx, sfxVol, rr } from '../audio/sound';
import { puff, spark, splash } from './critters';
import { beastBody } from './beastbody';
import { bolt, boltBack, cloud, wave } from './beastmagic';
import { cutWeb, layWebs, onWeb, sinkAt, spit, webs, wrapMe, zap } from './bossmagic';
import { endTake, layPits, takeEv, takeFight, takeHurt, takeLand, takePose } from './takeapart';
import { combat, ev, fighting, foeHits, foes, hurtMe, isHost, myId, popText, purse, send, spawnCoins, visible, type Foe, type Tgt } from './combat';

const sin = Math.sin, PI = Math.PI, ang = (a: number) => Math.atan2(sin(a), Math.cos(a)), ez = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** What one of them keeps besides what every enemy does. */
export interface Beast {
  k: BeastKind; part: BeastPart; n: Record<string, THREE.Object3D>; /** how each part stands when it isn't moving */ rest: Record<string, { p: THREE.Vector3; q: THREE.Quaternion }>;
  /** its height, for the health bar */ top: number;
  /** a Puddlet's two halves (their places in foes) */ kids?: number[]; /** who it belongs with */ gang: string;
  /** where a belly flop comes down */ at: { x: number; z: number }; mark: THREE.Mesh | null;
  /** how far through a hop */ hop: number; /** 0 standing, 1 in a heap, and for how long */ heap: number; down: number;
  /** blows on the lid, when the last one was, and how long it stays knocked aside */ rung: number; rang: number; open: number;
  /** seconds left of running: scared, or off with your coins */ panic: number; away: number; /** seconds in which nothing hurts it */ safe: number;
  /** a Stonewing being looked at, and how long since anyone did */ stone: boolean; alone: number; /** cuts left in Grumbolt's club */ club: number; /** a Hexcowl's next vanishing, and its magic so far */ hide: number; cast: number;
  /** who's throwing it */ by: number;
  /** Queen Silkmaw's broken legs, and how far the next one is gone */ legs: number; crack: number; /** the parts knocked off one you take apart, a bit for each */ off: number; /** seconds it's stuck in, or down on, what it spilt itself; how far it has sunk or fallen over; and the puddle it set off from */ slip: number; sink: number; skip: number; /** how many puddles it has made */ spilt: number; /** which colour The Hollow's light is, and seconds until it changes, it calls for help, and lightning strikes */ lamp: number; lampT: number; callT: number; zapT: number;
  /** coins in its sack, and how many of those are this player's */ sack: number; mine: number; t: number;
}
/** How long each attack lasts, when it lands, and how close it has to be. */
const ACTS: Record<string, { d: number; hit: number; from: number }> = { flop: { d: 1.65, hit: .9, from: 4.4 }, bonk: { d: 1.15, hit: .55, from: 1.85 }, poke: { d: 1, hit: .45, from: 1.8 }, grab: { d: .85, hit: .38, from: 2 },
  puff: { d: 1.5, hit: .75, from: 2.3 }, swoop: { d: 1.7, hit: 1.1, from: 11 }, cast: { d: 1.4, hit: .8, from: 11 }, quake: { d: 2.7, hit: 1, from: 4.4 }, pound: { d: 1.3, hit: .6, from: 2 }, throw: { d: 1.2, hit: .65, from: 13 }, thrown: { d: 1.9, hit: 1.2, from: 0 },
  stab: { d: 1.25, hit: .6, from: 1.9 }, spit: { d: 1.2, hit: .6, from: 12 }, climb: { d: 3.5, hit: QUEEN.drop, from: 14 }, slam: { d: 2.3, hit: 1.15, from: 6 }, sweep: { d: 1.7, hit: .8, from: 2 }, call: { d: 2, hit: 1.1, from: 99 }, ...TAKE_ACTS };
/** A belly flop crouches this long before it leaps, and you can see where it's going to land. */
const CROUCH = .55;
/** A thrown Grubbin is held this long first. */
const HELD = .65;
const attackOf = (b: Beast) => b.k === 'capling' ? 'puff' : b.k === 'stonewing' ? 'swoop' : b.k === 'hexcowl' ? 'cast' : b.k === 'grumbolt' ? b.club > 0 ? 'quake' : 'pound' : b.k === 'puddlet' ? 'flop' : b.k === 'bones' ? 'bonk' : b.part === 'lid' ? 'poke' : 'grab';

export function makeBeast(k: BeastKind, part: BeastPart, gang: string): { c: any; b: Beast } {
  const c = beastBody(k, part), rest: Beast['rest'] = {}; for (const [id, o] of Object.entries(c.n)) rest[id] = { p: o.position.clone(), q: o.quaternion.clone() };
  return { c, b: { k, part, n: c.n, rest, top: { puddlet: 1.05, bones: 1.6, grubbin: 1.5, capling: 1.55, stonewing: 1.75, hexcowl: 2.3, grumbolt: 3.4, silkmaw: 3.5, hollow: 6.4, dustail: 3, clatter: 3.6, duchess: 3.6, klonk: 3.9, knotroot: 3.7, marktwo: 3.7, lantern: 3.3, inkbeard: 3.8 }[k], gang, at: { x: 0, z: 0 }, mark: null, hop: Math.random(), heap: 0, down: 0, rung: 0, rang: 0, open: 0, panic: 0, away: 0, safe: 0, stone: k === 'stonewing', alone: 0, club: QUAKE.club, hide: 0, cast: 0, by: -1, legs: 0, crack: 0, off: 0, slip: 0, sink: 0, skip: -1, spilt: 0, lamp: 1, lampT: LAMP.for, callT: 0, zapT: 3, sack: 0, mine: 0, t: Math.random() * 9 } };
}
/** Back as it was: a new one where a beaten one stood. */
export function resetBeast(f: Foe): void { const b = f.b!; b.heap = b.down = b.rung = b.open = b.panic = b.away = b.sack = b.safe = b.alone = b.hide = b.legs = b.crack = b.off = b.slip = b.sink = b.callT = 0; endTake(f); layPits(f); b.lamp = 1; b.lampT = LAMP.for; b.club = QUAKE.club; if (b.k === 'silkmaw') layWebs(f); b.stone = b.k === 'stonewing'; b.mine = 0; unmark(b); }
/** Taken away with the area. Coins of yours that are still in its sack come back to you. */
export function endBeast(f: Foe): void { const b = f.b!; unmark(b); endTake(f); if (b.mine) { purse(b.mine); b.mine = 0; } }

/* ---------- where a belly flop will land ---------- */
const MARK_G = new THREE.RingGeometry(.86, 1, 32).rotateX(-PI / 2);
export function mark(f: Foe, col = '#1b9fd0'): void {
  const b = f.b!; unmark(b); b.mark = new THREE.Mesh(MARK_G, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, depthWrite: false })); b.mark.renderOrder = 2;
  b.mark.position.set(b.at.x, groundY(b.at.x, b.at.z) + .06, b.at.z); scene.add(b.mark);
}
export function unmark(b: Beast): void { if (b.mark) { scene.remove(b.mark); (b.mark.material as THREE.Material).dispose(); b.mark = null; } }

/* ---------- the lid ---------- */
/** Is the pot lid in the way of a blow from this side? It's down while it stabs at you, once it's been knocked aside, and until it has seen you. */
export function lidUp(f: Foe, ux: number, uz: number): boolean {
  const b = f.b!; return b.part === 'lid' && fighting(f) && !f.c.act && b.open <= 0 && b.panic <= 0 && Math.abs(ang(Math.atan2(-ux, -uz) - f.yaw)) < LID.wide;
}
/** Someone's blow rang on the lid. Enough of them, and it's knocked aside (decided where the enemies are run). */
export function lidRing(f: Foe): void {
  const b = f.b; if (!b || b.part !== 'lid' || f.st === 'dead') return; if (!isHost()) { send({ h: [f.i, 1, 0, 0, 0, 0, 'lid'] }); return; }
  b.rung = game.T - b.rang < LID.gap ? b.rung + 1 : 1; b.rang = game.T; f.cd = Math.max(f.cd, .35); if (b.rung >= LID.blows) { b.rung = 0; f.stun = LID.open; ev('ld', f); }
}

/* ---------- what they do ---------- */
const hear = (f: Foe) => Math.max(.3, sfxVol(f.pos.x, f.pos.z)), say = (f: Foe, t: string) => popText(t, f.pos.x, f.pos.y + f.b!.top * f.o.size + .45, f.pos.z, 'alert');
/** Something one of them did, on every screen. True if it was one of theirs. */
export function beastEv(k: string, f: Foe, a: any[]): boolean {
  const b = f.b; if (!b) return false; const c = f.c; if (TAKE[b.k] && takeEv(k, f, a)) return true;
  if (k === 'ba') { // an attack begins
    const id = String(a[0]), A = ACTS[id]; if (!A) return true; if (id === 'flop' || id === 'thrown') { b.at = { x: +a[1] || 0, z: +a[2] || 0 }; b.by = id === 'thrown' ? a[3] | 0 : -1; mark(f); } if (id === 'thrown') say(f, 'Wheee!');
    if (id === 'slam' || id === 'spit') { b.at = { x: +a[1] || 0, z: +a[2] || 0 }; b.by = a[3] | 0; if (id === 'slam') mark(f, '#e8433f'); } if (AIMED.has(id)) { b.at = { x: +a[1] || 0, z: +a[2] || 0 }; mark(f, '#e8433f'); } if (id === 'call') say(f, 'Rise!');
    c.act = { k: 'b:' + id, t: 0, dur: A.d, hitT: A.hit, hit: false, onHit: () => land(f, id) }; sfx('swish', hear(f) * .6, .7);
  } else if (k === 'hp') { f.st = 'heap'; f.t = 0; b.down = 0; b.safe = HEAP.falls; c.act = null; unmark(b); say(f, 'Smash the skull!'); puff(f.pos.x, f.pos.z, '#e9dcc6', 10); sfx('whack', hear(f), .6); sfx('land', hear(f), 1.4); }
  else if (k === 'ri') { f.st = 'fight'; f.t = 0; f.hp = Math.round(f.o.hp * HEAP.back); say(f, 'Rattle rattle!'); sfx('whack', hear(f) * .7, 1.8); }
  else if (k === 'sp') { // in two
    f.st = 'dead'; f.t = 0; c.act = null; unmark(b); c.g.visible = false; f.bar.classList.add('hide'); splash(f.pos.x, f.pos.z, 14); sfx('step_water', hear(f), .8); sfx('pop', hear(f), 1.3); popText('Split!', f.pos.x, f.pos.y + 1.6, f.pos.z, 'alert');
    const ux = +a[0] || 0, uz = +a[1] || 0; (b.kids || []).forEach((i, n) => { const q = foes[i], e = n ? 1 : -1; if (!q) return; resetBeast(q); q.b!.safe = MINI.safe; q.pos.set(f.pos.x - uz * e * .5, f.pos.y, f.pos.z + ux * e * .5); q.nx = q.pos.x; q.nz = q.pos.z; q.yaw = f.yaw; q.hp = q.o.hp; q.st = 'fight'; q.who = f.who; q.cd = .8 + n * .7; q.stun = .35; q.lost = 0; q.kb = { x: (ux * .6 - uz * e) * 6, z: (uz * .6 + ux * e) * 6 }; q.c.act = null; q.c.g.visible = true; });
  } else if (k === 'ld') { b.open = LID.open; c.act = null; say(f, 'Clang!'); for (let i = 0; i < 8; i++) spark(f.pos.clone().setY(f.pos.y + .8)); sfx('whack', hear(f), 1.5); }
  else if (k === 'pn') { b.panic = 4 + (f.i % 4) * .5; c.act = null; f.st = 'fight'; say(f, 'Eek!'); }
  else if (k === 'sf') b.stone = !!a[0];
  else if (k === 'sn') { f.st = 'fight'; f.t = 0; }
  else if (k === 'dn') { b.open = b.k === 'stonewing' ? STONE.down : BOLT.stun; b.stone = false; c.act = null; if (b.k === 'silkmaw') { b.open = QUEEN.down; unmark(b); } say(f, b.k === 'stonewing' ? 'Thud!' : b.k === 'silkmaw' ? 'She\'s down!' : 'Stunned!'); puff(f.pos.x, f.pos.z, f.cols[0], 12); sfx('land', hear(f), .6); sfx('whack', hear(f), .7); }
  else if (k === 'bo') bolt(f, a[0] | 0, +a[1] || 0, +a[2] || 0, (BEASTS.hexcowl.dmg[0] + Math.random() * (BEASTS.hexcowl.dmg[1] - BEASTS.hexcowl.dmg[0])) * foeHits(f));
  else if (k === 'bb') boltBack(f, a[0] | 0);
  else if (k === 'va') { puff(f.pos.x, f.pos.z, '#c3a2f5', 16); c.act = null; f.pos.x = f.nx = +a[0] || 0; f.pos.z = f.nz = +a[1] || 0; f.pos.y = groundY(f.pos.x, f.pos.z); f.vel.x = f.vel.z = 0; puff(f.pos.x, f.pos.z, '#c3a2f5', 16); sfx('pop', hear(f), 1.7); }
  else if (k === 'cu') { b.club = Math.max(0, a[0] | 0); say(f, b.club ? 'Chop!' : 'Bare fists!'); sfx('whack', hear(f), 1.3); for (let i = 0; i < 8; i++) spark(f.pos.clone().setY(f.pos.y + 1)); }
  else if (k === 'am') { b.at = { x: +a[0] || 0, z: +a[1] || 0 }; mark(f, '#e8433f'); }
  else if (k === 'lg') { b.legs = a[0] | 0; if (b.legs) { say(f, b.legs < QUEEN.legs ? 'Crack!' : ''); sfx('whack', hear(f), 1.2); puff(f.pos.x, f.pos.z, f.cols[0], 8); } else puff(f.pos.x, f.pos.z, '#ffffff', 14); }
  else if (k === 'wc') cutWeb(f, a[0] | 0);
  else if (k === 'lc') { b.lamp = clamp(a[0] | 0, 0, 2); say(f, LAMP.says[b.lamp]); popText(LAMP.says[b.lamp], f.pos.x, f.pos.y + 2, f.pos.z, 'alert'); sfx('blip3', hear(f), .7); }
  else if (k === 'zp') zap(+a[0] || 0, +a[1] || 0, (BEASTS.hollow.dmg[0] + 3 * Math.random()) * .7 * foeHits(f));
  else if (k === 'cl') (b.kids || []).forEach((i, n) => { const q = foes[i]; if (!q || q.st !== 'dead') return; resetBeast(q); const t = n * 1.6 + .8, x = f.pos.x + sin(t) * 3.6, z = f.pos.z + Math.cos(t) * 3.6; q.pos.set(x, groundY(x, z), z); q.nx = x; q.nz = z; q.home = { x, z }; q.hp = q.o.hp; q.st = 'fight'; q.who = f.who; q.cd = 1 + n * .5; q.stun = .6; q.lost = 0; q.kb = { x: 0, z: 0 }; q.c.act = null; q.c.g.visible = true; puff(x, z, '#aeeefa', 14); splash(x, z, 8); });
  else if (k === 'st') { b.sack += +a[0] || 0; b.away = 3.2; say(f, 'Hee hee!'); }
  else return false; return true;
}
/** The moment a blow lands: every player checks it against themselves. */
function land(f: Foe, id: string): void {
  const b = f.b!, B = BEASTS[b.k]; if (id === 'throw') return; // the one it threw does the rest
  const hits = () => (B.dmg[0] + Math.random() * (B.dmg[1] - B.dmg[0])) * foeHits(f);
  if (TAKE[b.k]) { takeLand(f, id, hits()); return; }
  if (BEASTS[b.k].boss) { bossLand(f, id, hits()); return; }
  if (id === 'puff') { cloud(f.pos.x, f.pos.z, B.reach * Math.max(1, f.o.size * .85)); dizzy(f); }
  if (id === 'cast') { if (isHost()) { const s = sin(f.yaw), k = Math.cos(f.yaw); ev('bo', f, [++b.cast, +s.toFixed(3), +k.toFixed(3)]); } return; }
  if (id === 'quake') { const u = b.club / QUAKE.club; wave(f.pos.x + sin(f.yaw) * 2 * f.o.size, f.pos.z + Math.cos(f.yaw) * 2 * f.o.size, QUAKE.far * (.55 + .45 * u) * Math.max(1, f.o.size * .85), QUAKE.fast, hits()); return; }
  const flop = id === 'flop' || id === 'thrown', size = Math.max(b.part === 'mini' ? .7 : 1, f.o.size * .85) + (id === 'thrown' ? -.4 : 0), near = flop && Math.hypot(f.pos.x - b.at.x, f.pos.z - b.at.z) < 1.8, x = near ? b.at.x : f.pos.x, z = near ? b.at.z : f.pos.z, R = B.reach * size, me = game.me; // one held up by a wall lands where it got to
  if (id === 'thrown') { unmark(b); puff(x, z, '#d8c49a', 10); sfx('land', hear(f), .9); }
  else if (flop) { unmark(b); splash(x, z, 8); sfx('step_water', hear(f), .7); sfx('land', hear(f), .8); } else sfx('swish', hear(f), rr(.08));
  const dmg = hits() * (id === 'grab' || id === 'puff' ? .5 : id === 'pound' ? .8 : id === 'thrown' ? 1.6 : 1); mercHit(x, z, f.yaw, R, dmg);
  if (!me || !visible()) return; const dx = me.pos.x - x, dz = me.pos.z - z, d = Math.hypot(dx, dz); if (d > R || Math.abs(me.pos.y - f.pos.y) > 1.6 * f.o.size + .4 || (me.jy > .35 && id !== 'swoop') || (!flop && id !== 'puff' && Math.abs(ang(Math.atan2(dx, dz) - f.yaw)) > 1.2)) return;
  if (id === 'grab' && !combat.ME.guard && !inPeace(me.pos.x, me.pos.z)) { // into the sack with them
    const n = grabs(game.P.coins || 0, b.sack, Math.random()); if (n) { purse(-n); b.mine += n; popText('-' + n + (n === 1 ? ' coin' : ' coins'), me.pos.x, me.pos.y + 2.5, me.pos.z, 'hurt'); sfx('tap', .9, .7); store.set('th_player', game.P); if (isHost()) ev('st', f, [n], myId()); else send({ h: [f.i, n, 0, 0, 0, 0, 'coins'] }); }
  }
  hurtMe(Math.max(1, Math.round(dmg)), dx / (d || 1), dz / (d || 1));
}
/** The bosses' blows. */
function bossLand(f: Foe, id: string, dmg: number): void {
  const b = f.b!, me = game.me, k = Math.max(1, f.o.size * .85), s = sin(f.yaw), c = Math.cos(f.yaw), B = BEASTS[b.k]; if (id === 'call') return; if (id === 'spit') { spit(f, b.by, b.at.x, b.at.z); return; }
  /** Everyone within R of this spot; a jump clears it if over says so. */
  const strike = (x: number, z: number, R: number, dmg: number, over: boolean): boolean => { mercHit(x, z, f.yaw, R, dmg); if (!me || !visible()) return false; const dx = me.pos.x - x, dz = me.pos.z - z, d = Math.hypot(dx, dz); if (d > R || Math.abs(me.pos.y - f.pos.y) > 2.2 * f.o.size || (over && me.jy > .35)) return false; hurtMe(Math.max(1, Math.round(dmg)), dx / (d || 1), dz / (d || 1)); return true; };
  if (id === 'stab' || id === 'sweep') { const r = (B.fat || 0) + (id === 'stab' ? 1 : .8); strike(f.pos.x + s * r * f.o.size, f.pos.z + c * r * f.o.size, B.reach * k * (id === 'stab' ? .8 : 1.1), dmg, true); sfx('swish', hear(f), .6); return; }
  const x = id === 'climb' ? f.pos.x : b.at.x, z = id === 'climb' ? f.pos.z : b.at.z; unmark(b); puff(x, z, '#d8c49a', 18); sfx('land', hear(f), .5); sfx('whack', hear(f), .6); if (me && Math.hypot(me.pos.x - x, me.pos.z - z) < 14) view.camShake = Math.max(view.camShake, .35);
  if (id === 'climb') { if (strike(x, z, QUEEN.wide * k, dmg * 1.2, false) && !combat.ME.guard) wrapMe(f); return; }
  sinkAt(f, x, z); strike(x, z, 2.1 * k, dmg * 1.2, false); wave(x, z, 6.5 * k, QUAKE.fast, dmg * .6);
}
/** A Capling's cloud makes any other enemy in it dizzy too. */
function dizzy(f: Foe): void {
  if (!isHost()) return; const r = BEASTS.capling.reach * Math.max(1, f.o.size * .85);
  for (const o of foes) if (o !== f && o.b?.k !== 'capling' && fighting(o) && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < r) { o.stun = Math.max(o.stun, CLOUD.stun); ev('dz', o); }
}
/** How it takes a blow right now: down and helpless, or solid stone. */
export const beastHow = (f: Foe, wk: string): How => f.b!.k === 'hollow' ? (lampOf(wk) === f.b!.lamp ? 'lit' : 'dim') : f.b!.stone ? 'stone' : f.b!.open > 0 ? 'down' : '';
/** Something hurt it, where the enemies are run. */
export function beastHurt(f: Foe, wk: string, dmg = 0): void {
  const b = f.b!; if (TAKE[b.k]) { takeHurt(f, wk, dmg); return; } if (b.k === 'silkmaw' && b.open <= 0 && b.legs < QUEEN.legs) { // her legs take it
    b.crack += dmg * (wk === 'dual' ? 2 : 1); const need = f.o.hp * QUEEN.leg; let n = b.legs; while (b.crack >= need && n < QUEEN.legs) { b.crack -= need; n++; } if (n !== b.legs) { ev('lg', f, [n]); if (n >= QUEEN.legs) { b.crack = 0; f.stun = QUEEN.down; f.cd = 1; f.vel.x = f.vel.z = 0; ev('dn', f); } }
  }
  if (b.k === 'hexcowl' && wk === 'bolt') { f.stun = BOLT.stun; f.cd = 1; ev('dn', f); }
  if (b.k === 'grumbolt' && wk === 'katana' && b.club > 0 && f.c.act?.k === 'b:quake' && f.c.act.t > ACTS.quake.hit) ev('cu', f, [b.club - 1]); // while it's stuck in the ground
}
const seenBy = (f: Foe, ts: Tgt[]) => ts.some(t => { const dx = f.pos.x - t.pos.x, dz = f.pos.z - t.pos.z, d = Math.hypot(dx, dz); return t.yaw != null && d < STONE.sees && Math.cos(Math.atan2(dx, dz) - t.yaw) > STONE.faces; });
/** The ones that lie in wait notice you in their own way. True if this is one of them. */
export function beastWaits(f: Foe, ts: Tgt[]): boolean {
  const b = f.b!, cap = b.k === 'capling'; if (b.k === 'silkmaw') { const t = ts.find(t => onWeb(f, t.pos.x, t.pos.z)); if (!t) return false; f.who = t.id; f.cd = .6; f.lost = 0; ev('sn', f); return true; } // she feels a step on her web
  if (!cap && b.k !== 'stonewing') return false; let p: Tgt | null = null, bd = cap ? Math.min(CLOUD.wakes, f.o.see) : f.o.see; // a Capling feels you come close, whichever way it faces
  for (const t of ts) { const d = Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z); if (d < bd) { bd = d; p = t; } }
  if (!cap && b.stone !== (f.st === 'idle')) ev('sf', f, [+(f.st === 'idle')]); if (p) { f.who = p.id; f.cd = .6; f.lost = 0; b.alone = 0; ev('sn', f); } return true;
}
/** It's beaten: your coins fall out of the sack, and the rest of the gang lose their nerve without the one with the lid. */
export function beastGone(f: Foe): void {
  const b = f.b!; unmark(b); endTake(f); if (b.k === 'capling') { cloud(f.pos.x, f.pos.z, BEASTS.capling.reach * Math.max(1, f.o.size * .85)); dizzy(f); } if (b.mine) { spawnCoins(f.pos.x, f.pos.y + 1, f.pos.z, b.mine, true); b.mine = 0; } b.sack = 0;
  if (b.k === 'hollow' && isHost()) for (const i of b.kids || []) { const q = foes[i]; if (q && q.st !== 'dead') { q.st = 'dead'; q.t = 0; ev('po', q, [0, 0]); } } // what it called up goes with it
  if (b.part === 'lid' && isHost()) for (const o of foes) if (o !== f && o.b && o.b.gang === b.gang && o.b.part === 'sack' && o.st !== 'dead') ev('pn', o);
}

/** In a heap: it lies there, then gets up again. Where the enemies are run. */
export function heapTick(f: Foe, dt: number, p: Tgt | null): void { f.t += dt; if (f.b!.down < HEAP.for) return; /* counted on every screen (beastPose), so it doesn't start again when someone else takes over running them */ f.stun = .4; f.cd = .8; f.who = p ? p.id : null; f.lost = 0; ev('ri', f); }

/** One of them in a fight: where it wants to go (a direction and a speed), and when it strikes. */
export function beastFight(f: Foe, dt: number, p: Tgt, dx: number, dz: number, d: number, turn: (to: number, k: number) => void, ts: Tgt[]): [number, number, number] {
  const b = f.b!, B = BEASTS[b.k], to = Math.atan2(dx, dz), ux = dx / (d || 1), uz = dz / (d || 1), act = f.c.act, run = B.run * f.pers.spd; f.cd -= dt * (f.o.pace || 1);
  if (TAKE[b.k]) return takeFight(f, p, d, ux, uz, turn, ts); if (b.k === 'stonewing') return stoneFight(f, dt, p, d, ux, uz, turn, ts); if (b.k === 'silkmaw') return queenFight(f, p, d, ux, uz, turn, ts); if (b.k === 'hollow') return hollowFight(f, dt, p, d, ux, uz, turn, ts);
  if (act && act.k.startsWith('b:')) {
    const id = act.k.slice(2), left = act.hitT - act.t;
    if (id === 'flop') { const gx = b.at.x - f.pos.x, gz = b.at.z - f.pos.z, g = Math.hypot(gx, gz); if (left > 0) turn(Math.atan2(gx, gz), 12); if (act.t < CROUCH || left <= 0 || g < .05) return [0, 0, 0]; const s = g / Math.max(dt, left); f.vel.x = gx / g * s; f.vel.z = gz / g * s; return [gx / g, gz / g, s]; }
    if (id === 'thrown') { const q = foes[b.by]; if (act.t < HELD && q) { f.pos.x = q.pos.x + sin(q.yaw + .5) * 1.2 * q.o.size; f.pos.z = q.pos.z + Math.cos(q.yaw + .5) * 1.2 * q.o.size; return [0, 0, 0]; } const gx = b.at.x - f.pos.x, gz = b.at.z - f.pos.z, g = Math.hypot(gx, gz); if (left <= 0 || g < .05) return [0, 0, 0]; const s = g / Math.max(dt, left); f.vel.x = gx / g * s; f.vel.z = gz / g * s; return [gx / g, gz / g, s]; }
    if (id === 'puff' || id === 'cast' || id === 'throw') { if (left > .05) turn(to, 10); return [0, 0, 0]; }
    if (left > .08) turn(to, id === 'quake' ? 4 : 9); return left > -.05 && act.t > act.hitT * .5 && d > 1.15 + (B.fat || 0) && id !== 'quake' ? [ux, uz, id === 'grab' ? 7.5 : 3.2] : [0, 0, 0];
  }
  if (act) return [0, 0, 0];
  if (b.panic > 0 || b.away > 0) { // away from you, not in a straight line
    const a = to + PI + sin(game.T * 3 + f.i * 1.7) * .7; turn(a, 12); return [sin(a), Math.cos(a), (b.panic > 0 ? 6.6 : 6) * f.pers.spd];
  }
  if (b.k === 'hexcowl') { const m = hexMove(f, dt, p, d, ux, uz); if (m) { turn(to, 9); return m; } }
  if (b.k === 'grumbolt') for (const o of foes) if (o.b?.k === 'grubbin' && o.st === 'idle' && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 11) { o.who = f.who; o.cd = .8; o.lost = 0; ev('sn', o); } // his Grubbins join in
  if (b.k === 'grumbolt' && f.cd <= 0 && d > 3.5 && d < ACTS.throw.from) { // any Grubbin within reach will do
    const q = foes.find(o => o.b?.k === 'grubbin' && o.st === 'fight' && !o.c.act && o.b.panic <= 0 && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 4.5);
    if (q && walkable(p.pos.x, p.pos.z) && !isSwim(p.pos.x, p.pos.z)) { turn(to, 30); f.cd = ACTS.throw.d + B.cd * 1.3; ev('ba', f, ['throw']); q.cd = 2.5; ev('ba', q, ['thrown', +(p.pos.x + p.vx * .4).toFixed(2), +(p.pos.z + p.vz * .4).toFixed(2), f.i]); return [0, 0, 0]; }
  }
  turn(to, b.k === 'grumbolt' ? 5 : 9); const id = attackOf(b), A = ACTS[id], waits = b.k === 'hexcowl' ? 7 : b.k === 'grumbolt' ? 3.4 : b.part === 'sack' ? 4.6 : b.k === 'puddlet' ? 3 : 2.6, busy = foes.filter(o => o !== f && o.who === f.who && o.st === 'fight' && o.c.act && /^(b:|e(sw|c))/.test(o.c.act.k)).length, go = f.cd <= 0 && (busy < (b.k === 'puddlet' || b.k === 'hexcowl' ? 2 : 1) || busy === 1 && Math.random() < dt * (f.o.gang || 0));
  if (go && d < (B.fat || 0) + A.from * (id === 'flop' || id === 'cast' ? 1 : Math.max(1, f.o.size * .85))) {
    let x = p.pos.x, z = p.pos.z; if (id === 'flop' && (!walkable(x, z) || isSwim(x, z))) { x = f.pos.x; z = f.pos.z; }
    f.cd = A.d + B.cd * (.7 + Math.random() * .6); ev('ba', f, id === 'flop' ? [id, +x.toFixed(2), +z.toFixed(2)] : [id]); return [0, 0, 0];
  }
  const lead = clamp(d / 7, 0, .5);
  if (go || d > waits + 3) { const x = dx + p.vx * lead, z = dz + p.vz * lead, l = Math.hypot(x, z) || 1; return [x / l, z / l, (b.part === 'lid' && d < 6 ? run * .7 : b.part === 'sack' && go ? run * 1.25 : run) * (d > 7 ? 1.25 : 1)]; }
  // waiting for its turn: its own spot in the ring round you
  const s = f.slot ?? to + PI, gx = p.pos.x + sin(s) * waits - f.pos.x, gz = p.pos.z + Math.cos(s) * waits - f.pos.z, g = Math.hypot(gx, gz); if (g < .3) return [0, 0, 0]; return [gx / g, gz / g, Math.min(run, Math.max(1.5, g * 2.4))];
}
/** A Stonewing: stone while anyone faces it, and on its way the moment nobody does. */
function stoneFight(f: Foe, dt: number, p: Tgt, d: number, ux: number, uz: number, turn: (to: number, k: number) => void, ts: Tgt[]): [number, number, number] {
  const b = f.b!, act = f.c.act, seen = seenBy(f, ts), air = act?.k === 'b:swoop' && act.t < act.hitT; if (b.open > 0) { b.alone = 0; return [0, 0, 0]; }
  if (seen) { b.alone = 0; if (air && act.t > .35) { f.stun = STONE.down; f.cd = STONE.down + .8; f.vel.x = f.vel.z = 0; ev('dn', f); return [0, 0, 0]; } if (air) f.c.act = null; if (!b.stone && !f.c.act) ev('sf', f, [1]); return [0, 0, 0]; }
  b.alone += dt; if (act) { if (!air) return [0, 0, 0]; turn(Math.atan2(ux, uz), 14); if (act.t < .4 || d < .9) return [0, 0, 0]; const s = Math.min(16, (d - .7) / Math.max(dt, act.hitT - act.t)); f.vel.x = ux * s; f.vel.z = uz * s; return [ux, uz, s]; }
  if (b.alone < .3) return [0, 0, 0]; if (b.stone) ev('sf', f, [0]); turn(Math.atan2(ux, uz), 8); if (f.cd <= 0 && d < ACTS.swoop.from) { f.cd = ACTS.swoop.d + BEASTS.stonewing.cd; ev('ba', f, ['swoop']); return [0, 0, 0]; }
  return d > 5 ? [ux, uz, BEASTS.stonewing.run] : [0, 0, 0];
}
/** Queen Silkmaw: stabs up close, spits a web from further off, and every so often climbs out of reach and drops on you. */
function queenFight(f: Foe, p: Tgt, d: number, ux: number, uz: number, turn: (to: number, k: number) => void, ts: Tgt[]): [number, number, number] {
  const b = f.b!, act = f.c.act, B = BEASTS.silkmaw, to = Math.atan2(ux, uz), k = Math.max(1, f.o.size * .85); if (b.open > 0) return [0, 0, 0]; if (b.legs >= QUEEN.legs) ev('lg', f, [0]); // up again, on new legs
  if (act && act.k.startsWith('b:')) {
    const id = act.k.slice(2), left = act.hitT - act.t; if (id !== 'climb') { if (left > .12) turn(to, 6); return id === 'stab' && left > 0 && left < .25 && d > (B.fat || 0) + 1 ? [ux, uz, 4] : [0, 0, 0]; }
    if (act.t < QUEEN.aim) { b.by = 0; return [0, 0, 0]; } if (!b.by) { b.by = 1; const q = ts.filter(t => !t.swim && Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) < 16), t = q[Math.floor(Math.random() * q.length)] || p; ev('am', f, [+t.pos.x.toFixed(2), +t.pos.z.toFixed(2)]); }
    const gx = b.at.x - f.pos.x, gz = b.at.z - f.pos.z, g = Math.hypot(gx, gz); if (left <= 0 || g < .05) return [0, 0, 0]; const s = g / Math.max(.05, left - .3); f.vel.x = gx / g * s; f.vel.z = gz / g * s; return [gx / g, gz / g, s];
  }
  if (act) return [0, 0, 0]; turn(to, 5); const near = d < (B.fat || 0) * f.o.size + ACTS.stab.from * k;
  if (f.cd <= 0) {
    const go = (id: string, a: number[] = []) => { b.cast++; f.cd = ACTS[id].d + B.cd * (.7 + Math.random() * .6); ev('ba', f, [id, ...a]); }; if (d < 15 && b.cast % 4 === 3) { go('climb'); return [0, 0, 0]; } if (near) { go('stab'); return [0, 0, 0]; }
    if (d > 4 && d < ACTS.spit.from && Math.random() < .5) { const own = webs.filter(w => w.f === f); if (own.length >= QUEEN.max) ev('wc', f, [own[0].id]); go('spit', [+(p.pos.x + p.vx * .5).toFixed(2), +(p.pos.z + p.vz * .5).toFixed(2), QUEEN.webs + 1 + b.cast]); return [0, 0, 0]; }
  }
  return d > (B.fat || 0) * f.o.size + 1.3 ? [ux, uz, B.run * f.pers.spd * (onWeb(f, p.pos.x, p.pos.z) ? 1.5 : 1) * (1 - b.legs * .08)] : [0, 0, 0]; // she's quick to anyone on her web
}
/** The Hollow: slow, with a long reach. Its light changes colour all the while; the rest comes with its stages. */
function hollowFight(f: Foe, dt: number, p: Tgt, d: number, ux: number, uz: number, turn: (to: number, k: number) => void, ts: Tgt[]): [number, number, number] {
  const b = f.b!, act = f.c.act, B = BEASTS.hollow, to = Math.atan2(ux, uz), stage = stageOf(f.hp, f.o.hp), k = Math.max(1, f.o.size * .85), all = ts.filter(t => !t.swim && Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) < 20);
  if ((b.lampT -= dt) <= 0) { b.lampT = LAMP.for; ev('lc', f, [stage === 1 ? 1 - Math.min(1, b.lamp) : (b.lamp + 1 + Math.floor(Math.random() * 2)) % 3]); } // no blue until the tide is in
  if (stage === 3 && (b.zapT -= dt) <= 0 && all.length) { b.zapT = 2.6; const t = all[Math.floor(Math.random() * all.length)]; ev('zp', f, [+(t.pos.x + t.vx * .6).toFixed(2), +(t.pos.z + t.vz * .6).toFixed(2)]); }
  if (stage === 3 && !(b.kids || []).some(i => foes[i] && foes[i].st !== 'dead')) b.callT -= dt;
  if (act) { if (act.hitT - act.t > .4) turn(to, 3); return [0, 0, 0]; } turn(to, 3.5);
  if (f.cd <= 0) {
    const go = (id: string, a: number[] = []) => { f.cd = ACTS[id].d + B.cd * (.7 + Math.random() * .6); ev('ba', f, [id, ...a]); };
    if (stage === 3 && b.callT <= 0 && b.kids?.length) { b.callT = 16; go('call'); ev('cl', f); return [0, 0, 0]; }
    if (d < (B.fat || 0) * f.o.size + ACTS.sweep.from * k && Math.random() < .55) { go('sweep'); return [0, 0, 0]; }
    if (d < (B.fat || 0) * f.o.size + ACTS.slam.from * k) { const r = Math.min(d, 5.2 * k), x = f.pos.x + ux * r, z = f.pos.z + uz * r; go('slam', [+x.toFixed(2), +z.toFixed(2)]); return [0, 0, 0]; }
  }
  if (Math.hypot(f.pos.x + ux - f.home.x, f.pos.z + uz - f.home.z) > TIDE.wide - 2) return [0, 0, 0]; return d > (B.fat || 0) * f.o.size + 1.6 ? [ux, uz, B.run * f.pers.spd] : [0, 0, 0];
}
/** A Hexcowl keeps its distance: it backs away, and when you're right on it, it's suddenly somewhere else. */
function hexMove(f: Foe, dt: number, p: Tgt, d: number, ux: number, uz: number): [number, number, number] | null {
  const b = f.b!; b.hide -= dt; if (d < 2.8 && b.hide <= 0) for (let i = 0; i < 12; i++) {
    const a = Math.atan2(-ux, -uz) + PI + (Math.random() - .5) * 3.6, r = 6 + Math.random() * 2.5, x = p.pos.x + sin(a) * r, z = p.pos.z + Math.cos(a) * r; if (!walkable(x, z) || isSwim(x, z) || inPeace(x, z) || Math.abs(groundY(x, z) - f.pos.y) > 2) continue;
    b.hide = 5 + Math.random() * 2; f.cd = Math.max(f.cd, .7); ev('va', f, [+x.toFixed(2), +z.toFixed(2)]); return [0, 0, 0];
  }
  return d < 5 && f.cd > .3 ? [-ux, -uz, BEASTS.hexcowl.run * f.pers.spd] : null;
}
/** A Puddlet only gets anywhere while it's in the air. */
export const hopping = (f: Foe): number => f.b!.k !== 'puddlet' || f.c.act ? 1 : f.b!.hop < .62 ? 1.6 : .05;

/* ---------- how they move their bodies ---------- */
const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3();
/** Where the parts of a Rattlebones lie when it's in a heap: [x, y, z, turned about x, y, z], next to the hips. */
const FALLEN: Record<string, number[]> = { trunk: [.02, .13, -.16, -1.4, .35, 0], hd: [.03, .03, .12, -.12, .3, .22], a0: [-.42, .1, .02, .5, .4, -1.45], a1: [.45, .1, .1, .3, -.5, 1.4], l0: [-.2, .09, .16, .4, 0, -1.4], l1: [.16, .1, .3, -.3, 0, 1.45], e0: [-.05, -.25, 0, .5, 0, .4], e1: [.05, -.25, 0, -.3, 0, -.5] };
/** Each frame, on every screen: its timers, its attack, and how it stands. */
export function beastPose(f: Foe, dt: number, moving: boolean, speed: number): void {
  const b = f.b!, n = b.n, c = f.c, t = b.t += dt; b.open = Math.max(0, b.open - dt); b.panic = Math.max(0, b.panic - dt); b.away = Math.max(0, b.away - dt); b.safe = Math.max(0, b.safe - dt);
  let w = 0, h = 0, id = '', at = 0, hurt = 0; const act = c.act;
  if (act) {
    act.t += dt; if (!act.hit && act.k.startsWith('b:') && act.t >= act.hitT) { act.hit = true; act.onHit(); }
    if (c.act === act) { if (act.t >= act.dur) c.act = null; else if (act.k === 'hurt') hurt = 1 - act.t / act.dur; else { id = act.k.slice(2); at = act.t; const u = act.t / act.hitT; w = u < .85 ? ez(u / .85) : clamp((1 - u) / .15, 0, 1); h = u < .85 ? 0 : u < 1 ? (u - .85) / .15 : 1 - ez((act.t - act.hitT) / (act.dur - act.hitT) * 1.4 - .2); } }
  }
  if (TAKE[b.k]) { const set = (k: string, x: number, y = 0, z = 0) => n[k].quaternion.copy(b.rest[k].q).multiply(Q.setFromEuler(E.set(x, y, z))); takePose(f, dt, moving, w, h, id, at, hurt, set); return; }
  if (b.mark && BEASTS[b.k].boss) { if (id !== 'slam' && id !== 'climb') unmark(b); else { const r = (id === 'slam' ? 2.1 : QUEEN.wide) * Math.max(1, f.o.size * .85); b.mark.scale.set(r, 1, r); } }
  else if (b.mark) { if (id !== 'flop' && id !== 'thrown') unmark(b); else { const r = BEASTS.puddlet.reach * Math.max(b.part === 'mini' ? .7 : 1, f.o.size * .85), k = .35 + .65 * Math.min(1, at / CROUCH); b.mark.scale.set(r * k, 1, r * k); } }
  const set = (k: string, x: number, y = 0, z = 0) => n[k].quaternion.copy(b.rest[k].q).multiply(Q.setFromEuler(E.set(x, y, z)));
  const walk = moving ? sin(t * 9 * clamp(speed, .7, 1.7)) : 0;
  if (b.k === 'puddlet') {
    if (moving && !id) b.hop = (b.hop + dt / .5) % 1; else if (b.hop < .62 && b.hop > 0) b.hop = Math.min(.62, b.hop + dt / .5); // it finishes the hop it's on
    const up = !id && b.hop < .62 ? sin(b.hop / .62 * PI) : 0, sq = !id && b.hop >= .62 && moving ? sin((b.hop - .62) / .38 * PI) : 0, H = ACTS.flop.hit; let q = sin(t * 3) * .04 + up * .16 - sq * .24 + sin(t * 40) * hurt * .15, y = up * .42;
    if (id) { if (at < CROUCH) q = -.4 * ez(at / CROUCH); else if (at < H) { const u = (at - CROUCH) / (H - CROUCH); q = .28 - u * .2; y = sin(u * PI) * 1.15; } else { const u = (at - H) / (ACTS.flop.d - H); q = -.62 * (1 - ez((u - .5) * 2)) + sin(u * 22) * .05 * (1 - u); } } // splat, and a moment to pull itself together: that's your chance
    n.b.scale.set(1 - q * .6, 1 + q, 1 - q * .6); n.b.position.y = y; n.mouth.scale.setScalar(1 + (id ? .9 : 0)); n.pearl.position.y = .3 + sin(t * 2) * .03; return;
  }
  if (b.k === 'silkmaw' || b.k === 'hollow') { boss(f, moving, w, h, id, at, hurt, set); return; }
  if (b.k === 'capling' || b.k === 'stonewing' || b.k === 'hexcowl' || b.k === 'grumbolt') { more(f, dt, moving, walk, w, h, id, at, hurt, set); return; }
  n.b.position.copy(b.rest.b.p); set('b', -w * .22 + h * .34 - hurt * .4, b.k === 'bones' ? -w * .3 + h * .25 : 0); n.b.position.z += h * .3;
  if (b.k === 'bones') {
    n.b.position.y += sin(t * 3) * .015 - w * .05 + Math.abs(walk) * .04; n.halo.scale.setScalar(.16 + sin(t * 5) * .015 + w * .04); set('skull', 0, 0, sin(t * 2.3) * .07); set('jaw', .1 + Math.max(0, sin(t * 9)) * .1 + w * .35); set('trunk', 0); set('hd', hurt * -.4);
    n.hd.position.copy(b.rest.hd.p); n.trunk.position.copy(b.rest.trunk.p); for (const i of [0, 1]) { const e = i ? -1 : 1; for (const k of ['a' + i, 'e' + i, 'l' + i]) n[k].position.copy(b.rest[k].p); set('l' + i, e * (walk * .75 + (moving ? 0 : .08) + w * .3)); }
    set('a1', -.5 - w * 2.2 - h * .85 + walk * .2, 0, .25); set('e1', -.6 + h * .5); set('a0', -.3 + w * .5 - walk * .4, 0, -.35 - w * .3); set('e0', -.5);
    // falling into a heap, and pulling itself together: every part goes to its place, the last second with a rattle
    const heap = f.st === 'heap'; b.down = heap ? b.down + dt : 0; b.heap = clamp(b.heap + (heap ? dt / .28 : -dt / .4), 0, 1); if (!b.heap) return; const k = ez(b.heap), shake = heap && b.down > HEAP.for - 1.3 ? .035 : 0;
    n.b.position.y += (.02 - n.b.position.y) * k; n.b.quaternion.slerp(Q.identity(), k);
    for (const [id, [x, y, z, a, B, C]] of Object.entries(FALLEN)) { n[id].position.lerp(P.set(x + sin(t * 47 + x * 90) * shake, y + Math.abs(sin(t * 39 + z * 70)) * shake, z), k); n[id].quaternion.slerp(Q.setFromEuler(E.set(a, B, C)), k); }
    return;
  }
  if (id === 'thrown') { const up = at < HELD ? 2.4 * ez(at / .3) : at < ACTS.thrown.hit ? 2.4 * (1 - (at - HELD) / (ACTS.thrown.hit - HELD)) + sin((at - HELD) / (ACTS.thrown.hit - HELD) * PI) * 1.6 : 0, down = at >= ACTS.thrown.hit; n.b.position.y += up - (down ? .2 : 0); set('b', down ? -1.5 : at > HELD ? (at - HELD) * 14 : 0); set('a0', -2.6, 0, -.4); set('a1', -2.6, 0, .4); set('l0', sin(t * 25) * .6); set('l1', -sin(t * 25) * .6); return; }
  const scared = b.panic > 0, step = walk || (scared ? sin(t * 14) : 0); n.b.position.y += Math.abs(moving ? walk : sin(t * 5 + f.i) * .5) * .07 + h * .1 - w * .06; set('hd', hurt * -.4, moving ? 0 : sin(t * 1.3 + f.i) * .2, sin(t * 3 + f.i) * .1); set('l0', -step * .7 - h * .5); set('l1', step * .7 + h * .5);
  if (scared) { set('a0', -2.7 + sin(t * 16) * .3, 0, -.3); set('a1', -2.7 - sin(t * 16) * .3, 0, .3); } // arms in the air
  else if (b.part === 'lid') { const o = b.open > 0 ? 1 : 0; set('a1', -.45 - w * .4 - h, 0, .35); set('a0', fighting(f) ? -1.25 + w * .5 + o * 1.1 : -.3, .25 * (1 - o), -.3 - o * .9); }
  else { set('a1', -.6 - w * 2 - h * .8, 0, .35); set('a0', .3 - h * 1.6, 0, -.3); }
  if (n.sack) n.sack.scale.setScalar(1 + Math.min(1, b.sack / 24) * .45);
}
/** And for the bosses. */
function boss(f: Foe, moving: boolean, w: number, h: number, id: string, at: number, hurt: number, set: (k: string, x: number, y?: number, z?: number) => void): void {
  const b = f.b!, n = b.n, t = b.t; n.b.position.copy(b.rest.b.p);
  if (b.k === 'silkmaw') {
    const D = QUEEN.drop, up = id !== 'climb' ? 0 : at < .8 ? ez(at / .8) ** 2 : at < D - .25 ? 1 : at < D ? 1 - ((at - D + .25) / .25) ** 2 : 0, crouch = id === 'climb' && at >= D ? 1 - ez((at - D) / .6) : 0, front = id === 'stab' || id === 'spit' ? 1 : 0; w *= front; h *= front; if (up > .3) b.safe = .05;
    b.heap = clamp(b.heap + (b.open > .5 ? .1 : -.04), 0, 1); const k = ez(b.heap); n.b.position.y += sin(t * 1.6) * .05 + w * .35 - h * .1 + up * 13 - crouch * .7 - k * .35 - (b.open > 0 ? 0 : b.legs * .06); set('b', -w * .32 + h * .14 + hurt * -.1, 0, k * 2.75 + (b.open > 0 ? 0 : b.legs * .03 * sin(t * 7))); // rolled over, belly up
    n.ab.scale.setScalar(1 + sin(t * 1.6 + 1) * .015); set('hd', -w * .1, sin(t * .8) * .14); for (const i of [0, 1]) set('fang' + i, 0, 0, (i ? 1 : -1) * (.08 + w * .35 + Math.max(0, sin(t * 4)) * .06));
    for (let j = 0; j < 8; j++) { const e = j < 4 ? -1 : 1, i = j % 4, a = i === 0 ? 1 : 0, s = moving ? sin(t * 11 + i * 1.9 + (e > 0 ? PI : 0)) : 0, gone = BREAKS.indexOf(j); n['l' + j].visible = gone < 0 || gone >= b.legs; set('l' + j, 0, -e * a * (w * .2 + h * .4) + s * .16, e * (sin(t * 2.4 + i * 1.9 + e) * .035 + Math.max(0, s) * .16 + a * (w * .55 - h * .12) - (1 - a) * w * .12 + crouch * .35 + k * (.5 + sin(t * 9 + j) * .15))); set('k' + j, 0, 0, e * (a * w * .5 - (1 - a) * w * .04 - k * .9 - up * .5 - crouch * .4)); } return;
  }
  const slam = id === 'slam' ? 1 : 0, sweep = id === 'sweep' ? 1 : 0, call = id === 'call' ? Math.max(w, h) : 0, walk = moving ? sin(t * 4.2) : 0; n.b.position.y += sin(t * 1.3) * .04 - h * slam * .3 + Math.abs(walk) * .08; set('b', -w * .16 * slam + h * .36 * slam - hurt * .08, sweep * (-w * .7 + h * .8), sin(t * .9) * .025 + walk * .04); set('hd', .05 + w * .2 - h * .2 - call * .5, sin(t * .6) * .16); n.mouth.scale.y = 1 + (w + call) * 1.3;
  for (const i of [0, 1]) { const e = i ? 1 : -1; set('a' + i, sin(t * 1.1 + e) * .06 - e * walk * .25 - slam * (w * 2.7 + h * .95) - call * 2.6 - sweep * (i ? w * .9 + h * 1.3 : 0), 0, e * (.24 - w * .1 + sweep * (i ? w * .8 : 0) + call * .25)); set('e' + i, -.35 - w * .3 * slam + h * .25 * slam); set('l' + i, e * walk * .4); }
  for (let i = 0; i < 3; i++) { n['lamp' + i].visible = i === b.lamp; n['lamp' + i].scale.setScalar(1 + sin(t * 2.5) * .06 + w * .2 + (b.lampT < 1.5 && b.lampT > 0 ? sin(t * 22) * .08 : 0)); }
}
/** The order her legs break in: never the front two. */
const BREAKS = [2, 5, 3, 6];
/** The same for the Caplings, Stonewing, Hexcowl and Grumbolt. */
function more(f: Foe, dt: number, moving: boolean, walk: number, w: number, h: number, id: string, at: number, hurt: number, set: (k: string, x: number, y?: number, z?: number) => void): void {
  const b = f.b!, n = b.n, t = b.t; n.b.position.copy(b.rest.b.p);
  if (b.k === 'capling') {
    // asleep it's one more mushroom: the cap down over its eyes and its feet tucked in
    b.heap = clamp(b.heap + (f.st === 'idle' ? dt : -dt) * 4, 0, 1); const z = ez(b.heap), hop = moving ? Math.abs(walk) : 0, q = sin(t * 3 + f.i) * .03 * (1 - z) - w * .3 + h * .18 - hurt * .2; n.b.scale.set(1 - q * .5, 1 + q, 1 - q * .5); n.b.position.y += hop * .14 * (1 - z) - z * .14; set('b', 0, 0, sin(t * 1.5 + f.i) * .06 * (1 - z) + hurt * sin(t * 40) * .15);
    n.cap.position.y = .87 - z * .38; n.cap.scale.set(1 + w * .16 - h * .06, 1 - w * .16 + h * .16, 1 + w * .16 - h * .06); for (const i of [0, 1]) { n['f' + i].position.copy(b.rest['f' + i].p); n['f' + i].position.y += Math.max(0, i ? walk : -walk) * .12; n['f' + i].scale.setScalar(1 - z * .9); set('a' + i, 0, 0, (i ? 1 : -1) * (.1 + w * .3 + h * 1.1)); } return;
  }
  if (b.k === 'stonewing') {
    const down = b.open > 0, still = b.stone && !down, H = ACTS.swoop.hit, j = id !== 'swoop' ? 0 : at < .4 ? 0 : at < H ? sin((at - .4) / (H - .4) * PI * .82) : 0, crouch = id === 'swoop' && at < .4 ? ez(at / .4) : 0; b.heap = clamp(b.heap + (down ? dt * 6 : -dt * 3), 0, 1); const k = ez(b.heap), flap = still ? 0 : id === 'swoop' ? sin(t * 17) * .5 * (j ? 1 : 0) : sin(t * 2.4) * .06 + (moving ? sin(t * 12) * .35 : 0);
    n.b.position.y += j * 1.5 - crouch * .14 + (moving && !id ? .35 : 0) - k * .12 + (down && b.open < .7 ? sin(t * 45) * .02 : 0); set('b', crouch * .2 + j * .4 - k * 1.35 + hurt * -.2, 0, down ? .12 * k : 0); // on its back, wings spread
    for (const i of [0, 1]) { const e = i ? 1 : -1; set('w' + i, 0, e * (.35 - j * .3 - crouch * .15 + flap - k * .3), e * (crouch * .2 + j * .1 - k * .2)); set('a' + i, -crouch * .3 - j * 1.7 - k * .9, 0, e * (j * .3 + k * .5)); set('l' + i, j * .8 - k * .5); } set('hd', 0, still ? 0 : sin(t * 1.3) * .2 * (1 - k), down ? sin(t * 5) * .12 : 0); return;
  }
  if (b.k === 'hexcowl') {
    const down = clamp(b.open * 3, 0, 1); n.b.position.y += sin(t * 1.6 + f.i) * .07 + w * .15 - down * .22; set('b', -w * .15 + h * .24 - hurt * .35 + down * .3, down * sin(t * 2.2) * .35, down * sin(t * 3) * .14); set('hd', down * .3, sin(t * .8) * .16, 0); for (let i = 0; i < 4; i++) set('t' + i, -.18 - sin(t * 1.4 + i * .6) * .05 + (moving ? .12 : 0), 0, .24 + sin(t * 1.1 + i) * .05);
    n.a0.position.set(-.62 - w * .1, .72 + sin(t * 2) * .04 + w * .45 - down * .3, .22 + h * .3); n.a1.position.set(.62, .72 + sin(t * 2 + 1) * .04 + w * .25 - h * .1 - down * .3, .22 + h * .35); set('staff', -w * .35 + h * .8 + down * .5); n.orb.scale.setScalar((1 + sin(t * 6) * .1 + w * 1.1) * (down ? .4 : 1)); return;
  }
  const stuck = id === 'quake' && at > ACTS.quake.hit && at < ACTS.quake.d - .35, H = stuck ? 1 : h; n.b.position.y += sin(t * 1.5) * .025 - w * .06 - H * .12 + Math.abs(walk) * .06; set('b', -w * .22 + H * .36 - hurt * .08, w * -.12, walk * .05 + (stuck ? sin(t * 22) * .02 : 0)); set('hd', -w * .1, sin(t * .7) * .2 * (1 - w)); set('jaw', w * .3 + Math.max(0, sin(t * 1.5)) * .05); set('l0', walk * .5 - H * .1); set('l1', -walk * .5 + H * .1);
  set('a1', -.25 - w * 2.5 - H * .8 - walk * .15, 0, .25 - w * .1); set('e1', -.5 - w * .3 + H * .3); const thr = id === 'throw'; set('a0', thr ? -2.7 * ez(at / .3) * (1 - .6 * h) : sin(t * 1.3) * .06 + w * .3 - H * .2 + walk * .15, 0, -.35); set('e0', -.35);
  if (thr) { set('a1', -.25, 0, .25); set('e1', -.5); } const cut = b.club / QUAKE.club; n.club.visible = b.club > 0; n.club.scale.set(1, .35 + .65 * cut, 1);
}
/** What the two halves of a Puddlet are worth. */
/** What The Hollow calls up: ordinary ones, whatever it is itself. */
export const callOf = (o: Foe['o'], k: BeastKind): Foe['o'] => ({ ...o, hp: Math.round(BEASTS[k].start.hp * .7 * o.hp / (o.base || o.hp)), base: Math.round(BEASTS[k].start.hp * .7), dmg: Math.min(o.dmg || 1, 1.5) * .8, spd: 1, size: 1, xp: 4, coins: [0, 2], rs: 0, name: '', drops: undefined, route: undefined });
export const miniOf = (o: Foe['o']): Foe['o'] => ({ ...o, hp: Math.max(1, Math.round(o.hp * MINI.hp)), base: (o.base || o.hp) * MINI.hp, dmg: o.dmg * MINI.dmg, size: o.size * MINI.size, xp: Math.ceil(o.xp * MINI.pay), coins: o.coins.map(n => Math.ceil(n * MINI.pay)), rs: 0, name: '', drops: undefined, route: undefined });
