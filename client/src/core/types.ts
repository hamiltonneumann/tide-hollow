// Shapes of the game's shared state (see core/state.ts). Types only: nothing here exists at run time.
import type { HomeLook } from './homelooks';
import type * as THREE from 'three';
import type { Villager, Trade, ShopLook } from './villagers';
import type { Stock } from './trade';
import type { Painted } from './painted';
import type { Met, Pet, Stalls } from './wild';

/** A built character: the scene group, rig, parts and per-frame animation state (entities/character.ts buildChar).
 *  It carries many animation fields set from several modules, so only the common ones are named. */
export interface Char {
  g: THREE.Group;
  rig: THREE.Group;
  head: THREE.Object3D;
  tag: THREE.Sprite | null;
  name: string;
  [k: string]: any;
}

/** How a character looks: body, hair, clothes and their colours (entities/appearance.ts). The customizer
 *  and the wardrobe read and write it by key, so other keys are allowed. */
export interface Appearance {
  gender?: string;
  height?: number;
  hair?: string;
  hairC?: string;
  skin?: string;
  topC?: string;
  botC?: string;
  shoeC?: string;
  head?: string;
  nose?: string;
  pack?: string | null;
  username?: string;
  [k: string]: any;
}

/** What you have and carry. It's yours on every island, except for what core/onekit.ts lists as an island's own (ISLE): those are kept per island in `kits`. */
export interface Kit {
  ward?: Record<string, string[]>;
  wNew?: string[];
  gotSuit?: boolean;
  /** The permits you had out on this island when you left it (core/onekit.ts). */
  papers?: string[] | null;
  /** You've had Sailor Sam's lessons, and he'll sail with you. */
  samPal?: boolean;
  /** What you've bought in stores today (core/trade.ts). */
  stock?: Stock | null;
  /** The day Sailor Sam last handed you a cutlass as you sailed. */
  samDay?: number;
  /** Friends you're making in areas, those on their way to live on this island, who lives here already, and whose house you're carrying (town/villagers.ts). */
  pals?: Record<string, { h: number; no?: boolean; /** what they were last given, and when (villagers.ts dayOf) */ last?: string; day?: number; /** everything they were given that day */ had?: string[]; /** the most hearts they've had, here or at home: what they've told you stays known */ top?: number }> | null;
  guests?: { id: string; name: string; app: any; s: number; /** hearts they come with */ h?: number }[] | null;
  folkIds?: string[] | null;
  /** World bosses you've beaten (core/unlocks.ts). */
  beat?: string[] | null;
  vilFor?: string | null;
  /** Whose shop you're carrying, and the look you last picked for one. */
  shopFor?: string | null;
  shopV?: string | null;
  /** The styles you picked for villagers' houses, for when one is moved. */
  homeV?: Record<string, string> | null;
  inv?: (string | null)[];
  pack?: string | null;
  packInv?: (string | null)[] | null;
  /** The backpack you gave your pet (a Packer), as `pack` names them. What's in its bag is at the end of `inv`. */
  petBag?: string | null;
  /** What's in the chest in your house, the same one on every island (core/chest.ts). */
  chest?: import('./chest').Chest | null;
  /** What you found in The Shifting Dungeon and haven't taken out of the chest beside the cave yet (core/haul.ts). */
  haul?: import('./haul').Haul | null;
  /** How your house on this island is furnished (core/homewares.ts). None until you change something. */
  home?: import('./homewares').Home | null;
  /** This island has an animal shelter. Kept here because an area doesn't know what's been built at home. */
  shelter?: boolean | null;
  eq?: string | null;
  metThomas?: boolean;
  gotKit?: boolean;
  /** Tips Thomas still has to tell (indexes into TIPS; -1 = done). */
  thomasQ?: number[];
  newI?: string[];
  /** you've been handed your class's starting weapon */
  gotSword?: boolean;
  /** the class picked on an island from before 2026-12-21 (core/classes.ts) */
  cls?: string | null;
  level?: number;
  xp?: number;
  tr?: Record<string, number>;
  hp?: number;
  hpMax?: number;
  coins?: number;
  /** what you dropped when you were last knocked out, until you have it back (core/lost.ts) */
  lost?: import('./lost').Lost | null;
  fruit?: number;
  /** fish in the basket, raw (f:) and cooked (c:), by kind (core/fish.ts) */
  fish?: Record<string, number>;
  /** little treasures in the pouch, by item code (core/finds.ts) */
  finds?: Record<string, number>;
  /** how worn each weapon is (core/wear.ts) */
  wear?: Record<string, number[]>;
  /** how many times each kind of weapon has been upgraded (core/rarity.ts) */
  up?: Record<string, number>;
  /** how many arrows are gone from the open pack, and whether your first bow here came with its packs yet (core/arrows.ts) */
  shot?: number;
  /** how many packs of arrows you carry, all in one place */
  bundles?: number;
  /** the camera and the map, if you have them: they take no place in your bag (core/tools.ts) */
  tools?: string[];
  quiver?: boolean;
  /** the rune merged into each weapon (core/runes.ts) */
  rune?: Record<string, 'fire' | 'ice' | 'wind' | 'earth'> | null;
  /** the keys on your ring: name, colour and how many, by id (area/keyring.ts) */
  keys?: Record<string, { n: string; c: string; q: number }>;
}

