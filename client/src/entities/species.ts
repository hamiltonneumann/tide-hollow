// Who you can be (hamilton 2026-12-21): a human or one of nine animals, built in the character creator.
// Every animal has 6 ears, 6 nose-and-mouth combos, 6 patterns and 6 starter colour palettes; everyone shares the
// 10 eye styles. A palette is a fixed strip of 3 colours (main, markings, accent): you unlock more as you play.
// Humans get hair instead of ears, the default nose with 6 mouths, no patterns, and skin tone and hair colour.

import { COATS, COAT0 } from '../core/bankrewards';

export type Pal3 = [string, string, string];
export interface PatternDef { k: string; n: string }
export interface RaceDef {
  k: string; n: string;
  /** names of the 6 ear (or comb) styles, in order */
  ears: string[];
  /** names of the 6 nose-and-mouth combos */
  mouths: string[];
  patterns: PatternDef[];
  pals: Pal3[];
  /** the snout: its size (x, y, z) and centre on the head, or null for a flat face */
  muzzle: [number, number, number, number, number] | null;
  /** inside of the ears: the accent colour, a darker main colour, or the markings colour */
  inner: 'c2' | 'dark' | 'c1' | 'pink';
  /** a little squash or stretch of the whole head */
  head: [number, number, number];
  whiskers?: boolean;
}

const P = (k: string, n: string): PatternDef => ({ k, n });
const M6 = ['Smile', 'Wide smile', 'Pout', 'Buck teeth', 'Little o', 'No mouth'];/* one nose per animal; only the mouth changes (hamilton) */

