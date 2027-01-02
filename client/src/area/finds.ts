// Finding things (hamilton 2026-12-24): the little treasures lying about an area, the pouch you keep them in, and taking
// one out again. Everyone sees the same treasures in the same places and can each pick up their own, so nobody has to
// race a friend for them and nothing has to be sent.
import { earnXP } from '../entities/combat';
import { xpFind } from '../core/xp';
import { tally } from '../save/life';
import * as THREE from 'three';
import { game } from '../core/state';
import { store } from '../save/store';
import { islandG } from '../world/island';
import { G_COBBLE, G_GRASS, G_PATH, G_SAND, groundY, isSwim, onDock, shapeF } from '../world/terrain';
import { gType, walkable } from '../world/grid';
import { GO } from '../world/ground';
import { toast } from '../entities/critters';
import { resolve } from '../entities/player';
import { gainCoins, popText } from '../entities/combat';
import { sfx } from '../audio/sound';
import { COIN } from '../ui/icons';
import { NET } from '../net/room';
import { startAct } from '../entities/character';
import { stopEmote } from '../entities/emotes';
import { renderBag } from '../ui/inventory';
import { cardMenu, hue, openCards, says } from '../ui/cards';
import { FINDS, POUCH, dice, findIcon, findName, findOf, findPrice, pickFind, tidyPicked, type FindSpot, type Place } from '../core/finds';
import { findMesh } from './findmodels';
import { RUNE_IDS, RUNE_ODDS, RUNES, runeWare, wareRune } from '../core/runes';
import { runeLight } from '../render/runefx';
import { shimmerTick } from '../render/shimmer';
import { FU } from '../flora/shader';
import { AREA, NO_WATER, waterAt } from './state';
import { delving, haulFind } from './hauling';

/* ---------- the pouch: trying an area out has one of its own, so a test never touches your real things ---------- */
let testPouch: Record<string, number> = {}, testPicked: Record<string, number> = {};
const pouch = (): Record<string, number> => AREA.test ? testPouch : (game.P.finds ||= {});
const picked = (): Record<string, number> => AREA.test ? testPicked : ((game.P as any).picked ||= {});
const save = () => { if (!AREA.test) store.set('th_player', game.P); };
/** Starting a fresh test: an empty pouch, and everything back where it lay. */
export function resetFinds(): void { testPouch = {}; testPicked = {}; tidy(); }
/** How many you have, of one kind ('t:shell') or of everything. */
export const findCount = (code?: string): number => code ? pouch()[code] || 0 : Object.values(pouch()).reduce((s, n) => s + n, 0);
export function addFind(code: string): boolean { if (delving() && findOf(code)) return haulFind(code); const p = pouch(); if (!findOf(code) || (p[code] || 0) >= POUCH) return false; p[code] = (p[code] || 0) + 1; save(); renderBag(); return true; }
export function takeFind(code: string, n = 1): boolean { const p = pouch(); if (!((p[code] || 0) >= n)) return false; if ((p[code] -= n) <= 0) delete p[code]; save(); renderBag(); return true; }

