import { afterEach, describe, expect, it } from 'vitest';
import { railed } from '../src/area/pirateprops';
import { MOOR, onDeck, shipY } from '../src/world/moor';

describe('the moored ship', () => {
  afterEach(() => { MOOR.decks = []; });
  it('can only be stood on while it is tied up', () => {
    expect(shipY(0, 0)).toBe(null);
    MOOR.decks = [{ x: 0, z: 0, c: 1, s: 0, hu: 4, hv: 2, y0: 1.2, y1: 1.2 }, { x: 0, z: 4, c: 0, s: 1, hu: 2, hv: .8, y0: -1, y1: 1.2 }];
    expect(shipY(1, 1)).toBeCloseTo(1.2); expect(onDeck(1, 1)).toBe(true);
    // the gangplank slopes down away from the hull, and isn't the deck
    expect(shipY(0, 5)!).toBeLessThan(shipY(0, 3)!); expect(onDeck(0, 5)).toBe(false); expect(shipY(6, 0)).toBe(null);
  });
});

describe('the rails', () => {
  it('keep you aboard everywhere but at the gangplank', () => {
    expect(railed(.3, 1.9)).toEqual([.3, 1.9]); // down the gangplank
    expect(railed(.3, -1.9)[1]).toBeGreaterThan(-1.5); // the other side has none
    expect(railed(2, 1.9)[1]).toBeLessThan(1.4);
    const [x, z] = railed(6, 1); expect(x).toBeLessThan(4.5); expect(z).toBeLessThan(.8); // the bow
  });
});
