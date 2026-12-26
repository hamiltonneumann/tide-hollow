import { describe, expect, it } from 'vitest';
import { FAV, fed, herd, petName, scareAt, SPECIES, tidyMet, tidyPet, TRUST, wildHere } from '../src/core/wild';

describe('wild animals', () => {
  it('are never something a player or villager can be', () => { for (const s of SPECIES) expect(['human', 'chicken', 'cat', 'dog', 'rabbit', 'horse', 'sheep', 'mouse', 'frog', 'bear']).not.toContain(s.k); });
  it('are the same for everyone on the same day, and others tomorrow', () => {
    expect(wildHere('i:ABCD-1234', 20000, 3)).toEqual(wildHere('i:ABCD-1234', 20000, 3)); const week = new Set(Array.from({ length: 7 }, (_, d) => JSON.stringify(wildHere('i:ABCD-1234', 20000 + d, 3)))); expect(week.size).toBe(7);
  });
  it('are all different on an island, with one by the shore, and every kind lives in a big area', () => {
    for (let d = 0; d < 40; d++) { const w = wildHere('i:X', d, 3); expect(new Set(w.map(q => q.k)).size).toBe(3); expect(w.filter(q => SPECIES.find(s => s.k === q.k)!.on === 'shore').length).toBe(1); }
    expect(new Set(wildHere('a:big', 1, 12).map(q => q.k)).size).toBe(SPECIES.length); expect([herd(46), herd(190)]).toEqual([3, 12]);
  });
  it('need two of their favourite, or three of the other', () => {
    for (const s of SPECIES) { const other = s.fav === 'fish' ? 'fruit' : 'fish'; expect(fed(fed(0, s, s.fav), s, s.fav)).toBe(TRUST); expect(fed(fed(0, s, other), s, other)).toBe(TRUST - 1); expect(fed(0, s, s.fav)).toBe(FAV); }
  });
  it('get used to you', () => { expect(scareAt(1)).toBeLessThan(scareAt(0)); expect(scareAt(TRUST)).toBeLessThan(1); });
});
describe('a companion', () => {
  it('only gets through if the game can draw it', () => {
    expect(tidyPet({ k: 'fox', c: 1, n: 'Maple' })).toEqual({ k: 'fox', c: 1, n: 'Maple' }); expect(tidyPet({ k: 'fox', c: 99, n: '' })).toEqual({ k: 'fox', c: 2, n: 'Fox' });
    for (const bad of [null, 'fox', {}, { k: 'dragon' }, { k: '__proto__' }, []]) expect(tidyPet(bad)).toBe(null);
  });
  it('has a short, plain name', () => { expect(petName('  <b>Sir   Digsalot the Third ')).toBe('bSir Digsalo'); expect(petName(null)).toBe(''); });
  it('starts over with strangers each day', () => { const m = { day: 5, h: { a: 2 }, gone: ['b'] }; expect(tidyMet(m, 5)).toBe(m); expect(tidyMet(m, 6)).toEqual({ day: 6, h: {}, gone: [] }); expect(tidyMet('x', 1).day).toBe(1); });
});