/* ---------- lying about ---------- */
interface Lying { id: string; k: string; g: THREE.Mesh; x: number; y: number; z: number; back: number }
const lying = new Map<string, Lying>();
/** Just picked up: on their way into your bag. */
const rising: { g: THREE.Mesh; t: number; x: number; y: number; z: number }[] = [];
/** Dry ground you can stand on, with nothing in the way. */
export function clear(x: number, z: number): boolean {
  if (!walkable(x, z) || isSwim(x, z)) return false; const y = groundY(x, z), w = waterAt(x, z); if (w !== NO_WATER && w > y - .02) return false;
  if (Math.max(Math.abs(groundY(x + .5, z) - y), Math.abs(groundY(x, z + .5) - y)) > .6) return false;
  const [a, b] = resolve(x, z, .5); return Math.hypot(a - x, b - z) < .01;
}
/** Water to swim or paddle in. */
const wet = (x: number, z: number): boolean => AREA.on ? waterAt(x, z) > groundY(x, z) + .02 : isSwim(x, z);
const nearWater = (x: number, z: number): boolean => { for (const d of [2.5, 5, 7.5]) for (let i = 0; i < 8; i++) if (wet(x + Math.cos(i * Math.PI / 4) * d, z + Math.sin(i * Math.PI / 4) * d)) return true; return false; };
/** What kind of ground this is, which decides what turns up on it. */
export function placeAt(x: number, z: number): Place {
  const t = gType(x, z); if (t === G_SAND && nearWater(x, z)) return 'beach'; if (t === G_PATH || t === G_COBBLE) return 'road';
  if (t !== G_SAND && game.trees.some(q => !q.palm && Math.hypot(q.x - x, q.z - z) < 3.2)) return 'trees'; return t === G_GRASS ? 'grass' : 'bare';
}

