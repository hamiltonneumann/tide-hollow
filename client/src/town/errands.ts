// Islanders with a day of their own (hamilton 2027-01-02): Thomas and the villagers mostly keep to the cobblestones and bridges, tend the
// garden, fish, pop into a shop, take a boat for a spin and have a go at the scarecrows. All of it is part of their walk, which comes from the island and the clock,
// so every player sees the same. Meeting each other on the way is town/chums.ts.
import { game } from '../core/state';
import { clamp, hash, mulberry } from '../core/util';
import { shopOwner, outSince } from '../core/villagers';
import { cellAt, COST, follow, RN, roadCell, wayTo, type Roads } from '../core/roads';
import { inFront } from '../core/plot';
import { setHeld, startAct } from '../entities/character';
import { slashFx } from '../entities/combat';
import { strawHit, strawUp } from '../entities/dummies';
import { swordToBack, swordToHand } from '../entities/sword';
import { sfx, sfxVol } from '../audio/sound';
import { shoreLimit } from '../entities/player';
import { wNow } from '../entities/thomas';
import { splash } from '../entities/critters';
import { DOCK_L, dockUV, dockW, groundY, isPond, isSwim, landY, onDock, onRamp, shapeF, SWIM_AT, waterY } from '../world/terrain';
import { polar } from '../world/grid';
import { mailbox } from '../world/rooms';
import { handThem, workTick } from '../area/working';
import { boats, crewIn, type Boat } from '../area/boats';
import { BOATS } from '../area/boatkinds';
import type { LiveNpc } from '../area/state';
import { sayOver } from '../ui/chat';

type P = { x: number; z: number };
/** Something they stop for. face: which way they look at it. */
export type Errand = { k: 'garden' | 'fish' | 'shop'; face: number } | { k: 'boat'; face: number; id: string; loop: Loop } | { k: 'spar'; face: number; /** which scarecrow */ id: string };
/** A stop on a walk. go: straight on without a rest. rest: seconds there. */
interface Stop extends P { go?: boolean; rest?: number; act?: Errand }
/** A boat trip: an oval out from where it's moored at h, `out` metres away in the direction (ox, oz) and `side` metres to either side. */
interface Loop { h: P; r: number; ox: number; oz: number; out: number; side: number }
export interface Leg { a: P; b: P; t0: number; w: number; rest: number; act?: Errand }
export interface Walk { legs: Leg[]; total: number; st: P; /** the moment it starts from (wNow, in seconds) */ from: number }
export interface Where { x: number; z: number; yaw: number; moving: boolean; /** what they've stopped for, and how long they've been at it */ act?: Errand; t: number; rest: number }

