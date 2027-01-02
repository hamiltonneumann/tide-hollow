import { expect, test } from 'vitest';
import { ease, put, spring, TURN, turnTo } from '../src/core/smooth';

test('a spring sets off gently when its target jumps, gets there, and never overshoots', () => {
  const q = spring(); let was = 0, first = 0, most = 0;
  for (let i = 0; i < 120; i++) { ease(q, 5, 5, 1 / 60); if (!i) first = q.v; most = Math.max(most, q.v - was); expect(q.v).toBeGreaterThanOrEqual(was); expect(q.v).toBeLessThanOrEqual(5); was = q.v; }
  expect(first).toBeLessThan(.05); expect(most).toBeLessThan(.2); expect(q.v).toBeCloseTo(5, 1);
  put(q, 2); expect(ease(q, 2, 5, .05)).toBe(2);
});
test('the same at any frame rate', () => {
  const a = spring(), b = spring(); for (let i = 0; i < 30; i++) ease(a, 3, 5, 1 / 60); for (let i = 0; i < 10; i++) ease(b, 3, 5, 1 / 20); expect(a.v).toBeCloseTo(b.v, 6);
});
test('turning to an enemy: still for small steps, slow up close, never faster than the limit, no flip-flopping behind you', () => {
  expect(turnTo(.05, 5, 0)).toBeCloseTo(0); expect(turnTo(3, 5, 0)).toBe(TURN.most); expect(Math.abs(turnTo(2, .5, 0))).toBeLessThan(.3);
  expect(turnTo(-3.1, 5, 1)).toBeGreaterThan(0); expect(turnTo(-1, 5, 1)).toBeLessThan(0);
});
