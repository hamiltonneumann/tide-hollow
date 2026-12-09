// The island's painted-ground grid and its compact text form, shared with the room server
// (server/src/index.js packGround/unpackGround). Keep the two in step.

/** Cells per side of the ground grid (1 m each), and the offset from grid index to world coordinate. */
export const GN = 96, GO = 48;

export type GroundKind = 'path' | 'cobble' | 'grass' | 'sand' | 'water';
export const GCODE: Record<GroundKind, string> = { path: 'p', cobble: 'c', grass: 'g', sand: 's', water: 'w' };
export const GNAME: Record<string, GroundKind> = { p: 'path', c: 'cobble', g: 'grass', s: 'sand', w: 'water' };

/**
 * Reads the run-length text the server stores, such as "812.3p40." (812 unpainted cells, 3 path, 40 unpainted),
 * into a map of "x,z" world cell to ground kind. Unknown letters and anything past the grid are ignored.
 */
export function unpackGround(str: unknown): Record<string, GroundKind> {
  const o: Record<string, GroundKind> = {};
  let i = 0;
  for (const m of String(str || '').matchAll(/(\d+)([.a-z])/g)) {
    const n = +m[1], c = m[2];
    if (c !== '.' && GNAME[c]) for (let j = 0; j < n; j++) { const k = i + j; o[(k % GN - GO) + ',' + (Math.floor(k / GN) - GO)] = GNAME[c]; }
    i += n;
    if (i > GN * GN) break;
  }
  return o;
}