/** Your saved profile (save/profile.ts; stored as th_player). */
export interface Profile extends Kit {
  id: string;
  username: string;
  app: Appearance;
  level: number;
  xp: number;
  created?: number;
  visited: Record<string, any>;
  ward: Record<string, string[]>;
  wNew: string[];
  inv: (string | null)[];
  /** Counters that older saves may not have yet: always read them with `|0`. */
  invV: number;
  tipN: number;
  thomasMail: number;
  fenceC: number;
  /** What stays with each island you've been on, by its code (core/onekit.ts ISLE). */
  kits?: Record<string, Kit>;
  /** Your own things, and the island they were last on, while you try an area out in the world maker with a kit of its own. */
  mine?: { kit: Kit; at: string | null } | null;
  /** The islands' separate kits have been put together (core/onekit.ts). */
  oneKit?: boolean;
  kitCode?: string | null;
  /** Rewards unlocked at the bank, on all your islands (core/bankrewards.ts). */
  won?: string[];
  /** Color stripes bought or won from a boss, on all your islands (core/stripes.ts). */
  stripes?: string[];
  set: { sound: boolean; keepBag: boolean; /** attacking an enemy locks on to it */ autoLock?: boolean; /** notes large in the middle instead of small on the left */ bigPop?: boolean; [k: string]: any };
  friends?: any[];
  /** Removed when the profile loads (old saves had it). */
  bag?: unknown;
  hint?: Record<string, any>;
  /** The highest level reached on any island, as shown (save/profile.ts bestLv). */
  best?: number;
  /** The highest level reward you've looked at (ui/rewards.ts). */
  rwSeen?: number;
  objC?: Record<string, string>;
  fenceRot?: number;
  lampC?: number;
  treeRot?: number;
  gotSuit?: boolean;
  hallTried?: boolean;
  /** Friends with Sam before that went per island (core/sam.ts). */
  samWas?: boolean;
  coins?: number;
  hp?: number;
  hpMax?: number;
  /** combat: fruit carried (0 to 5, in one inventory slot) */
  fruit?: number;
  /** fish in the basket, raw (f:) and cooked (c:), by kind (core/fish.ts) */
  fish?: Record<string, number>;
  /** little treasures in the pouch, by item code (core/finds.ts) */
  finds?: Record<string, number>;
  /** the painted parts of each area's map, by island and area (core/painted.ts) */
  maps?: Record<string, Painted>;
  /** player traits: skill points spent on each (hp, str, dex, acc, luck), for good */
  tr?: Record<string, number>;
  /** The animal that follows you, on every island, and how far you've got with today's wild ones (core/wild.ts). */
  pet?: Pet | null;
  /** Has ever befriended an animal, whatever became of it (core/unlocks.ts). */
  tamed?: boolean;
  /** How many animals you've befriended, the worlds you've been to, and the things for your house that have opened up. All for good (core/homewares.ts). */
  petsMade?: number;
  worlds?: string[];
  wares?: string[];
  /** Races on every island: your best time, how often you've won, and whether you have the prize for your first win (core/races.ts). */
  races?: Record<string, { t: number; wins: number; got?: boolean }>;
  /** Today's favors for villagers, by island and villager (town/favors.ts). */
  favors?: { d: number; got: Record<string, { n: number; done?: boolean }> };
  /** The fishing contest you're in, or were last: your points, when it ends, the fish you've kept, and whether you've had your prize and the loan of a pole (world/visits.ts). */
  contest?: { id: string; pts: number; to: number; fish?: string[]; paid?: boolean; pole?: boolean };
  met?: Met;
  /** Your animals in the shelter's stalls. Like `pet`, they're yours on every island (core/wild.ts). */
  boarded?: Stalls;
  /** hats, colors, knives and badges for your animal that you've had a look at (ui/petwear.ts) */
  petSeen?: string[];
  /** lifetime totals over all your islands (core/deeds.ts) */
  life?: Record<string, number>;
}

/** You: your character and how you're moving (entities/player.ts makeMe). */
export interface LocalPlayer {
  /** On a hillside (area/walk.ts): holding on to a wall (and moving along it), sliding down one and how fast, a moment before you can grab again, and which way the wall faces. */
  cl?: boolean; clM?: boolean; /** up on an object: a rock, a roof */ up?: boolean; /** pulling yourself up onto something this high */ hang?: number | null; slide?: boolean; sl?: number; regrab?: number; /** jumping up a wall: metres still to go, seconds until the next, and how far up this frame took you */ leap?: number; leapT?: number; rise?: number; wallX?: number; wallZ?: number; wallS?: number;
  /** Where you were last frame, and metres fallen so far. */
  last?: { x: number; y: number; z: number }; drop?: number;
  /** how far into a run you are (core/pace.ts): .4 setting off, 1 at full speed, up to 1.5 with Shift; and whether reaching full speed has kicked up its dust */
  runK?: number; dusted?: boolean;
  /** how far you've slipped under, out of energy in the water */
  sink?: number;
  c: Char;
  pos: THREE.Vector3;
  yaw: number;
  jy: number;
  vy: number;
  land: number;
  wx?: number;
  wz?: number;
  sit?: any;
  by?: any;
  /** Seated camera: look-around angle and pitch. */
  sc?: { a: number; p: number };
  spl?: number;
  /** The double jump is used up. */
  dbl?: boolean;
  comboQ?: any;
  lastAxe?: number;
}

