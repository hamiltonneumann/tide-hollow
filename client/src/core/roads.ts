// Finding the way about the island for the people who live there: the cheapest way over a grid of one metre cells, where cobblestone,
// dirt paths and bridges cost far less than grass. Only sums, so every player's game works out the same way from the same island.

/** The grid: cells across, and how far its corner is from the island's middle. Big enough for the dock. */
export const RN = 128, RO = 64;
/** What crossing one cell costs: 0 is no way through. */
export const COST = { cobble: 3, bridge: 3, path: 4, dock: 7, land: 10 };
export interface Roads {
  cost: Uint8Array;
  /** Which bridge a cell is on, counted from 1, and whether a cell off a bridge can be stepped to from one (the ends, not the rails). */
  on: Uint8Array; end: Uint8Array;
}
export const roadCell = (x: number, z: number): number => { const i = Math.floor(x) + RO, j = Math.floor(z) + RO; return i < 0 || j < 0 || i >= RN || j >= RN ? -1 : j * RN + i; };
export const cellAt = (k: number): { x: number; z: number } => ({ x: k % RN - RO + .5, z: Math.floor(k / RN) - RO + .5 });
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function joined(g: Roads, a: number, b: number): boolean { return g.on[a] === g.on[b] || (!g.on[a] ? !!g.end[a] : !g.on[b] && !!g.end[b]); }
/** For every cell, the next one on the cheapest way to `to`; -1 where there's no way, and `to` itself at the end. */
export function wayTo(g: Roads, to: number): Int32Array {
  const next = new Int32Array(RN * RN).fill(-1); if (to < 0 || !g.cost[to]) return next;
  const far = new Int32Array(RN * RN).fill(1e9), ring: number[][] = Array.from({ length: 160 }, () => []); let left = 1; far[to] = 0; next[to] = to; ring[0].push(to);
  for (let d = 0; left; d++) {
    const now = ring[d % 160];
    while (now.length) {
      const k = now.pop()!; left--; if (far[k] !== d) continue; const i = k % RN, j = (k - i) / RN;
      for (const [a, b] of STEPS) {
        if (i + a < 0 || i + a >= RN || j + b < 0 || j + b >= RN) continue; const n = k + a + b * RN; if (!g.cost[n] || !joined(g, k, n)) continue;
        if (a && b && !g.on[k] && !g.on[n] && (!g.cost[k + a] || !g.cost[k + b * RN])) continue; // not across the corner of something
        const e = d + (g.cost[k] + g.cost[n]) * (a && b ? 7 : 5); // a step costs half of each cell it touches, and 1.4 as much on the slant
        if (e < far[n]) { far[n] = e; next[n] = k; ring[e % 160].push(n); left++; }
      }
    }
  }
  return next;
}
/** The cells from one place to another, by a way worked out with wayTo. Empty if there's none. */
export function follow(next: Int32Array, from: number): number[] {
  if (from < 0 || next[from] < 0) return []; const out = [from]; while (next[from] !== from && out.length < 4000) out.push(from = next[from]); return out;
}
