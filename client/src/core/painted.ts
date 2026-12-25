// The painted map (hamilton 2026-12-24): an area's map starts as blank paper and is painted in where you've been.
// This is only the record of what's painted: a square of CELLS by CELLS spots over the whole area, whatever its size,
// kept as text in your profile. area/painted.ts fills it in as you walk, ui/unpainted.ts draws the blank paper.

export const CELLS = 64;
/** The most areas remembered, over all your islands. The ones visited longest ago go first. */
export const KEEP = 40;
/** One area's map as it's saved: how many metres across the area was, and the painted spots, a bit each. */
export interface Painted { n: number; b: string }

/** How far around you gets painted, in metres: further in a bigger area, or it would take forever. */
export const brush = (n: number): number => 10 + n / 16;
/** Paints round a spot. Says whether anything new was painted. */
export function paintAt(cells: Uint8Array, n: number, x: number, z: number, r = brush(n)): boolean {
  const m = n / CELLS, u = (x + n / 2) / m - .5, v = (z + n / 2) / m - .5, R = r / m; let fresh = false;
  for (let j = Math.max(0, Math.ceil(v - R)); j <= Math.min(CELLS - 1, v + R); j++) for (let i = Math.max(0, Math.ceil(u - R)); i <= Math.min(CELLS - 1, u + R); i++)
    if (!cells[j * CELLS + i] && Math.hypot(i - u, j - v) <= R) { cells[j * CELLS + i] = 1; fresh = true; }
  return fresh;
}
export function pack(cells: Uint8Array, n: number): Painted {
  let s = ''; for (let i = 0; i < cells.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) if (cells[i + k]) b |= 1 << k; s += String.fromCharCode(b); }
  return { n, b: btoa(s) };
}
/** The spots of a saved map, for an area n metres across. One that has been made bigger since (it grows from its middle)
 *  keeps what was painted, with the new land around it blank. Anything unreadable is a blank map. */
export function unpack(p: unknown, n: number): Uint8Array {
  const out = new Uint8Array(CELLS * CELLS), q = p as Painted | undefined; if (!q || typeof q.b !== 'string' || !(q.n > 0)) return out;
  let s = ''; try { s = atob(q.b); } catch { return out; } if (s.length !== out.length / 8) return out;
  const spot = (i: number) => Math.floor(((i + .5) / CELLS - .5) * n / q.n * CELLS + CELLS / 2);
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const a = spot(i), b = spot(j), c = b * CELLS + a; if (a >= 0 && b >= 0 && a < CELLS && b < CELLS && s.charCodeAt(c >> 3) >> (c & 7) & 1) out[j * CELLS + i] = 1; }
  return out;
}
/** Puts one area's map away as the latest, and forgets the oldest past KEEP. */
export function keepMap(all: unknown, key: string, p: Painted): Record<string, Painted> {
  const old = all && typeof all === 'object' ? Object.entries(all as Record<string, Painted>).filter(([k]) => k !== key) : [];
  return Object.fromEntries([...old, [key, p] as [string, Painted]].slice(-KEEP));
}
