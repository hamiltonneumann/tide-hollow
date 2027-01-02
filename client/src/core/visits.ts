// Visiting events (2027-01-02): every so often something comes to a home island: a traveling merchant, a fishing contest, or, after dark,
// a meteor shower. What comes and when is worked out from the island's code and the shared clock, like the weather, so friends
// all get the same one and nothing is sent. Plain data and rules, shared with the tests; what you see of it is world/visits.ts.
import { dice } from './finds';
import { FISH_BY, pickFish, type Rarity } from './fish';
import type { Ware } from '../area/jobs';
import { NEW_P } from './trade';
import { RUNE_IDS, runeWare } from './runes';
import { wxKind, WX_SLOT } from '../world/weather';

export type VisitKind = 'merchant' | 'contest' | 'meteors';
export interface Visit { id: string; kind: VisitKind; from: number; to: number }
const MIN = 60e3;
/** One chance of an event every SLOT, and how often nothing comes. */
export const SLOT = 30 * MIN, NOTHING = .15;
/** How long each of them lasts. */
export const LASTS: Record<VisitKind, number> = { merchant: 15 * MIN, contest: 6 * MIN, meteors: 6 * MIN };
/** What comes in this half hour. tzo: the island's clock, in minutes ahead of UTC. */
export function visitIn(isle: string, slot: number, tzo: number): Visit | null {
  const r = dice('visit' + isle + ':' + slot); r(); if (r() < NOTHING) return null;
  const from = slot * SLOT + Math.round((1 + r() * 10) * MIN), hour = (((from / MIN + tzo) % 1440) + 1440) % 1440 / 60, dark = hour >= 20.75 || hour < 4.75, wet = ['rain', 'storm'].includes(wxKind(isle, Math.floor(from / WX_SLOT), hour)), u = r();
  const kind: VisitKind = dark && !wet && u < .65 ? 'meteors' : !dark && u < .5 ? 'contest' : 'merchant'; return { id: 'v' + slot, kind, from, to: from + LASTS[kind] };
}
/** What's on at this moment. */
export function visitAt(isle: string, now: number, tzo: number): Visit | null { const v = visitIn(isle, Math.floor(now / SLOT), tzo); return v && now >= v.from && now < v.to ? v : null; }

/* ---------- the traveling merchant ---------- */
const OUTFITS: Ware[] = [{ k: 'o:ronin', p: 80 }, { k: 'o:samurai', p: 160 }, { k: 'o:knight', p: 170 }, { k: 'o:cowboy', p: 80 }, { k: 'o:captain', p: 180 }, { k: 'o:angler', p: 80 }, { k: 'o:pirate', p: 80 }];
const GEAR = ['finepole', 'masterpole', 'trailpack', 'giantpack', 'katana', 'dual', 'greatsword', 'bow'];
/** Off the usual price of gear. */
export const DEAL = .2;
/** What's on the cart this time: a rune, crystals, two outfits, and two pieces of gear for less than anywhere else. */
export function cartOf(isle: string, id: string): Ware[] {
  const r = dice('cart' + isle + id); r(); const some = <T>(l: T[], n: number): T[] => { const left = [...l], out: T[] = []; while (out.length < n && left.length) out.push(left.splice(Math.floor(r() * left.length), 1)[0]); return out; };
  return [...some(RUNE_IDS, 1).map(k => ({ k: runeWare(k), p: 240 })), { k: 't:crystal', p: 25 }, ...some(OUTFITS, 2), ...some(GEAR, 2).map(k => ({ k, p: Math.round(NEW_P[k] * (1 - DEAL)) })), { k: 'fruit', p: 2 }];
}

/* ---------- the fishing contest ---------- */
/** What a fish counts for, by how rare it is. */
export const POINTS: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 5, epic: 10, legendary: 20 };
/** Only this many fish count for anyone. With that many on your list, the next one you keep takes the place of your smallest. */
export const KEEPS = 5;
const ptsOf = (k: string): number => FISH_BY[k] ? POINTS[FISH_BY[k].rar] : 0;
/** What a list of fish comes to. */
export const total = (l: readonly string[]): number => l.reduce((s, k) => s + ptsOf(k), 0);
/** Which one on the list would have to make room for another, or -1 while there's room. */
export function bumped(l: readonly string[]): number { if (l.length < KEEPS) return -1; let m = 0; l.forEach((k, i) => { if (ptsOf(k) < ptsOf(l[m])) m = i; }); return m; }
/** Is keeping this one the better choice? */
export const worthIt = (l: readonly string[], k: string): boolean => { const i = bumped(l); return i < 0 || ptsOf(k) > ptsOf(l[i]); };
/** The list with this one kept, and what was let go for it. */
export function keepOne(l: readonly string[], k: string): { list: string[]; out: string } { const i = bumped(l), list = [...l], out = i < 0 ? '' : list.splice(i, 1)[0]; list.push(k); return { list, out }; }
/** Coins for first, second and third place, and for everyone else who caught something. */
export const PRIZES = [80, 45, 25, 10];
export const prizeFor = (place: number, pts: number): number => pts > 0 ? PRIZES[Math.min(place, PRIZES.length) - 1] : 0;
/** The three anglers you're up against, from a fair one to a master: seconds between their catches, and how good their pole is (as in core/fish.ts). */
const ANGLERS = [{ pace: 24, luck: 0 }, { pace: 20, luck: 1 }, { pace: 17, luck: 2 }];
export const RIVALS = ANGLERS.length;
const hauls = new Map<string, { t: number; k: string }[]>();
/** Everything one of them lands in a contest, and when, in seconds after it began: real fish, by the same odds as yours. */
function haul(isle: string, id: string, n: number): { t: number; k: string }[] {
  const key = isle + id + ':' + n; let l = hauls.get(key); if (l) return l; if (hauls.size > 12) hauls.clear();
  const r = dice('rival' + key), A = ANGLERS[n]; r(); l = []; for (let t = 0; (t += A.pace * (.5 + r())) <= LASTS.contest / 1000;) { const f = pickFish(A.luck, true, false, r); if (!f.junk) l.push({ t, k: f.k }); } hauls.set(key, l); return l;
}
/** The fish one of them has kept, this long after it began: the same for everybody who's watching. They always keep the better one. */
export function rivalFish(isle: string, id: string, n: number, ms: number): string[] { let l: string[] = []; for (const q of haul(isle, id, n)) if (q.t * 1000 <= ms && worthIt(l, q.k)) l = keepOne(l, q.k).list; return l; }
/** Who's ahead. A tie goes to whoever comes first in the list, so list the players first. */
export const ranked = <T extends { pts: number }>(all: T[]): T[] => all.map((q, i) => ({ q, i })).sort((a, b) => b.q.pts - a.q.pts || a.i - b.i).map(o => o.q);

/* ---------- the meteor shower ---------- */
/** How many stars come down on the island, and when each of them lands, in milliseconds after the start. */
export const STARS = 9;
export const landsAt = (n: number): number => (12 + n * 36) * 1000;
/** How long they lie there once it's over. */
export const STAY = 5 * MIN;
