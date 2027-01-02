// Wild animals and companions (hamilton 2026-12-25): animals live on the islands and in the areas, you win one over with
// food, and it follows you everywhere. Only ever one at a time. This file is the rules and the numbers, with no imports from
// the scene, so they can be tested alone. What the animals look like is in entities/animals.ts, what they do in entities/wild.ts.
import { FINDS } from './finds';
import { PACKS, slotsOf, type PackDef } from './packs';
import { RARITY } from './rarity';
import { tidyPetLook, type PetLook } from './petwear';
import { hash, mulberry } from './util';

/** Hearts it takes to win an animal over, and how many its favourite food and any other food are worth. */
export const TRUST = 3, FAV = 2, OTHER = 1;
/** How animals take to people: faster than `fast` (metres a second) closer than `far` startles one that doesn't trust you at all. Each heart
 *  shortens that by `less`. Hold out food and stand still, and one within `smell` comes over by itself. */
export const SHY = { fast: 3.7, far: 5.5, less: 1.6, smell: 9, notice: 7.5 };

/** A bite to eat (hamilton 2026-12-29): the seconds from your throw until it has finished, then the seconds its new hearts take to fill in.
 *  It takes nothing else until both are over. */
export const EAT = 2.3, GLAD = 1.1;
/** What a hungry animal does with the seconds it has left of that. */
export const mealAt = (t: number): 'catch' | 'chew' | 'glad' | 'done' => t <= 0 ? 'done' : t <= GLAD ? 'glad' : t < GLAD + 1.8 ? 'chew' : 'catch';
/** With a wild animal this close, or one on its way over, the fruit in your hand is for it: you don't eat it yourself. */
export const SAVE = 5;

