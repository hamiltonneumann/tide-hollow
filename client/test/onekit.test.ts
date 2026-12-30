// Your progress is yours on every island: what's put together, and what stays behind.
import { describe, expect, it } from 'vitest';
import { TEST, endTest, handBack, isleOf, oneKit, putOn, wholeOf, type Old } from '../src/core/onekit';
import { pack, paintAt, unpack } from '../src/core/painted';

const HOME = 'AAAA-1111', PAL = 'BBBB-2222';
const inv = (...k: (string | null)[]) => [...k, ...Array(42 - k.length).fill(null)];
/** Level 12 at home, and now on a friend's island at level 2: what the game did until now. */
const old = (): Old => ({
  kitCode: PAL, level: 2, xp: 5, coins: 30, hp: 40, hpMax: 100, inv: inv('camera', 'sword', 'pbuild', 'backpack', 'katana', 'fruit'), fruit: 2, pack: 'brown', up: { katana: 1 }, wear: { katana: [22] }, tr: {}, ward: { hat: ['none', 'straw'] }, folkIds: ['pal-folk'], keys: { k1: { n: 'Gold', c: '#fff', q: 1 } }, beat: ['b'], finds: { 't:pearl': 2 },
  kits: {
    [PAL]: { level: 1, coins: 9999, inv: inv('bow') }, // an older copy of the island you're on
    [HOME]: { level: 12, xp: 7, coins: 500, hp: 90, hpMax: 140, tr: { str: 4 }, inv: inv('katana', 'pcons', 'townhall', 'camera'), pack: 'big', up: { katana: 2 }, rune: { katana: 'ice' }, wear: { katana: [11] }, chest: [null, { k: 'spade' }], ward: { hat: ['none', 'crown'] }, home: { put: [] } as any, folkIds: ['home-folk'], keys: { k1: { n: 'Gold', c: '#fff', q: 2 } }, beat: ['a'], samPal: true, finds: { 't:pearl': 3 }, lost: { at: 'home', x: 1, y: 0, z: 1, xp: 5, coins: 20 } },
  },
  got: [HOME + '/w1/c1', PAL + '/w1/c1', PAL + '/w1/ug'],
});

describe('one kit for all your islands', () => {
  const P = oneKit(old());
  it('carries on as the best of them, with all the money', () => { expect([P.level, P.xp, P.tr, P.hpMax, P.coins, P.pack]).toEqual([12, 7, { str: 4 }, 140, 530, 'big']); expect([P.up, P.rune, P.wear]).toEqual([{ katana: 2 }, { katana: 'ice' }, { katana: [11] }]); });
  it('leaves permits out of your bag, and with the island they are from', () => { expect(P.inv!.filter(Boolean)).toEqual(['katana', 'camera']); expect(P.kits![HOME].papers).toEqual(['pcons', 'townhall']); expect(P.kits![PAL].papers).toEqual(['pbuild']); });
  it('puts what you carried on the others in the chest, as it was, without a second camera', () => { expect(P.chest).toEqual([{ k: 'sword' }, { k: 'spade' }, { k: 'katana', u: 10, lv: 1 }, { k: 'fruit', n: 2 }]); expect(P.extra).toBe(3); });
  it('keeps everything you unlocked', () => { expect(P.ward).toEqual({ hat: expect.arrayContaining(['none', 'crown', 'straw']) }); expect(P.beat).toEqual(expect.arrayContaining(['a', 'b'])); expect(P.keys!.k1.q).toBe(3); expect(P.finds).toEqual({ 't:pearl': 5 }); expect(P.samPal).toBe(true); expect(P.got).toEqual(['w1/c1', 'w1/ug']); });
  it('leaves an island what is its own', () => { expect(P.kits![HOME]).toMatchObject({ home: { put: [] }, folkIds: ['home-folk'], lost: { coins: 20 } }); expect(P.kits![HOME]).not.toHaveProperty('level'); expect(P.kits![PAL].folkIds).toEqual(['pal-folk']); expect([P.home, P.folkIds, P.lost, P.kitCode]).toEqual([null, null, null, null]); });
  it('wears the biggest backpack you had, and puts the other away', () => { const o = old(); o.kits![HOME].pack = 'satchel'; o.pack = 'trail'; const q = oneKit(o); expect(q.pack).toBe('trail'); expect(q.chest!.map(s => s!.k)).toContain('satchel'); expect(q.chest!.map(s => s!.k)).not.toContain('trailpack'); });
  it('sells the cheapest fish past a full basket', () => { const o = old(); o.fish = { 'f:sardine': 20 }; o.kits![HOME].fish = { 'f:tuna': 25 }; const q = oneKit(o); expect(q.fish).toEqual({ 'f:sardine': 5, 'f:tuna': 25 }); expect(q.coins).toBe(530 + 15 * 3); });
  it('does nothing odd with only one island', () => { const { kits: _, ...o } = old(), q = oneKit(o); expect([q.level, q.coins, q.extra]).toEqual([2, 30, 0]); expect(q.inv!.filter(Boolean)).toEqual(['camera', 'sword', 'backpack', 'katana', 'fruit']); });
  it('lays the maps of one world over each other', () => {
    const a = new Uint8Array(4096), b = new Uint8Array(4096), both = new Uint8Array(4096); paintAt(a, 96, -20, 0); paintAt(b, 96, 20, 0); paintAt(both, 96, -20, 0); paintAt(both, 96, 20, 0);
    const q = oneKit({ ...old(), maps: { [HOME + '/w1']: pack(a, 96), [PAL + '/w1']: pack(b, 96) } }); expect(Object.keys(q.maps!)).toEqual(['w1']); expect(unpack(q.maps!.w1, 96)).toEqual(both);
  });
  it('leaves the world maker\'s test kit out of it', () => { const o = old(); o.kits![TEST] = { level: 40, coins: 1000, inv: inv('greatsword') }; const q = oneKit(o); expect([q.level, q.coins]).toEqual([12, 530]); expect(q.kits![TEST]).toMatchObject({ level: 40, coins: 1000 }); o.kitCode = TEST; o.level = 40; o.coins = 1000; expect(oneKit(o)).toMatchObject({ level: 12, coins: 500 + 9999 }); });
});
describe('between islands', () => {
  it('takes permits out of a bag and leaves the rest where it was', () => { expect(handBack(['map', 'pbuild', null, 'dock', 'sword'])).toEqual({ inv: ['map', null, null, null, 'sword'], papers: ['pbuild', 'dock'] }); });
  it('knows what is an island\'s own', () => { expect(Object.keys(isleOf({ level: 9, coins: 4 }))).not.toContain('coins'); });
  it('gives you your own things back after trying an area out', () => { const P: any = { level: 9, coins: 70, inv: ['sword'], kitCode: HOME }; P.mine = { kit: wholeOf(P), at: HOME }; putOn(P, undefined, 1); P.kitCode = TEST; expect([P.level, P.coins, P.inv]).toEqual([1, 0, [null]]); P.coins = 1000; endTest(P, 1); expect([P.level, P.coins, P.inv, P.kitCode, P.kits[TEST].coins]).toEqual([9, 70, ['sword'], HOME, 1000]); });
});
