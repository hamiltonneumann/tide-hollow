// Islanders join in (hamilton 2026-12-28): do an emote near one and they do something back. Everyone's game works it out from the emotes
// it already hears about, with each islander's own little delay drawn from their id, so all players see the same.
import { game } from '../core/state';
import { hash } from '../core/util';
import { LASTS, replyTo, type Reply } from '../core/joinin';
import { react } from './emotes';

interface Mood { /** the emote or reaction being answered */ act: any; due: number; reply: Reply | null; /** what they're doing about it */ mine: any; done: boolean }
const moods = new WeakMap<object, Mood>();
/** Metres: how near a player has to be, outdoors and in a room. At a meeting everyone sees everyone. */
const NEAR = 7.5, ROOMY = 11;
const secs = () => performance.now() / 1000;
interface Player { c: any; pos: { x: number; z: number } }

/** The player whose emote they'd notice: the nearest, or at a meeting whoever did something last. */
function watch(pos: { x: number; z: number }): { p: Player; act: any; kind: 'e' | 'r' } | null {
  if (game.mode !== 'play') return null; const meet = game.hall?.phase === 'meet'; let best: { p: Player; act: any; kind: 'e' | 'r' } | null = null, bd = meet ? 1e9 : game.indoor ? ROOMY : NEAR;
  for (const p of [game.me, ...game.bots] as any[]) {
    if (!p?.c?.g.parent || (p !== game.me && !p.c.g.visible)) continue;
    const kind = p.c.react ? 'r' : 'e', act = p.c.react || p.c.emote; if (!act || act.seat || !replyTo(kind, act.k, false)) continue; // sitting on a bench isn't an invitation
    const d = meet ? act.t : Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z); if (d < bd) { bd = d; best = { p, act, kind }; }
  }
  return best;
}
/** Each frame, before they're animated. Gives back the player they're joining in with, to stand still for and look at; null when there's nothing going on.
 *  seated: in a chair, or behind a counter, so only from the waist up. */
export function joinIn(id: string, c: any, pos: { x: number; z: number }, seated = false): Player | null {
  let m = moods.get(c); const w = c.swim || c.act ? null : watch(pos), now = secs();
  if (w && m?.act !== w.act) { if (m) settle(c, m); moods.set(c, m = { act: w.act, due: now + .25 + hash(id + w.act.k) % 900 / 1000, reply: replyTo(w.kind, w.act.k, seated), mine: null, done: false }); }
  if (!m) return null;
  if (w && m.reply && now >= m.due) {
    const { e, r } = m.reply, k = (e || r)!;
    if (!m.done || (LASTS.includes(k) && w.kind === 'e' && (e ? c.emote : c.react) !== m.mine)) { m.done = true; if (e) m.mine = c.emote = { k, t: 0 }; else { react(c, k); m.mine = c.react; } }
  }
  if (!w && (!m.mine || LASTS.includes(m.mine.k) || c.swim || c.act)) settle(c, m); // the music stops
  const busy = !!m.mine && (c.emote === m.mine || c.react === m.mine);
  if (!w && !busy) { moods.delete(c); return null; }
  return w ? (m.reply ? w.p : null) : busy ? game.me : null;
}
function settle(c: any, m: Mood): void { if (m.mine && c.emote === m.mine) c.emote = null; else if (m.mine && c.react === m.mine) c.react.d = Math.min(c.react.d, c.react.t + .25); m.mine = null; }
/** They've been called away in the middle of it. */
export function leaveOff(c: any): void { const m = moods.get(c); if (m) { settle(c, m); moods.delete(c); } }
/** Is their emote an answer to a player, rather than something of their own? */
export const joining = (c: any): boolean => { const m = moods.get(c); return !!m?.mine && c.emote === m.mine; };
