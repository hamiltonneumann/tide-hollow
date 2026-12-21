// Fixed-seed randomness and soft noise for the plants, from Christian Reed's Forest walk (src/core/random.js):
// the same spot always grows the same grass, on every visit and every screen.

/** Integer hash to [0, 1). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth 2D value noise in [-1, 1]. */
export function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

/** Layered noise in [-1, 1]. */
export function fbm2(x: number, y: number, octaves = 4, seed = 0): number {
  let sum = 0, amp = .5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * freq, y * freq, seed + i * 17) * amp;
    norm += amp; amp *= .5; freq *= 2.03;
  }
  return sum / norm;
}

function tileNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
  const m = (n: number) => ((n % period) + period) % period;
  const a = hash2(m(xi), m(yi), seed), b = hash2(m(xi + 1), m(yi), seed);
  const c = hash2(m(xi), m(yi + 1), seed), d = hash2(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function tileFbm(x: number, y: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0, amp = .5, norm = 0, p = basePeriod, f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += tileNoise(x * f, y * f, p, seed + i * 31) * amp;
    norm += amp; amp *= .5; f *= 2; p *= 2;
  }
  return sum / norm;
}

/** RGBA bytes of a seamless noise picture: R broad and soft, G medium, B fine, A a second broad field. */
export function makeNoiseData(size: number): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, nx = x / size, ny = y / size;
    data[i] = tileFbm(nx * 4, ny * 4, 4, 4, 11) * 255;
    data[i + 1] = tileFbm(nx * 8, ny * 8, 8, 3, 23) * 255;
    data[i + 2] = tileFbm(nx * 32, ny * 32, 32, 2, 37) * 255;
    data[i + 3] = tileFbm(nx * 3, ny * 3, 3, 4, 51) * 255;
  }
  return data;
}

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