export type Food = 'fruit' | 'fish';
export type Kind = 'fox' | 'raccoon' | 'fawn' | 'hedgehog' | 'turtle' | 'otter';
export interface Species {
  k: Kind; n: string; /** where it lives */ on: 'grass' | 'shore'; fav: Food;
  /** Fastest it goes, metres a second: enough to keep up with a run, except that a turtle gets left behind and turns up a moment later. */
  run: number; /** at home in the water */ swims?: boolean;
  /** How high its head is, in metres, and how much bigger than it was drawn. */ h: number; size: number; /** pitch of its voice */ v: number;
  /** Its coats. A pet is saved with its place in this list, so only ever add to the end. */
  coats: Coat[]; names: string[];
}
/** What a coat can have on it besides its three colours (entities/coatmarks.ts). Spikes hide everything on a hedgehog's back but flowers. */
export type Mark = 'spots' | 'patches' | 'stripes' | 'stripe' | 'cloak' | 'socks' | 'blaze' | 'patch' | 'antlers' | 'flowers' | 'shrooms';
/** A coat (hamilton 2027-01-02: "more unique wild animal colors and styles"). It says nothing about how rare the animal turns out to be. */
export interface Coat { n: string; /** main colour, pale parts, dark parts */ c: [string, string, string]; m?: [Mark, string][]; /** great big ears */ big?: true; /** its size, next to others of its kind */ z?: number; /** how often it turns up, next to an ordinary one's 1 */ w?: number }
export const SPECIES: Species[] = [
  { k: 'fox', n: 'Fox', on: 'grass', fav: 'fish', run: 9.5, h: 0.83, size: 1.15, v: 1.25, coats: [
    { n: 'Amber', c: ['#f08a3c', '#fff4e2', '#4a2b2a'] },
    { n: 'Snow', c: ['#e9e6ee', '#ffffff', '#6d6a86'] },
    { n: 'Russet', c: ['#c9593a', '#ffe9cf', '#3a2342'] },
    { n: 'Starlit', c: ['#39406b', '#c3ccff', '#1b1d33'], m: [['spots', '#ffe9a0']] },
    { n: 'Fennec', c: ['#dfb877', '#fff6e4', '#9a6c42'], big: true, z: .88 },
    { n: 'Marble', c: ['#dcd8e2', '#ffffff', '#3b3947'], m: [['cloak', '#4a4858'], ['patch', '#4a4858']] },
    { n: 'Cherry blossom', c: ['#e88aa8', '#fff0f4', '#8a4a63'], m: [['blaze', '#fff3f6'], ['flowers', '#ffffff']] },
    { n: 'Golden', c: ['#f5b82e', '#fff6cf', '#b0621f'], m: [['socks', '#fff6cf'], ['blaze', '#fff6cf']], w: .3 },
  ], names: ['Maple', 'Ember', 'Rusty', 'Saffron', 'Clove'] },
  { k: 'raccoon', n: 'Raccoon', on: 'grass', fav: 'fish', run: 9, h: 0.76, size: 1.15, v: 1.05, coats: [
    { n: 'Silver', c: ['#9a9aa8', '#f3f0ea', '#3f3a4d'] },
    { n: 'Sandy', c: ['#b59a80', '#fbeedd', '#4d3a35'] },
    { n: 'Red panda', c: ['#cb5a30', '#fff1dc', '#3a2024'] },
    { n: 'Tiger', c: ['#eda64c', '#fff3dc', '#5a3020'], m: [['stripes', '#5a3020']] },
    { n: 'Minty', c: ['#74c4a8', '#f4fff6', '#2f5f5a'], m: [['socks', '#f4fff6']] },
    { n: 'Skunk', c: ['#3b3a48', '#f7f5f0', '#23212c'], m: [['stripe', '#f7f5f0']] },
    { n: 'Ghost', c: ['#f4f2f8', '#ffffff', '#8f8ab8'], w: .3 },
  ], names: ['Bandit', 'Pocket', 'Smudge', 'Domino', 'Biscuit'] },
  { k: 'fawn', n: 'Fawn', on: 'grass', fav: 'fruit', run: 10, h: 1.16, size: 1.1, v: 1.4, coats: [
    { n: 'Chestnut', c: ['#cf9460', '#fff3df', '#5b3a2c'] },
    { n: 'Cocoa', c: ['#b87a52', '#ffe9d0', '#46302a'] },
    { n: 'Snowy', c: ['#f5f1ea', '#ffffff', '#b9a48f'], m: [['antlers', '#c9b08c']] },
    { n: 'Okapi', c: ['#6f4134', '#fff3df', '#3a2220'], m: [['stripes', '#fff3df'], ['socks', '#fff3df']] },
    { n: 'Forest', c: ['#93aa6c', '#f6f3d4', '#4d5a34'], m: [['antlers', '#8a6a44'], ['flowers', '#ffffff']] },
    { n: 'Rosy', c: ['#e8a59c', '#fff4ee', '#8a5a58'], m: [['cloak', '#c4686f'], ['blaze', '#fff4ee']] },
    { n: 'Moonlit', c: ['#6d7db4', '#eef2ff', '#39406b'], m: [['antlers', '#fff1b8'], ['blaze', '#fff1b8']], z: 1.08, w: .3 },
  ], names: ['Clover', 'Dapple', 'Willow', 'Hazel', 'Fern'] },
  { k: 'hedgehog', n: 'Hedgehog', on: 'grass', fav: 'fruit', run: 7.5, h: 0.59, size: 1.4, v: 1.7, coats: [
    { n: 'Bramble', c: ['#8a6248', '#ffe6c7', '#3a2a2c'] },
    { n: 'Oatmeal', c: ['#d9cbb8', '#fff4e6', '#7a6a62'] },
    { n: 'Sunset', c: ['#f47a4a', '#ffe6cf', '#8a2f62'] },
    { n: 'Blueberry', c: ['#5577d6', '#e6eeff', '#2c3575'] },
    { n: 'Cactus', c: ['#62ad5c', '#f3f0c8', '#2f6a44'], m: [['flowers', '#ff8fc0']] },
    { n: 'Domino', c: ['#f5f2f6', '#ffe9dc', '#33303c'], m: [['patch', '#6a6472']] },
    { n: 'Cotton candy', c: ['#ff9fc9', '#fff0f6', '#8fd6f5'], w: .3 },
  ], names: ['Pip', 'Bramble', 'Thistle', 'Button', 'Chestnut'] },
  { k: 'turtle', n: 'Turtle', on: 'shore', fav: 'fruit', run: 5, swims: true, h: 0.62, size: 1.35, v: .6, coats: [
    { n: 'Mossy', c: ['#5fae6a', '#d9edb0', '#3d7a52'] },
    { n: 'Lagoon', c: ['#4fa6a0', '#e4f0c4', '#b0703c'] },
    { n: 'Sunny', c: ['#ecbc4e', '#fff2c4', '#8a5a2c'] },
    { n: 'Coral', c: ['#ff917c', '#ffe9d6', '#a8405a'], m: [['blaze', '#ffe9d6']] },
    { n: 'Mushroom', c: ['#9f9162', '#efe6c4', '#5a6b3a'], m: [['shrooms', '#e5483a']] },
    { n: 'Meadow', c: ['#7fc46a', '#f6f3cf', '#4c9a58'], m: [['flowers', '#ffffff']] },
    { n: 'Glacier', c: ['#c4e9f4', '#f6fdff', '#4a8fb8'], z: 1.12 },
    { n: 'Galaxy', c: ['#8f7bff', '#d9d0ff', '#2a2350'], m: [['spots', '#ffe9a0']], w: .3 },
  ], names: ['Pebble', 'Mossy', 'Shelly', 'Barnacle', 'Olive'] },
  { k: 'otter', n: 'Otter', on: 'shore', fav: 'fish', run: 9, swims: true, h: 0.72, size: 1.2, v: 1.5, coats: [
    { n: 'River', c: ['#8a5f45', '#f3dcc0', '#3f2a28'] },
    { n: 'Dusk', c: ['#6f5a55', '#eadfd3', '#2f2630'] },
    { n: 'Honey', c: ['#dcb679', '#fffaf0', '#8a6a4a'], m: [['socks', '#fffaf0']] },
    { n: 'Badger', c: ['#44434f', '#f4f1ea', '#1f1d26'], m: [['stripe', '#f4f1ea'], ['blaze', '#f4f1ea']] },
    { n: 'Seal', c: ['#aebccb', '#f4f8fb', '#55637a'], m: [['spots', '#55637a']] },
    { n: 'Cinnamon', c: ['#cb7742', '#ffe8cc', '#5a2f22'], m: [['cloak', '#8f4629']] },
    { n: 'Calico', c: ['#f6ecdd', '#ffffff', '#7a5a4a'], m: [['patches', '#e0853c'], ['patch', '#4a3a3e']], w: .3 },
  ], names: ['Ripple', 'Kelp', 'Bubbles', 'Finn', 'Skipper'] },
];
/** Which coat one has. u: a random number, 0 to 1. */
export function coatOf(s: Species, u: number): number { const w = s.coats.map(c => c.w ?? 1); u *= w.reduce((a, b) => a + b); let i = 0; while (i < w.length - 1 && (u -= w[i]) >= 0) i++; return i; }
export const speciesOf = (k: unknown): Species | undefined => SPECIES.find(s => s.k === k);

