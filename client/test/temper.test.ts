import { describe, expect, it } from 'vitest';
import { temperOf, TEMPERS, whim } from '../src/core/temper';

describe('what an animal is like', () => {
  it('always has the same temper, and there are all kinds', () => {
    const all = new Set<string>(); for (let i = 0; i < 200; i++) { const p = { k: 'fox' as const, c: 0, n: 'Pip' + i }; expect(temperOf(p)).toBe(temperOf({ ...p })); all.add(temperOf(p).k); } expect(all.size).toBe(TEMPERS.length);
  });
  it('only does what there is to do', () => {
    for (const t of TEMPERS) { expect(whim(t, [], .5)).toBeNull(); for (const u of [0, .3, .7, .9999]) { expect(whim(t, ['nap'], u)).toBe('nap'); expect(['fly', 'rock']).toContain(whim(t, ['fly', 'rock'], u)); } }
  });
});
