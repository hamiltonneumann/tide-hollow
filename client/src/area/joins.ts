// Pieces that click together (hamilton 2026-12-21): walls, gates, towers and fences end to end, docks into piers, blocks and steps into buildings.
// Each piece has joints on its edges. A joint meets another of the same family face to face, and walls can also turn a corner there.
import type { AreaObj } from './doc';

type Family = 'wall' | 'road' | 'dock' | 'step';
/** A joint in the piece's own space. a is the way it faces (0 is the front, +z), y the height that has to line up, t how thick the piece is there. */
export interface Joint { f: Family; x: number; z: number; a: number; y: number; t: number }
const E = Math.PI / 2, j = (f: Family, x: number, z: number, a: number, y = 0, t = 0): Joint => ({ f, x, z, a, y, t });
const ends = (f: Family, w: number, y = 0, t = 0) => [j(f, w, 0, E, y, t), j(f, -w, 0, -E, y, t)];
const sides = (f: Family, u: number, v: number, y: number) => [...ends(f, u, y), j(f, 0, v, 0, y), j(f, 0, -v, Math.PI, y)];
/** A round tower takes a wall from any of eight ways. */
const round = (r: number) => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return j('wall', Math.sin(a) * r, Math.cos(a) * r, a); });
export const JOINTS: Record<string, Joint[]> = {
  castlewall: ends('wall', 2, 0, 1), castlegate: [...ends('wall', 3.05), j('road', 0, .6, 0), j('road', 0, -.6, Math.PI)], castletower: round(1.2), drawbridge: [j('road', -2.6, 0, -E)], // the end with the winch posts goes to the gate
 
  wall: ends('wall', .98, 0, .5), gate: ends('wall', 2), tower: round(.85), torii: ends('wall', 1.85), netfence: ends('wall', 1.5), shoji: ends('wall', 1.27),
  dock: [...ends('dock', 8, .42), ...[-6, -3, 0, 3, 6].flatMap(x => [j('dock', x, 1.5, 0, .42), j('dock', x, -1.5, Math.PI, .42)])], fishdock: sides('dock', 2, 1, .06),
  platform: sides('step', 1.5, 1.5, 1), block: sides('step', 1, 1, 1), stairs: [j('step', 1, 0, E, 1), j('step', -1, 0, -E, 0)],
};
/** Walls, gates and towers keep people out, so nobody jumps over them: otherwise a locked gate would mean nothing. */
export const BARRIER = (k: string): boolean => !!JOINTS[k]?.some(q => q.f === 'wall');
const ROUND = new Set(['castletower', 'tower']);
/** These turn themselves to fit. */
const FREE = new Set([...ROUND, 'drawbridge']);

export interface Join { x: number; z: number; r: number; /** its height above where it would rest by itself */ up: number; /** where the two meet */ at: { x: number; z: number } }
const norm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const spin = (x: number, z: number, r: number, s: number) => ({ x: (x * Math.cos(r) + z * Math.sin(r)) * s, z: (z * Math.cos(r) - x * Math.sin(r)) * s });

/** Where a piece held at x, z would click onto one of the others, or null if none is close enough. rest gives the height a piece of that kind sits at. */
export function findJoin(o: { i?: string; k: string; x: number; z: number; r?: number; s?: number }, others: AreaObj[], rest: (k: string, x: number, z: number) => number): Join | null {
  const mine = JOINTS[o.k]; if (!mine) return null;
  const s = o.s || 1, r0 = o.r || 0, free = FREE.has(o.k), near = others.filter(q => q.i !== o.i && JOINTS[q.k] && Math.hypot(q.x - o.x, q.z - o.z) < 19 * Math.max(1, s, q.s || 1));
  let best: Join | null = null, cost = 1e9;
  for (const q of near) for (const b of JOINTS[q.k]) {
    const qs = q.s || 1, qr = q.r || 0, bp = spin(b.x, b.z, qr, qs), bx = q.x + bp.x, bz = q.z + bp.z;
    for (const a of mine) {
      if (a.f !== b.f) continue;
      const straight = b.a + qr + Math.PI - a.a, off = norm(r0 - straight), bends = a.f === 'wall' && !free && !ROUND.has(q.k);
      const d = bends ? Math.round(off / (Math.PI / 4)) * Math.PI / 4 : 0; if (Math.abs(d) > E + .01 || (!free && Math.abs(off - d) > (ROUND.has(q.k) ? Math.PI / 8 : Math.PI / 4) + .01)) continue;
      const r = straight + d, out = a.a + r, dig = b.t * qs / 2 * Math.abs(Math.sin(d)), ap = spin(a.x, a.z, r, s); // round a corner it reaches into the other piece, so no notch is left outside
      const x = bx + Math.sin(out) * dig - ap.x, z = bz + Math.cos(out) * dig - ap.z, move = Math.hypot(x - o.x, z - o.z), c = move + Math.abs(free ? off : off - d) * .3 + Math.abs(d) * .05;
      if (move > 1.7 + Math.min(1.3, Math.hypot(a.x, a.z) * s * .3) || c >= cost) continue;
      if (near.some(n => n.k === o.k && Math.hypot(n.x - x, n.z - z) < .5 && Math.abs(Math.sin(norm((n.r || 0) - r))) < .5)) continue; // one of these is there already
      const up = rest(q.k, q.x, q.z) + (q.y || 0) + b.y * qs - a.y * s - rest(o.k, x, z);
      const ok = a.f === 'step' ? Math.abs(up) < 15 : up < 2 && up > -3; // on a steep hill a wall steps with the ground instead of hanging in the air
      cost = c; best = { x: r2(x), z: r2(z), r: r2(((r % (E * 4)) + E * 4) % (E * 4)), up: ok && Math.abs(up) > .02 ? r2(up) : 0, at: { x: bx, z: bz } };
    }
  }
  return best;
}
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The nearest neat angle: every 15 degrees. */
export const neat = (r: number) => { const q = Math.PI / 12, k = ((Math.round(r / q) % 24) + 24) % 24; return r2(k * q); };
/** Which way counts as the front, for the few pieces where it isn't +z: steps point uphill. */
export const FRONT: Record<string, number> = { stairs: E, drawbridge: E };
