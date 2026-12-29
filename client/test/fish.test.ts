import { describe, it, expect } from 'vitest';
import server from '../../server/src/index.js?raw';
import { BASKET, CATCHES, JUNK, fishPrice, FISH, FISH_WARES, POLES, RARE, countOf, fishFood, fishIcon, fishName, fishOf, odds, pickFish, tidyBasket, deepness, waterName } from '../src/core/fish';
import { BOAT_WARES, boatLuck } from '../src/core/boatshop';
import { BOATS } from '../src/area/boatkinds';
import { MAX_WARES, newWork, tidyWork } from '../src/area/jobs';
import { ID_ITEM, ITEM_ID } from '../src/entities/actions';
import { ICON, INAME } from '../src/ui/icons';
import { OUTFITS, WEAR } from '../src/entities/appearance';

const share = (luck: number, rar: string[]) => { const all = odds(luck, true, true), sum = all.reduce((s, q) => s + q.w, 0); return all.filter(q => rar.includes(q.f.rar)).reduce((s, q) => s + q.w, 0) / sum; };
describe('fishing', () => {
  it('has fish that only live far out, and junk worth nothing', () => {
    const at = (deep: number, night = true) => odds(0, true, night, deep).map(q => q.f.k); expect(at(0)).not.toContain('lantern'); expect(at(.3)).toContain('octopus'); expect(at(.3)).not.toContain('kraken'); expect(at(1)).toContain('kraken'); expect(at(1, false)).not.toContain('ghost');
    expect(odds(0, false, true, 1).some(q => q.f.deep)).toBe(false); const junk = (luck: number, deep: number) => { const all = odds(luck, true, false, deep); return all.filter(q => q.f.junk).reduce((s, q) => s + q.w, 0) / all.reduce((s, q) => s + q.w, 0); };
    expect(junk(0, 0)).toBeGreaterThan(.04); expect(junk(0, 0)).toBeLessThan(.1); expect(junk(2, 1)).toBeLessThan(.01); for (const f of JUNK) { expect(fishPrice('f:' + f.k)).toBe(0); expect(fishFood('f:' + f.k)).toEqual({ hp: 0, en: 0 }); expect(fishOf('c:' + f.k)).toBeNull(); expect(FISH_WARES).not.toContain('f:' + f.k); expect(fishIcon('f:' + f.k)).toContain('<svg'); expect(tidyBasket({ ['f:' + f.k]: 1 })).toEqual({ ['f:' + f.k]: 1 }); }
    expect(new Set(CATCHES.map(f => f.k)).size).toBe(CATCHES.length);
  });
  it('finds better fish from a nicer boat', () => { const rare = (k?: string) => { const all = odds(boatLuck(k), true, false, .6); return all.filter(q => ['rare', 'epic', 'legendary'].includes(q.f.rar)).reduce((s, q) => s + q.w, 0) / all.reduce((s, q) => s + q.w, 0); }; const l = [undefined, ...BOAT_WARES.map(b => b.k)].map(rare); for (let i = 1; i < l.length; i++) expect(l[i]).toBeGreaterThan(l[i - 1]); });
  it('only offers fish that live in that water, and night fish at night', () => {
    for (const [sea, night] of [[true, false], [true, true], [false, false], [false, true]]) for (const { f } of odds(1, sea, night)) { expect(f.w === 'any' || (f.w === 'sea') === sea).toBe(true); if (f.night) expect(night).toBe(true); }
    expect(odds(0, false, false).some(q => q.f.k === 'koi')).toBe(true); expect(odds(0, true, false).some(q => q.f.k === 'koi')).toBe(false);
  });
  it('finds rarer fish with a better pole', () => {
    const rare = ['rare', 'epic', 'legendary']; expect(share(1, rare)).toBeGreaterThan(share(0, rare)); expect(share(2, rare)).toBeGreaterThan(share(1, rare)); expect(share(2, ['legendary'])).toBeLessThan(.05);
    expect(pickFish(0, true, false, () => 0)).toBeTruthy(); expect(pickFish(2, false, true, () => .9999999)).toBeTruthy();
  });
  it('finds better fish further from land, and off a dock', () => {
    const rare = (deep: number) => { const all = odds(0, true, false, deep), sum = all.reduce((s, q) => s + q.w, 0); return all.filter(q => ['rare', 'epic', 'legendary'].includes(q.f.rar)).reduce((s, q) => s + q.w, 0) / sum; };
    expect(deepness(3)).toBe(0); expect(deepness(500)).toBe(1); expect(deepness(20, true)).toBeGreaterThan(deepness(20)); expect(waterName(0)).toBe(''); expect(waterName(1)).toBe('Deep sea!');
    expect(odds(1, true, true, 0)).toEqual(odds(1, true, true)); expect(rare(.5)).toBeGreaterThan(rare(0) * 2); expect(rare(1)).toBeGreaterThan(rare(.5)); expect(rare(1)).toBeLessThan(.4);
  });
  it('can always be reeled in by someone tapping four times a second', () => { for (const r of Object.values(RARE)) expect(.13 * 4 - r.pull).toBeGreaterThanOrEqual(0); });
  it('makes cooked fish worth more than raw, and draws them all', () => { for (const f of FISH) { expect(fishFood('c:' + f.k).hp).toBeGreaterThan(fishFood('f:' + f.k).hp); expect(fishIcon('f:' + f.k)).toContain('<svg'); expect(fishName('c:' + f.k)).toMatch(/^Cooked /); } });
  it('tidies a saved basket', () => { expect(tidyBasket({ 'f:salmon': 2, 'c:tuna': 1.7, 'f:shoe': 3, 'f:bass': -1 })).toEqual({ 'f:salmon': 2, 'c:tuna': 1 }); expect(countOf(tidyBasket({ 'f:salmon': 999 }))).toBe(BASKET); expect(tidyBasket(null)).toEqual({}); expect(fishOf('w:hat:kasa')).toBeNull(); });
  it('lets a merchant trade every fish', () => { expect(FISH_WARES.length).toBeLessThanOrEqual(MAX_WARES); const w = tidyWork({ ...newWork('shop'), buying: true, buys: FISH_WARES.map(k => ({ k, p: 5 })) })!; expect(w.buys.length).toBe(FISH_WARES.length); });
  it('gives each pole a picture, a name and a network id', () => { for (const p of POLES) { expect(ICON[p.k] && INAME[p.k]).toBeTruthy(); expect(ID_ITEM[ITEM_ID[p.k]]).toBe(p.k); } });
  it('has every piece of the fishing outfits', () => { for (const k of ['fisher', 'angler']) for (const [slot, id] of Object.entries(OUTFITS[k].wear)) expect(WEAR[slot][id as string]).toBeTruthy(); });
  it('has the same seats on the server', () => { const s = (server as string).match(/BOAT_SEATS = \{([^}]*)\}/)![1]; for (const [k, b] of Object.entries(BOATS)) expect(s).toContain(`${k}: ${b.seats.length}`); });
});
