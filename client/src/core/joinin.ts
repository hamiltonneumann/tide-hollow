// What islanders do back when a player does an emote, or a reaction at a town meeting, and what players can say to be followed.
// Only the rules: entities/joinin.ts plays them, town/tagalong.ts does the following.

/** An answer is an emote (the whole body, for people on their feet) or a reaction (from the waist up, so it works in a chair or behind a counter). */
export interface Reply { e?: string; r?: string }
/** To each emote: standing about, then seated or at work. Dancing and sitting go on for as long as the player does. */
const TO_EMOTE: Record<string, [Reply, Reply]> = {
  wave: [{ e: 'wave' }, { r: 'wave' }], dance: [{ e: 'dance' }, { r: 'dance' }], cheer: [{ e: 'cheer' }, { r: 'clap' }], spin: [{ r: 'clap' }, { r: 'clap' }],
  takebow: [{ r: 'clap' }, { r: 'clap' }], fireworks: [{ e: 'cheer' }, { r: 'clap' }], sit: [{ e: 'sit' }, {}], sleep: [{ r: 'laugh' }, { r: 'laugh' }],
};
const TO_REACT: Record<string, string> = { clap: 'clap', wave: 'wave', shake: 'shake', nod: 'nod', facepalm: 'laugh', laugh: 'laugh', dance: 'dance' };
export const LASTS = ['dance', 'sit'];
export function replyTo(kind: 'e' | 'r', k: string, seated: boolean): Reply | null {
  const q = kind === 'r' ? (TO_REACT[k] ? { r: TO_REACT[k] } : null) : TO_EMOTE[k]?.[seated ? 1 : 0]; return q && (q.e || q.r) ? q : null;
}
/** The chat's emotes at a town meeting, where everyone has a place to keep: each becomes the nearest reaction. */
export const AT_MEETING: Record<string, string> = { wave: 'wave', dance: 'dance', spin: 'dance', cheer: 'clap', takebow: 'nod' };

/* ---------- "follow me" ---------- */
const COME = /\bfollow me\b/i, STAY = /\b(stop following|stay here|stay there|wait here|go home)\b/i, ALL = /\b(everyone|everybody|all of you|you all)\b/i;
export interface Near { id: string; name: string; /** metres away */ d: number; /** already with whoever is talking */ mine: boolean }
/** Who a line of chat is meant for, out of those close enough to hear it: anyone it names, everyone if it says so, or else the nearest
 *  (to come along) or everybody who's with you (to stay). */
export function heard(text: string, near: Near[]): { go: 'come' | 'stay'; ids: string[] } | null {
  const go = STAY.test(text) ? 'stay' : COME.test(text) ? 'come' : null; if (!go) return null;
  const words = ' ' + text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ', named = near.filter(n => { const w = n.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return !!w && words.includes(' ' + w + ' '); });
  const pool = go === 'stay' ? near.filter(n => n.mine) : near, who = named.length ? named.filter(n => pool.includes(n)) : go === 'stay' || ALL.test(text) ? pool : [...pool].sort((a, b) => a.d - b.d).slice(0, 1);
  return { go, ids: who.map(n => n.id) };
}