/* Beaches have things washed up on them everywhere, and home islands a few in the woods too, without anyone having to put them there. */
let washed: FindSpot[] = [];
/** A beach has about one thing every GAP metres; another washes up after BACK minutes. */
const GAP = 17, BACK = 30, MOST = 30;
function washUp(): FindSpot[] {
  const out: FindSpot[] = [], add = (i: string, x: number, z: number, k: string, rad: number) => { if (!out.some(q => Math.hypot(q.x - x, q.z - z) < GAP)) out.push({ i, x, z, rad, n: 1, k, back: BACK }); };
  if (!AREA.on) {
    const r = dice('wash' + (game.P.kitCode || ''));
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = (32 + r() * 3) * shapeF(a); add('sea' + i, Math.cos(a) * d, Math.sin(a) * d, 'sea', 2.5); }
    for (let i = 0; i < 4; i++) { const a = (i + r()) * Math.PI / 2, d = 8 + r() * 14; add('wood' + i, Math.cos(a) * d, Math.sin(a) * d, 'wild', 5); }
    return out;
  }
  const r = dice('wash' + AREA.id), e = GO - 4, own = AREA.doc!.finds;
  for (let i = 0; i < GO * 60 && out.length < MOST; i++) { const x = (r() * 2 - 1) * e, z = (r() * 2 - 1) * e; if (gType(x, z) === G_SAND && !wet(x, z) && !own.some(q => Math.hypot(q.x - x, q.z - z) < 6) && nearWater(x, z)) add('sea' + i, x, z, 'sea', 2); }
  return out;
}
const idOf = (s: FindSpot, n: number) => (game.P.kitCode || '') + '/' + (AREA.on ? AREA.id || 'test' : 'home') + '/' + s.i + '#' + n;
const UP = new THREE.Vector3(0, 1, 0), lean = new THREE.Vector3(), turn = new THREE.Quaternion();
/** Sets it down at an angle of its own, lying along the slope of the ground. */
function rest(g: THREE.Mesh, x: number, y: number, z: number, yaw: number): void {
  lean.set(groundY(x - .3, z) - groundY(x + .3, z), .6, groundY(x, z - .3) - groundY(x, z + .3)).normalize(); g.position.set(x, y, z); g.quaternion.setFromUnitVectors(UP, lean).multiply(turn.setFromAxisAngle(UP, yaw));
}
function lay(s: FindSpot, n: number, id: string): void {
  // the clock is in the dice, so what lies here (and where) changes about as often as it comes back
  const r = dice(s.i + n + ':' + Math.floor(Date.now() / (s.back * 60e3))); r(); const u = r(), one = findOf(s.k), yaw = r() * Math.PI * 2; let at: { x: number; z: number; f: string } | null = null;
  for (let t = 0; t < 14; t++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * s.rad, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (!clear(x, z) || onDock(x, z) || Math.abs(groundY(x, z) - groundY(s.x, s.z)) > 3 || [...lying.values()].some(q => Math.hypot(q.x - x, q.z - z) < 1)) continue;
    // a spot for one certain thing always has it, on the right ground if there's any; the rest depends on where it landed
    const on = placeAt(x, z); if (one) { const right = one.on.includes(on); if (right || !at) at = { x, z, f: one.k }; if (right) break; } else { at = { x, z, f: pickFind(s.k, u, on).k }; break; }
  }
  if (!at) return; if (AREA.on && !one) { const luck = dice('rune' + id + ':' + Math.floor(Date.now() / (s.back * 60e3))); luck(); if (luck() < RUNE_ODDS) at.f = runeWare(RUNE_IDS[Math.floor(luck() * 4)]).slice(2); } /* now and then, out in the worlds, it's a rune instead */ const { x, z } = at, y = groundY(x, z), g = findMesh(at.f); rest(g, x, y, z, yaw); islandG.add(g); lying.set(id, { id, k: 't:' + at.f, g, x, y, z, back: s.back });
}
/** Something that has come to lie here by itself (a fallen star, world/visits.ts), until you take it. */
export function layDown(id: string, k: string, x: number, z: number): void {
  const q = lying.get(id); if (q) { if (q.g.parent !== islandG) islandG.add(q.g); return; } if (picked()[id] > Date.now()) return;
  const y = groundY(x, z), g = findMesh(k.slice(2)); rest(g, x, y, z, x * 3 + z); islandG.add(g); lying.set(id, { id, k, g, x, y, z, back: 120 });
}
export function layAway(id: string): void { const q = lying.get(id); if (q) lift(q); }
function lift(q: Lying): void { islandG.remove(q.g); lying.delete(q.id); }
function tidy(): void { for (const q of [...lying.values()]) lift(q); }
let look = 0, where = '';
/** Presses the grass flat around the nearest ones. It springs back as one is picked up. */
function nests(x: number, z: number): void {
  const all = [...[...lying.values()].map(q => { const d = Math.hypot(q.x - x, q.z - z); return { q, d, k: Math.min(1, Math.max(0, (20 - d) / 5)) }; }), ...rising.map(q => ({ q, d: 0, k: 1 - q.t }))].sort((a, b) => a.d - b.d);
  FU.uNest.value.forEach((v, i) => { const n = all[i]; if (n) v.set(n.q.x, n.q.z, Math.max(0, n.k)); else v.set(0, 0, 0); });
}
/** Sets out what's near you. Nothing is picked up until you reach for it (pickFindUp). */
export function findsTick(dt: number): void {
  shimmerTick(game.T); const me = game.me, here = AREA.on ? AREA.doc ? AREA.id + ':' + AREA.rev + ':' + AREA.test : '' : game.island ? 'home:' + (game.P.kitCode || '') : '', on = here && me && game.mode === 'play';
  if (!on) where = ''; else if (here !== where) { where = here; look = 0; tidy(); washed = washUp(); if (!AREA.test) (game.P as any).picked = tidyPicked((game.P as any).picked); }
  for (let i = rising.length - 1; i >= 0; i--) { const q = rising[i], u = q.t += dt / .28; if (u >= 1 || !me) { islandG.remove(q.g); rising.splice(i, 1); continue; } q.g.position.set(q.x + (me.pos.x - q.x) * u * u, q.y + (me.pos.y + .9 - q.y) * u + Math.sin(u * Math.PI) * .35, q.z + (me.pos.z - q.z) * u * u); q.g.scale.setScalar(1.1 - u * u * .9); }
  if (!on || !me) { if (lying.size) { tidy(); nests(0, 0); } return; }
  if ((look -= dt) <= 0) {
    look = .7; const now = Date.now(), gone = picked();
    for (const s of AREA.on ? [...AREA.doc!.finds, ...washed] : washed) {
      const d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z) - s.rad;
      for (let n = 0; n < s.n; n++) { const id = idOf(s, n), q = lying.get(id); if (q) { if (d > 60) lift(q); else if (q.g.parent !== islandG) islandG.add(q.g); } else if (d < 48 && !(gone[id] > now)) lay(s, n, id); }
    }
  }
  for (const q of [...lying.values()]) { const d = Math.hypot(q.x - me.pos.x, q.z - me.pos.z); q.g.visible = d < 48; const r = wareRune(q.k); if (r && d < 48) runeLight(r, q.x, q.y, q.z); }
  nests(me.pos.x, me.pos.z);
}
/** What's lying about near you, and on what kind of ground (for the tests). */
export const findsNear = () => [...lying.values()].map(q => ({ k: q.k, x: q.x, z: q.z, on: placeAt(q.x, q.z) }));
/** The one you could reach down for: the nearest within a step and a half, and how far off it is. */
export function findNear(): { q: Lying; d: number; name: string } | null {
  const me = game.me; if (!me || me.sit || me.cl || game.indoor || game.P.eq === 'camera') return null; let best: Lying | null = null, bd = 1.6;
  for (const q of lying.values()) { const d = Math.hypot(q.x - me.pos.x, q.z - me.pos.z); if (d < bd && Math.abs(me.pos.y - q.y) < 1.2) { bd = d; best = q; } } return best && { q: best, d: bd, name: findName(best.k).toLowerCase() };
}
/** The action button: reach down and pick it up. */
export function pickFindUp(q: Lying): void {
  const me = game.me!; if (!lying.has(q.id)) return; stopEmote(); me.yaw = Math.atan2(q.x - me.pos.x, q.z - me.pos.z); me.c.act = null; startAct(me.c, 'whack', () => {}); NET.fx(4); // everyone sees the grab
  if (!addFind(q.k)) { toast('You can\'t carry any more of those. A merchant will buy them.'); return; }
  const rune = wareRune(q.k); if (rune) toast('You found a ' + RUNES[rune].n.toLowerCase() + ' rune! A blacksmith can merge it into a weapon');
  tally('finds'); earnXP(xpFind(findPrice(q.k))); picked()[q.id] = Date.now() + q.back * 60e3; save(); popText(findName(q.k), q.x, q.y + 1.9, q.z, 'found'); sfx('blip' + (findPrice(q.k) >= 30 ? 5 : 2), .8); if (findPrice(q.k) >= 30) { sfx('pop', .8, 1.4, .1); if (!rune) toast('A rare find: ' + findName(q.k) + '!'); } lying.delete(q.id); rising.push({ g: q.g, t: 0, x: q.x, y: q.y, z: q.z });
}