/** Someone on the island: you, another player, or an offline demo friend (net/room.ts netAdd). */
export interface Member {
  id: string;
  you?: boolean;
  name?: string;
  joined?: number;
  waveCD?: number;
  [k: string]: any;
}

/** Island-wide build state (world/fence.ts setCivic). */
export interface Civic {
  th: { x: number; z: number; [k: string]: any } | null;
  thReady: boolean;
  objs?: any[];
  npc?: Record<string, any>;
  /** Kinds of building the island has ever had, and world bosses its people have beaten (core/unlocks.ts). */
  had?: string[];
  /** What's been dug up and goes back up for free, how many of each (core/prices.ts). */
  spare?: Record<string, number>;
  /** Who owns which of Sailor Sam's boats, by player (core/boatshop.ts). */
  own?: Record<string, string[]>;
  /** How each islander's house is furnished, by their id (core/homewares.ts). */
  rooms?: Record<string, import('./homewares').Home | null>;
  wins?: string[];
  /** What's been given to the museum, and by whom (core/museum.ts). */
  museum?: import('./museum').Gifts;
  dock?: any;
  notes?: any[];
  /** The painted flag (core/flag.ts), or '' for none. */
  flag?: string;
  npcNoteAt?: number;
  npcUsed?: any;
  fence?: Record<string, any>;
  /** Villagers living here, by id, and the day they last fancied something new (core/villagers.ts). */
  folk?: Record<string, Villager>;
  folkDay?: number;
}

/** The island you're on (flow/flow.ts enter, net/room.ts). */
export interface Island {
  code: string;
  name: string;
  seed: number;
  owner?: string;
  title?: string;
  remote?: boolean;
  members?: Record<string, any>;
  last?: number;
  items?: any[];
  civic?: any;
}

/** A town meeting in the hall (town/meeting.ts). */
export interface Hall {
  by: string;
  name?: string;
  role?: string;
  seats: any[];
  phase: string;
  t: number;
  t0: number;
  talk: number;
  orbit: number;
  floor: string;
  at?: any;
  base?: any;
  spot?: any;
  vote?: any;
  welcome?: { id: string; [k: string]: any } | null;
}

/** Thomas the cat (entities/thomas.ts). */
export interface ThomasState {
  c: Char;
  path: any;
  pos: THREE.Vector3;
  yaw: number;
  talk: number;
  flee: number;
  cat: boolean;
  /** Following, chasing and listening. */
  fol?: { q: any; [k: string]: any } | null;
  folMv?: boolean;
  folSp?: number;
  lagT?: number;
  /** Seconds he's behind on his walk, and out in a boat. */
  off?: number;
  sea?: boolean;
  chasedMe?: number;
  scaredOf?: any;
  nearQ?: any;
  listen?: number;
  listenTo?: any;
  talkYaw?: number;
  /** What he's saying: the open dialogue pages, a pinned line, and yelling. */
  pages?: any[] | null;
  sticky?: any;
  mim?: boolean;
  yell?: number;
  lastYell?: string;
  lastNew?: number;
  waveCD?: number;
  col?: { x: number; z: number; r: number; cat?: boolean };
  sit?: any;
  by?: any;
  /** He's in his house: out of sight, unless you're in there too. */
  in?: boolean;
}

/** A house, the town hall or Thomas's home on the island (world/houses.ts, world/townhall.ts). */
export interface Building {
  x: number;
  z: number;
  rot?: number;
  g: THREE.Group;
  /** It's the town hall. */
  townhall?: boolean;
  /** Colours and the parts that get recoloured. */
  col?: any;
  wall?: any;
  roof?: any;
  /** Its floating name label (a DOM element over the canvas) and that label's last measured size. */
  lab: HTMLElement;
  lw?: number;
  lh?: number;
  /** Its colliders, mailbox and door key. */
  mail?: any;
  mb?: any;
  hk?: string;
  /** Thomas's or another helper's home: whose it is. */
  npc?: string;
  /** A villager's shop: whose, what they do, and its look. */
  shop?: string;
  trade?: Trade;
  v?: ShopLook;
  /** Thomas's or a villager's house: its style. */
  look?: HomeLook;
  /** How far in front of its middle you come out, and what to tidy away then. */
  out?: number;
  left?: () => void;
  sig?: string;
}

/** The town hall: a building with its own colliders. */
export interface TownHall extends Building {
  townhall: true;
  nohit?: boolean;
  cols: any[];
  /** The label floats at this height over the hall. */
  lab: HTMLElement & { y: number };
}
