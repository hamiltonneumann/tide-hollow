// What an animal of yours is like (hamilton 2027-01-02): its temper comes with it, from what it is and the name you gave it, and decides what
// it would rather do when it's left to itself. Only the rules; what it looks like when it does them is in entities/petlife.ts.
import type { Pet } from './wild';
import { hash } from './util';

/** ahead: runs ahead and waits. rock: jumps up on something and waits there. fly: goes after a butterfly. sniff: has a good sniff at something.
 *  zoom: runs rings round you. greet: says hello to a friend's animal. nap: dozes off beside you. */
export type Whim = 'ahead' | 'rock' | 'fly' | 'sniff' | 'zoom' | 'greet' | 'nap';
export interface Temper { k: string; says: string; /** how much it likes each thing */ likes: Record<Whim, number>; /** seconds between one idea and the next, on the whole */ every: number }
export const TEMPERS: Temper[] = [
  { k: 'playful', says: 'Playful: chases butterflies and runs rings round you.', likes: { ahead: 2, rock: 2, fly: 5, sniff: 1, zoom: 4, greet: 3, nap: 1 }, every: 6 },
  { k: 'bold', says: 'Bold: runs ahead and climbs anything.', likes: { ahead: 5, rock: 5, fly: 2, sniff: 1, zoom: 1, greet: 2, nap: 1 }, every: 7 },
  { k: 'curious', says: 'Curious: has to sniff at everything.', likes: { ahead: 2, rock: 3, fly: 3, sniff: 5, zoom: 1, greet: 4, nap: 1 }, every: 7 },
  { k: 'dreamy', says: 'Dreamy: loves a rock in the sun, and a nap.', likes: { ahead: 1, rock: 4, fly: 2, sniff: 2, zoom: 1, greet: 1, nap: 5 }, every: 10 },
];
export const temperOf = (p: Pick<Pet, 'k' | 'c' | 'n'>): Temper => TEMPERS[hash(p.k + p.c + p.n + 'temper') % TEMPERS.length];
/** What it feels like doing, out of what there is to do. u: a random number, 0 to 1. */
export function whim(t: Temper, can: readonly Whim[], u: number): Whim | null {
  let n = u * can.reduce((s, w) => s + t.likes[w], 0); for (const w of can) if ((n -= t.likes[w]) < 0) return w; return can[can.length - 1] ?? null;
}
