// The island's own flag, painted in the town hall (hamilton 2026-12-24): a small grid of colours, kept as one letter
// per square. The game and the room server share this file, so it must not touch the page or the scene.
export const FW = 30, FH = 20;
export const INKS = ['#fffaf0', '#3a2342', '#d9443b', '#ff9f43', '#ffc93c', '#7bd389', '#2f8f5b', '#2ec4b6', '#8fd3f4', '#5b8def', '#2c3f7a', '#9b6bd6', '#ff8fc7', '#a8703f', '#f0d79a', '#8d939e'];
const GOOD = new RegExp(`^[0-9a-f]{${FW * FH}}$`);
export const isFlag = (v: unknown): v is string => typeof v === 'string' && GOOD.test(v);
const ink = (i: number): string => i.toString(16);

/** Puts down a brush `size` squares wide with its middle at x, y. */
export function dab(f: string[], x: number, y: number, size: number, c: number): void {
  const a = Math.floor((size - 1) / 2);
  for (let j = y - a; j < y - a + size; j++) for (let i = x - a; i < x - a + size; i++) if (i >= 0 && j >= 0 && i < FW && j < FH) f[j * FW + i] = ink(c);
}
/** A stroke from one square to another, without gaps however fast the finger went. */
export function stroke(f: string[], x0: number, y0: number, x1: number, y1: number, size: number, c: number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) dab(f, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), size, c);
}
/** Fills the patch of one colour that x, y is in. */
export function pour(f: string[], x: number, y: number, c: number): void {
  const was = f[y * FW + x], now = ink(c); if (was === undefined || was === now) return; const todo = [[x, y]];
  while (todo.length) { const [i, j] = todo.pop()!; if (i < 0 || j < 0 || i >= FW || j >= FH || f[j * FW + i] !== was) continue; f[j * FW + i] = now; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
}

const each = (fn: (x: number, y: number) => number): string => { let s = ''; for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) s += ink(fn(x, y)); return s; };
/** A picture in the middle: # is the colour, o a second one. */
const badge = (ground: number, rows: string[], c: number, c2 = ground): string => { const w = rows[0].length, X = (FW - w) >> 1, Y = (FH - rows.length) >> 1; return each((x, y) => { const q = rows[y - Y]?.[x - X]; return q === '#' ? c : q === 'o' ? c2 : ground; }); };
/** Something to start from. The first is what flies until somebody paints one. */
export const STARTS: { n: string; f: string }[] = [
  { n: 'Skull', f: badge(1, ['....########....', '...##########...', '..############..', '..############..', '..##ooo##ooo##..', '..##ooo##ooo##..', '..##ooo##ooo##..', '..#####oo#####..', '...##########...', '....########....', '....#o##o##o....', '##..#o##o##o..##', '####........####', '..####....####..', '....########....', '..####....####..', '####........####', '##............##'], 0) },
  { n: 'Heart', f: badge(12, ['..####....####..', '.######..######.', '################', '################', '################', '################', '.##############.', '..############..', '...##########...', '....########....', '.....######.....', '......####......', '.......##.......'], 2) },
  { n: 'Star', f: badge(9, ['.......##.......', '.......##.......', '......####......', '......####......', '.....######.....', '################', '.##############.', '...##########...', '....########....', '....########....', '...##########...', '...####..####...', '..###......###..', '..#..........#..'], 4) },
  { n: 'Sun', f: each((x, y) => { const d = Math.hypot(x - 14.5, y - 9.5), a = Math.atan2(y - 9.5, x - 14.5); return d < 5 ? 3 : d < 8.6 && Math.cos(a * 8) > .1 && d > 5.8 ? 3 : 8; }) },
  { n: 'Waves', f: each((x, y) => y < 9 + Math.round(Math.sin(x / 30 * 12.57)) ? 0 : y < 14 + Math.round(Math.sin(x / 30 * 12.57 + 2)) ? 7 : 10) },
  { n: 'Stripes', f: each((_, y) => [2, 0, 9][Math.min(2, Math.floor(y / 6.7))]) },
  { n: 'Cross', f: each((x, y) => x >= 9 && x < 13 || y >= 8 && y < 12 ? 4 : 6) },
  { n: 'Plain', f: each(() => 0) },
];
