import { describe, expect, it } from 'vitest';
import { blink, flyTime } from '../src/core/fireflies';

describe('fireflies', () => {
  it('come out as it gets dark, and stay in by day and in the rain', () => { expect(flyTime(0, 0)).toBe(0); expect(flyTime(.4, 0)).toBe(0); expect(flyTime(1, 0)).toBe(1); expect(flyTime(1, .5)).toBe(0); });
  it('rest in the dark between glows', () => { const t = Array.from({ length: 200 }, (_, i) => blink(i * .1)); expect(Math.max(...t)).toBeGreaterThan(.95); expect(t.filter(v => v === 0).length).toBeGreaterThan(80); });
});
