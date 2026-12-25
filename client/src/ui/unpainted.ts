// The blank paper over the parts of an area's map nobody has been to yet, with a brushed edge. What's new since you last
// looked is painted in while you watch.
import { MW, MH } from './map';
import { PAINTED } from '../area/painted';
import { CELLS } from '../core/painted';
import { mulberry } from '../core/util';

/** Drawn at half the map's size and stretched, which is plenty for a soft edge. */
const W = MW / 2, H = MH / 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
const shown = new Float32Array(CELLS * CELLS);
let grain: Float32Array | null = null, paper: Float32Array | null = null, im: ImageData | null = null, place = -1, drawn = false;

/** Long, slanted strokes for the edge (0 to 1), and the paper's own speckles. */
function brushes(): void {
  const r = mulberry(11), N = 64, dots = Float32Array.from({ length: N * N }, () => r());
  const soft = (u: number, v: number) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (x: number, y: number) => dots[(y & 63) * N + (x & 63)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  grain = new Float32Array(W * H); paper = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x * .8 + y * .6, v = y * .8 - x * .6; grain[y * W + x] = soft(u / 26, v / 5) * .6 + soft(x / 13 + 20, y / 13) * .4; paper[y * W + x] = (soft(x / 3, y / 3) - .5) * 9 + (r() - .5) * 7; }
}
/** The painted spots with their edges spread out, so the strokes have some width to wander in. */
function spread(): Float32Array {
  let a = shown;
  for (const step of [1, CELLS, 1, CELLS]) { const b = new Float32Array(a.length); for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const c = j * CELLS + i, at = step === 1 ? i : j; b[c] = (a[at ? c - step : c] + a[c] + a[at < CELLS - 1 ? c + step : c]) / 3; } a = b; }
  return a;
}
/** Lays the blank paper over a map drawn with the area's square at left, top. ready: the map is up in front of you, so
 *  what's new can be painted in. */
export function coverMap(x: CanvasRenderingContext2D, left: number, top: number, side: number, ready: boolean): void {
  if (!grain) brushes();
  const goal = PAINTED.cells; let moved = false;
  if (place !== PAINTED.place) { place = PAINTED.place; shown.fill(0); moved = true; }
  if (ready) for (let i = 0; i < shown.length; i++) if (shown[i] !== goal[i]) { shown[i] = Math.min(goal[i], shown[i] + .14); moved = true; }
  if (moved || !drawn) { drawn = true; paint(left / 2, top / 2, side / 2); }
  x.drawImage(cv, 0, 0, MW, MH);
}
export const allPainted = (): boolean => PAINTED.cells.every(c => c);
function paint(left: number, top: number, side: number): void {
  const q = cv.getContext('2d')!, D = (im ||= q.createImageData(W, H)).data, last = CELLS - 1, soft = spread();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x, u = (x + .5 - left) / side * CELLS - .5, v = (y + .5 - top) / side * CELLS - .5;
    const a = Math.max(0, Math.min(last, u)), b = Math.max(0, Math.min(last, v)), i = Math.min(last - 1, a | 0), j = Math.min(last - 1, b | 0), fu = a - i, fv = b - j, c = j * CELLS + i;
    let k = (soft[c] * (1 - fu) + soft[c + 1] * fu) * (1 - fv) + (soft[c + CELLS] * (1 - fu) + soft[c + CELLS + 1] * fu) * fv;
    k -= Math.hypot(u - a, v - b) * .16; // past the area's edge the paint runs out
    k += (grain![o] - .5) * .75;
    // under .5 it's paper; then a thin line where the wet paint pooled, then the map itself
    const wet = k - .5, s = paper![o], e = o * 4;
    if (wet < .06) { const t = Math.max(0, Math.min(1, wet / .06)); D[e] = 243 + s; D[e + 1] = 226 + s; D[e + 2] = 184 + s; D[e + 3] = 255 * (1 - t); if (t > .35) { D[e] = 96; D[e + 1] = 74; D[e + 2] = 84; D[e + 3] = 120; } }
    else { D[e] = 96; D[e + 1] = 74; D[e + 2] = 84; D[e + 3] = Math.max(0, 1 - (wet - .06) / .1) * 90; }
  }
  q.putImageData(im!, 0, 0);
}
