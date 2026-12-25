import { describe, it, expect } from 'vitest';
import { FW, FH, INKS, STARTS, dab, stroke, pour, isFlag } from '../src/core/flag';

const plain = () => [...'0'.repeat(FW * FH)], count = (f: string[], c: string) => f.filter(q => q === c).length;
describe('the painted flag', () => {
  it('starts from flags that can be saved', () => { for (const s of STARTS) expect(isFlag(s.f), s.n).toBe(true); expect(INKS.length).toBe(16); });
  it('refuses anything else', () => { for (const v of ['', 'f'.repeat(FW * FH - 1), 'g'.repeat(FW * FH), 'f'.repeat(FW * FH) + '\n', 7, null, ['0']]) expect(isFlag(v)).toBe(false); });
  it('paints a brush, cut off at the edge', () => { const f = plain(); dab(f, 5, 5, 2, 3); expect(count(f, '3')).toBe(4); dab(f, 0, 0, 4, 4); expect(count(f, '4')).toBe(9); expect(f.length).toBe(FW * FH); });
  it('leaves no gaps in a quick stroke', () => { const f = plain(); stroke(f, 0, 0, FW - 1, 9, 1, 2); for (let x = 0; x < FW; x++) expect(Array.from({ length: FH }, (_, y) => f[y * FW + x])).toContain('2'); });
  it('pours only into the patch it touches', () => { const f = plain(); stroke(f, 10, 0, 10, FH - 1, 1, 1); pour(f, 0, 0, 5); expect(count(f, '5')).toBe(10 * FH); pour(f, 0, 0, 5); expect(count(f, '5')).toBe(10 * FH); expect(isFlag(f.join(''))).toBe(true); });
});
