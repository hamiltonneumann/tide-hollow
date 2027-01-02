// Progress kept online: which save wins when this device and your account don't agree. Plain rules, shared with the tests; the asking and
// sending is save/cloud.ts. Nothing here ever throws a save away: when both have moved on, the player picks, and the other one is set aside.
import type { Profile } from './types';

/** What this device last agreed on with the account: whose it is, which version, and what the save looked like then. */
export interface Tie { pid: string; rev: number; mark: string; /** the whole of it, as last sent */ sum: string; at?: number }
/** The save as the server has it. rev goes up by one each time; dev is the device that sent it. */
export interface Online { rev: number; dev: string; P: Partial<Profile> | null }
export type Verdict = /** this device is up to date */ 'same' | /** this device has the newer one */ 'send' | /** the account does */ 'take' | /** both do */ 'ask' | /** this device holds someone else's, and the account has none */ 'fresh';

/** What counts as progress. Health, settings, wear and the like change by themselves and aren't worth asking about. */
const COUNTS = ['level', 'xp', 'tr', 'coins', 'inv', 'pack', 'packInv', 'petBag', 'chest', 'haul', 'fish', 'finds', 'fruit', 'keys', 'pet', 'boarded', 'petsMade', 'life', 'won', 'stripes', 'ward', 'wares', 'worlds', 'beat', 'pals', 'races', 'up', 'rune', 'home', 'got'];
/** The same whatever order things are in, with nothing and empty alike: loading a save tidies it, and that isn't playing. */
function plain(v: unknown): unknown {
  if (Array.isArray(v)) { const a = v.map(q => plain(q) ?? null); while (a.length && a[a.length - 1] === null) a.pop(); return a.length ? a : undefined; }
  if (v && typeof v === 'object') { const e = Object.entries(v).map(([k, q]) => [k, plain(q)] as const).filter(([, q]) => q !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)); return e.length ? Object.fromEntries(e) : undefined; }
  return v === null || v === 0 || v === false || v === '' ? undefined : v;
}
/** A short stand-in for a text. Two of them, so that different saves practically never look alike. */
export function sumOf(s: string): string { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31 + c) | 0; } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36) + '.' + s.length; }
export const markOf = (P: object): string => sumOf(JSON.stringify(plain(Object.fromEntries(COUNTS.map(k => [k, (P as Record<string, unknown>)[k]]))) ?? {}));
/** Has anybody played with this one? Level alone doesn't say: signing in on a new device brings that along by itself. */
export const played = (P: Partial<Profile> | null | undefined): boolean => !!P && !!(P.metThomas || P.coins || P.pet || P.inv?.some(Boolean) || P.chest?.some(Boolean));

export function decide(here: Partial<Profile>, tie: Tie | null, pid: string, dev: string, online: Online | null): Verdict {
  if (tie && tie.pid !== pid) return online?.P ? 'take' : 'fresh';
  if (!online?.P) return played(here) ? 'send' : 'same';
  const mark = markOf(here);
  if (tie) {
    const moved = mark !== tie.mark;
    if (online.rev === tie.rev || online.dev === dev) return moved ? 'send' : 'same'; // its own last one, even if the answer never got back here
    return moved && played(here) ? 'ask' : 'take';
  }
  if (!played(here)) return 'take'; // a new phone
  if (!played(online.P)) return 'send';
  return mark === markOf(online.P) ? 'same' : 'ask';
}