/** How rare an animal is (0 common to 3 legendary, core/rarity.ts), and the odds of each. You only find out once it's yours. */
export const RARE_ODDS = [.6, .25, .11, .04];
/** u: a random number, 0 to 1. */
export function rareOf(u: number): number { let r = 0; while (r < RARE_ODDS.length - 1 && (u -= RARE_ODDS[r]) >= 0) r++; return r; }
/** Seconds between the times it goes off to look for something, on the whole, by rarity. Only time spent out and about with you counts. */
export const TRIPS = [300, 210, 135, 75];
export const nextTrip = (r: number, u: number): number => TRIPS[r] * (.75 + u * .5);
/** How often it finds a place to dig, rather than something to bring back. */
export const DIG_ODDS = .3;
/** The treasure shovel: how many digs before it breaks, and what a shop asks for one unless it's been given a price of its own. */
export const DIGS = 3, SPADE_P = 30;
/** What's down there: a treasure worth `good` or more, or coins. */
export const DUG = { coins: .45, least: 25, most: 60, good: 12 };
export function dugUp(u: number, v: number): { k?: string; coins: number } {
  if (u < DUG.coins) return { coins: Math.round(DUG.least + v * (DUG.most - DUG.least)) };
  const all = FINDS.filter(f => f.w && f.p >= DUG.good) /* no runes: those only lie about out in the worlds */; return { k: all[Math.min(all.length - 1, Math.floor(v * all.length))].k, coins: 0 };
}
/** What an animal is good at, and how likely each is. It comes with it, like its rarity, and you find out both together. */
export type Job = 'scout' | 'feral' | 'support' | 'packer';
export const JOB_NAME: Record<Job, string> = { scout: 'Scout', feral: 'Feral', support: 'Support', packer: 'Packer' };
export const JOB_ODDS: [Job, number][] = [['scout', .4], ['feral', .2], ['support', .2], ['packer', .2]];
/** u: a random number, 0 to 1. */
export function jobOf(u: number): Job { for (const [j, k] of JOB_ODDS) if ((u -= k) < 0) return j; return 'scout'; }
/** What a Feral one's bite does, by rarity, and the seconds between bites. */
export const BITE = [7, 10, 14, 20], BITE_CD = 1.1;
/** How much health a Support one gives you, by rarity, and the seconds of fighting between. */
export const HEAL = [8, 14, 22, 32], HEAL_EVERY = 10;
/** Once a fight, when you're down to this much of your health, it rushes over with a bigger one. */
export const CLUTCH = [25, 35, 50, 70], CLUTCH_AT = .25;
/** From this rarity up (Rare), a Support one keeps away from the enemies. */
export const WARY = 2;
/** A Packer carries a bag for you (hamilton 2026-12-27): the little satchel to begin with, or a backpack you give it. The rarer it is, the
 *  bigger the bag it can carry: a Common one up to the starter backpack, a Legendary one any there is. */
