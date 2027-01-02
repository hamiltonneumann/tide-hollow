// Visiting events (2027-01-02): every so often something comes to a home island: a traveling merchant, a fishing contest, or, after dark,
// a meteor shower. What comes and when is worked out from the island's code and the shared clock, like the weather, so friends
// all get the same one and nothing is sent. Plain data and rules, shared with the tests; what you see of it is world/visits.ts.
import { dice } from './finds';
import type { Rarity } from './fish';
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
/** Coins for first, second and third place, and for everyone else who caught something. */
export const PRIZES = [80, 45, 25, 10];
export const prizeFor = (place: number, pts: number): number => pts > 0 ? PRIZES[Math.min(place, PRIZES.length) - 1] : 0;
/** Seconds between the bites of the three anglers you're up against, from the slowest to the quickest. */
const PACE = [58, 42, 30];
export const RIVALS = PACE.length;
/** How many points one of them has, this long after it began: the same for everybody who's watching. */
export function rivalPts(isle: string, id: string, n: number, ms: number): number {
  const r = dice('rival' + isle + id + ':' + n); r(); let t = 0, pts = 0; const end = Math.min(ms, LASTS.contest) / 1000;
  for (;;) { t += PACE[n] * (.5 + r()); const u = r(); if (t > end) return pts; pts += u < .62 ? 1 : u < .92 ? 2 : 5; }
}
/** Who's ahead. A tie goes to whoever comes first in the list, so list the players first. */
export const ranked = <T extends { pts: number }>(all: T[]): T[] => all.map((q, i) => ({ q, i })).sort((a, b) => b.q.pts - a.q.pts || a.i - b.i).map(o => o.q);

/* ---------- the meteor shower ---------- */
/** How many stars come down on the island, and when each of them lands, in milliseconds after the start. */
export const STARS = 9;
export const landsAt = (n: number): number => (12 + n * 36) * 1000;
/** How long they lie there once it's over. */
export const STAY = 5 * MIN;