/* ---------- the way about ---------- */
let roads: { sig: string; g: Roads; ways: Map<number, Int32Array>; paved: number[] } | null = null;
const solid = (c: any): boolean => !c.cat && !c.aside && c !== mailbox && c.x < 900; // only things every player has
function signature(): string {
  let n = 0, s = 0; for (const c of game.colliders as any[]) if (solid(c)) { n++; s += Math.round(c.x * 10) + Math.round(c.z * 7); }
  let p = 0; for (const [k, v] of game.gOv) if (v === 'path' || v === 'cobble' || v === 'water') p = (p + hash(k + v)) % 1e9;
  return [game.island?.code, n, s, game.gOv.size, p, game.dock && [game.dock.x, game.dock.z, game.dock.rot], game.bridges.map((b: any) => [b.x, b.z, b.c, b.pier])].join();
}
function theRoads(): NonNullable<typeof roads> {
  const sig = signature(); if (roads?.sig === sig) return roads;
  const cost = new Uint8Array(RN * RN), on = new Uint8Array(RN * RN), end = new Uint8Array(RN * RN), paved: number[] = [];
  for (let k = 0; k < RN * RN; k++) {
    const { x, z } = cellAt(k), r = Math.hypot(x, z); if (r > 62) continue;
    if (onDock(x, z) || onRamp(x, z)) cost[k] = COST.dock;
    else if (r < SWIM_AT * shapeF(Math.atan2(z, x)) - 1 && !isPond(x, z)) { const key = Math.floor(x) + ',' + Math.floor(z), v = game.pathSet.has(key) && game.gOv.get(key); cost[k] = v === 'cobble' ? COST.cobble : v ? COST.path : COST.land; }
  }
  for (const c of game.colliders as any[]) {
    if (!solid(c)) continue; const m = (c.r || 0) + .5; for (let x = Math.floor(c.x - m); x <= c.x + m; x++) for (let z = Math.floor(c.z - m); z <= c.z + m; z++) { const k = roadCell(x, z); if (k >= 0 && Math.hypot(x + .5 - c.x, z + .5 - c.z) < m) cost[k] = 0; }
  }
  game.bridges.forEach((b: any, i: number) => { // down the middle of each bridge, on and off at its ends
    const R = Math.ceil(b.L / 2) + 2; for (let x = Math.floor(b.x) - R; x <= b.x + R; x++) for (let z = Math.floor(b.z) - R; z <= b.z + R; z++) {
      const k = roadCell(x, z), dx = x + .5 - b.x, dz = z + .5 - b.z, u = Math.abs(dx * b.c - dz * b.s), v = Math.abs(dx * b.s + dz * b.c); if (k < 0) continue;
      if (u <= b.L / 2 && v < .75) { cost[k] = COST.bridge; on[k] = i + 1; } else if (v < 1.3 && u > b.L / 2 - .3 && u < b.L / 2 + 1.5) end[k] = 1;
    }
  });
  for (let k = 0; k < RN * RN; k++) if (cost[k] && (cost[k] <= COST.path)) paved.push(k);
  return roads = { sig, g: { cost, on, end }, ways: new Map(), paved };
}
/** Is there room to stand here? */
export const standable = (x: number, z: number): boolean => { const k = roadCell(x, z); return k >= 0 && !!theRoads().g.cost[k]; };
/** The walk from one spot to another, keeping to the roads where that isn't much further. Null when there's no way. */
function walkTo(a: P, b: Stop): Stop[] | null {
  const R = theRoads(), to = roadCell(b.x, b.z), from = roadCell(a.x, a.z); if (to < 0 || !R.g.cost[to] || from < 0) return null;
  let next = R.ways.get(to); if (!next) R.ways.set(to, next = wayTo(R.g, to));
  const cells = follow(next, from); if (!cells.length) return null;
  const pts = cells.map(k => { const p = cellAt(k), b = R.g.on[k] && game.bridges[R.g.on[k] - 1]; if (!b) return p; const u = (p.x - b.x) * b.c - (p.z - b.z) * b.s; return { x: b.x + u * b.c, z: b.z - u * b.s }; }); // along the middle of a bridge
  const out: Stop[] = []; for (let i = 1; i < pts.length - 1; i++) { const p = pts[i - 1], q = pts[i], n = pts[i + 1]; if (Math.abs((q.x - p.x) * (n.z - q.z) - (q.z - p.z) * (n.x - q.x)) > .02) out.push({ ...q, go: true }); } // only where it turns
  out.push(b); return out;
}

