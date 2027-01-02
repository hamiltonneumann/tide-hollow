// Areas: places hamilton builds in the world maker. This leaf module holds the area you're in right now (if any), so the
// ground, movement, combat and camera code can ask about it without importing the rest of the area code.
import { GN, GO } from '../world/ground';
import type * as THREE from 'three';
import type { AreaDoc, AreaNpc, AreaObj } from './doc';
import type { Landing } from './landing';

/** A flat or sloping surface to walk on, above the ground: a platform or a flight of steps. Half sizes; the top rises from y0 to y1 along its length (u). */
export interface Deck { x: number; z: number; c: number; s: number; hu: number; hv: number; y0: number; y1: number }

/** Something standing in the area right now. */
export interface Live {
  /** Which object it is, for objects. */
  k?: string;
  id: string; sig: string; kind: 'obj' | 'npc' | 'door' | 'chest' | 'zone'; g: THREE.Object3D; x: number; z: number;
  /** Puts it back on the ground after the ground moved. */
  seat: () => void;
  gone: () => void;
  tick?: (t: number) => void;
  /** Its height and half its width, measured the first time it matters (play.ts). */
  top?: number; wide?: number;
  /** Its tree, if it is one, and whether it may be drawn together with others like it (batch.ts). */
  tree?: any; batch?: boolean;
  /** Solid enough to jump up onto: rocks, logs, roofs. Not flowers, and not trees. */
  solid?: boolean;
  /** Its size, for hiding small things far away. */
  r: number;
  /** Its padlock (and a gate's bars), if it has a lock: showLock in build.ts. */
  lock?: { g: THREE.Object3D; cols: any[]; high: number; shut: boolean; /** 0 up, 1 sunk away */ k: number };
  /** A way in: a building with a door that leads somewhere, or a gate with a lock, and the spot in front of it. */
  way?: { o: AreaObj; gate: boolean; x: number; z: number };
}
export interface LiveNpc extends Live { /** which way they face at their work, once it's been looked up */ face?: number; d: AreaNpc; c: any; pos: THREE.Vector3; yaw: number; sit: any; talk: number; /** what you bump into, unless they walk about */ col: any; /** back to sitting, dancing or waving */ pose: () => void; /** up on something, or on the way down (perch.ts); undefined until the area comes to life */ up?: Up | null }

export const AREA = {
  /** The Hollow has called up a storm (entities/bossmagic.ts). */
  storm: false,
  /** True while an area (not an island) is the ground under your feet. */
  on: false,
  doc: null as AreaDoc | null,
  /** Where the pirate ship ties up here, if it can get in. */
  land: null as Landing | null,
  /** You came on the ship, not through a door: it sails in with you aboard. */
  bySea: false,
  /** on the way home from the dungeon: you come out of the cave (world/cave.ts) */
  fromCave: false,
  /** The area's id on the server; empty while it's only being tested. */
  id: '',
  /** Goes up whenever the area's enemies need setting out again. */
  rev: 0,
  /** Trying it out from the maker: nothing is sent, and leaving goes back to the maker. */
  test: false,
  /** Building in the maker with the working light on: always a bright late morning. */
  lit: false,
  /** The building whose shop you're standing in, or ''. */
  shop: '',
  /** What leaving does while testing. */
  leave: null as null | (() => void),
  /** Ground height at every cell corner, in metres. */
  h: new Float32Array((GN + 1) * (GN + 1)),
  /** Ground kind of every cell (the G_ codes in terrain.ts). */
  g: new Uint8Array(GN * GN),
  /** Water surface height over every cell, or NO_WATER. The sea isn't in here. */
  w: new Float32Array(GN * GN),
  /** The same, spread one cell past its edge so the water meets the bank (area/build.ts settleLakes). This is the one that's drawn and swum in. */
  wd: new Float32Array(GN * GN).fill(-99),
  decks: [] as Deck[],
};
/** The no-weapon zones round about (play.ts keeps this in step with the area). */
export const PEACE: { x: number; z: number; rad: number }[] = [];
/** Is this spot in a no-weapon zone? Nobody draws a blade, picks a fight or gets hurt there. */
export const inPeace = (x: number, z: number): boolean => PEACE.some(p => Math.hypot(x - p.x, z - p.z) < p.rad);
export const NO_WATER = -99, SEA_Y = -.45;
/** How far from the middle you can walk or swim. */
export const areaEdge = (): number => GO - 2;
/** Fresh arrays for an area n cells across (world/terrain.ts setGrid). */
export function areaArrays(n: number): void { AREA.h = new Float32Array((n + 1) * (n + 1)); AREA.g = new Uint8Array(n * n); AREA.w = new Float32Array(n * n); AREA.wd = new Float32Array(n * n).fill(NO_WATER); }
/** Steeper than this (metres up per metre along) and you can't walk up it. */
export const MAX_SLOPE = 1.25;
/** The biggest step up you take without jumping. */
export const STEP_UP = .55;

/** The water surface at a spot (a lake's, or the sea's where there is one), or NO_WATER. */
export function waterAt(x: number, z: number): number {
  if (x > 900) return NO_WATER; // rooms are out there, below the sea
  const i = Math.floor(x) + GO, j = Math.floor(z) + GO, sea = AREA.doc && AREA.doc.sea ? SEA_Y : NO_WATER;
  return i < 0 || j < 0 || i >= GN || j >= GN ? sea : Math.max(sea, AREA.wd[j * GN + i]);
}
/** Someone in a shop you're not in. All the shops share one room, so everybody else's keeper has to be left out. */
export const elsewhere = (d: AreaNpc): boolean => !!d.in && d.in !== AREA.shop;
/** The top of the platform or steps at a spot, or null. */
export function deckY(x: number, z: number, decks = AREA.decks): number | null {
  let top: number | null = null;
  for (const d of decks) {
    const dx = x - d.x, dz = z - d.z, u = dx * d.c - dz * d.s, v = dx * d.s + dz * d.c;
    if (Math.abs(u) > d.hu || Math.abs(v) > d.hv) continue;
    const y = d.y0 + (d.y1 - d.y0) * (u / d.hu + 1) / 2;
    if (top === null || y > top) top = y;
  }
  return top;
}
/** How someone off the ground is doing: how high their feet are, how fast they're falling and from where, and what's under them. */
export interface Up { y: number; vy: number; from: number; top: number; x: number; z: number; t: number }
/** What there is to stand on besides the ground, no higher than y: rocks, logs, roofs. perch.ts fills this in. */
export const TOPS = { at: (_x: number, _z: number, _y: number): number => -1e9 };
