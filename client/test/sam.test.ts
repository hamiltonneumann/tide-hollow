import { describe, expect, it } from 'vitest';
import { taughtHere } from '../src/core/sam';

describe('islands from before Sam\'s lessons went per island', () => {
  it('counts the lessons where you still have the blade from them', () => { expect(taughtHere({ inv: [null, 'cutlass'] })).toBe(true); expect(taughtHere({ inv: [], packInv: ['cutlass'] })).toBe(true); });
  it('teaches you on an island where you have no blade', () => { expect(taughtHere({})).toBe(false); expect(taughtHere({ inv: ['camera', null] })).toBe(false); });
  it('teaches you where he only handed you one as you sailed', () => { expect(taughtHere({ inv: ['cutlass'], samDay: 20000 })).toBe(false); });
});
