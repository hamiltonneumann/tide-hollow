import { describe, expect, it } from 'vitest';
import { GUARD, guardBlow, guardOdds, guardWear } from '../src/core/guard';

describe('shields', () => {
  it('breaks on the third blow from full energy, and sooner with less', () => {
    const blows = (en: number) => { let n = 0; for (;;) { const r = guardBlow(en, 100); n++; en = r.en; if (r.broke) { expect(en).toBe(0); return n; } } };
    expect(blows(100)).toBe(3); expect(blows(70)).toBe(3); expect(blows(60)).toBe(2); expect(blows(20)).toBe(1);
    expect(guardBlow(100, 100).en).toBeCloseTo(66.67, 1);
  });
  it('shows how many blows are left', () => {
    let en = 100; const seen: number[] = []; for (let i = 0; i < 3; i++) { seen.push(guardWear(en, 100)); en = guardBlow(en, 100).en; } expect(seen).toEqual([0, 1, 2]);
  });
  it('enemies guard more the more they are hit, and less after a surprise', () => {
    for (let n = 1; n < 3; n++) expect(guardOdds(n + 1, false)).toBeGreaterThan(guardOdds(n, false));
    expect(guardOdds(9, false)).toBe(guardOdds(3, false)); for (const n of [0, 1, 2, 3]) expect(guardOdds(n, true)).toBeLessThan(guardOdds(n, false));
    // over the five swings an ordinary one takes: about every other one gets its shield up, and far fewer after a surprise
    const some = (dazed: boolean) => 1 - [1, 2, 3, 4].reduce((p, n) => p * (1 - guardOdds(0, dazed)) * (1 - guardOdds(n, dazed)), 1);
    expect(some(false)).toBeGreaterThan(.45); expect(some(false)).toBeLessThan(.6); expect(some(true)).toBeLessThan(.25);
    expect(GUARD.up).toBeGreaterThan(GUARD.more);
  });
});