export const PET_BAG = 'satchel', CARRY = ['brown', 'big', 'trail', 'titan'];
export const canCarry = (r: number, d: PackDef): boolean => d.slots <= slotsOf(CARRY[r]);
/** The bag on its back (as P.pack names them), or null if it isn't one that carries. */
export const bagOn = (p: { j: Job; b?: string } | null): string | null => p?.j === 'packer' ? p.b || PET_BAG : null;
/** Seconds you have to bring a fainted companion a fruit. */
export const REVIVE = 120;
/** How much it can take before it faints. The ones that go looking for a fight can take more. */
export const petMax = (p: { r: number; j: Job }): number => Math.round([60, 75, 90, 110][p.r] * (p.j === 'feral' ? 1.6 : 1));

/** What it does for you, in words. */
export const does = (p: { r: number; j: Job; b?: string }): string => p.j === 'packer' ? `It carries a bag for you, with ${slotsOf(bagOn(p))} more places for your things. Give it a backpack and it carries that instead: ${topBag(p.r)}` : p.j === 'feral' ? `In a fight it goes for whoever you attack, and bites for ${BITE[p.r]} damage.` : p.j === 'support' ? `In a fight it tosses you a heart worth ${HEAL[p.r]} health every ${HEAL_EVERY} seconds. Once a fight, when you're nearly beaten, it rushes over with one worth ${CLUTCH[p.r]}.${p.r >= WARY ? ' It keeps away from enemies.' : ''}` : finds(p.r);
const topBag = (r: number): string => r >= CARRY.length - 1 ? 'it can carry any there is.' : `it can carry up to a ${PACKS.find(d => d.worn === CARRY[r])!.name.toLowerCase()}.`;
/** The same without the numbers, for its passport. */
export const can = (p: { r: number; j: Job }): string => p.j === 'packer' ? `Carries a bag for you, so you have more room. Give it a backpack: ${topBag(p.r)}` : p.j === 'feral' ? 'Fights at your side. It goes for whoever you attack, and leaves everyone else alone.' : p.j === 'support' ? `Tosses you hearts in a fight, and rushes over with a big one when you're nearly beaten.${p.r >= WARY ? ' It keeps away from enemies.' : ''}` : 'Goes off to find you treasures, and sniffs out places to dig. Bring a treasure shovel to dig them up.';
const finds = (r: number): string => `It goes off to find you something about every ${TRIPS[r] >= 120 ? Math.round(TRIPS[r] / 60 * 2) / 2 + ' minutes' : TRIPS[r] + ' seconds'}.`;
export const rareName = (r: number): string => RARITY[r].n;

