// Where the pirate ship ties up in an area (hamilton 2026-12-24: you always arrive by ship, and step off onto a dock).
// A Dock placed near the player start is used if the ship can reach its end; otherwise a new one goes on the nearest shore
// with deep, open water in front of it. Pure numbers in and out, so the tests and the world maker can ask too.
import type { AreaDoc, AreaObj } from './doc';

export interface Landing {
  /** The dock's landward end, and which way it runs out to sea: (c, -s). */
  x: number; z: number; r: number; c: number; s: number;
  /** A dock already there does the job; without one, dockObj has to be added. */
  own: boolean;
  /** Things floating where the ship goes, which make way for it. */
  away: string[];
}
/** The dock's length, how far past its end the ship's middle lies, and how much open water it needs beyond that to sail in. */
export const PIER = 16, BERTH = PIER + 3.6, LANE = 45;
const SEA = -.45, DEEP = -1.25, /** half the ship's length and width, with room to spare */ LONG = 7.5, BROAD = 3, /** how near the start a dock always counts as the one to use */ NEAR = 60;
/** These drift out of the way. */
const DRIFTS = new Set(['buoy', 'lily']);
/** The dock to add to the area when there's none to use. */
export const dockObj = (l: Landing): AreaObj => ({ i: 'shipdock', k: 'dock', x: l.x + l.c * PIER / 2, z: l.z - l.s * PIER / 2, r: l.r } as AreaObj);

type Doc = Pick<AreaDoc, 'n' | 'sea' | 'peaks' | 'start' | 'objs'> & { chests?: { x: number; z: number }[]; npcs?: { x: number; z: number }[] };
/** h: the height of every cell corner. Null when there's no way in by sea. */
export function landing(d: Doc, h: Float32Array): Landing | null {
  if (!d.sea) return null;
  const n = d.n, W = n + 1, O = n / 2, at = (x: number, z: number) => h[Math.max(0, Math.min(n, Math.round(z + O))) * W + Math.max(0, Math.min(n, Math.round(x + O)))];
  const inside = (x: number, z: number) => Math.abs(x) <= O && Math.abs(z) <= O, deep = (x: number, z: number) => (inside(x, z) || !d.peaks) && at(x, z) < DEEP;
  const docks = d.objs.filter(o => o.k === 'dock' && !(o.y! > .5)), people = [...(d.chests || []), ...(d.npcs || [])];
  // where you can walk to from the start, over land, shallows and docks
  const seen = new Uint8Array(W * W), plank = new Uint8Array(W * W);
  for (const o of docks) { const c = Math.cos(o.r || 0), s = Math.sin(o.r || 0); for (let u = -8; u <= 8; u += .5) for (let v = -1; v <= 1; v++) { const i = Math.round(o.x + u * c + v * s + O), j = Math.round(o.z - u * s + v * c + O); if (i >= 0 && j >= 0 && i <= n && j <= n) plank[j * W + i] = 1; } }
  const high = (k: number) => plank[k] ? Math.max(.42, h[k]) : h[k], first = Math.round(d.start.z + O) * W + Math.round(d.start.x + O), queue = [first]; seen[first] = 1;
  for (let q = 0; q < queue.length; q++) { const k = queue[q], i = k % W, y = high(k); for (const m of [i > 0 ? k - 1 : -1, i < n ? k + 1 : -1, k - W, k + W]) if (m >= 0 && m < W * W && !seen[m] && high(m) > SEA - .5 && Math.abs(high(m) - y) < 1.1) { seen[m] = 1; queue.push(m); } }

  /** Can the ship lie at a dock running from (x, z) towards r, and get there? What floats in its way, or null if it can't. */
  const room = (x: number, z: number, r: number, mine: Set<AreaObj>): string[] | null => {
    const c = Math.cos(r), s = Math.sin(r), p = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
    for (let u = BERTH - BROAD; u <= BERTH + BROAD; u += 1.5) for (let v = -LONG; v <= LONG; v += 1.5) if (!deep(...p(u, v))) return null;
    for (let u = BERTH + BROAD; u <= BERTH + LANE; u += 2) for (const v of [-3, 0, 3]) if (!deep(...p(u, v))) return null;
    const away: string[] = [];
    for (const o of d.objs) {
      if (mine.has(o)) continue; const dx = o.x - x, dz = o.z - z, u = dx * c - dz * s, v = dx * s + dz * c; if (u < -4 || u > BERTH + LANE + 9 || Math.abs(v) > LONG + 9) continue;
      const ship = o.k === 'pirateship', big = ship ? 6 : DRIFTS.has(o.k) ? 1 : 3 * Math.max(1, o.s || 1);
      const dock = u > -2 && u < PIER + 1 && Math.abs(v) < big * .5 + 1.5, berth = Math.abs(u - BERTH) < BROAD + big && Math.abs(v) < LONG + big, lane = u > BERTH && Math.abs(v) < 3.5 + big;
      if (ship && Math.hypot(u - BERTH, v) < 22 && !people.some(q => Math.hypot(q.x - o.x, q.z - o.z) < 6)) away.push(o.i); // a ship waiting there for show: the real one takes its place
      else if (dock || berth || lane) { if (DRIFTS.has(o.k)) away.push(o.i); else return null; }
    }
    return away;
  };
  const make = (x: number, z: number, r: number, own: boolean, away: string[]): Landing => ({ x, z, r, c: Math.cos(r), s: Math.sin(r), own, away });
  const far = (x: number, z: number) => Math.hypot(x - d.start.x, z - d.start.z);

  // a new dock would go at the shore you reach soonest
  const fresh = (): Landing | null => {
    for (const k of queue) {
      if (h[k] < -.05 || h[k] > .5 || plank[k]) continue; const i = k % W, x = i - O, z = (k - i) / W - O;
      if (h[k - 1] > -.1 && h[k + 1] > -.1 && h[k - W] > -.1 && h[k + W] > -.1) continue; // not at the water's edge
      for (let a = 0; a < 16; a++) {
        const r = a * Math.PI / 8, c = Math.cos(r), s = Math.sin(r); if (at(x + 3 * c, z - 3 * s) > SEA || at(x - 2 * c, z + 2 * s) < -.05 || at(x - 2 * c, z + 2 * s) > 1) continue;
        let low = true; for (let u = 1; u <= PIER && low; u++) low = at(x + u * c, z - u * s) < .35; if (!low) continue;
        const away = room(x, z, r, new Set()); if (away) return make(x, z, r, false, away);
      }
    }
    return null;
  };
  // but one that's already there comes first, nearest the start, unless it's much further off
  const add = fresh(), most = Math.max(NEAR, add ? far(add.x, add.z) + 20 : 0);
  const ends = docks.filter(o => Math.abs((o.s || 1) - 1) < .05).flatMap(o => [0, Math.PI].map(t => { const r = (o.r || 0) + t; return { o, r, x: o.x - 8 * Math.cos(r), z: o.z + 8 * Math.sin(r) }; })).filter(e => far(e.x, e.z) < most).sort((a, b) => far(a.x, a.z) - far(b.x, b.z));
  for (const e of ends) {
    const c = Math.cos(e.r), s = Math.sin(e.r); let foot = false; for (let u = -3; u <= 4; u++) { const i = Math.round(e.x + u * c + O), j = Math.round(e.z - u * s + O); if (i >= 0 && j >= 0 && i <= n && j <= n && seen[j * W + i]) foot = true; }
    const away = foot ? room(e.x, e.z, e.r, new Set(docks)) : null; if (away) return make(e.x, e.z, e.r, true, away);
  }
  return add;
}
