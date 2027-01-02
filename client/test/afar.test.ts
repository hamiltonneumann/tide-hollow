import { describe, expect, it } from 'vitest';
import { AFAR, SLOW, outOfSight, saveUp } from '../src/core/afar';

describe('far away', () => {
  it('moves those in sight on every frame', () => { const w = {}; for (let i = 0; i < 5; i++) expect(saveUp(w, .016, false)).toBe(.016); });
  it('moves those out of sight on seldom, and loses no time', () => {
    const w = { late: 0 }; let sum = 0, n = 0; for (let i = 0; i < 600; i++) { const t = saveUp(w, 1 / 60, true); if (t) { n++; sum += t; } }
    expect(n).toBeLessThan(600 / 6); expect(sum).toBeGreaterThan(10 - SLOW - .02); expect(sum).toBeLessThan(10.001);
  });
  it('picks up at once when they come into sight', () => { const w = { late: .1 }; expect(saveUp(w, .016, false)).toBe(.016); expect(w.late).toBeUndefined(); });
  it('does not flicker at the edge', () => { const d = (AFAR.friend + AFAR.back) / 2; expect(outOfSight(d, false)).toBe(false); expect(outOfSight(d, true)).toBe(true); });
});