export const RACES: RaceDef[] = [
  { k: 'human', n: 'Human', ears: [], mouths: ['Smile', 'Kitty mouth', 'Big grin', 'Little O', 'Smirk', 'Tongue out'], patterns: [], pals: [],
    muzzle: null, inner: 'c2', head: [1, 1, 1] },
  { k: 'chicken', n: 'Chicken', ears: ['Single comb', 'Big comb', 'Rose comb', 'Feather tuft', 'Pea comb', 'Fluffy pom'],
    mouths: ['Little beak', 'Open beak', 'Long beak', 'Round beak', 'Chirpy beak', 'Beak and wattle'],
    patterns: [P('plain', 'Plain'), P('speckle', 'Speckled'), P('cheeks', 'Red cheeks'), P('cap', 'Crest cap'), P('barred', 'Barred'), P('laced', 'Laced')],
    pals: [['#fbf8f2', '#e2d6c6', '#ff5b5b'], ['#c07a45', '#f4dcc0', '#e8424e'], ['#4a4450', '#9a90a0', '#ee4a55'], ['#f2c46a', '#fff2d6', '#ff6b5b'], ['#c9c4c4', '#f4f0ec', '#ff5b6b'], ['#e9dccb', '#7a5a48', '#e8424e']],
    muzzle: null, inner: 'c2', head: [1, 1, 1] },
  { k: 'cat', n: 'Cat', ears: ['Pointy', 'Tall', 'Tuft', 'Wide set', 'One folded', 'Lion mane'], mouths: M6,
    patterns: [P('plain', 'Solid'), P('tabby', 'Tabby'), P('tux', 'Tuxedo'), P('calico', 'Calico'), P('points', 'Siamese'), P('patch', 'Eye patch')],
    pals: [['#f4a04f', '#fff1e0', '#ff9fb4'], ['#9aa3ad', '#eef0f2', '#ff9fb4'], ['#45404c', '#f2ece4', '#ff8fa8'], ['#f3dfc1', '#a8754d', '#ff9fb4'], ['#a77a55', '#f1dcc2', '#e98a9a'], ['#c9b6e4', '#fff4fb', '#ff8fc2']],
    muzzle: [.16, .08, .05, -.15, .37], inner: 'c2', head: [1, 1, 1], whiskers: true },
  { k: 'dog', n: 'Dog', ears: ['Floppy', 'Long floppy', 'Perky', 'One folded', 'Big bat ears'], mouths: M6,
    patterns: [P('plain', 'Solid'), P('spots', 'Dalmatian'), P('patch', 'Eye patch'), P('cap', 'Saddle cap'), P('muzzle', 'Light muzzle'), P('socks', 'Socks')],
    pals: [['#e6b36a', '#fff3df', '#4a3328'], ['#9a6338', '#f2dcc0', '#3a2a24'], ['#f6f1e8', '#c8a27a', '#3a2a2e'], ['#45404c', '#e8d6bd', '#2a2025'], ['#a9adb5', '#f2f2f2', '#3a2a2e'], ['#c8642f', '#fbe7d3', '#4a2e26']],
    muzzle: [.165, .095, .065, -.17, .35], inner: 'dark', head: [1, 1, 1] },
  { k: 'rabbit', n: 'Rabbit', ears: ['Tall', 'Lop', 'One flop', 'Short', 'Wide V', 'Curly lop'], mouths: M6,
    patterns: [P('plain', 'Solid'), P('split', 'Dutch'), P('spots', 'Spotted'), P('cheeks', 'Cheek puffs'), P('darkears', 'Dark ears'), P('blaze', 'Blaze')],
    pals: [['#fbf7f1', '#e9d8cc', '#ff9fb4'], ['#b48a64', '#f6e9da', '#ff9fb4'], ['#b9b6b8', '#f4f1ee', '#ff9fb4'], ['#4a444e', '#f1e9e0', '#ff8fa8'], ['#f1d9b0', '#fff8ea', '#ff9fb4'], ['#f6c1cf', '#fff3f6', '#ff7aa0']],
    muzzle: null, inner: 'c2', head: [1, 1, 1], whiskers: true },
  { k: 'horse', n: 'Horse', ears: ['Perky', 'Little', 'Tall', 'Round', 'Wide set', 'Swept back'], mouths: M6,
    patterns: [P('plain', 'Solid'), P('blaze', 'Blaze'), P('star', 'Star'), P('pinto', 'Pinto'), P('socks', 'Socks'), P('dapple', 'Dapple')],
    pals: [['#b0643a', '#f6e3cf', '#5a3426'], ['#8a5636', '#f0dcc4', '#2a1d22'], ['#e8c27a', '#fff4e0', '#fff1d6'], ['#bfc3c9', '#f4f4f4', '#5b5f68'], ['#3f3946', '#ece4da', '#1f1a22'], ['#f6f2ec', '#d9cfc4', '#b9aea2']],
    muzzle: [.27, .16, .15, -.2, .33], inner: 'pink', head: [1, 1, 1] },
  { k: 'sheep', n: 'Sheep', ears: ['Side ears', 'Droopy', 'Little', 'Perked', 'Long side', 'Curly horns'], mouths: M6,
    patterns: [P('plain', 'Plain'), P('darkface', 'Dark face'), P('spots', 'Spotted'), P('freckles', 'Freckles'), P('panda', 'Eye patches'), P('socks', 'Socks')],
    pals: [['#f6e8d6', '#fffaf2', '#ff9fb4'], ['#4a4048', '#fbf6ec', '#ff9fb4'], ['#d9b48f', '#f5e6d0', '#e98a9a'], ['#f2d6dc', '#fff0f4', '#ff7aa0'], ['#8a7a70', '#d8cdc2', '#e98a9a'], ['#fbf6ec', '#cdbbe6', '#ff8fc2']],
    muzzle: [.14, .085, .055, -.16, .37], inner: 'c2', head: [1, 1, 1] },
  { k: 'mouse', n: 'Mouse', ears: ['Big round', 'Huge round', 'Small round', 'Tilted back', 'Floppy round'], mouths: M6,
    patterns: [P('plain', 'Solid'), P('muzzle', 'Light muzzle'), P('patch', 'Eye patch'), P('cap', 'Cap'), P('blaze', 'Racing stripe'), P('socks', 'Socks')],
    pals: [['#b4adb0', '#f3eeea', '#ff9fb4'], ['#a98262', '#f4e6d6', '#ff9fb4'], ['#fbf8f3', '#ece3da', '#ff9fb4'], ['#4a444e', '#efe7de', '#ff8fa8'], ['#ead2ad', '#fff7e9', '#ff9fb4'], ['#9fb0c4', '#eef3f8', '#ff9fb4']],
    muzzle: [.14, .075, .055, -.14, .37], inner: 'c2', head: [1, 1, 1], whiskers: true },
  { k: 'frog', n: 'Frog', ears: ['Plain', 'Leaf sprout', 'Lily pad cap', 'Little flower', 'Clover', 'Mushroom cap'],
    mouths: ['Wide smile', 'Happy grin', 'Little smile', 'Tongue out', 'Kitty mouth', 'Little O'],
    patterns: [P('belly', 'Cream belly'), P('spots', 'Spotted'), P('plain', 'Solid'), P('freckles', 'Freckles'), P('tabby', 'Stripes'), P('mask', 'Bandit mask')],
    pals: [['#7cc96b', '#e8f5c8', '#ff8fa8'], ['#a8d65a', '#f2f8d2', '#ff9f43'], ['#4fb8a8', '#dff4ec', '#ffd93d'], ['#f3a0b8', '#fff0f4', '#ff6f9f'], ['#f2d14b', '#fff7d6', '#ff8f43'], ['#6aa7e8', '#e4f0fb', '#ffd93d']],
    muzzle: null, inner: 'c2', head: [1, 1, 1] },
  { k: 'bear', n: 'Bear', ears: ['Round', 'Small round', 'Big round', 'Set high', 'Set wide', 'Teddy'], mouths: M6,
    patterns: [P('plain', 'Solid'), P('moon', 'Moon mark'), P('panda', 'Panda'), P('muzzle', 'Light muzzle'), P('darkears', 'Dark ears'), P('cap', 'Two-tone')],
    pals: [['#9a6a45', '#e8cfae', '#3a2a24'], ['#d39a55', '#f6e4c6', '#4a3328'], ['#45404c', '#d9c4a8', '#1f1a22'], ['#f6f2ea', '#e4dacb', '#3a2a2e'], ['#f8f5ef', '#36303b', '#2a2025'], ['#f0b8c4', '#fff0f2', '#c85a7a']],
    muzzle: [.16, .1, .07, -.16, .36], inner: 'c1', head: [1, 1, 1] },
];
export const raceOf = (k: string | undefined): RaceDef => RACES.find(r => r.k === k) || RACES[0];

