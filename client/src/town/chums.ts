// Islanders meeting each other (hamilton 2027-01-02): now and then two who are near each other on their walks stop, turn to face
// each other and wave, laugh, dance or clap. Who meets whom comes from their walks and the shared clock, so every player sees the same pair.
import { game } from '../core/state';
import { hash } from '../core/util';
import { atHome } from '../core/villagers';
import { isSwim, onDock } from '../world/terrain';
import { react } from '../entities/emotes';
import { sayOver } from '../ui/chat';
import { standable, whereAt, type Doer, type Walk } from './errands';

/** How often there's a round of meetings, how near two have to be for one, how long they have to walk up, and how long each thing they do lasts (seconds). */
const ROUND = 50, NEAR = 18, WALK = 5, BEAT = 3.4;
/** How likely two who are near enough are to stop. */
const ODDS = 85;
/** What the two of them do, a beat at a time: an emote, or a reaction if it starts with r: . */
const SKITS: [string, string][][] = [
  [['wave', 'wave'], ['r:nod', 'r:laugh'], ['r:laugh', 'r:laugh'], ['wave', 'wave']],
  [['wave', 'wave'], ['dance', 'r:clap'], ['dance', 'dance'], ['dance', 'dance'], ['cheer', 'cheer']],
  [['wave', 'r:nod'], ['spin', 'r:clap'], ['r:clap', 'spin'], ['takebow', 'takebow']],
  [['wave', 'wave'], ['r:shake', 'r:laugh'], ['r:facepalm', 'r:laugh'], ['r:laugh', 'cheer']],
  [['cheer', 'wave'], ['r:clap', 'dance'], ['r:clap', 'dance'], ['r:laugh', 'takebow']],
];
const HELLO = ['Hi, {n}!', '{n}! There you are!', 'Hey, {n}! Got a minute?', 'Fancy meeting you here, {n}!'], LAUGH = ['Ha ha ha!', 'Hee hee!', 'Oh, that\'s a good one!'], DANCE = ['Dance with me!', 'This is my song!'];
/** Someone who could meet somebody. */
export interface Chum { id: string; name: string; path: Walk; /** not today: with a player, in a talk, or in their house */ off: boolean }
interface Meet { x: number; z: number; /** which way the other one is */ yaw: number; who: string; name: string; first: boolean; skit: number }
let round = -1, dates = new Map<string, Meet>();
/** Pairs them off, once a round: each with the nearest who's free. */
export function pairUp(all: Chum[], now: number): void {
  const n = Math.floor(now / ROUND); if (n === round) return; round = n; dates = new Map(); const t0 = n * ROUND, at = new Map<string, { x: number; z: number; name: string }>();
  for (const c of all) { if (c.off || atHome(c.id, t0) && (game.civic.npc || {})[c.id] || atHome(c.id, t0 + 30) && (game.civic.npc || {})[c.id]) continue; const p = whereAt(c.path, t0), q = whereAt(c.path, t0 + WALK); if (p.act || q.act || isSwim(p.x, p.z) || onDock(p.x, p.z)) continue; at.set(c.id, { x: p.x, z: p.z, name: c.name }); }
  const order = [...at.keys()].sort((a, b) => hash(a + n) - hash(b + n));
  for (const a of order) {
    if (dates.has(a)) continue; const p = at.get(a)!; let best = '', bd = NEAR; for (const b of order) if (b !== a && !dates.has(b)) { const q = at.get(b)!, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = b; } }
    if (!best || hash([a, best].sort().join() + n) % 100 >= ODDS) continue; const q = at.get(best)!, l = bd || 1, ux = bd ? (q.x - p.x) / l : 1, uz = bd ? (q.z - p.z) / l : 0, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, A = { x: mx - ux * .8, z: mz - uz * .8 }, B = { x: mx + ux * .8, z: mz + uz * .8 };
    if (!standable(A.x, A.z) || !standable(B.x, B.z)) continue; const yaw = Math.atan2(ux, uz), skit = hash(best + a + n) % SKITS.length;
    dates.set(a, { ...A, yaw, who: best, name: q.name, first: true, skit }); dates.set(best, { ...B, yaw: yaw + Math.PI, who: a, name: p.name, first: false, skit });
  }
}
/** Their meeting this round, while it lasts. Off it goes for both if one is too far away to make it. */
export function dateOf(id: string, now: number, pos?: { x: number; z: number }): Meet | null {
  const d = dates.get(id), t = now - round * ROUND; if (!d || t >= WALK + SKITS[d.skit].length * BEAT) return null;
  if (pos && Math.hypot(d.x - pos.x, d.z - pos.z) > NEAR - 2) { dates.delete(id); dates.delete(d.who); return null; } return d;
}
const acting = new WeakMap<object, { beat: number; mine: any }>();
/** In place and facing the other: what they do now. near: how far off you are. */
export function chat(w: Doer, d: Meet, now: number, near: number): void {
  const t = now - round * ROUND - WALK, beat = Math.floor(t / BEAT), was = acting.get(w.c); if (t < 0 || was?.beat === beat) return; partWays(w.c); const s = SKITS[d.skit][beat]; if (!s) return;
  const k = s[d.first ? 0 : 1]; let mine: any = null; if (k.startsWith('r:')) react(w.c, k.slice(2)); else mine = w.c.emote = { k, t: 0 }; acting.set(w.c, { beat, mine });
  if (near > 10) return; const say = (l: string[]) => sayOver(w, l[hash(w.id + round + beat) % l.length].replace('{n}', d.name), 60);
  if (!beat && d.first) say(HELLO); else if (k === 'r:laugh' && (d.first || s[0] !== k)) say(LAUGH); else if (beat === 1 && k === 'dance') say(DANCE);
}
/** Done, or called away: an emote that was for the other one stops. */
export function partWays(c: any): void { const m = acting.get(c); if (!m) return; if (m.mine && c.emote === m.mine) c.emote = null; acting.delete(c); }
