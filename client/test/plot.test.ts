import { describe, expect, it } from 'vitest';
import { inFront, onPlot, sideways } from '../src/core/plot';

const Q = Math.PI / 2, near = (a: { x: number; z: number }, x: number, z: number) => { expect(a.x).toBeCloseTo(x); expect(a.z).toBeCloseTo(z); };
describe('the town hall\'s plot', () => {
  it('is 8 by 4 as every hall built before turning, with no rot saved', () => { const h = { x: 2, z: 3 }; expect(onPlot(h, 5.9, 3, 4, 2)).toBe(true); expect(onPlot(h, 2, 5.5, 4, 2)).toBe(false); near(inFront(h, 2.7), 2, 5.7); });
  it('swaps its sides when it is turned a quarter', () => { for (const rot of [Q, 3 * Q, 4.71]) { const h = { x: 0, z: 0, rot }; expect(sideways(rot)).toBe(true); expect(onPlot(h, 0, 3.9, 4, 2)).toBe(true); expect(onPlot(h, 3.9, 0, 4, 2)).toBe(false); } expect(sideways(2 * Q)).toBe(false); });
  it('has its door on the side it faces', () => { near(inFront({ x: 1, z: 1, rot: Q }, 2), 3, 1); near(inFront({ x: 1, z: 1, rot: 2 * Q }, 2), 1, -1); near(inFront({ x: 1, z: 1, rot: 3 * Q }, 2), -1, 1); near(inFront({ x: 0, z: 0, rot: Q }, 0, 1), 0, -1); });
});