/** The 10 eye styles: the first is the one the game started with. They come in no colours. */
export const EYES = ['Classic', 'Dots', 'Sparkle', 'Sleepy', 'Lashes', 'Round', 'Happy', 'Button', 'Bean', 'Starry'];

/** Outfit colours (top, bottoms, shoes): everyone starts with the first 3, the rest unlock as you play. */
export const OUTFIT_PALS: Pal3[] = [
  ['#ff6b5b', '#3d5a80', '#fbf6ec'], ['#ffd93d', '#6b8f71', '#8a5a44'], ['#2ec4b6', '#f4e9d8', '#ff7ac6'],
  ['#8f6bff', '#3a3a4a', '#ffffff'], ['#ff9f43', '#2b4a6b', '#ffd93d'], ['#6bd968', '#7a4a32', '#fbf6ec'],
];
export const OUTFIT_START = 3;
export const BODY_START = 6;
/** Everyone is the smallest height now. */
export const HEIGHT = .8;

/** The three colours an animal's look uses (main, markings, accent). */
export function colsOf(a: { race?: string; pal?: number; skin?: string }): Pal3 {
  const r = raceOf(a.race), coat = COATS[(a.pal || 0) - COAT0];
  if (!r.pals.length) return [a.skin || '#f6c9a0', '#ffffff', '#ff9fb4'];
  return coat ? coat.c : r.pals[Math.max(0, Math.min(r.pals.length - 1, (a.pal || 0) | 0))];
}
