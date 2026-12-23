// Where the pirate ship lies at an island, for whoever asks about the ground, the camera and the water (terrain.ts reads
// this, so it imports next to nothing). world/ship.ts fills it in.
import type * as THREE from 'three';
import { deckY, type Deck } from '../area/state';

export const MOOR = {
  /** Its deck, then its gangplank. Empty while it's sailing, so nobody can stand on it. */
  decks: [] as Deck[],
  /** Keeps a spot inside its rails, except where the gangplank meets the deck. */
  inside: (x: number, z: number): [number, number] => [x, z],
  /** Its middle, wherever it is just now. */
  x: 0, z: 0,
  /** Masts and sails: they turn see-through while you're aboard, or when they're right in front of the camera. */
  rig: null as THREE.Object3D | null,
};
/** The deck or gangplank under a spot, or null. */
export const shipY = (x: number, z: number): number | null => MOOR.decks.length ? deckY(x, z, MOOR.decks) : null;
/** Standing on the deck itself (the gangplank doesn't count). */
export const onDeck = (x: number, z: number): boolean => MOOR.decks.length > 0 && deckY(x, z, MOOR.decks.slice(0, 1)) !== null;