/* ---------- looking at your treasures ---------- */
/** The treasures you have, in the order of the list. */
export const findsHeld = (): string[] => FINDS.map(f => 't:' + f.k).filter(k => findCount(k));
export function openFinds(): void {
  const held = findsHeld(), all = held.reduce((s, k) => s + findPrice(k) * findCount(k), 0);
  openCards(cardMenu('mFinds', 'Treasures', findIcon('t:shell'), held.map(k => ({ k, pic: findIcon(k), name: findName(k), n: findCount(k), c: hue(FINDS.findIndex(f => 't:' + f.k === k)) })), k => {
    const sum = document.createElement('span'); sum.className = 'csum'; sum.innerHTML = COIN; sum.append(all.toLocaleString() + ' in all');
    return [says(findName(k), 'Merchants pay ' + findPrice(k) + ' coins' + (findCount(k) > 1 ? ' for each one.' : ' for it.')), sum];
  }, 'No treasures yet. Look for things that shimmer while you explore.'));
}
/** Sells every treasure at the going prices. */
export function sellFinds(price: (k: string) => number, which = findsHeld()): number { let sum = 0; for (const k of which) { sum += price(k) * findCount(k); delete pouch()[k]; } if (sum) gainCoins(sum); save(); renderBag(); return sum; }
