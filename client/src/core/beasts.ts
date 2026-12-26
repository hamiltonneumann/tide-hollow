// The enemies that aren't ninjas (hamilton picked them, 2026-12-26): what they are and the rules for beating them. Plain data
// and arithmetic, shared by the fights (entities/beasts.ts), the world maker and the tests. Each has one weapon that suits it
// best, and any weapon can still win.
export type BeastKind = 'bones' | 'puddlet' | 'grubbin';
/** Which of a gang it is, or a small Puddlet split off a big one. */
export type BeastPart = '' | 'lid' | 'sack' | 'mini';
export interface BeastInfo {
  n: string; d: string;
  /** Said in the world maker, under the list. */
  tip: string;
  /** Damage per blow, before how tough it was made. */
  dmg: [number, number];
  /** How far a blow reaches (for a belly flop, how wide it lands), metres a second, and seconds between attacks. */
  reach: number; run: number; cd: number;
  /** What it bursts into. */
  cols: string[];
  /** Something of its own it leaves now and then: a treasure (core/finds.ts) and the chance in percent. */
  leaves?: { k: string; n: string; p: number };
  /** What the world maker fills in when it's picked. */
  start: { n: number; rad: number; hp: number; xp: number; coin: number };
}
export const BEASTS: Record<BeastKind, BeastInfo> = {
  bones: { n: 'Rattlebones', d: 'A skeleton that gets back up', tip: 'Beaten, it falls into a heap and pulls itself together after 5 seconds, unless its skull is smashed first. A greatsword keeps it down in one go.', dmg: [8, 11], reach: 2.1, run: 4.2, cd: 1.5, cols: ['#dfcdaa', '#b99e7a', '#e8433f', '#fffaf0', '#7dffd0'], leaves: { k: 't:coin', n: 'an old coin', p: 25 }, start: { n: 1, rad: 2, hp: 45, xp: 15, coin: 5 } },
  puddlet: { n: 'Puddlet', d: 'Bounces after you and belly-flops', tip: 'It lands where you were standing. A greatsword or katana splits it into two small ones, and a dagger bursts it at once. Best in groups of 3 to 5.', dmg: [6, 9], reach: 1.25, run: 4.6, cd: 1.7, cols: ['#5fd6f0', '#1b9fd0', '#bff4ff', '#7be6fb', '#fff3f8'], leaves: { k: 't:pearl', n: 'its pearl', p: 5 }, start: { n: 3, rad: 2.5, hp: 35, xp: 8, coin: 3 } },
  grubbin: { n: 'Grubbins', d: 'A gang of goblins after your coins', tip: 'The first one hides behind a pot lid, and the rest grab coins and run. Beaten, they give them back. Without the one with the lid, the others panic. Best in groups of 3 to 5.', dmg: [5, 7], reach: 1.9, run: 5, cd: 1.4, cols: ['#8cc152', '#6f9f3d', '#a8643c', '#c98f4e', '#ffc93c'], start: { n: 3, rad: 2, hp: 30, xp: 8, coin: 4 } },
};
export const isBeast = (k: unknown): k is BeastKind => typeof k === 'string' && Object.prototype.hasOwnProperty.call(BEASTS, k);

/** Seconds a Rattlebones lies in a heap, how long it takes to fall into it (nothing hurts it then), how much of its health its skull has, and how much it gets back when it rises. */
export const HEAP = { for: 5, falls: .7, skull: .2, back: .6 };
/** A small Puddlet, next to the big one it came from, and the seconds before it can be hurt. */
export const MINI = { hp: .4, dmg: .6, size: .62, pay: .5, safe: .6 };
/** Blades heavy enough to split a Puddlet. */
const HEAVY = ['greatsword', 'katana'];
/** This many blows on the pot lid, each within gap seconds of the last, knock it aside for a moment. A greatsword or a jump attack goes straight through. */
export const LID = { blows: 3, gap: 2.5, open: 1.4, wide: 1.1 };
/** The most coins one Grubbin's sack holds, and what it grabs at a time. */
export const SACK = { max: 24, grab: [3, 7] };

/** What a blow with this weapon really does to it. */
export function beastDmg(k: BeastKind, wk: string, dmg: number, hp: number, full: number): number {
  if (k === 'puddlet' && wk === 'dagger') return full <= 150 ? Math.max(dmg, Math.ceil(hp)) : dmg * 4; // straight to the pearl; a giant one takes a few
  if (k === 'bones' && wk === 'greatsword') return dmg * 2;
  if (k === 'grubbin' && wk === 'cutlass') return Math.round(dmg * 1.5);
  return dmg;
}
/** What becomes of it after a blow: it carries on, falls into a heap, splits in two, or it's beaten. */
export function beastFate(k: BeastKind, part: BeastPart, wk: string, hp: number, heaped: boolean): 'on' | 'heap' | 'split' | 'beaten' {
  if (k === 'puddlet' && part !== 'mini' && HEAVY.includes(wk)) return 'split';
  if (hp > 0) return 'on';
  return k === 'bones' && !heaped && wk !== 'greatsword' ? 'heap' : 'beaten';
}
/** What part each of a group plays: the first Grubbin has the lid, the others the sacks. */
export const partOf = (k: BeastKind, n: number): BeastPart => k === 'grubbin' ? n ? 'sack' : 'lid' : '';
/** How many coins a grab takes: never more than you have, or than the sack still holds. */
export const grabs = (purse: number, sack: number, r: number): number => Math.max(0, Math.min(Math.floor(purse), SACK.max - sack, SACK.grab[0] + Math.floor(r * (SACK.grab[1] - SACK.grab[0] + 1))));
