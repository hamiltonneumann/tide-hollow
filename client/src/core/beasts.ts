// The enemies that aren't ninjas (hamilton picked them, 2026-12-26): what they are and the rules for beating them. Plain data
// and arithmetic, shared by the fights (entities/beasts.ts), the world maker and the tests. Each has one weapon that suits it
// best, and any weapon can still win.
export type BeastKind = 'bones' | 'puddlet' | 'grubbin' | 'capling' | 'stonewing' | 'hexcowl' | 'grumbolt' | 'silkmaw' | 'hollow' | 'dustail' | 'clatter' | 'duchess' | 'klonk' | 'knotroot' | 'marktwo' | 'lantern' | 'inkbeard';
/** Which of a gang it is, a small Puddlet split off a big one, or a Capling with another cap. */
export type BeastPart = '' | 'lid' | 'sack' | 'mini' | 'orange' | 'gold';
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
  /** How far its body reaches past an islander's, and whether a blow never makes it stagger. */
  fat?: number; solid?: boolean;
  /** Something of its own it leaves now and then: a treasure (core/finds.ts) and the chance in percent. */
  leaves?: { k: string; n: string; p: number };
  /** What the world maker fills in when it's picked. */
  start: { n: number; rad: number; hp: number; xp: number; coin: number };
  /** Now and then it leaves a weapon this good (core/rarity.ts), with this chance in percent. A boss can also leave a Legendary one (LEGEND_ODDS). */
  arms?: { lv: number; p: number };
  /** A boss: everyone who's there gets what it leaves, and it doesn't wander. */
  boss?: boolean;
}
export const BEASTS: Record<BeastKind, BeastInfo> = {
  bones: { n: 'Rattlebones', d: 'A skeleton that gets back up', tip: 'Beaten, it falls into a heap and pulls itself together after 5 seconds, unless its skull is smashed first. A greatsword keeps it down in one go.', dmg: [8, 11], reach: 2.1, run: 4.2, cd: 1.5, cols: ['#dfcdaa', '#b99e7a', '#e8433f', '#fffaf0', '#7dffd0'], leaves: { k: 't:coin', n: 'an old coin', p: 25 }, start: { n: 1, rad: 2, hp: 45, xp: 15, coin: 5 } },
  puddlet: { n: 'Puddlet', d: 'Bounces after you and belly-flops', tip: 'It lands where you were standing. A greatsword or katana splits it into two small ones, and a dagger bursts it at once. Best in groups of 3 to 5.', dmg: [6, 9], reach: 1.25, run: 4.6, cd: 1.7, cols: ['#5fd6f0', '#1b9fd0', '#bff4ff', '#7be6fb', '#fff3f8'], leaves: { k: 't:pearl', n: 'its pearl', p: 5 }, start: { n: 3, rad: 2.5, hp: 35, xp: 8, coin: 3 } },
  grubbin: { n: 'Grubbins', d: 'A gang of goblins after your coins', tip: 'The first one hides behind a pot lid, and the rest grab coins and run. Beaten, they give them back. Without the one with the lid, the others panic. Best in groups of 3 to 5.', dmg: [5, 7], reach: 1.9, run: 5, cd: 1.4, cols: ['#8cc152', '#6f9f3d', '#a8643c', '#c98f4e', '#ffc93c'], start: { n: 3, rad: 2, hp: 30, xp: 8, coin: 4 } },
  capling: { n: 'Caplings', d: 'Mushrooms that wait for you to walk past', tip: 'They sit still until you come close, then puff out a cloud that turns your controls around. It makes other enemies dizzy too. Beaten, the cloud goes off, so a bow is best. Good in groups of 2 to 4.', dmg: [4, 6], reach: 2.7, run: 2.4, cd: 2.6, cols: ['#e8504a', '#f3e3c8', '#fff6e0', '#c8f06a'], leaves: { k: 'fruit', n: 'a fruit', p: 25 }, start: { n: 3, rad: 2.5, hp: 40, xp: 10, coin: 3 } },
  stonewing: { n: 'Stonewing', d: 'A statue for as long as you look at it', tip: 'It swoops when nobody faces it. Turn round in time and it drops like a rock, and is easy to hurt until it gets up. On its feet it is stone, and only a greatsword does much.', dmg: [13, 17], reach: 1.7, run: 3.4, cd: 1.4, fat: .1, cols: ['#8f9bb3', '#6f7b94', '#dfe5f2', '#ffb43c'], leaves: { k: 't:crystal', n: 'a crystal', p: 40 }, start: { n: 1, rad: 0, hp: 150, xp: 45, coin: 18 } },
  hexcowl: { n: 'Hexcowl', d: 'Throws slow balls of magic, and vanishes', tip: 'Swing as the magic reaches you and it flies straight back, which leaves the Hexcowl stunned. It vanishes when you get close.', dmg: [11, 15], reach: .7, run: 3.2, cd: 2, cols: ['#5b3f9e', '#432d7a', '#ffcf4a', '#ff5bd0'], arms: { lv: 1, p: 15 }, start: { n: 1, rad: 0, hp: 90, xp: 30, coin: 12 } },
  grumbolt: { n: 'Grumbolt', d: 'An ogre whose club shakes the ground', tip: 'Jump over the shockwave, and the club is stuck for a moment. Each blow with a katana then cuts it shorter. It throws any Grubbins close by, so put some next to it.', dmg: [20, 26], reach: 2.2, run: 2.7, cd: 1.6, fat: .75, solid: true, cols: ['#e09a72', '#c47d58', '#7d5a40', '#8a5a3c', '#f2bf98'], arms: { lv: 1, p: 25 }, start: { n: 1, rad: 0, hp: 350, xp: 110, coin: 50 } },
  silkmaw: { n: 'Queen Silkmaw', d: 'Boss: a giant spider on a floor of webs', tip: 'Webs slow you down, and she feels you step on them: swing to cut them away. Break four of her legs and she falls over, soft side up. Twin blades break them fastest. She climbs up and drops where the ring shows, and anyone caught in her web can wriggle free or be cut out by a friend. Needs about 16 metres of flat ground. Give her a key to drop if she guards a way on.', dmg: [15, 19], reach: 2.3, run: 3.3, cd: 1.3, fat: 1.2, solid: true, boss: true, cols: ['#5a3a72', '#432a58', '#ffb84a', '#8f5fa8', '#f1eef8'], arms: { lv: 2, p: 15 }, start: { n: 1, rad: 0, hp: 900, xp: 350, coin: 150 } },
  hollow: { n: 'The Hollow', d: 'Final boss: a driftwood giant, in three stages', tip: 'The light in its chest shows what hurts it: red for greatswords and katanas, gold for faster blades, blue for bows. It slams the ground, then the tide comes in and you fight from planks, then a storm brings lightning and creatures you have met. Needs about 28 metres of open, flat ground.', dmg: [19, 25], reach: 2.4, run: 1.9, cd: 1.5, fat: 1.1, solid: true, boss: true, cols: ['#a87f5a', '#7d5a40', '#c9a37a', '#ffc23c', '#3f9a6a'], arms: { lv: 2, p: 25 }, start: { n: 1, rad: 0, hp: 1500, xp: 700, coin: 200 } },
  dustail: { n: 'Dustail', d: 'A scorpion you take apart', tip: 'Break both claws, the stinger and the tail, and it flips over, soft side up. A dagger breaks them fastest. Its quicksand drags you in. It burrows and comes up where the ring shows: get it to come up in quicksand and it is stuck for a moment. Needs about 12 metres of flat ground.', dmg: [12, 16], reach: 1.5, run: 3.7, cd: 1.2, fat: .8, solid: true, cols: ['#e2873b', '#a9532b', '#ffd36b', '#ff9ec4', '#fffaf0'], arms: { lv: 1, p: 20 }, start: { n: 1, rad: 0, hp: 380, xp: 120, coin: 50 } },
  clatter: { n: 'Sir Clatter', d: 'A suit of armour you knock to pieces', tip: 'Knock off the shield, helmet, sword arm and breastplate to get at the ghost inside. A greatsword does it fastest. The pieces hop back to him, so kick them away. He leaps where the ring shows, and throws his helmet over your head. Needs about 12 metres of flat ground.', dmg: [14, 18], reach: 1.6, run: 3.1, cd: 1.3, fat: .45, solid: true, cols: ['#b7c4da', '#7e8ba8', '#ffc93c', '#e8433f', '#8ff0e0'], arms: { lv: 1, p: 25 }, start: { n: 1, rad: 0, hp: 320, xp: 105, coin: 45 } },
  duchess: { n: 'Duchess Honeysting', d: 'A giant wasp you bring down', tip: 'She flies too high for a blade until she stings, has lost two wings, or is stuck. A bow breaks her four wings fastest, and then she drops, soft side up. Honey sticks to your feet, and to her too: get her to dive into it and she can\'t take off. She throws wax that seals you in. Needs about 12 metres of flat ground.', dmg: [11, 15], reach: 1.5, run: 4.1, cd: 1.4, fat: .45, solid: true, cols: ['#ffc02e', '#4a2b33', '#fff0b8', '#d9f6ff', '#ff6bb0'], arms: { lv: 1, p: 20 }, start: { n: 1, rad: 0, hp: 350, xp: 115, coin: 50 } },
  klonk: { n: 'Klonk', d: 'A wind-up tin robot with fists on springs', tip: 'Knock off both fists, the head and the key on its back, and it winds down and its hatch springs open. A greatsword does it fastest. You slide on its oil, and so does Klonk: get it to charge across a puddle and it falls over. A fist can grab you and reel you in. Needs about 12 metres of flat ground.', dmg: [13, 17], reach: 1.5, run: 2.9, cd: 1.3, fat: .6, solid: true, cols: ['#e0564a', '#cfd8e6', '#ffc93c', '#3a4252', '#8ff6ff'], arms: { lv: 1, p: 25 }, start: { n: 1, rad: 0, hp: 360, xp: 115, coin: 50 } },
  knotroot: { n: 'Knotroot', d: 'Boss: an angry tree stump', tip: 'Cut its four roots and it goes over like a felled tree, with its sap heart showing. A sword cuts them fastest. Spikes come up where the earth is heading: jump as they reach you. It can root you to the spot, and it jumps and comes down where the ring shows. Needs about 16 metres of flat ground.', dmg: [14, 18], reach: 1.8, run: 2, cd: 1.4, fat: 1.1, solid: true, boss: true, cols: ['#9a6a42', '#6d4629', '#6cc84f', '#f0cf9a', '#ffd23c'], arms: { lv: 2, p: 15 }, start: { n: 1, rad: 0, hp: 850, xp: 330, coin: 150 } },
  marktwo: { n: 'Queen Mark Two', d: 'Robot boss: a copy of Queen Silkmaw', tip: 'Break four of her legs and she shorts out, soft side up. Twin blades break them fastest. She repairs one if you leave her alone too long. Her wires spark in turns: cross while they are dark, or swing to cut them. Jump over the red beam. She lands where the ring shows, and on a live wire she is stuck for a moment. Her magnet only pulls you in if you hold a blade. Needs about 16 metres of flat ground.', dmg: [16, 21], reach: 2.2, run: 3.4, cd: 1.2, fat: 1.2, solid: true, boss: true, cols: ['#7f8da6', '#4a556b', '#ffb03a', '#6ff3ff', '#ff5b4a'], arms: { lv: 2, p: 20 }, start: { n: 1, rad: 0, hp: 1100, xp: 480, coin: 180 } },
  lantern: { n: 'The Lantern Dragon', d: 'Boss: a festival dragon made of paper', tip: 'Cut the lanterns off its tail one by one. It gets shorter, faster and angrier, and when only the head is left it crashes. A katana does it fastest. Swing at its fires to put them out, or get it to swoop into one: it is paper, so it burns. It can coil round you. Needs about 16 metres of flat ground.', dmg: [14, 19], reach: 1.8, run: 3.2, cd: 1.4, fat: 1, solid: true, boss: true, cols: ['#e5392f', '#ffc93c', '#ff8a3c', '#fffaf0', '#ffe2a0'], arms: { lv: 2, p: 15 }, start: { n: 1, rad: 0, hp: 950, xp: 380, coin: 160 } },
  inkbeard: { n: 'Old Inkbeard', d: 'Boss: a kraken in a stolen hat', tip: 'Cut off his four tentacles and his head flops over, his hat falls off, and there is the bald spot. A cutlass does it fastest. You slide on his ink. He sinks out of sight and comes up where the ring shows. A tentacle can grab you. Needs about 18 metres of flat ground, and he is happy on land.', dmg: [15, 20], reach: 1.9, run: 0, cd: 1.3, fat: 1.6, solid: true, boss: true, cols: ['#1f9e9b', '#13706f', '#ffb6a0', '#2b2350', '#ffc93c'], arms: { lv: 2, p: 20 }, start: { n: 1, rad: 0, hp: 1000, xp: 400, coin: 170 } },
};
/** The ones you take apart, like Queen Silkmaw. off: the parts that come off, in that order, by their names in the body, and what's called out for each. part: how much of its health one takes to break, and quick, the weapon that does it twice as fast. down: seconds it then lies there, with say called out. back: whether the parts crawl back. */
export interface Take { off: [part: string, says: string][]; part: number; quick: string; down: number; say: string; back?: boolean; /** what it leaves on the ground, and what's called out when that catches it instead */ pool?: Pool; stuck?: string; /** what you're told when it has hold of you */ hold: string; /** puts a part back after this many seconds in which nobody hurt it */ mends?: number; /** gets faster with each part it loses, not slower */ fury?: boolean }
/** Quicksand pulls you in, honey slows you down, you slide on oil and ink, fire burns, and live wires spark in turns. Those two can be cut away. */
export type Pool = 'sand' | 'honey' | 'oil' | 'ink' | 'fire' | 'wire';
/** Fire and wires: what they take off and how often, and how long a wire is live and dark. */
export const HAZARD = { dmg: 6, every: .8, live: 1.1, dark: 1.5 };
export const TAKE: Partial<Record<BeastKind, Take>> = {
  dustail: { off: [['c0', 'A claw\'s off!'], ['t5', 'The stinger\'s off!'], ['c1', 'No more claws!'], ['t2', '']], part: .08, quick: 'dagger', down: 5, say: 'Flipped! Hit its belly', pool: 'sand', stuck: 'Stuck!', hold: 'Grabbed! Tap to wriggle free' },
  clatter: { off: [['s0', 'The shield\'s off!'], ['helm', 'The helmet\'s off!'], ['s1', 'The sword\'s off!'], ['chest', '']], part: .08, quick: 'greatsword', down: 5, say: 'Hit the ghost!', back: true, hold: 'Can\'t see! Tap to shake it off' },
  duchess: { off: [['w0', 'A wing\'s off!'], ['w3', 'She\'s sinking!'], ['w1', 'One wing left!'], ['w2', '']], part: .08, quick: 'bow', down: 5, say: 'She\'s down! Hit her belly', pool: 'honey', stuck: 'Stuck in honey!', hold: 'Sealed in wax! Tap to break out' },
  klonk: { off: [['a0', 'A fist\'s off!'], ['hd', 'Off with its head!'], ['a1', 'No more fists!'], ['key', '']], part: .08, quick: 'greatsword', down: 5, say: 'The hatch is open!', pool: 'oil', stuck: 'It slipped!', hold: 'Grabbed! Tap to wriggle free' },
  knotroot: { off: [['r0', 'A root\'s cut!'], ['r3', 'It\'s swaying!'], ['r1', 'One root left!'], ['r2', '']], part: .07, quick: 'sword', down: 5.5, say: 'Timber! Hit its heart', hold: 'Rooted! Tap to tear loose' },
  marktwo: { off: [['L2', 'A leg\'s off!'], ['L5', 'Two legs off!'], ['L3', 'One more leg!'], ['L6', '']], part: .07, quick: 'dual', down: 5.5, say: 'Shorting out! Hit the core', pool: 'wire', stuck: 'Short circuit!', mends: 12, hold: 'Magnet! Tap to pull free' },
  lantern: { off: [['q4', 'The tail\'s off!'], ['q3', 'Snip!'], ['q2', 'One lantern left!'], ['q1', '']], part: .07, quick: 'katana', down: 5.5, say: 'It\'s down! Hit its neck', pool: 'fire', stuck: 'It\'s on fire!', fury: true, hold: 'Squeezed! Tap to wriggle free' },
  inkbeard: { off: [['u0', 'A tentacle\'s off!'], ['u1', 'Two tentacles off!'], ['u2', 'One tentacle left!'], ['u3', '']], part: .07, quick: 'cutlass', down: 5.5, say: 'His hat fell off! Hit the bald spot', pool: 'ink', hold: 'A tentacle has you! Tap to wriggle free' },
};
/** Every part gone. */
export const ALL_OFF = 15;
/** Which part comes off next, or -1 when they're all gone. off has a bit set for each that's gone. */
export const nextOff = (off: number): number => [0, 1, 2, 3].find(i => !(off >> i & 1)) ?? -1;
export const countOff = (off: number): number => [0, 1, 2, 3].filter(i => off >> i & 1).length;
/** Dustail's quicksand: how many pits it starts with and the most there are, how wide, how long a new one stays, how hard it pulls, and how long Dustail is stuck in one. */
export const PIT = { start: 4, max: 7, wide: 1.6, for: 30, pull: 11, stuck: 3 };
/** Sir Clatter's pieces: seconds one lies there before it sets off, how fast it hops back, how far a kick sends it, and how close it has to get. */
export const PIECE = { rest: 2.5, run: 1, kick: 4, joins: 1.1 };
/** Both of them go out of reach and come down (or up) again: where is settled at aim, and it's this wide. */
export const TRIP = { aim: 1.1, wide: 2.1 };
/** Their attacks: how long each lasts, when it lands, and how close it has to be. */
export const TAKE_ACTS: Record<string, { d: number; hit: number; from: number }> = {
  snap: { d: 1.1, hit: .5, from: 1.6 }, grip: { d: 1.5, hit: .85, from: 1.8 }, sting: { d: 1.5, hit: .75, from: 3.4 }, dig: { d: 3.2, hit: 2.3, from: 14 },
  slash: { d: 1.5, hit: .8, from: 2.3 }, bash: { d: 1.1, hit: .5, from: 1.6 }, lob: { d: 1.2, hit: .5, from: 9 }, leap: { d: 2.9, hit: 2, from: 13 }, ram: { d: 1.1, hit: .55, from: 1.5 },
  jab: { d: 2.1, hit: .8, from: 3 }, seal: { d: 1.2, hit: .5, from: 9 }, dive: { d: 3.4, hit: 2.2, from: 14 }, punch: { d: 1.6, hit: .75, from: 4.2 }, reel: { d: 1.8, hit: .8, from: 5 }, charge: { d: 3.2, hit: 2.4, from: 14 },
  swat: { d: 1.4, hit: .65, from: 1.8 }, spike: { d: 1.9, hit: 1.15, from: 10 }, bind: { d: 1.9, hit: 1.15, from: 8 }, stomp: { d: 3, hit: 2, from: 14 },
  jag: { d: 1.2, hit: .55, from: 1.8 }, beam: { d: 2.4, hit: .9, from: 6 }, magnet: { d: 2, hit: 1.1, from: 7.5 }, rocket: { d: 3.4, hit: 2.3, from: 15 },
  bite: { d: 1.2, hit: .55, from: 1.8 }, breath: { d: 1.9, hit: .9, from: 5.5 }, coil: { d: 1.7, hit: .9, from: 4.5 }, dart: { d: 3.4, hit: 2.2, from: 15 },
  slap: { d: 1.8, hit: .9, from: 3.4 }, snatch: { d: 1.9, hit: 1, from: 3.4 }, squirt: { d: 1.5, hit: .7, from: 10 }, sink: { d: 3.6, hit: 2.6, from: 16 } };
