// The camera shots a conversation is filmed in (hamilton 2026-12-26): a close-up first, and the camera never stops
// moving. It cuts to another angle on its own rhythm, whatever the words are doing. Every shot leaves the same small gap
// over their head, and is loose enough to take in their hands (hamilton 2026-12-28). Whoever is talking stays on the left of the picture, so the words
// have the right side to themselves. Plain numbers and no imports from the scene, so it can be tested on its own.

/** Angles in radians, distances in metres for someone of the usual size. */
export interface Shot {
  /** How far round from where they face, and to which side: 1 their left, -1 their right, 0 whichever is free. */
  turn: number; side: 0 | 1 | -1;
  /** From the lens to their head, and how far over it the lens is. */
  dist: number; up: number;
  /** How tall a view, in degrees. */
  fov: number;
  /** Where they stand in the picture: 0 the left edge, 1 the right. */
  x: number;
  /** Seconds until the cut, and what it does until then: the part of the distance it moves in by, how far it swings round, how far it climbs. */
  hold: number; push: number; swing: number; rise: number;
  /** You're in it too, seen from behind. */
  both?: boolean;
}
export const SHOTS: Shot[] = [
  { turn: .45, side: 0, dist: 3.95, up: .3, fov: 26, x: .26, hold: 7.5, push: .14, swing: -.2, rise: -.1 }, // the close-up
  { turn: .57, side: 1, dist: 4.7, up: .95, fov: 29, x: .37, hold: 6.5, push: .06, swing: -.11, rise: -.15, both: true }, // over your shoulder
  { turn: .7, side: 0, dist: 3.9, up: -.15, fov: 25, x: .25, hold: 7, push: .04, swing: -.36, rise: .12 }, // low, sliding past them
  { turn: .12, side: 0, dist: 3.9, up: .08, fov: 25, x: .27, hold: 5.5, push: .1, swing: .14, rise: .05 }, // nearly face to face
  { turn: 1.05, side: 0, dist: 4.4, up: .9, fov: 28, x: .27, hold: 8, push: .1, swing: -.36, rise: -.35 }, // from the side, further back
];
/** The gap over their head, as a part of the picture's height: neither cropped nor sunk down the frame. */
export const HEADROOM = .13;
/** From the middle of the face down to the fingertips of hanging arms, for someone of the usual size: every shot reaches that far. */
export const HANDS = .68;
export interface P3 { x: number; y: number; z: number }
export interface Framed { shot: Shot; /** which side of them it's on (1 or -1), and its direction from them */ side: number; a: number; dist: number; up: number; fov: number }

/** Where the lens is, t seconds into a shot of a head at h (u: how big they are, 1 the usual). A steady move, still going when it cuts. */
export function lens(f: Framed, h: P3, u: number, t: number): P3 {
  const k = Math.min(1, t / f.shot.hold), a = f.a + f.shot.swing * k * f.side, d = f.dist * (1 - f.shot.push * k);
  return { x: h.x + Math.sin(a) * d, y: h.y + f.up + f.shot.rise * u * k, z: h.z + Math.cos(a) * d };
}
/** How far up to slide the picture (as a part of its height) so the top of their head sits HEADROOM below its edge. away: how far off
 *  the lens is along the ground; over: how far it is above the face it's aimed at; top: from there to the top of their head. */
export function slide(away: number, over: number, top: number, fov: number): number {
  return .5 - away * top / (away * away + over * over - over * top) / Math.tan(fov * Math.PI / 360) / 2 - HEADROOM;
}
/** Moving in from d to n metres, how tall a view keeps them the same size. */
const same = (fov: number, d: number, n: number): number => 2 * Math.atan(Math.tan(fov * Math.PI / 360) * d / n) * 180 / Math.PI;
/** What to try when something is in the way: further round, then from higher up (over a shop counter). */
const AS_IS = [[0, 0]], NUDGES = [[0, 0], [.3, 0], [0, .5], [.3, .8]];
/** The widest the lens goes when there's no room to stand back. */
const WIDE = 60;
/** The next shot after the last one (null: the opening one). face: which way they look; gap: how far off you stand; room: how far the lens
 *  can go that way before something is in the way (Infinity: all clear). Shots there's no room for are passed over. */
export function choose(last: Shot | null, face: number, gap: number, u: number, aspect: number, room: (a: number, dist: number, up: number) => number): Framed {
  const n = last ? SHOTS.indexOf(last) + 1 : 0, far = Math.min(1.7, Math.max(1, 2.17 / aspect)); let best: Framed | null = null, most = -1;
  for (let i = 0; i < SHOTS.length - (last ? 1 : 0); i++) { // never the same one twice running
    const s = SHOTS[(n + i) % SHOTS.length]; if (s.both && (gap < 1.1 || gap > 2.3)) continue;
    const first = n % 2 ? 1 : -1;
    for (const side of s.side ? [s.side] : [first, -first]) for (const [more, lift] of s.both ? AS_IS : NUDGES) {
      const a = side * (s.turn + more), want = s.dist * u * far, up = (s.up + lift) * u, free = Math.min(want, ...[0, .5, 1].map(k => room(face + a + side * s.swing * k, want, up + s.rise * u * k))), part = free / want;
      const f = { shot: s, side, a: face + a, dist: free, up, fov: same(s.fov, want, free) };
      if (part >= .999 || (!s.both && f.fov <= 40)) return f;
      if (!s.both && part > most) { most = part; best = f; }
    }
  }
  const b = best!, want = b.shot.dist * u * far, dist = Math.max(b.dist, want * Math.tan(b.shot.fov * Math.PI / 360) / Math.tan(WIDE * Math.PI / 360));
  return { ...b, dist, fov: same(b.shot.fov, want, dist) };
}
