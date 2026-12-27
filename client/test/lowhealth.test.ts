import { describe, expect, it } from 'vitest';
import { LOW, lowHealth } from '../src/core/lowhealth';

describe('the low health warning', () => {
  it('is off while you are well, and once you are knocked out', () => { for (const hp of [100, 31, 0]) expect(lowHealth(hp, 100, 0).k).toBe(0); });
  it('goes by the share of your health, not the number', () => { expect(lowHealth(40, 200, 0)).toEqual(lowHealth(20, 100, 0)); expect(lowHealth(40, 100, 0).k).toBe(0); });
  it('gets stronger and faster the less you have, and never flashes', () => {
    let was = lowHealth(30, 100, 0); expect(was.k).toBeCloseTo(LOW.least);
    for (let hp = 29; hp > 0; hp--) { const q = lowHealth(hp, 100, 0); expect(q.k).toBeGreaterThanOrEqual(was.k); expect(q.beat).toBeGreaterThanOrEqual(was.beat); was = q; }
    expect(was.k).toBeCloseTo(1); expect(was.beat).toBeLessThan(3);
  });
  it('settles once the danger has passed, but stays on', () => { const a = lowHealth(10, 100, 0), b = lowHealth(10, 100, LOW.settle); expect(b.k).toBeGreaterThan(0); expect(b.k).toBeLessThan(a.k); expect(b.beat).toBeLessThan(a.beat); });
});
