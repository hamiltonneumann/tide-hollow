// What you can dress your animal up in (hamilton 2027-01-02: "cute pet hat or two", "the color of the packs", "unlockable visuals like the
// knife or packs they have"): hats, colors for its gear, and a knife for a Feral one or a badge on everyone else's. A few are yours from the
// start; the rest open with a level, a lifetime achievement, a world boss or the animals you've befriended, and then any animal of yours can wear
// them, on every island. They change nothing but its looks. Plain data and rules: a new one needs a line here and, for all but a color, a shape
// in entities/petgear.ts or pethats.ts.

/** As saved with the animal: hat, gear color, and knife or badge. Nothing there means as it came. */
export interface PetLook { h?: string; t?: string; s?: string }
/** How it opens (core/petopen.ts): a level, as shown on screen, a lifetime achievement and its tier, a world boss, or animals befriended. */
export interface PetThing { n: string; lv?: number; deed?: [string, number]; boss?: string; pets?: number }
type Things = Record<string, PetThing>;
export const PET_HATS: Things = {
  bow: { n: 'Ribbon bow' }, straw: { n: 'Straw hat' }, party: { n: 'Party hat', pets: 2 }, beanie: { n: 'Bobble hat', lv: 4 }, froggy: { n: 'Froggy hat', pets: 4 }, daisies: { n: 'Daisy crown', lv: 7 },
  bucket: { n: 'Fishing hat', deed: ['fish', 0] }, sailor: { n: 'Sailor cap', deed: ['trips', 0] }, shroom: { n: 'Mushroom cap', deed: ['chests', 0] }, tophat: { n: 'Top hat', deed: ['earned', 1] },
  wizard: { n: 'Wizard hat', lv: 14 }, cowboy: { n: 'Cowboy hat', boss: 'diablo' }, pirate: { n: 'Pirate hat', boss: 'blackfin' }, halo: { n: 'Halo', deed: ['friends', 1] }, crown: { n: 'Royal crown', lv: 24 },
};
/** Main color, dark parts, and the trim. */
export const PET_TINTS: Record<string, PetThing & { c: [string, string, string] }> = {
  sky: { n: 'Sky', c: ['#5fb0ff', '#2f6fb8', '#fff4dc'] }, rose: { n: 'Rose', c: ['#ff8fb8', '#c04a7a', '#fff0f6'] }, leaf: { n: 'Leaf', c: ['#6cc06a', '#33784a', '#ffe08a'] },
  lemon: { n: 'Lemon', c: ['#ffdf4f', '#d9902f', '#ffffff'], lv: 3 }, grape: { n: 'Grape', c: ['#9a78ff', '#5a3fa8', '#ffd45e'], lv: 6 }, mint: { n: 'Mint', c: ['#a9ecd0', '#4a9a86', '#5a3a2c'], pets: 3 },
  coral: { n: 'Coral', c: ['#ff7f6b', '#1f9ea0', '#ffe9c9'], deed: ['fish', 1] }, candy: { n: 'Candy', c: ['#ffa6cf', '#6fc8f0', '#ffffff'], deed: ['friends', 0] }, ember: { n: 'Ember', c: ['#e8503a', '#3a2a30', '#ffb347'], deed: ['foes', 1] },
  midnight: { n: 'Midnight', c: ['#2f3566', '#1d2140', '#ffc93c'], lv: 11 }, snow: { n: 'Snow', c: ['#f4f7ff', '#a9b8d6', '#5fb0ff'], lv: 16 }, hollow: { n: 'The Hollow', c: ['#2f4450', '#1b262e', '#59f0c2'], boss: 'hollow' }, gold: { n: 'Gold', c: ['#ffc93c', '#b8762a', '#fff6cf'], deed: ['spent', 2] },
};
export const PET_KNIVES: Things = {
  wood: { n: 'Toy sword' }, bone: { n: 'Big bone', deed: ['foes', 0] }, fish: { n: 'Fresh fish', deed: ['fish', 0] }, candy: { n: 'Candy cane', lv: 5 }, cutlass: { n: 'Cutlass', deed: ['trips', 1] },
  crystal: { n: 'Crystal blade', deed: ['finds', 1] }, katana: { n: 'Katana', boss: 'takeda' }, gold: { n: 'Golden blade', deed: ['foes', 2] },
};
export const PET_BADGES: Things = {
  star: { n: 'Star' }, heart: { n: 'Heart' }, paw: { n: 'Paw', pets: 2 }, daisy: { n: 'Daisy', lv: 5 }, moon: { n: 'Moon', lv: 9 }, bolt: { n: 'Lightning', deed: ['footwins', 0] }, clover: { n: 'Lucky clover', deed: ['finds', 1] }, gem: { n: 'Gem', deed: ['chests', 1] },
};
/** The parts of a look: what there is for each, given whether it's a Feral one. */
export type Part = keyof PetLook;
export const thingsFor = (part: Part, feral: boolean): Things => part === 'h' ? PET_HATS : part === 't' ? PET_TINTS : feral ? PET_KNIVES : PET_BADGES;
/** How one is written down among those you've seen: a knife and a badge may share a name. */
export const thingKey = (part: Part, feral: boolean, id: string): string => (part === 's' ? feral ? 'k' : 'b' : part) + ':' + id;

/** Reads whatever was saved, or sent by another player. */
export function tidyPetLook(v: PetLook, feral: boolean): PetLook {
  const out: PetLook = {}; for (const p of ['h', 't', 's'] as const) { const id = v[p]; if (typeof id === 'string' && Object.hasOwn(thingsFor(p, feral), id)) out[p] = id; } return out;
}
export const isFree = (q: PetThing): boolean => !q.lv && !q.deed && !q.boss && !q.pets;
/** Names of what comes with going from one level to another. */
export const levelPetWear = (from: number, to: number): string[] => [PET_HATS, PET_TINTS, PET_KNIVES, PET_BADGES].flatMap((l, i) => Object.values(l).filter(q => (q.lv || 0) > from && q.lv! <= to).map(q => q.n + ['', ' gear', '', ' badge'][i]));