/* ---------- things to do ---------- */
/** The open water a boat trip needs: none of it over land, the dock, the pirate ship, a bridge or anything solid. */
function open(x: number, z: number, wide: number): boolean {
  if (Math.hypot(x, z) > 66 || !isSwim(x, z) || waterY(x, z) - landY(x, z) < .3) return false; const d = dockUV(x, z);
  if (d && (d.u > -2 && d.u < DOCK_L + 1 && Math.abs(d.v) < 1.6 + wide || d.u > DOCK_L - 3 && d.u < DOCK_L + 9 && Math.abs(d.v) < 9)) return false; // the ship lies there, tied up or not
  return !game.bridges.some((b: any) => Math.hypot(b.x - x, b.z - z) < b.L / 2 + wide) && !(game.colliders as any[]).some(c => solid(c) && Math.hypot(c.x - x, c.z - z) < (c.r || 0) + wide);
}
/** Where on its trip a boat is, k from 0 to 1. */
export function onLoop(l: Loop, k: number): { x: number; z: number; r: number } {
  const a = k * Math.PI * 2, u = (1 - Math.cos(a)) / 2 * l.out, v = Math.sin(a) * l.side, du = Math.sin(a) / 2 * l.out, dv = Math.cos(a) * l.side;
  return { x: l.h.x + l.ox * u - l.oz * v, z: l.h.z + l.oz * u + l.ox * v, r: Math.atan2(l.ox * du - l.oz * dv, l.oz * du + l.ox * dv) };
}
function loopFrom(d: any): Loop | null {
  const wide = BOATS[d.k].wide + .5, away = Math.atan2(d.z, d.x);
  for (const turn of [0, .5, -.5, 1, -1]) for (const [out, side] of [[20, 9], [15, 7], [11, 5]]) for (const e of [1, -1]) {
    const l: Loop = { h: { x: d.x, z: d.z }, r: d.rot || 0, ox: Math.cos(away + turn), oz: Math.sin(away + turn), out, side: side * e };
    let ok = true; for (let i = 2; i < 47 && ok; i++) { const p = onLoop(l, i / 48); ok = open(p.x, p.z, wide); } if (ok) return l;
  }
  return null;
}
/** Seconds a boat trip takes, with getting in and out. */
const SPIN = 44, HOP = 1.1;
interface Todo { stop: Stop; kind: Errand['k'] }
function things(who: string): Todo[] {
  const out: Todo[] = [], beds: Todo[] = [], add = (L: Todo[], kind: Errand['k'], x: number, z: number, face: number, rest: number) => { if (standable(x, z)) L.push({ kind, stop: { x, z, rest, act: { k: kind, face } as Errand } }); };
  const beside = (o: P, far: number) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, n = beds.length; add(beds, 'garden', o.x + Math.sin(a) * far, o.z + Math.cos(a) * far, a + Math.PI, 18); if (beds.length > n) return; } };
  for (const e of game.objList as any[]) if (e.d.k === 'plot') beside(e.d, 1.45);
  if (!beds.length) for (const t of (game.trees as any[]).filter(t => Math.hypot(t.x, t.z) < 27).slice(0, 5)) beside(t, (t.r || .5) + 1.1); // no garden yet: they look after a tree
  out.push(...beds);
  for (const e of game.objList as any[]) if (e.d.k === 'dummy') for (let i = 0, n = 0; i < 8 && n < 2; i++) { // in front of a scarecrow if there's room, and a second spot for company
    const a = (e.d.rot || 0) + [0, 2, 6, 1, 7, 3, 5, 4][i] * Math.PI / 4, x = e.d.x + Math.sin(a) * 1.3, z = e.d.z + Math.cos(a) * 1.3; if (!standable(x, z)) continue; n++; out.push({ kind: 'spar', stop: { x, z, rest: 24, act: { k: 'spar', face: a + Math.PI, id: e.d.id } } });
  }
  if (game.dock) for (const u of [7.6, 10]) for (const e of [1, -1]) { const p = dockW(u, e * 1.05); add(out, 'fish', p.x, p.z, game.dock.rot + (e > 0 ? 0 : Math.PI), 34); }
  for (const b of game.bridges as any[]) if (b.pier) { const e = Math.hypot(b.x + b.c, b.z - b.s) > Math.hypot(b.x - b.c, b.z + b.s) ? 1 : -1, u = e * (b.L / 2 - .9); add(out, 'fish', b.x + u * b.c, b.z - u * b.s, Math.atan2(e * b.c, -e * b.s), 34); }
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .4, r = SWIM_AT * shapeF(a) - 1.7; add(out, 'fish', Math.cos(a) * r, Math.sin(a) * r, Math.PI / 2 - a, 30); }
  for (const id in game.npcHouses) { const h = game.npcHouses[id]; if (!h.shop || shopOwner(id) === who) continue; for (const f of [3.1, 3.7, 4.3]) { const p = inFront(h, f), n = out.length; add(out, 'shop', p.x, p.z, (h.rot || 0) + Math.PI, 15); if (out.length > n) break; } }
  for (const e of game.objList as any[]) if (BOATS[e.d.k] && Math.hypot(e.d.x, e.d.z) > 30) {
    let best: P | null = null, bd = 6.5; for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) { const c = { x: Math.floor(e.d.x) + x + .5, z: Math.floor(e.d.z) + z + .5 }, d = Math.hypot(c.x - e.d.x, c.z - e.d.z); if (d < bd && standable(c.x, c.z)) { bd = d; best = c; } }
    const loop = best && loopFrom(e.d); if (best && loop) out.push({ kind: 'boat', stop: { ...(best as P), rest: SPIN, act: { k: 'boat', face: Math.atan2(e.d.x - (best as P).x, e.d.z - (best as P).z), id: e.d.id, loop } } });
  }
  return out;
}
/** Places worth a walk: in front of every building, and the start of the dock. */
function sights(): P[] {
  const out: P[] = []; for (const h of [...Object.values(game.npcHouses), ...Object.values(game.houses), ...(game.townhall ? [game.townhall] : [])] as any[]) for (const f of [3.2, 4, 4.8]) { const p = inFront(h, f); if (standable(p.x, p.z)) { out.push(p); break; } }
  if (game.dock) out.push(dockW(1, 0)); return out.sort((a, b) => a.x - b.x || a.z - b.z); // everyone's game has them in the same order
}