/** The one each does every fourth time, going for a spot marked with a ring; those aimed at a spot straight away; and those thrown there. */
export const TRIPS: Partial<Record<BeastKind, string>> = { dustail: 'dig', clatter: 'leap', duchess: 'dive', klonk: 'charge', knotroot: 'stomp', marktwo: 'rocket', lantern: 'dart', inkbeard: 'sink' };
export const isTrip = (id: string): boolean => Object.values(TRIPS).includes(id);
export const THROWN = new Set(['lob', 'seal', 'squirt']), AIMED = new Set(['sting', 'jab', 'punch', 'reel', 'spike', 'bind', 'breath', 'coil', 'slap', 'snatch', ...THROWN]);
/** It doesn't turn with you while it does these. */
export const FIXED = new Set(['beam', 'magnet']);
/** Queen Mark Two's beam: how long it takes to sweep across, how far to each side, and how far it reaches. */
export const BEAM = { for: .7, wide: 1, far: 8 };
/** What it does next: every fourth time it goes out of reach, and otherwise something it still has the parts for. d is how far you are past its body, k how big it is. */
export function takeAct(kind: BeastKind, off: number, cast: number, d: number, k: number): string {
  const has = (i: number) => !(off >> i & 1), near = (id: string) => d < TAKE_ACTS[id].from * k, trip = TRIPS[kind]!; if (cast % 4 === 3 && d < TAKE_ACTS[trip].from) return trip;
  const turn = cast % 4;
  if (kind === 'knotroot') return turn === 1 && near('bind') ? 'bind' : near('swat') ? 'swat' : near('spike') ? 'spike' : '';
  if (kind === 'marktwo') return turn === 1 && d > 1.5 && near('magnet') ? 'magnet' : turn === 2 && near('beam') ? 'beam' : near('jag') ? 'jag' : near('beam') ? 'beam' : '';
  if (kind === 'lantern') return turn === 1 && near('coil') ? 'coil' : turn === 2 && near('breath') ? 'breath' : near('bite') ? 'bite' : near('breath') ? 'breath' : '';
  if (kind === 'inkbeard') return turn === 1 && near('snatch') ? 'snatch' : near('slap') ? 'slap' : near('squirt') ? 'squirt' : d < TAKE_ACTS.sink.from ? 'sink' : '';
  if (kind === 'duchess') return cast % 4 === 1 && d > 1.5 && near('seal') ? 'seal' : near('jab') ? 'jab' : '';
  if (kind === 'klonk') { if (has(0) || has(2)) { if (cast % 4 === 1 && near('reel')) return 'reel'; if (near('punch')) return 'punch'; } return near('ram') ? 'ram' : ''; }
  if (kind === 'dustail') { if ((has(0) || has(2)) && near('snap')) return cast % 4 === 1 ? 'grip' : 'snap'; if (has(1) && near('sting')) return 'sting'; }
  else { if (has(1) && d > 3 && near('lob')) return 'lob'; if (has(2) && near('slash') && !(cast % 4 === 1 && has(0) && near('bash'))) return 'slash'; if (has(0) && near('bash')) return 'bash'; }
  return near('ram') ? 'ram' : '';
}
/** Queen Silkmaw. webs: how many she starts with, and how wide. A leg breaks after this much of her health; four broken and she's down for so long. A web she spits takes fly seconds; being wrapped lasts wrap, and each tap takes wriggle off it. When she climbs, she comes down at drop, and the ring shows where from aim on. */
export const QUEEN = { webs: 8, web: 1.7, max: 14, leg: .07, legs: 4, down: 5.5, fly: .7, wrap: 5, free: 3, wriggle: .45, aim: 1.6, drop: 2.6, wide: 2.7 };
/** The Hollow's sea: how wide and deep, its planks, how long one stays under after a slam, the energy it costs to stand in the water, and its lightning (how wide, and how long you're warned). */
export const TIDE = { wide: 13, deep: .2, rafts: 8, raft: 1.45, under: 6, drain: 16, zap: 1.5, warn: 1.1 };
/** How long The Hollow's light keeps one colour, and what the wrong and the right weapon do. */
export const LAMP = { for: 10, right: 1.5, wrong: .35, says: ['Heavy blades!', 'Fast blades!', 'Bows!'] };
/** Which colour a weapon goes with: 0 red, 1 gold, 2 blue. */
export const lampOf = (wk: string): number => wk === 'greatsword' || wk === 'katana' ? 0 : wk === 'bow' ? 2 : 1;
/** Which of its three stages The Hollow is in. */
export const stageOf = (hp: number, full: number): 1 | 2 | 3 => hp > full * 2 / 3 ? 1 : hp > full / 3 ? 2 : 3;
/** The creatures The Hollow calls up. */
export const CALLS: BeastKind[] = ['bones', 'grubbin', 'capling', 'bones'];
/** How long a Capling's cloud hangs there, how long you're dizzy, how long your head then stays clear, and how close you have to be for one to wake. */
export const CLOUD = { for: 2.4, dizzy: 2.5, clear: 5, stun: 2, wakes: 3.6 };
/** Something bad that lasts a while and then leaves you alone for a while: seconds left of it, and of the time after it when it can't happen
 *  again. More of the same doesn't start it over, or a group of them could keep it going for good. */
