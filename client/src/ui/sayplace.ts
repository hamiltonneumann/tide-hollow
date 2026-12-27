// Where a speech bubble goes: over the speaker's head if there's room up there, and beside it if not (hamilton 2026-12-27: a
// greeting in a shop sat right on top of the shopkeeper). Plain numbers in screen pixels, so it can be tested on its own.

/** A head on the screen: the middle of the face, where a bubble over it ends, and half its width. */
export interface Head { x: number; y: number; over: number; r: number }
/** The screen, and the boxes in its top corners: how far in and down they reach. */
export interface Screen { w: number; h: number; left: number; leftDown: number; right: number; rightDown: number }
/** The bubble's middle and bottom, and where its tail is: which edge it's on, and how far along it. */
export interface Spot { x: number; y: number; tail: 'down' | 'left' | 'right'; at: number }

const EDGE = 8, GAP = 15;
/** The name on its corner sticks out this far above it. */
const PILL = 16;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** was: where its tail was a moment ago, so it doesn't flicker between the two as the camera moves. */
export function place(p: Head, w: number, h: number, s: Screen, was: Spot['tail'] = 'down'): Spot {
  /** The highest a bubble from x0 to x0 + w may start, clear of the corner boxes. */
  const roof = (x0: number): number => PILL + Math.max(EDGE, x0 < s.left + EDGE ? s.leftDown + EDGE : 0, x0 + w > s.right - EDGE ? s.rightDown + EDGE : 0);
  const x0 = clamp(p.x - w / 2, EDGE, Math.max(EDGE, s.w - EDGE - w));
  if (p.over - h >= roof(x0) + (was === 'down' ? 0 : 10)) return { x: x0 + w / 2, y: p.over, tail: 'down', at: clamp(p.x - x0, 20, w - 20) };
  const onRight = p.x + p.r + GAP, onLeft = p.x - p.r - GAP - w, fitsR = onRight + w <= s.w - EDGE, fitsL = onLeft >= EDGE, right = was === 'right' && fitsL ? false : fitsR || (!fitsL && p.x < s.w / 2);
  const b0 = clamp(right ? onRight : onLeft, EDGE, Math.max(EDGE, s.w - EDGE - w)), top = clamp(p.y - h / 2, roof(b0), Math.max(roof(b0), s.h - EDGE - h));
  return { x: b0 + w / 2, y: top + h, tail: right ? 'left' : 'right', at: clamp(p.y - top, 16, h - 16) };
}
