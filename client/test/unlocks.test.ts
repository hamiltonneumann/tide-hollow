import { describe, it, expect } from 'vitest';
import { asks, BOSSES, bossOf, everBuilt, isOpen, NEEDS, placeOf, placesBetween, tidyWins, type Now, type Place } from '../src/core/unlocks';
import { FOLK_MAX, folkAct, shopKey, TRADES, type FolkHome } from '../src/core/villagers';
import { BEASTS } from '../src/core/beasts';

const now = (o: Partial<Now> = {}): Now => ({ lv: 0, folk: 0, wins: 0, pet: false, had: [], ...o }), id = 'v_abc';
const home = (job: any): FolkHome => ({ folk: { [id]: { id, name: 'Bella', app: {}, s: 1, pers: 'sunny', by: '', h: 3, idle: 0, met: {}, job } }, npc: {} });
describe('locked buildings', () => {
  it('open at exactly what hamilton picked', () => {
    expect(NEEDS).toEqual({ shop: { lv: 3 }, shelter: { lv: 4, pet: true }, museum: { lv: 5 }, cook: { lv: 5, folk: 2 }, heal: { lv: 6, folk: 3 }, bank: { lv: 8, folk: 4 }, smith: { lv: 10, wins: 1 }, merc: { lv: 12, folk: 5, wins: 2 } });
    for (const p of Object.keys(NEEDS) as Place[]) { const n = NEEDS[p], full = now({ lv: n.lv, folk: n.folk || 0, wins: n.wins || 0, pet: !!n.pet }); if (n.pet) expect(isOpen(p, { ...full, pet: false })).toBe(false);
      expect(isOpen(p, full)).toBe(true); expect(isOpen(p, { ...full, lv: n.lv - 1 })).toBe(false); if (n.folk) expect(isOpen(p, { ...full, folk: n.folk - 1 })).toBe(false); if (n.wins) expect(isOpen(p, { ...full, wins: n.wins - 1 })).toBe(false); }
  });
  it('can all be reached, and every trade has a line', () => { for (const n of Object.values(NEEDS)) { expect(n.folk || 0).toBeLessThanOrEqual(FOLK_MAX); expect(n.wins || 0).toBeLessThanOrEqual(BOSSES.length); } for (const t of TRADES) expect(NEEDS[t]).toBeTruthy(); });
  it('say what is still missing', () => {
    expect(asks('merc', now({ lv: 6, folk: 5, wins: 1 }))).toEqual([{ t: 'Level 6 of 12', ok: false }, { t: '5 islanders', ok: true }, { t: '1 of 2 world bosses', ok: false }]);
    expect(asks('smith', now({ lv: 10 })).map(a => a.t)).toEqual(['Level 10', '0 of 1 world boss']);
  });
  it('are announced by the level that opens them, with what else they wait for', () => {
    expect(placesBetween(2, 3, now({ lv: 3 }))).toEqual([{ p: 'shop', n: 'Merchant\'s shop', wait: '' }]); expect(placesBetween(3, 3, now({ lv: 3 }))).toEqual([]);
    expect(placesBetween(7, 12, now({ lv: 12, folk: 3 })).map(o => [o.p, o.wait])).toEqual([['bank', '1 more islander'], ['smith', '1 more world boss'], ['merc', '2 more islanders and 2 more world bosses']]);
    expect(placesBetween(3, 4, now({ lv: 4 }))[0].wait).toBe('an animal friend'); expect(placesBetween(7, 8, now({ lv: 8, had: ['bank'] }))).toEqual([]);
  });
  it('stay open for good once the island has had one', () => {
    const h = home('smith'); h.npc = { thomas: {}, bank: {}, [shopKey(id)]: {}, [id]: {} }; expect(everBuilt(undefined, h).sort()).toEqual(['bank', 'smith']);
    expect(everBuilt(['bank', 'junk', 'toString'], home('cook'))).toEqual(['bank']); expect(isOpen('bank', now({ had: ['bank'] }))).toBe(true); expect(placeOf(h, id)).toBe(null);
  });
  it('can\'t be got round by giving a standing shop to another trade, and empty shops count as built', () => {
    const who = { pid: 'p', islander: true, admin: true, hall: true, now: 0 }, h = home('shop'); h.npc![shopKey(id)] = { x: 1, z: 1 };
    h.folk![id].sk = { t: 'merc', r: 0, at: 3 }; folkAct(h, { op: 'job', id, job: 'merc' }, who); expect(Object.keys(h.npc!)).toEqual(['s_shop']); expect(everBuilt([], h)).toEqual(['shop']); expect(placeOf(h, 's_merc')).toBe('merc');
  });
  it('know the world bosses, and nobody else', () => {
    expect(bossOf('Shogun Takeda')?.k).toBe('takeda'); expect(bossOf('Rex')).toBeUndefined(); expect(bossOf(undefined, 'silkmaw')?.k).toBe('silkmaw'); expect(bossOf('', 'grubbin')).toBeUndefined();
    expect(BOSSES.filter(b => b.beast).map(b => b.k).sort()).toEqual(Object.entries(BEASTS).filter(([, b]) => b.boss).map(([k]) => k).sort());
    expect(tidyWins(['hollow', 'hollow', 'nobody', 'king'])).toEqual(['king', 'hollow']); expect(tidyWins(null)).toEqual([]);
  });
});