/** The animal that's with you: what it is, which coat, its name, how rare it is, what it's good at, and whether it's still to be given its name for good. */
export interface Pet extends PetLook { k: Kind; c: number; n: string; r: number; j: Job; nn?: true; /** the backpack a Packer was given; without one it has its little satchel */ b?: string }
export const petName = (v: unknown): string => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
/** A saved companion, or one another player says they have: only what the game knows how to draw gets through. */
export function tidyPet(v: unknown): Pet | null {
  const q = v as Partial<Pet> | null, s = q && typeof q === 'object' ? speciesOf(q.k) : undefined; if (!s) return null;
  const c = Math.max(0, Math.min(s.coats.length - 1, Math.floor(Number(q!.c)) || 0)), n = petName(q!.n) || s.n;
  // one from before there was such a thing as rarity gets its own, the same every time it's asked
  const r = typeof q!.r === 'number' && RARE_ODDS[q!.r] ? q!.r : rareOf(mulberry(hash(s.k + c + n))()); return { k: s.k, c, n, r, j: Object.hasOwn(JOB_NAME, String(q!.j)) ? q!.j! : 'scout', ...(q!.nn ? { nn: true as const } : {}), ...(q!.j === 'packer' && PACKS.some(d => d.worn === q!.b) ? { b: q!.b } : {}), ...tidyPetLook(q!, q!.j === 'feral') };
}

/* ---------- the animal shelter ---------- */
/** How many the shelter keeps for each player, besides the one that's with them: five animals in all (hamilton 2026-12-27). */
export const BOARD = 4;
/** Who's in your stalls, in order. An empty stall is null. */
export type Stalls = (Pet | null)[];
export const tidyStalls = (v: unknown): Stalls => Array.from({ length: BOARD }, (_, i) => rested(tidyPet(Array.isArray(v) ? v[i] : null)));
/** A Packer's backpack stays with you and not with the animal: it has its own little satchel again. */
const rested = (p: Pet | null): Pet | null => { if (!p) return null; const { b: _, ...q } = p; return q; };
export const freeStall = (s: Stalls): number => s.findIndex(p => !p);
/** Trades places: whoever is in stall i comes with you, and whoever was with you goes in. Either can be nobody. */
export function trade(out: Pet | null, s: Stalls, i: number): { out: Pet | null; stalls: Stalls } { return { out: s[i], stalls: s.map((p, n) => n === i ? rested(out) : p) }; }

/** Today's strangers: how far you've got with each, and which are gone because they came with you. */
export interface Met { day: number; h: Record<string, number>; gone: string[] }
export function tidyMet(v: unknown, day: number): Met {
  const m = v as Met | null; return m && typeof m === 'object' && m.day === day && m.h && typeof m.h === 'object' && Array.isArray(m.gone) ? m : { day, h: {}, gone: [] };
}
/** Hearts after a present of food. */
export const fed = (h: number, s: Species, f: Food): number => Math.min(TRUST, h + (s.fav === f ? FAV : OTHER));
/** How close you can run past one that trusts you this much before it bolts. */
export const scareAt = (h: number): number => Math.max(0, SHY.far - h * SHY.less);

/** How many live in a place this many metres from its middle to its edge: three on an island, up to twelve in the biggest area. */
export const herd = (half: number): number => Math.max(3, Math.min(12, Math.round(half / 15)));
export interface Wild { id: string; k: Kind; c: number; name: string; /** how rare it turns out to be, and what it's good at */ r: number; j: Job; /** for choosing where it lives */ seed: number }
/** Who lives here today. Everyone who comes sees the same animals, and tomorrow there are others. No kind turns up twice until all six have. */
export function wildHere(place: string, day: number, n: number): Wild[] {
  const r = mulberry(hash(place + '#' + day)), out: Wild[] = [], land = shuffle(SPECIES.filter(s => s.on === 'grass'), r), shore = shuffle(SPECIES.filter(s => s.on === 'shore'), r);
  const order = [land[0], shore[0], land[1], land[2], shore[1], land[3]];
  for (let i = 0; i < n; i++) { const s = order[i % order.length]; out.push({ id: place + '#' + i, k: s.k, c: coatOf(s, r()), name: s.names[Math.floor(r() * s.names.length)], r: rareOf(mulberry(hash(place + '#' + day + '#' + i + 'rare'))()), j: jobOf(mulberry(hash(place + '#' + day + '#' + i + 'job'))()), seed: Math.floor(r() * 2 ** 31) }); }
  return out;
}
function shuffle<T>(a: T[], r: () => number): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
