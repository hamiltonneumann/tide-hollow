// Camera settings that the camera owns but other parts of the game nudge (zoom buttons, menus, events).

export const view = {
  /** Extra tilt the player adds (look up/down), in radians. */
  camPitch: 0,
  /** Zoom factor the player picks with + and −. */
  camZoom: 1,
  /** Jump straight to the next shot instead of easing (entering or leaving a home). */
  camSnap: false,
  /** Seconds of screen shake left (tree shake, thunder...). */
  camShake: 0,
  /** debug only (?debug): adjusts the camera after the game places it */
  hook: null as null | ((c: any) => void),
  /** The bow: how far into the low over-the-shoulder camera (0 to 1), how far into aiming (0 to 1), and where it looks. */
  low: 0,
  aim: 0,
  aimYaw: 0,
  aimPitch: 0,
  /** The world maker's own camera while it's open, and the spot it looks at (the grass and shadows gather there). */
  maker: null as null | ((c: any, dt: number) => void),
  /** Up close with a boarded animal: the middle of the two of you (pencam.ts). */
  pen: null as null | { x: number; y: number; z: number },
  /** You're holding up what you caught, or you leveled up: your spot, while the camera is on you (catchcam.ts). side: how far left of the middle you are, as a part of half the picture. */
  show: null as null | { x: number; y: number; z: number; side?: number },
  /** A cutscene (world/film.ts) decides where the camera is. */
  film: null as null | ((c: any) => void),
  /** Where the picture was when a cutscene ended: the game's own camera glides on from there. t: seconds since; len: how long it takes. */
  glide: null as null | { p: any; q: any; t: number; len?: number },
  /** What the sun's shadows gather round instead of you (the ship, as it sails). */
  shade: null as null | { x: number; z: number },
  focus: null as null | { x: number; y: number; z: number },
  /** The sea chart covers the menu: the world behind it isn't drawn. */
  chart: false,
  /** Which way the outdoor camera faces, in radians (0 = the usual view, looking north). It follows the way you run. */
  yaw: 0,
  /** The frame your stick and keys are read in. While you hold a direction it eases smoothly round to the camera,
   *  so holding right curves you gently round as the camera follows; let go and it matches the camera at once. */
  inYaw: 0,
  /** The direction you were last pushing, on screen (radians), or null while you push nothing. */
  inS: null as null | number,
  /** Locked on: how far round to the side of you both the camera sits, in radians (0 = right behind you). */
  side: 0,
  /** Seconds left of a quicker catch-up after you push a new direction. */
  inFast: 0,
  /** The stranger you've locked on to (its position), or null: the camera keeps you both in view. */
  lock: null as null | { x: number; z: number },
  /** A boss you're fighting, and how tall it is: the camera stands further back and higher, so all of it fits (0 to 1 in bigK). */
  big: null as null | { x: number; z: number; h: number },
  bigK: 0,
  /** How far into the locked-on view (0 to 1). */
  lockK: 0,
  /** How far you've tilted the outdoor camera with a drag: up to -0.5 (lower, more horizon) or 0.6 (higher, looking down). It eases home as you run. */
  tilt: 0,
  /** When a drag last turned the camera (ms); the follow rules hold off for a moment so they never fight your finger. */
  dragT: 0,
  /** Field of view for the current screen shape (wider on tall screens). */
  baseFov: 42,
};
