// Elemental runes (hamilton 2026-12-29): stones that turn up, rarely, among the treasures out in the worlds. A blacksmith merges one into a
// weapon, for good. Fire burns, ice slows (and freezes on a critical hit), wind knocks back and earth hits harder. Some enemies
// shrug an element off, and some can't stand it. Plain data and rules, shared with the tests; how it all looks is render/runefx.ts.
import type { BeastKind } from './beasts';
export type Rune = 'fire' | 'ice' | 'wind' | 'earth';
/** In this order everywhere: a rune's place in the list is its number on the wire and in the shaders. */
export const RUNE_IDS: Rune[] = ['fire', 'ice', 'wind', 'earth'];
export const RUNES: Record<Rune, { n: string; /** its colour, and a darker one for words on paper */ c: string; ink: string; /** what it does, at the blacksmith */ d: string }> = {
  fire: { n: 'Fire', c: '#ff7a2f', ink: '#c8450c', d: 'Sets enemies on fire' },
  ice: { n: 'Ice', c: '#7fdcff', ink: '#1f7fb8', d: 'Slows enemies. Critical hits freeze them' },
  wind: { n: 'Wind', c: '#9ff0c8', ink: '#1f8a68', d: 'Knocks enemies back' },
  earth: { n: 'Earth', c: '#e0a24a', ink: '#8a5a1c', d: '+25% damage' },
};
export const isRune = (r: unknown): r is Rune => RUNE_IDS.includes(r as Rune);
/** The stone in your pouch, as an item code (core/finds.ts), and back. */
export const runeWare = (r: Rune): string => 't:rune' + r;
export const wareRune = (k: string): Rune | null => { const r = k.startsWith('t:rune') ? k.slice(6) : ''; return isRune(r) ? r : null; };
/** How often a treasure lying about in a world is a rune instead: about 2 for everything there is to find in a big one. */
export const RUNE_ODDS = .02;

/** Fire: seconds it burns, seconds between two burns, and what each does next to the blow that lit it. */
export const FIRE = { for: 3, every: .5, part: .16 };
/** Ice: how fast a chilled enemy still is and for how long, seconds frozen, seconds before it can freeze again, and the critical hits an ice weapon has by itself. */
export const ICE = { pace: .55, for: 3, freeze: 1.6, rest: 3, crit: .08 };
/** Wind: how hard it throws (about a ninth of this in metres), and a heavy blow. */
export const WIND = { push: 21, heavy: 32 };
/** Earth: extra damage. */
export const EARTH = { more: .25 };

/** What an element does to a kind of enemy: 0 nothing at all, under 1 less, over 1 more. Whatever isn't here takes it as usual. */
export const VERSUS: Partial<Record<BeastKind, Partial<Record<Rune, number>>>> = {
  bones: { ice: 0, earth: 1.5 }, // nothing in there to freeze
  puddlet: { fire: 0, ice: 1.5 }, // it's water
  grubbin: { wind: 1.5 },
  capling: { fire: 1.5, earth: 0 }, // a mushroom: earth is home
  stonewing: { fire: 0, wind: .4, earth: 1.5 }, // it's stone
  hexcowl: { fire: .5, wind: 1.5 },
  grumbolt: { fire: 1.5, wind: 0 }, // far too heavy
  silkmaw: { fire: 1.5, ice: .5, wind: 0 },
  hollow: { fire: 1.5, ice: .5, wind: 0 }, // driftwood
  dustail: { fire: .5, ice: 1.5, wind: 0 }, // at home in the heat
  clatter: { fire: .5, wind: .4, earth: 1.5 },
  duchess: { fire: 1.5, wind: 1.5, earth: .5 }, // wax, and wings
  klonk: { fire: .5, ice: 1.5, wind: .4 }, // tin, and its oil sets
  knotroot: { fire: 1.5, wind: 0, earth: .5 },
  marktwo: { fire: .5, ice: 1.5, wind: 0 },
  lantern: { fire: 1.5, wind: 1.5, ice: .5 }, // paper
  inkbeard: { fire: .5, ice: 1.5, wind: 0 },
};
/** Big ones that aren't creatures (this much health) keep their feet better. */
export const BIG = { hp: 400, ice: .5, wind: .5 };
export const versus = (r: Rune, k: BeastKind | undefined, hp: number): number => k ? VERSUS[k]?.[r] ?? 1 : hp >= BIG.hp && (r === 'ice' || r === 'wind') ? BIG[r] : 1;
/** A blow's damage with this rune. */
export const runeDmg = (r: Rune | null, dmg: number, vs: number): number => r === 'earth' ? Math.round(dmg * (1 + EARTH.more * vs)) : dmg;
/** What each burn takes off. */
export const burnDmg = (dmg: number, vs: number): number => vs > 0 ? Math.max(1, Math.round(dmg * FIRE.part * vs)) : 0;

/* ---------- which of your weapons has one: like upgrades, it's the first of its kind in your bag ---------- */
export type Runed = Record<string, Rune>;
export const runeOf = (m: Runed | null | undefined, k: string): Rune | null => { const r = m?.[k]; return isRune(r) ? r : null; };
/** A rune goes into a weapon that has none. */
export const merge = (m: Runed | null | undefined, k: string, r: Rune): Runed | null => runeOf(m, k) ? null : { ...(m || {}), [k]: r };
/** One leaves your bag: the first of its kind takes the rune along. */
export function runeOut(m: Runed | null | undefined, k: string, nth: number): { m: Runed; r: Rune | null } { const r = nth ? null : runeOf(m, k), out = { ...(m || {}) }; if (!nth) delete out[k]; return { m: out, r }; }
/** Two of the same kind can't both keep a rune in your bag, so the second stays where it is. had: you carry one of these already. */
export const clash = (m: Runed | null | undefined, k: string, r: unknown, had: boolean): boolean => had && isRune(r) && !!runeOf(m, k);
/** One comes into your bag. */
export const runeIn = (m: Runed | null | undefined, k: string, r: unknown, had: boolean): Runed => { const out = { ...(m || {}) }; if (!had) delete out[k]; if (isRune(r) && !out[k]) out[k] = r; return out; };
export const tidyRunes = (v: unknown): Runed => { const out: Runed = {}; if (v && typeof v === 'object') for (const [k, r] of Object.entries(v)) if (isRune(r)) out[k] = r; return out; };
