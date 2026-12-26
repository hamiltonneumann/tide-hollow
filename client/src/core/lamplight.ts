// The sums behind lamplight (render/lamplight.ts draws it): every lamp, lit window and fire near you is painted into one small
// picture of the ground seen from above, so a village full of them costs a phone the same as one.

/** Something that shines: where it is, how far it reaches in metres, how strong it is, and its colour (0 to 1 each). */
export interface Glow { x: number; y: number; z: number; r: number; i: number; c: [number, number, number] }

/** The picture is N by N dots and SIZE metres across. */
export const N = 128, SIZE = 96;
const DOT = SIZE / N;

/** How strong a glow is this far off along the ground: full underneath, soft to nothing at its reach. */
export const fall = (d: number, r: number): number => { const k = 1 - (d / r) * (d / r); return k > 0 ? k * k : 0; };

/** For each dot, colour: red, green, blue, spare; from: which way the light comes (x, z), its height, how much there is. The last two
 *  are multiplied by the amount, so blending between dots comes out right. */
export interface Field { colour: Float32Array; from: Float32Array; /** the dots with any light in them */ lit: number[] }
export const field = (): Field => ({ colour: new Float32Array(N * N * 4), from: new Float32Array(N * N * 4), lit: [] });

/** Paints the glows into f, whose corner is at x0, z0. Returns the dots that changed: the ones lit now and the ones that were. */
export function paint(f: Field, glows: Glow[], x0: number, z0: number): number[] {
  const { colour: C, from: F } = f, was = f.lit, now: number[] = [];
  for (const k of was) for (let a = k * 4; a < k * 4 + 4; a++) C[a] = F[a] = 0;
  for (const g of glows) {
    const i0 = Math.max(0, Math.floor((g.x - g.r - x0) / DOT)), i1 = Math.min(N - 1, Math.ceil((g.x + g.r - x0) / DOT)), j0 = Math.max(0, Math.floor((g.z - g.r - z0) / DOT)), j1 = Math.min(N - 1, Math.ceil((g.z + g.r - z0) / DOT));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = g.x - (x0 + (i + .5) * DOT), dz = g.z - (z0 + (j + .5) * DOT), d = Math.hypot(dx, dz), w = fall(d, g.r) * g.i; if (w <= 0) continue;
      const k = j * N + i, a = k * 4, q = w / Math.hypot(d, 1.2); if (!F[a + 3]) now.push(k);
      C[a] += w * g.c[0]; C[a + 1] += w * g.c[1]; C[a + 2] += w * g.c[2]; F[a] += dx * q; F[a + 1] += dz * q; F[a + 2] += g.y * w; F[a + 3] += w;
    }
  }
  for (const k of now) { const a = k * 4, s = 1 / (1 + Math.max(0, F[a + 3] - .6) * .55); C[a] *= s; C[a + 1] *= s; C[a + 2] *= s; } // where many overlap it's brighter, never blinding
  f.lit = now; return was.concat(now);
}
