// Boats go on water, and nowhere else.
import { describe, expect, it } from 'vitest';
import { pushesOff } from '../src/area/boatkinds';

describe('a boat that touches the bottom', () => {
  it('stays put on land, level, uphill or downhill', () => { for (const there of [-.5, -.6, -.2, .1, .8]) expect(pushesOff(-.5, there)).toBe(false); });
  it('never goes from the shallows onto land, however small the steps', () => { let d = .3; for (let i = 0; i < 1000; i++) if (pushesOff(d, d - .005)) d -= .005; expect(d).toBe(.3); });
  it('can be pushed off to deeper water', () => { expect(pushesOff(.2, .21)).toBe(true); expect(pushesOff(.9, .8)).toBe(true); });
});
