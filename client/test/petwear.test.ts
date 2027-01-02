import { describe, expect, it } from 'vitest';
import { hasThing, thingHow } from '../src/core/petopen';
import { isFree, levelPetWear, PET_BADGES, PET_HATS, PET_KNIVES, PET_TINTS, thingsFor, tidyPetLook } from '../src/core/petwear';
import { DEEDS } from '../src/core/deeds';
import { BOSSES } from '../src/core/unlocks';
import { coatOf, SPECIES, tidyPet, tidyStalls, trade, wildHere } from '../src/core/wild';

const none = { lv: 1, life: {}, beat: [], got: [], pets: 1 }, lists = [PET_HATS, PET_TINTS, PET_KNIVES, PET_BADGES];
describe('what an animal can wear', () => {
  it('has something in every list from the start, and every other thing says how to get it', () => {
    for (const l of lists) { expect(Object.values(l).some(isFree)).toBe(true); for (const q of Object.values(l)) { expect(hasThing(q, none)).toBe(isFree(q)); if (!isFree(q)) expect(thingHow(q)).toMatch(/\w/); if (q.deed) expect(DEEDS.some(d => d.k === q.deed![0] && d.at)).toBe(true); if (q.boss) expect(BOSSES.some(b => b.k === q.boss)).toBe(true); } }
  });
  it('opens with levels, achievements, bosses and animals', () => {
    expect(hasThing(PET_HATS.beanie, { ...none, lv: 4 })).toBe(true); expect(hasThing(PET_HATS.bucket, { ...none, life: { fish: 10 } })).toBe(true); expect(hasThing(PET_HATS.pirate, { ...none, beat: ['blackfin'] })).toBe(true); expect(hasThing(PET_HATS.froggy, { ...none, pets: 4 })).toBe(true);
    expect(thingHow(PET_HATS.froggy)).toBe('Befriend 4 animals'); expect(levelPetWear(1, 4)).toEqual(['Bobble hat', 'Lemon gear']);
  });
  it('only gets through if the game can draw it, and a knife only on a Feral one', () => {
    expect(tidyPetLook({ h: 'bow', t: 'sky', s: 'bone' }, true)).toEqual({ h: 'bow', t: 'sky', s: 'bone' }); expect(tidyPetLook({ h: '__proto__', t: 'x', s: 'bone' }, false)).toEqual({}); expect(thingsFor('s', false)).toBe(PET_BADGES);
    expect(tidyPet({ k: 'fox', c: 0, n: 'A', r: 0, j: 'scout', h: 'bow', s: 'star', t: 7 })).toEqual({ k: 'fox', c: 0, n: 'A', r: 0, j: 'scout', h: 'bow', s: 'star' });
  });
  it('stays on at the shelter', () => { const p = tidyPet({ k: 'fox', c: 0, n: 'A', r: 0, j: 'packer', b: 'big', h: 'bow' }); expect(tidyStalls(trade(p, tidyStalls(null), 0).stalls)[0]).toEqual({ k: 'fox', c: 0, n: 'A', r: 0, j: 'packer', h: 'bow' }); });
});
describe('coats', () => {
  it('each have a name of their own, and all of them turn up, the special ones less often', () => {
    const seen = Array.from({ length: 1500 }, (_, d) => wildHere('i:X', d, 6)).flat();
    for (const s of SPECIES) { expect(new Set(s.coats.map(c => c.n)).size).toBe(s.coats.length); const n = s.coats.map((_, i) => seen.filter(w => w.k === s.k && w.c === i).length), rare = s.coats.findIndex(c => c.w); expect(Math.min(...n)).toBeGreaterThan(0); expect(n[rare]).toBe(Math.min(...n)); expect(coatOf(s, 0)).toBe(0); expect(coatOf(s, .99999)).toBe(s.coats.length - 1); }
  });
});
