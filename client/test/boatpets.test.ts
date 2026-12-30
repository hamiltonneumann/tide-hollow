import { describe, expect, it } from 'vitest';
import { BOATS, petSeat } from '../src/area/boatkinds';

describe('animals in a boat', () => {
  for (const [name, k] of Object.entries(BOATS)) it(`${name}: a spot of their own, never in anybody's lap or on top of each other`, () => {
    for (let riders = 1; riders <= k.seats.length; riders++) {
      const at = Array.from({ length: riders }, (_, n) => petSeat(k, riders, n)).filter(s => !!s); expect(at.length).toBeGreaterThan(0);
      for (const [i, s] of at.entries()) {
        for (const q of k.seats.slice(0, riders)) expect(Math.hypot(q[0] - s![0], q[1] - s![1])).toBeGreaterThan(.7);
        for (const o of at.slice(i + 1)) expect(Math.hypot(o![0] - s![0], o![1] - s![1])).toBeGreaterThan(.7);
        expect(Math.abs(s![0])).toBeLessThan(k.wide); expect(Math.abs(s![1])).toBeLessThan(k.len);
      }
    }
  });
});