/* ---------- a day's walk ---------- */
/** How often a stroll keeps to the roads. */
export const ROAD_ODDS = .6;
/** A walk round the island from a seed. who: whose home it starts at (Thomas, or a villager). With a home, every time they come out of it is a new one. */
export function walkFor(seed: number, who = 'thomas'): Walk {
  const hm = (game.civic.npc || {})[who], from = hm ? outSince(who, wNow() / 1000) : 0, r = mulberry((seed ^ 0x5eed) + Math.round(from)), R = theRoads();
  const roomy = (x: number, z: number) => Math.hypot(x, z) < Math.min(39.5 * shapeF(Math.atan2(z, x)), shoreLimit(x, z) - 1.2) && !(game.colliders as any[]).some(c => solid(c) && Math.hypot(c.x - x, c.z - z) < (c.r || 0) + .9);
  const clear = (a: P, b: P) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .5); for (let i = 1; i <= n; i++) { const t = i / n; if (!roomy(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; } return true; };
  let st: P | null = null; if (hm) { const d = inFront(hm, 3.1); if (standable(d.x, d.z)) st = d; }
  for (let k = 0; k < 200 && !st; k++) { const [x, z] = polar(Math.sqrt(r()) * 18, r() * 6.28); if (standable(x, z)) st = { x, z }; } if (!st) st = { x: 0, z: 0 };
  const pts: Stop[] = [st], last = () => pts[pts.length - 1], todo = things(who), kinds = [...new Set(todo.map(t => t.kind))], see = sights(), one = <T>(l: T[]): T => l[Math.floor(r() * l.length)];
  const go = (to: Stop): boolean => { const w = walkTo(last(), to); if (w) pts.push(...w); return !!w; };
  let did = '';
  for (let i = 0; i < 18; i++) {
    if (i % 3 === 1 && kinds.length) { const k = one(kinds.length > 1 ? kinds.filter(k => k !== did) : kinds), t = one(todo.filter(t => t.kind === k)); if (go({ ...t.stop, rest: t.stop.rest! * (k === 'boat' ? 1 : .8 + r() * .5) })) { did = k; continue; } } // something different from last time
    if (r() < ROAD_ODDS) {
      const at = last(), far = R.paved.length > 5 ? R.paved.filter(k => { const c = cellAt(k), d = Math.hypot(c.x - at.x, c.z - at.z); return d > 7 && d < 34; }) : [];
      if (far.length && (r() < .7 || !see.length)) { if (go({ ...cellAt(one(far)) })) continue; } else if (see.length && go({ ...one(see) })) continue;
    }
    for (let k = 0; k < 40; k++) { const at = last(), a = r() * 6.28, d = 3 + r() * 7, c = { x: at.x + Math.cos(a) * d, z: at.z + Math.sin(a) * d }; if (Math.hypot(c.x, c.z) < 31 * shapeF(Math.atan2(c.z, c.x)) && !isPond(c.x, c.z) && standable(c.x, c.z) && clear(at, c)) { pts.push(c); break; } } // across the grass
  }
  const route = pts.concat(pts.slice(0, -1).reverse()), legs: Leg[] = []; let t = 0;
  for (let i = 0; i < route.length - 1; i++) { const a = route[i], b = route[i + 1], w = Math.max(.01, Math.hypot(b.x - a.x, b.z - a.z) / 1.6), rest = b.go ? 0 : b.rest ?? 1.5 + r() * 5; legs.push({ a, b, t0: t, w, rest, ...(b.act ? { act: b.act } : {}) }); t += w + rest; }
  return { legs, total: t || 1, st, from };
}
/** Where a walk has got to at a moment of the shared clock, so every player sees them in the same spot without any messages. */
export function whereAt(pa: Walk, tm: number): Where {
  const s = (((tm - pa.from) % pa.total) + pa.total) % pa.total; let lo = 0, hi = pa.legs.length - 1; if (hi < 0) return { x: pa.st.x, z: pa.st.z, yaw: 0, moving: false, t: 0, rest: 0 };
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pa.legs[m].t0 <= s) lo = m; else hi = m - 1; }
  const L = pa.legs[lo], u = clamp((s - L.t0) / L.w, 0, 1); return { x: L.a.x + (L.b.x - L.a.x) * u, z: L.a.z + (L.b.z - L.a.z) * u, yaw: Math.atan2(L.b.x - L.a.x, L.b.z - L.a.z), moving: u < 1, t: s - L.t0 - L.w, rest: L.rest, ...(u >= 1 && L.act ? { act: L.act } : {}) };
}

