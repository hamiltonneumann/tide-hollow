// Passport backgrounds (hamilton 2026-12-29: "unique backgrounds behind the player model"): what each is called and how it's unlocked. Two are
// yours from the start, the rest come with a level, a lifetime achievement or a world boss, and stay yours on every island. The pictures are
// ui/passart.ts. Plain data and rules, shared with the tests: a new one needs a line here and a picture there.
import { DEEDS, MEDALS, medals, type Life } from './deeds';
import { BOSSES } from './unlocks';
import { bossStripe } from './stripes';

export interface PassBg { n: string; /** a level, as shown on screen */ lv?: number; /** a lifetime achievement and its tier: 0 bronze, 1 silver, 2 gold */ deed?: [string, number]; boss?: string; /** legendary: the hardest to get, and the rarest on a villager */ leg?: true }
export const BGS: Record<string, PassBg> = {
  beach: { n: 'Sunny beach' }, meadow: { n: 'Island meadow' },
  sunset: { n: 'Sunset bay', lv: 3 }, blossom: { n: 'Cherry blossoms', lv: 8 }, falls: { n: 'Hidden waterfall', lv: 13 }, night: { n: 'Starry night', lv: 18 },
  aurora: { n: 'Northern lights', lv: 23, leg: true }, space: { n: 'Outer space', lv: 28, leg: true },
  village: { n: 'Village lane', deed: ['friends', 1] }, race: { n: 'Finish line', deed: ['footwins', 1] }, cave: { n: 'Treasure cave', deed: ['chests', 1] },
  sea: { n: 'High seas', deed: ['trips', 1] }, reef: { n: 'Coral reef', deed: ['fish', 1] }, dungeon: { n: 'Torchlit dungeon', deed: ['foes', 1] }, vault: { n: 'Golden vault', deed: ['earned', 2], leg: true },
  pagoda: { n: 'Shogun\'s garden', boss: 'takeda' }, cove: { n: 'Pirate cove', boss: 'blackfin' }, castle: { n: 'Black castle', boss: 'king' }, web: { n: 'Spider\'s lair', boss: 'silkmaw' },
  hollow: { n: 'The Hollow', boss: 'hollow', leg: true },
};
export const BG0 = 'beach', BG_IDS = Object.keys(BGS);
/** The one a look has, or the beach for anything that isn't one. */
export const bgOf = (app: object | null | undefined): string => { const k = (app as { bg?: unknown } | null | undefined)?.bg; return typeof k === 'string' && Object.hasOwn(BGS, k) ? k : BG0; };

/* ---------- which are yours ---------- */
/** lv: the best level you've had. life: lifetime totals. beat: world bosses beaten on any island. got: color stripes, which also remember a boss. */
export interface BgMine { lv: number; life: Life; beat: readonly string[]; got: readonly string[] }
export const hasBg = (id: string, m: BgMine): boolean => !!BGS[id] && opened(BGS[id], m);
/** What opens a background, or anything else that opens the same way (core/petwear.ts). */
export type Opens = Pick<PassBg, 'lv' | 'deed' | 'boss'>;
export function opened(b: Opens, m: BgMine): boolean {
  if (b.lv) return m.lv >= b.lv;
  if (b.deed) { const d = DEEDS.find(q => q.k === b.deed![0])!; return medals(d, m.life[d.k] || 0) > b.deed[1]; }
  return !b.boss || m.beat.includes(b.boss) || m.got.includes(bossStripe(b.boss)!);
}
/** How to get one, in a few words. */
export const bgHow = (id: string): string => openHow(BGS[id]);
export function openHow(b: Opens): string {
  if (b.lv) return `Reach level ${b.lv}`; if (b.boss) return `Beat ${BOSSES.find(q => q.k === b.boss)!.n}`; if (!b.deed) return '';
  const d = DEEDS.find(q => q.k === b.deed![0])!; return `${d.n}: ${d.at![b.deed[1]].toLocaleString('en-US')} (${MEDALS[b.deed[1]].toLowerCase()} tier)`;
}
/** The ones that come with going from one level to another, with reaching tiers of an achievement (by name), and with a boss. */
export const levelBgs = (from: number, to: number): string[] => BG_IDS.filter(k => (BGS[k].lv || 0) > from && BGS[k].lv! <= to);
export const deedBgs = (deed: string, tiers: readonly string[]): string[] => BG_IDS.filter(k => BGS[k].deed?.[0] === deed && tiers.includes(MEDALS[BGS[k].deed![1]]));
export const bossBg = (boss: string): string | undefined => BG_IDS.find(k => BGS[k].boss === boss);

/* ---------- villagers ---------- */
/** How many villagers out of a hundred have a legendary one. */
export const BG_LEGEND = 12;
/** A villager's own: picked at random from every background, and the same whenever and wherever you look. It has nothing to do with how good they
 *  are at their trade, which is theirs to tell. */
export function folkBg(id: string): string {
  let h = 2166136261; for (const c of 'bg/' + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h = (h ^ h >>> 13) >>> 0;
  const l = BG_IDS.filter(k => !!BGS[k].leg === h % 100 < BG_LEGEND); return l[Math.floor(h / 100) % l.length];
}
