// The game's shared, changing state: the values that most of the game reads and many parts change.
// It lives on one object so that modules split out of main.ts can read and set it
// (an imported `let` can't be reassigned from another module).
//
// Fields are typed loosely (any) for now; each gets a real type as the code that owns it moves out of main.ts.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type Mode = 'load' | 'title' | 'intro' | 'custom' | 'play' | string;

export interface GameState {
  /** What the game is doing: title screen, wake-up intro, character builder, playing... */
  mode: Mode;
  /** Menu open: the world keeps drawing but you don't move. */
  paused: boolean;
  /** Your saved profile: name, looks, level, pockets, kits, visited islands (saved to th_player). */
  P: any;
  /** The island you're on (null on the title screen before the background island loads). */
  island: any;
  /** You: your character, position and movement. */
  me: any;
  /** Everyone on the island including you, in arrival order (shown as the HUD's player boxes). */
  party: any[];
  /** The other characters on screen: other players (net) or simulated friends in the offline demo. */
  bots: any[];
  /** Player id of the host (whose clock sets the time of day). */
  hostId: string | null;
  /** The home or hall you're inside, or null outdoors. */
  indoor: any;
  /** The room layout in use (a home's room or the town hall's). */
  RM: any;
  /** Seconds since the game started (drives animations). */
  T: number;
  /** Touch controls are in use. */
  touchMode: boolean;
  /** Thomas, the island's helper, once he exists. */
  thomas: any;
  /** Island-wide build state: town hall, paths, dock, ground, trees. */
  civic: any;
  /** The island outline's three wave offsets, from the island seed (see world/terrain shapeF). */
  S: { a: number; b: number; c: number };
  /** Where the dock sits: position, rotation and its cos/sin, or null when there's none. */
  dock: { x: number; z: number; rot: number; c: number; s: number } | null;
  /** Placed bridges, with their deck shape (see world/terrain bridgeY). */
  bridges: any[];
}

export const game: GameState = {
  mode: 'load', paused: false, P: null, island: null, me: null, party: [], bots: [], hostId: null,
  indoor: null, RM: null, T: 0, touchMode: false, thomas: null, civic: null,
  S: { a: 0, b: 0, c: 0 }, dock: null, bridges: [],
};