/* ---------- at it ---------- */
/** Anybody who can run an errand: a villager, Thomas, or Sailor Sam with a fishing pole. */
export interface Doer { id: string; c: any; pos: { x: number; y: number; z: number }; yaw: number; name: string }
interface Busy { k: string; who: Doer; npc: LiveNpc; seen: boolean; boat?: Boat; mine?: any; /** the last swing at a scarecrow */ beat?: number }
const busy = new Map<any, Busy>();
/** What somebody's at just now, if anything. */
export const atIt = (c: any): string => busy.get(c)?.k || '';
function begin(w: Doer, k: string, act: string): Busy {
  let b = busy.get(w.c); if (b && b.k !== k) { finish(b); b = undefined; }
  if (!b) { b = { k, who: w, npc: { id: w.id, d: { act, hold: k === 'fish' ? 'pole' : undefined }, c: w.c, pos: w.pos, yaw: w.yaw } as unknown as LiveNpc, seen: true }; busy.set(w.c, b); if (act) handThem(w.c, b.npc.d); }
  b.seen = true; return b;
}
function finish(b: Busy): void {
  busy.delete(b.who.c); workTick(b.npc, 0, false, 99); if (b.npc.d.act) setHeld(b.who.c, null); if (b.mine && b.who.c.emote === b.mine) b.who.c.emote = null;
  if (b.k === 'spar') { const c = b.who.c; c.act = null; c.swD = false; swordToBack(c); }
  if (b.boat) { const q = b.boat; q.npc = undefined; if (!q.who.length) { q.x = q.hx; q.z = q.hz; q.r = q.hr; } q.v = q.was = q.sx = q.sz = 0; q.lean = 0; b.who.c.g.visible = true; }
}
/** After everyone has moved: whoever was called away from what they were at puts it down. */
export function errandSweep(): void { for (const b of [...busy.values()]) if (b.seen) b.seen = false; else finish(b); }
/** Standing at some work, tool in hand. near: how far off you are. */
export function work(w: Doer, k: 'fish' | 'garden', face: number, dt: number, near: number): void {
  const act = k === 'fish' ? 'fish' : 'dig', b = begin(w, k, act); w.yaw += Math.atan2(Math.sin(face - w.yaw), Math.cos(face - w.yaw)) * Math.min(1, dt * 7); b.npc.yaw = w.yaw;
  if (w.c.emote !== b.mine || !b.mine) b.mine = w.c.emote = { k: act, t: 0 }; workTick(b.npc, dt, true, near);
}
/** Seconds between swings at a scarecrow, and what each one does to it. */
const SWING = 1.05, BLOW = 13, TAUNTS = ['Take that, straw head!', 'En garde!', 'And stay down!', 'Hi-yah!'];
/** A bout with a scarecrow: sword out, a swing on every beat of the shared clock, and a cheer while it's in bits. */
export function spar(w: Doer, e: Errand & { k: 'spar' }, s: Where, dt: number, near: number): void {
  const b = begin(w, 'spar', ''), c = w.c, beat = Math.floor(s.t / SWING); w.yaw += Math.atan2(Math.sin(e.face - w.yaw), Math.cos(e.face - w.yaw)) * Math.min(1, dt * 7);
  if (!c.swD) { c.swD = true; swordToHand(c); } if (b.beat === beat) return; const first = b.beat === undefined; b.beat = beat; if (first || near > 40) return;
  if (!strawUp(e.id)) { if (!b.mine) b.mine = c.emote = { k: 'cheer', t: 0 }; return; }
  if (b.mine) { if (c.emote === b.mine) c.emote = null; b.mine = undefined; } if (c.act || c.emote) return;
  if (beat === 3 && near < 9) sayOver(w, TAUNTS[hash(w.id + Math.floor(s.rest * 9)) % TAUNTS.length], 60);
  const n = beat % 2 + 1; slashFx(c, n, '#fff4dc'); sfx('swish', .5 * sfxVol(w.pos.x, w.pos.z), 1.1); startAct(c, 'sw' + n, () => strawHit(e.id, BLOW, Math.sin(w.yaw), Math.cos(w.yaw)));
}
const BOUGHT = ['Ooh, what a find!', 'I only went in for one thing!', 'Lovely shop, that.', 'That was worth every coin!'], SPINS = ['Wheee!', 'Ahoy, everyone!', 'The sea is lovely today!', 'Hold on to your hat!'];
/** In a shop for a moment: out of sight until they come out again. True while they're inside. */
export function shopping(w: Doer, s: Where, near: number): boolean {
  const was = busy.get(w.c)?.k === 'shop'; if (s.t < .5 || s.t > s.rest - .6) { if (was && s.t > 1 && near < 9) sayOver(w, BOUGHT[hash(w.id + Math.floor(s.rest * 9)) % BOUGHT.length], 60); return false; } begin(w, 'shop', ''); return true;
}
/** Is a boat there for the taking? Moored, with nobody in it. */
const free = (q: Boat | undefined, w: Doer): q is Boat => !!q && !q.who.length && (q.npc === w.id || !q.npc && Math.hypot(q.x - q.hx, q.z - q.hz) < .5);
/** Out in a boat: in, away, round and back again. True while they're aboard, and then they've been drawn. */
export function spin(w: Doer, s: Where, dt: number, near: number): boolean {
  const e = s.act; if (e?.k !== 'boat') return false; const q = boats.get(e.id), was = busy.get(w.c); if (s.t > s.rest - .1 || was?.k !== 'boat' && (was || s.t > s.rest - 8) || !free(q, w)) return false;
  const b = begin(w, 'boat', ''); b.boat = q; q.npc = w.id; const go = s.rest - 2 * HOP, u = clamp((s.t - HOP) / go, 0, 1), k = ease(u), p = onLoop(e.loop, k);
  const x = q.x, z = q.z; q.x = p.x; q.z = p.z; const v = dt > 0 ? Math.hypot(q.x - x, q.z - z) / dt : 0, edge = Math.min(k, 1 - k) * 14; q.r = turn(e.loop.r, p.r, clamp(edge, 0, 1)); q.v = q.was = v > 20 ? 0 : v;
  crewIn(q, w.c, dt); b.mine = w.c.emote; const seat = w.c.g.position, hop = s.t < HOP ? s.t / HOP : s.t > s.rest - HOP ? (s.rest - s.t) / HOP : 1;
  if (hop < 1) { const y0 = groundY(s.x, s.z); seat.set(s.x + (seat.x - s.x) * hop, y0 + (seat.y - y0) * hop + Math.sin(hop * Math.PI) * .7, s.z + (seat.z - s.z) * hop); if (s.t - dt < .05) splash(q.x, q.z, 6); }
  w.pos.x = seat.x; w.pos.y = seat.y; w.pos.z = seat.z; w.yaw = q.r; w.c.swim = false; w.c.g.visible = true;
  if (near < 16 && Math.floor((s.t - dt) / 15) !== Math.floor(s.t / 15) && s.t > 5) sayOver(w, SPINS[hash(w.id + Math.floor(s.t / 15)) % SPINS.length], 60);
  return true;
}
const ease = (u: number) => u * u * (3 - 2 * u), turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
