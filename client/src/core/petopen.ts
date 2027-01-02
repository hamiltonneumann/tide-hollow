// Which hats, colors, knives and badges for your animal are yours (core/petwear.ts has the lists). They open the way passport backgrounds do, or
// with the animals you've befriended. Kept apart from the lists, which the rules for animals (wild.ts) read too.
import { openHow, opened, type BgMine } from './passbg';
import type { PetThing } from './petwear';

export interface PetMine extends BgMine { /** animals befriended so far */ pets: number }
export const hasThing = (q: PetThing, m: PetMine): boolean => q.pets ? m.pets >= q.pets : opened(q, m);
/** How to get it, in a few words. */
export const thingHow = (q: PetThing): string => q.pets ? `Befriend ${q.pets} animals` : openHow(q);
