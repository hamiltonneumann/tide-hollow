// Wild animals and companions (hamilton 2026-12-25): animals live on the islands and in the areas, you win one over with
// food, and it follows you everywhere. Only ever one at a time. This file is the rules and the numbers, with no imports from
// the scene, so they can be tested alone. What the animals look like is in entities/animals.ts, what they do in entities/wild.ts.
import { hash, mulberry } from './util';

/** Hearts it takes to win an animal over, and how many its favourite food and any other food are worth. */
export const TRUST = 3, FAV = 2, OTHER = 1;
/** How animals take to people: faster than `fast` (metres a second) closer than `far` startles one that doesn't trust you at all. Each heart
 *  shortens that by `less`. Hold out food and stand still, and one within `smell` comes over by itself. */
export const SHY = { fast: 3.7, far: 5.5, less: 1.6, smell: 9, notice: 7.5 };

export type Food = 'fruit' | 'fish';
export type Kind = 'fox' | 'raccoon' | 'fawn' | 'hedgehog' | 'turtle' | 'otter';
export interface Species {
  k: Kind; n: string; /** where it lives */ on: 'grass' | 'shore'; fav: Food;
  /** Fastest it goes, metres a second: enough to keep up with a run, except that a turtle gets left behind and turns up a moment later. */
  run: number; /** at home in the water */ swims?: boolean;
  /** How high its head is, in metres, and how much bigger than it was drawn. */ h: number; size: number; /** pitch of its voice */ v: number;
  /** Its coats: main colour, pale parts, dark parts. */
  coats: [string, string, string][]; names: string[];
}
export const SPECIES: Species[] = [
  { k: 'fox', n: 'Fox', on: 'grass', fav: 'fish', run: 9.5, h: 0.83, size: 1.15, v: 1.25, coats: [['#f08a3c', '#fff4e2', '#4a2b2a'], ['#e9e6ee', '#ffffff', '#6d6a86'], ['#c9593a', '#ffe9cf', '#3a2342']], names: ['Maple', 'Ember', 'Rusty', 'Saffron', 'Clove'] },
  { k: 'raccoon', n: 'Raccoon', on: 'grass', fav: 'fish', run: 9, h: 0.76, size: 1.15, v: 1.05, coats: [['#9a9aa8', '#f3f0ea', '#3f3a4d'], ['#b59a80', '#fbeedd', '#4d3a35']], names: ['Bandit', 'Pocket', 'Smudge', 'Domino', 'Biscuit'] },
  { k: 'fawn', n: 'Fawn', on: 'grass', fav: 'fruit', run: 10, h: 1.16, size: 1.1, v: 1.4, coats: [['#cf9460', '#fff3df', '#5b3a2c'], ['#b87a52', '#ffe9d0', '#46302a']], names: ['Clover', 'Dapple', 'Willow', 'Hazel', 'Fern'] },
  { k: 'hedgehog', n: 'Hedgehog', on: 'grass', fav: 'fruit', run: 7.5, h: 0.59, size: 1.4, v: 1.7, coats: [['#8a6248', '#ffe6c7', '#3a2a2c'], ['#d9cbb8', '#fff4e6', '#7a6a62']], names: ['Pip', 'Bramble', 'Thistle', 'Button', 'Chestnut'] },
  { k: 'turtle', n: 'Turtle', on: 'shore', fav: 'fruit', run: 5, swims: true, h: 0.62, size: 1.35, v: .6, coats: [['#5fae6a', '#d9edb0', '#3d7a52'], ['#4fa6a0', '#e4f0c4', '#b0703c']], names: ['Pebble', 'Mossy', 'Shelly', 'Barnacle', 'Olive'] },
  { k: 'otter', n: 'Otter', on: 'shore', fav: 'fish', run: 9, swims: true, h: 0.72, size: 1.2, v: 1.5, coats: [['#8a5f45', '#f3dcc0', '#3f2a28'], ['#6f5a55', '#eadfd3', '#2f2630']], names: ['Ripple', 'Kelp', 'Bubbles', 'Finn', 'Skipper'] },
];
export const speciesOf = (k: unknown): Species | undefined => SPECIES.find(s => s.k === k);

/** The animal that's with you: what it is, which coat, its name, and the wild one it was. */
export interface Pet { k: Kind; c: number; n: string }
export const petName = (v: unknown): string => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
/** A saved companion, or one another player says they have: only what the game knows how to draw gets through. */
export function tidyPet(v: unknown): Pet | null {
  const q = v as Partial<Pet> | null, s = q && typeof q === 'object' ? speciesOf(q.k) : undefined; if (!s) return null;
  return { k: s.k, c: Math.max(0, Math.min(s.coats.length - 1, Math.floor(Number(q!.c)) || 0)), n: petName(q!.n) || s.n };
}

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
export interface Wild { id: string; k: Kind; c: number; name: string; /** for choosing where it lives */ seed: number }
/** Who lives here today. Everyone who comes sees the same animals, and tomorrow there are others. No kind turns up twice until all six have. */
export function wildHere(place: string, day: number, n: number): Wild[] {
  const r = mulberry(hash(place + '#' + day)), out: Wild[] = [], land = shuffle(SPECIES.filter(s => s.on === 'grass'), r), shore = shuffle(SPECIES.filter(s => s.on === 'shore'), r);
  const order = [land[0], shore[0], land[1], land[2], shore[1], land[3]];
  for (let i = 0; i < n; i++) { const s = order[i % order.length]; out.push({ id: place + '#' + i, k: s.k, c: Math.floor(r() * s.coats.length), name: s.names[Math.floor(r() * s.names.length)], seed: Math.floor(r() * 2 ** 31) }); }
  return out;
}
function shuffle<T>(a: T[], r: () => number): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
