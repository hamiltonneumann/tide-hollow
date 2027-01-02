// Villager favors (2027-01-02): every day a few of the villagers on an island would like something small done, and pay for it with
// a heart and some coins. Who asks and for what is worked out from the island, the day and their id, so friends are all
// asked the same. Everyone can do each favor once and gets their own coins; the heart comes once a day, with the first of them.
// Plain data and rules with no scene in them, shared with the tests. What happens on screen is town/favors.ts.
import { dice, findOf } from './finds';
import { fishOf } from './fish';
import { wareRune } from './runes';
import { UP_GEM } from './rarity';

/** The most villagers who ask on one day. */
export const ASKERS = 3;
/** bring: hand over things. catch: fish caught and finds: treasures picked up since they asked. word: pass something on to another villager. dance: dance beside them. */
export type FavorKind = 'bring' | 'catch' | 'finds' | 'word' | 'dance';
export interface Favor { kind: FavorKind; /** what to bring */ what?: Want; n: number; /** who to talk to */ to?: string; coins: number }
/** What they can ask you to bring: everything here turns up on a home island. */
export type Want = 'fish' | 'fruit' | 'treasure' | 't:shell' | 't:seastar';
export const WANTS: Record<Want, { one: string; many: string; has: (k: string) => boolean }> = {
  fish: { one: 'fresh fish', many: 'fresh fish', has: k => !!fishOf(k) && !fishOf(k)!.cooked && !fishOf(k)!.f.junk },
  fruit: { one: 'piece of fruit', many: 'pieces of fruit', has: k => k === 'fruit' },
  treasure: { one: 'little treasure', many: 'little treasures', has: k => !!findOf(k) && !wareRune(k) && k !== UP_GEM },
  't:shell': { one: 'seashell', many: 'seashells', has: k => k === 't:shell' },
  't:seastar': { one: 'sea star', many: 'sea stars', has: k => k === 't:seastar' },
};
type Spec = Omit<Favor, 'to'>;
const LIST: Spec[] = [
  { kind: 'bring', what: 'fish', n: 2, coins: 25 }, { kind: 'bring', what: 'fruit', n: 3, coins: 15 }, { kind: 'bring', what: 'treasure', n: 2, coins: 25 },
  { kind: 'bring', what: 't:shell', n: 2, coins: 20 }, { kind: 'bring', what: 't:seastar', n: 1, coins: 20 },
  { kind: 'catch', n: 3, coins: 30 }, { kind: 'finds', n: 3, coins: 25 }, { kind: 'dance', n: 1, coins: 15 }, { kind: 'word', n: 1, coins: 15 }, { kind: 'word', n: 1, coins: 15 },
];
/** Who would like a favor on this day. */
export function askers(ids: string[], isle: string, day: number): string[] {
  const at = (id: string) => dice('ask' + isle + day + id), rank = new Map(ids.map(id => { const r = at(id); r(); return [id, r()] as const; }));
  return [...ids].sort((a, b) => rank.get(a)! - rank.get(b)! || (a < b ? -1 : 1)).slice(0, ASKERS);
}
/** What this villager would like on this day. ids: everyone who lives there, for passing a word on. */
export function favorOf(id: string, ids: string[], isle: string, day: number): Favor {
  const r = dice('favor' + isle + day + id); r(); const others = ids.filter(q => q !== id).sort(), pool = others.length ? LIST : LIST.filter(f => f.kind !== 'word'), f = pool[Math.floor(r() * pool.length)];
  return f.kind === 'word' ? { ...f, to: others[Math.floor(r() * others.length)] } : { ...f };
}

/* ---------- what's said ---------- */
/** How they ask. {n} is how many, {to} the other villager. The words between _ and _ light up. */
export const ASKS: Record<FavorKind, string[]> = {
  bring: ['Could you do me a small favor? I need _{n}_.', 'I\'ve been looking all day for _{n}_. Could you help?'],
  catch: ['They say the fish are biting. Could you catch _{n}_ today and tell me about it?', 'I bet a friend that you can catch _{n}_ today. Will you try?'],
  finds: ['The island is full of little things. Could you pick up _{n}_ today?', 'I\'d love to know what\'s lying about. Could you find _{n}_ for yourself today?'],
  word: ['Could you say hello to _{to}_ for me? I keep missing them.', 'If you see _{to}_, would you tell them I saved them a seat?'],
  dance: ['I could use some cheering up. Would you _dance_ with me?', 'It\'s too quiet today. Come and _dance_ beside me!'],
};
export const DONE: Record<FavorKind, string[]> = {
  bring: ['That\'s exactly what I needed! Here, this is for you.', 'You found them! Take this for your trouble.'],
  catch: ['I knew you could do it! This is for you.', 'What a day at the water! I owe you this.'],
  finds: ['You have sharp eyes! Here, for your trouble.', 'So much to find if you look! This is for you.'],
  word: ['{from} sent you? How kind! They asked me to give you this.', 'A message from {from}? That made my day. This is for you!'],
  dance: ['Ha! I feel so much better. Thank you!', 'Now that\'s what I call dancing! This is for you.'],
};
/** What there is to get or do, in words: "2 seashells". */
export const countOf = (f: Favor): string => f.kind === 'bring' ? f.n + ' ' + WANTS[f.what!][f.n === 1 ? 'one' : 'many'] : f.kind === 'catch' ? f.n + ' fish' : f.kind === 'finds' ? f.n + ' treasures' : '';