export function spell(left: number, clear: number, hit: boolean, lasts: number, rest: number, dt: number): [left: number, clear: number] {
  if (left > 0) return left > dt ? [left - dt, 0] : [0, rest]; if (clear > 0) return [0, Math.max(0, clear - dt)]; return hit ? [lasts, 0] : [0, 0];
}
/** A Hexcowl's magic: how fast it comes and goes back, what one sent back does, and how long that stuns. */
export const BOLT = { fast: 6.5, back: 15, dmg: 26, stun: 3.5, life: 3.2 };
/** A Stonewing: seconds it lies there once it has dropped, and how well you have to face it to hold it still (cosine). */
export const STONE = { down: 2.8, faces: .5, sees: 20 };
/** Grumbolt's shockwave: how fast and how far it runs with a whole club, and how many cuts the club takes. */
export const QUAKE = { fast: 7.5, far: 6, club: 3 };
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

/** How it stands when a blow lands: down and helpless, solid stone, or with its light in this weapon's colour or another. */
export type How = '' | 'down' | 'stone' | 'lit' | 'dim';
/** What a blow with this weapon really does to it. */
export function beastDmg(k: BeastKind, wk: string, dmg: number, hp: number, full: number, how: How = ''): number {
  if (k === 'puddlet' && wk === 'dagger') return full <= 150 ? Math.max(dmg, Math.ceil(hp)) : dmg * 4; // straight to the pearl; a giant one takes a few
  if (k === 'bones' && wk === 'greatsword') return dmg * 2;
  if (k === 'grubbin' && wk === 'cutlass') return Math.round(dmg * 1.5);
  if (k === 'capling' && wk === 'bow') return Math.round(dmg * 1.5);
  if (k === 'stonewing') return how === 'down' ? Math.round(dmg * (wk === 'greatsword' ? 2.5 : 1.5)) : how === 'stone' && wk !== 'greatsword' ? Math.max(1, Math.round(dmg * .3)) : dmg;
  if (k === 'silkmaw' || TAKE[k]) return Math.max(1, Math.round(dmg * (how === 'down' ? 2 : .75)));
  if (k === 'hollow') return Math.max(1, Math.round(dmg * (how === 'lit' ? LAMP.right : LAMP.wrong)));
  if (k === 'grumbolt' && wk === 'katana') return Math.round(dmg * 1.25);
  return dmg;
}
/** What becomes of it after a blow: it carries on, falls into a heap, splits in two, or it's beaten. */
export function beastFate(k: BeastKind, part: BeastPart, wk: string, hp: number, heaped: boolean): 'on' | 'heap' | 'split' | 'beaten' {
  if (k === 'puddlet' && part !== 'mini' && HEAVY.includes(wk)) return 'split';
  if (hp > 0) return 'on';
  return k === 'bones' && !heaped && wk !== 'greatsword' ? 'heap' : 'beaten';
}
/** What part each of a group plays: the first Grubbin has the lid, the others the sacks. */
export const partOf = (k: BeastKind, n: number): BeastPart => k === 'grubbin' ? n ? 'sack' : 'lid' : k === 'capling' ? (['', 'orange', 'gold'] as const)[n % 3] : '';
/** How many coins a grab takes: never more than you have, or than the sack still holds. */
export const grabs = (purse: number, sack: number, r: number): number => Math.max(0, Math.min(Math.floor(purse), SACK.max - sack, SACK.grab[0] + Math.floor(r * (SACK.grab[1] - SACK.grab[0] + 1))));
