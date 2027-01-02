import { describe, expect, it } from 'vitest';
import { PACKS } from '../src/core/packs';
import { BOARD, freeStall, tidyStalls, trade, bagOn, BITE, can, canCarry, CLUTCH, DIGS, does, DUG, dugUp, EAT, FAV, fed, GLAD, HEAL, herd, jobOf, mealAt, petMax, nextTrip, petName, RARE_ODDS, rareOf, scareAt, SPADE_P, SPECIES, tidyMet, tidyPet, TRIPS, TRUST, wildHere } from '../src/core/wild';
import { FIND_BY, findPrice } from '../src/core/finds';
import { forSale, newWork } from '../src/area/jobs';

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
  it('finish a bite, then their hearts fill in, before they take another', () => { expect([EAT + GLAD, GLAD + 1, GLAD, .01, 0].map(mealAt)).toEqual(['catch', 'chew', 'glad', 'glad', 'done']); });
  it('get used to you', () => { expect(scareAt(1)).toBeLessThan(scareAt(0)); expect(scareAt(TRUST)).toBeLessThan(1); });
});
describe('a companion', () => {
  it('only gets through if the game can draw it', () => {
    expect(tidyPet({ k: 'fox', c: 1, n: 'Maple', r: 2, j: 'feral' })).toEqual({ k: 'fox', c: 1, n: 'Maple', r: 2, j: 'feral' }); expect(tidyPet({ k: 'fox', c: 99, n: '', r: 0, j: 'scout', nn: true })).toEqual({ k: 'fox', c: SPECIES[0].coats.length - 1, n: 'Fox', r: 0, j: 'scout', nn: true });
    for (const bad of [null, 'fox', {}, { k: 'dragon' }, { k: '__proto__' }, []]) expect(tidyPet(bad)).toBe(null);
  });
  it('from before rarity gets one of its own, and keeps it', () => { const old = { k: 'fox', c: 1, n: 'Maple' }, a = tidyPet(old)!; expect(RARE_ODDS[a.r]).toBeGreaterThan(0); expect(a.j).toBe('scout'); expect(tidyPet(old)).toEqual(a); expect(tidyPet(a)).toEqual(a); for (const r of [-1, 4, 1.5, '2']) expect(RARE_ODDS[tidyPet({ ...old, r })!.r]).toBeGreaterThan(0); });
  it('has a short, plain name', () => { expect(petName('  <b>Sir   Digsalot the Third ')).toBe('bSir Digsalo'); expect(petName(null)).toBe(''); });
  it('starts over with strangers each day', () => { const m = { day: 5, h: { a: 2 }, gone: ['b'] }; expect(tidyMet(m, 5)).toBe(m); expect(tidyMet(m, 6)).toEqual({ day: 6, h: {}, gone: [] }); expect(tidyMet('x', 1).day).toBe(1); });
});
describe('the animal shelter', () => {
  const pet = (n: string, more = {}) => ({ k: 'fox' as const, c: 0, n, r: 1, j: 'scout' as const, ...more });
  it('has four stalls, whatever was saved', () => {
    for (const bad of [undefined, null, 'x', {}, [], [1, 'fox', { k: 'dragon' }]]) expect(tidyStalls(bad)).toEqual([null, null, null, null]);
    expect(tidyStalls([null, pet('A'), null, pet('B'), pet('C')])).toEqual([null, pet('A'), null, pet('B')]); expect(BOARD).toBe(4);
  });
  it('boards, fetches and swaps without losing anybody', () => {
    let s = tidyStalls(null), out: any = pet('A'); ({ out, stalls: s } = trade(out, s, freeStall(s))); expect(out).toBeNull(); expect(s[0]!.n).toBe('A'); expect(freeStall(s)).toBe(1);
    ({ out, stalls: s } = trade(pet('B'), s, 0)); expect(out.n).toBe('A'); expect(s.map(p => p?.n)).toEqual(['B', undefined, undefined, undefined]);
    ({ out, stalls: s } = trade(null, s, 0)); expect(out.n).toBe('B'); expect(s.every(p => !p)).toBe(true); expect(freeStall([pet('A'), pet('B'), pet('C'), pet('D')])).toBe(-1);
  });
  it('leaves a Packer\'s backpack with you', () => { const b = PACKS[0].worn; expect(trade(tidyPet(pet('A', { j: 'packer', b })), tidyStalls(null), 0).stalls[0]).toEqual(pet('A', { j: 'packer' })); });
});
describe('what a companion finds', () => {
  it('is up to its rarity: the rarer, the oftener, and the fewer of them', () => {
    expect(RARE_ODDS.reduce((a, b) => a + b)).toBeCloseTo(1); for (let r = 1; r < 4; r++) { expect(TRIPS[r]).toBeLessThan(TRIPS[r - 1]); expect(RARE_ODDS[r]).toBeLessThan(RARE_ODDS[r - 1]); expect(nextTrip(r, .5)).toBe(TRIPS[r]); }
    expect([0, .59, .61, .86, .97, .9999].map(rareOf)).toEqual([0, 0, 1, 2, 3, 3]); expect(does({ r: 0, j: 'scout' })).toContain('5 minutes'); expect(does({ r: 3, j: 'scout' })).toContain('75 seconds');
  });
  it('is the same rarity for everyone who meets it that day', () => {
    const all = Array.from({ length: 400 }, (_, d) => wildHere('i:X', d, 3)).flat(), n = [0, 0, 0, 0]; for (const w of all) n[w.r]++; expect(n[0] / all.length).toBeGreaterThan(.5); expect(n[3]).toBeGreaterThan(10); expect(n[3]).toBeLessThan(n[2]); expect(n[2]).toBeLessThan(n[1]);
  });
  it('digs up coins or something worth having, and a shovel pays for itself', () => {
    let sum = 0, N = 0; for (let u = 0; u < 1; u += .01) for (let v = 0; v < 1; v += .02) { const g = dugUp(u, v); N++; if (g.k) { expect(FIND_BY[g.k].p).toBeGreaterThanOrEqual(DUG.good); sum += findPrice('t:' + g.k); } else { expect(g.coins).toBeGreaterThanOrEqual(DUG.least); expect(g.coins).toBeLessThanOrEqual(DUG.most); sum += g.coins; } } expect(sum / N * DIGS).toBeGreaterThan(SPADE_P * 2);
  });
  it('needs the shovel every shop has, at a price of its own if it was given one', () => {
    const shop = newWork('shop'); expect(forSale(shop).at(-1)).toEqual({ k: 'spade', p: SPADE_P }); shop.wares.push({ k: 'spade', p: 5 }); expect(forSale(shop).filter(q => q.k === 'spade')).toEqual([{ k: 'spade', p: 5 }]); expect(forSale(newWork('cook')).some(q => q.k === 'spade')).toBe(false);
  });
});
describe('a companion that carries a bag', () => {
  it('starts with the little satchel, and the rarer it is the bigger the bag it can carry', () => {
    expect(bagOn({ j: 'packer' })).toBe('satchel'); expect(bagOn({ j: 'packer', b: 'big' })).toBe('big'); expect(bagOn({ j: 'scout', b: 'big' })).toBeNull(); expect(bagOn(null)).toBeNull();
    const n = [0, 1, 2, 3].map(r => PACKS.filter(d => canCarry(r, d)).length); expect(n).toEqual([2, 3, 4, PACKS.length]);
  });
  it('shows others the bag it was given, if there is such a bag', () => { const p = { k: 'fox', c: 0, n: 'A', r: 2, j: 'packer' }; expect(tidyPet({ ...p, b: 'trail' })!.b).toBe('trail'); expect(tidyPet({ ...p, b: 'nope' })).not.toHaveProperty('b'); expect(tidyPet({ ...p, j: 'scout', b: 'trail' })).not.toHaveProperty('b'); });
});
describe('its passport', () => {
  it('says what each kind can do, without any numbers', () => { const all = (['scout', 'feral', 'support', 'packer'] as const).map(j => can({ r: 2, j })); expect(new Set(all).size).toBe(4); for (const t of all) expect(t).not.toMatch(/\d/); });
});
describe('a companion in a fight', () => {
  it('is as strong, or heals as much, as it is rare', () => {
    for (let r = 1; r < 4; r++) { expect(BITE[r]).toBeGreaterThan(BITE[r - 1]); expect(HEAL[r]).toBeGreaterThan(HEAL[r - 1]); expect(petMax({ r, j: 'scout' })).toBeGreaterThan(petMax({ r: r - 1, j: 'scout' })); }
    expect(petMax({ r: 0, j: 'feral' })).toBeGreaterThan(petMax({ r: 0, j: 'support' })); expect(does({ r: 1, j: 'feral' })).toContain('10 damage'); expect(does({ r: 2, j: 'support' })).toContain('22 health');
    expect(does({ r: 1, j: 'support' })).not.toContain('keeps away'); expect(does({ r: 2, j: 'support' })).toContain('keeps away'); for (let r = 0; r < 4; r++) expect(CLUTCH[r]).toBeGreaterThan(HEAL[r]);
  });
  it('is one of four kinds, and all four turn up', () => {
    expect([0, .39, .41, .59, .61, .79, .81, .999].map(jobOf)).toEqual(['scout', 'scout', 'feral', 'feral', 'support', 'support', 'packer', 'packer']); expect(new Set(Array.from({ length: 30 }, (_, d) => wildHere('i:X', d, 3)).flat().map(w => w.j)).size).toBe(4);
    expect(tidyPet({ k: 'fox', c: 0, n: 'A', j: 'toString' })!.j).toBe('scout');
  });
});
