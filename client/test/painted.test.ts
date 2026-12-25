import { describe, expect, it } from 'vitest';
import { CELLS, KEEP, brush, keepMap, pack, paintAt, unpack, type Painted } from '../src/core/painted';

const count = (c: Uint8Array) => c.reduce((s, v) => s + v, 0);
/** Is the spot at x, z painted, in an area n metres across? */
const at = (c: Uint8Array, n: number, x: number, z: number) => c[Math.floor((z / n + .5) * CELLS) * CELLS + Math.floor((x / n + .5) * CELLS)];

describe('the painted map', () => {
  it('starts blank and paints a round patch about you, once', () => {
    const c = unpack(undefined, 192); expect(count(c)).toBe(0);
    expect(paintAt(c, 192, 30, -40)).toBe(true); expect(paintAt(c, 192, 30, -40)).toBe(false);
    const r = brush(192); expect(at(c, 192, 30, -40)).toBe(1); expect(at(c, 192, 30 + r - 4, -40)).toBe(1); expect(at(c, 192, 30 + r + 4, -40)).toBe(0); expect(at(c, 192, -30, 40)).toBe(0);
  });
  it('copes with the edge, and with somewhere that is not in the area (a shop\'s room)', () => {
    const c = unpack(undefined, 96); expect(paintAt(c, 96, 5000, 0)).toBe(false); expect(paintAt(c, 96, -47, -47)).toBe(true); expect(at(c, 96, -47, -47)).toBe(1);
  });
  it('comes back the same after saving', () => {
    for (const n of [96, 192, 288, 384]) { const c = unpack(undefined, n); paintAt(c, n, 10, 20); paintAt(c, n, -n / 3, n / 4); const p = JSON.parse(JSON.stringify(pack(c, n))) as Painted; expect(unpack(p, n)).toEqual(c); expect(p.b.length).toBeLessThan(700); }
  });
  it('keeps its place when the area is made bigger, with the new land blank', () => {
    const c = unpack(undefined, 96); for (let x = -48; x <= 48; x += 6) for (let z = -48; z <= 48; z += 6) paintAt(c, 96, x, z); expect(count(c)).toBe(CELLS * CELLS);
    const big = unpack(pack(c, 96), 192); expect(count(big)).toBe(CELLS * CELLS / 4); expect(at(big, 192, 40, -40)).toBe(1); expect(at(big, 192, 60, 0)).toBe(0);
  });
  it('is blank when what was saved makes no sense', () => { for (const p of [null, 5, {}, { n: 96, b: '%%%' }, { n: 96, b: 'AAAA' }, { n: 0, b: '' }]) expect(count(unpack(p, 96))).toBe(0); });
  it('remembers the latest areas and forgets the oldest', () => {
    let all: Record<string, Painted> = {}; const p = { n: 96, b: '' }; for (let i = 0; i < KEEP; i++) all = keepMap(all, 'a' + i, p);
    all = keepMap(all, 'a0', p); all = keepMap(all, 'new', p); expect(Object.keys(all)).toHaveLength(KEEP); expect(all.a0).toBeDefined(); expect(all.a1).toBeUndefined(); expect(Object.keys(keepMap(undefined, 'x', p))).toEqual(['x']);
  });
});
