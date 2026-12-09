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
  /** The town meeting in the hall, while one is on. */
  hall: any;
  /** Built rooms (scene groups) for a home and the town hall, made once on first visit. */
  roomG: any;
  hallG: any;
  /** The paper map is open. */
  mapOpen: boolean;
  /** Character builder: how far you've spun the preview, and the look being edited. */
  cYaw: number;
  A: any;
  /** Something being placed (a building, sign or object) and the permit being placed, if any. */
  placing: any;
  hp: any;
  /** Things you bump into, and the island's trees. */
  colliders: any[];
  trees: any[];
  /** Placed objects (lamps, fountains, bridges...) with their scene groups. */
  objList: any[];
  /** The town hall once built; players' homes and Thomas's, by id. */
  townhall: any;
  houses: Record<string, any>;
  npcHouses: Record<string, any>;
  /** Screen: true when the game is turned sideways on a portrait screen; the measured viewport; the safe-area top inset. */
  ROT: boolean;
  VW: number;
  VH: number;
  SAFE_T: number;
  /** The shared felt-wool canvas, made the first time something felted is drawn. */
  FELT: any;
  /** Every place you can sit or lie in the rooms that are built: {x, z, y, yaw, room, furn, lie}. */
  seatSpots: any[];
  /** Island map redraw counter; the walkable paths Thomas follows; painted ground cells ("x,z" -> kind); tree edits {rm, add}. */
  mapV: any;
  pathSet: any;
  gOv: any;
  treeEd: any;
  /** Island scenery: fence cells, mesh and colliders; placed-object index key; the sand-path mesh; the dock's start and group. */
  fenceMap: any;
  fenceG: any;
  fenceCols: any;
  objKey: any;
  pathMesh: any;
  DOCK0: any;
  dockG: any;
  /** Buttons and taps: the last fast tap (time, place) and the button being pressed. */
  fastT: any;
  fastXY: any;
  pressedEl: any;
  pressedId: any;
  /** Homes and rooms: the home-door timer, the town hall's colliders, notice-board colour, mail count. */
  homeT: any;
  hallCols: any;
  nbColor: any;
  mailN: any;
  /** Photos: the snapshot queue and cooldown, the album, the one open, the delete armed. */
  snapQ: any;
  snapCD: any;
  photos: any;
  curPhoto: any;
  delArm: any;
  /** UI: map marker, pocket snapshot, delete-island code and callback, customizer tab, sign being edited, dropped items. */
  mark: any;
  invSnap: any;
  delCode: any;
  delFn: any;
  cTab: any;
  signEdit: any;
  drops: any;
  /** Render resolution right now (drops on slow frames). */
  prNow: any;
}

export const game: GameState = {
  mode: 'load', paused: false, P: null, island: null, me: null, party: [], bots: [], hostId: null,
  indoor: null, RM: null, T: 0, touchMode: false, thomas: null, civic: null,
  S: { a: 0, b: 0, c: 0 }, dock: null, bridges: [],
  hall: null, roomG: null, hallG: null, mapOpen: false, cYaw: 0, A: null, placing: null, hp: null,
  colliders: [], trees: [], objList: [], townhall: null, houses: {}, npcHouses: {},
  ROT: false, VW: 0, VH: 0, SAFE_T: 0, FELT: null, seatSpots: [],
  mapV: undefined, pathSet: undefined, gOv: undefined, treeEd: undefined,
  fenceMap: undefined, fenceG: undefined, fenceCols: undefined, objKey: undefined, pathMesh: undefined, DOCK0: undefined, dockG: undefined,
  fastT: undefined, fastXY: undefined, pressedEl: undefined, pressedId: undefined,
  homeT: undefined, hallCols: undefined, nbColor: undefined, mailN: undefined,
  snapQ: undefined, snapCD: undefined, photos: undefined, curPhoto: undefined, delArm: undefined,
  mark: undefined, invSnap: undefined, delCode: undefined, delFn: undefined, cTab: undefined, signEdit: undefined, drops: undefined,
  prNow: undefined,
};
