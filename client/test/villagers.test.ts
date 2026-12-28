import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/area/plans';
import { FISH } from '../src/core/fish';
import { signFor, SHOPS } from '../src/area/shops';
import { atHome, HOME_ODDS, mayBuild, SHOP_LOOKS, shopKey, shopLook, shopOwner, TRADES, WORK_LINES, dayOf, folkAct, folkDay, folkId, FOLK_ID, FOLK_MAX, HEARTS, HEARTS_IN, IDLE_DAYS, PERSON, likes, NOT_THAT, persOf, saysYes, tasteOf, TASTES, yesOdds, type FolkHome } from '../src/core/villagers';

const now = Date.UTC(2026, 11, 24, 12), me = { pid: 'p_mayor', islander: true, admin: true, now }, guest = { pid: 'p_guest', islander: false, admin: false, now };
const who = (n: number) => ({ id: folkId('area', 'npc' + n), name: 'Villager ' + n, app: { race: 'cat' }, s: 1 });
const home = (n = 0): FolkHome => { const h: FolkHome = { npc: {} }; for (let i = 0; i < n; i++) folkAct(h, { op: 'join', v: who(i) }, me); return h; };

describe('villagers', () => {
  it('might say yes at any number of hearts, likelier with each, and surely with all of them', () => { for (let h = 0; h <= HEARTS; h++) { expect(saysYes(h, () => 0)).toBe(true); expect(yesOdds(h)).toBeGreaterThan(h ? yesOdds(h - 1) : 0); if (h < HEARTS) expect(saysYes(h, () => .99)).toBe(false); } expect(saysYes(HEARTS, () => .999)).toBe(true); });
  it('loves one kind of thing, always the same one, and every kind has its fans', () => {
    const ids = Array.from({ length: 400 }, (_, i) => folkId('a', 'n' + i)), n: Record<string, number> = {}; for (const id of ids) { n[tasteOf(id)] = (n[tasteOf(id)] || 0) + 1; expect(tasteOf(id)).toBe(tasteOf(id)); if (persOf(id) === 'foodie') expect(tasteOf(id)).toBe('food'); }
    for (const t of Object.keys(TASTES)) expect(n[t]).toBeGreaterThan(50); for (const t of NOT_THAT) expect(t).toContain('{want}');
  });
  it('takes anything of its kind, and nothing else', () => {
    const kinds = (k: string) => Object.keys(TASTES).filter(t => TASTES[t as keyof typeof TASTES].has(k)).join();
    for (const [k, t] of [['sword', 'weapon'], ['greatsword', 'weapon'], ['bow', 'weapon'], ['t:shell', 'find'], ['t:pearl', 'find'], ['fruit', 'food'], ['c:' + FISH[0].k, 'food'], ['f:' + FISH[0].k, 'fish'], ['camera', ''], ['map', ''], ['coins', ''], ['t:nothing', '']]) expect(kinds(k), k).toBe(t);
  });
  it('moves in up to seven, and only for an islander', () => {
    const h = home(FOLK_MAX); expect(Object.keys(h.folk!).length).toBe(7); expect(folkAct(h, { op: 'join', v: who(9) }, me)!.me).toMatchObject({ t: 'folk_no', why: 'full' });
    expect(folkAct(home(), { op: 'join', v: who(1) }, guest)!.me.why).toBe('role'); expect(folkAct(home(), { op: 'join', v: { ...who(1), id: '__proto__' } }, me)!.me.why).toBe('role');
    folkAct(h, { op: 'leave', id: who(0).id }, me); expect(folkAct(h, { op: 'join', v: who(9) }, me)!.all.op).toBe('in');
  });
  it('gains a heart for the right present, once', () => {
    const h = home(1), id = who(0).id, v = h.folk![id], [w, wrong] = ['sword', 't:shell', 'fruit', 'f:' + FISH[0].k].sort((a, b) => +likes(id, b) - +likes(id, a)); expect(v.h).toBe(HEARTS_IN);
    for (const m of [{ k: wrong, n: 1 }, { k: w, n: 5 }, { n: 1 }]) expect(folkAct(h, { op: 'give', id, ...m }, me)!.me.why).toBe('late'); expect(v.h).toBe(HEARTS_IN);
    expect(folkAct(h, { op: 'give', id, k: w, n: 1 }, guest)!.all).toMatchObject({ op: 'gave', by: guest.pid, k: w }); expect(v.h).toBe(HEARTS_IN + 1); expect(folkAct(h, { op: 'give', id, k: w, n: 1 }, me)!.me).toMatchObject({ why: 'late', k: w, n: 1 });
    expect(folkAct(h, { op: 'give', id, k: w, n: 1 }, { ...me, now: now + 864e5 })!.all.op).toBe('gave'); expect(v.h).toBe(HEARTS_IN + 2);
  });
  it('is only asked to leave by the mayor or a co-mayor, and the house comes down too', () => { const h = home(1), id = who(0).id; h.npc![id] = { x: 1, z: 1 }; expect(folkAct(h, { op: 'leave', id }, guest)).toBe(null); expect(folkAct(h, { op: 'leave', id }, me)!.home).toBe(true); expect(h.npc![id]).toBeUndefined(); expect(h.folk![id]).toBeUndefined(); });
  it('drifts away if nobody brings anything, on days somebody plays', () => {
    const h = home(1), id = who(0).id; h.npc![id] = { x: 1, z: 1 }; let days = 0, left: { name: string }[] = []; h.folkDay = dayOf(now);
    while (!left.length && days < 99) { days++; left = folkDay(h, now + days * 864e5).left; } expect(days).toBe(HEARTS_IN * IDLE_DAYS); expect(left[0].name).toBe('Villager 0'); expect(h.npc![id]).toBeUndefined();
    const k = home(1); k.folkDay = dayOf(now); folkDay(k, now + 300 * 864e5); expect(k.folk![id].h).toBe(HEARTS_IN); /* a long break counts as one day */ expect(folkDay(k, now + 300 * 864e5).changed).toBe(false);
  });
  it('rarely has a present, for close friends, one chance a day each', () => {
    const h = home(1), id = who(0).id, v = h.folk![id]; expect(folkAct(h, { op: 'chat', id }, me, () => 0)).toBe(null); v.h = HEARTS;
    expect(folkAct(h, { op: 'chat', id }, me, () => 0)!.me.op).toBe('gift'); expect(folkAct(h, { op: 'chat', id }, me, () => 0)).toBe(null); expect(folkAct(h, { op: 'chat', id }, guest, () => .5)).toEqual({}); expect(folkAct(h, { op: 'chat', id }, { ...me, now: now + 864e5 }, () => 0)!.me.op).toBe('gift');
  });
  it('has a personality with something to say for everything', () => {
    for (const p of Object.values(PERSON)) { for (const t of p.ask) expect(t).toContain('{want}'); expect(p.home.length).toBeGreaterThan(4); expect(p.low.length && p.thanks.length && p.maybe.length).toBeTruthy(); }
    expect(new Set(Array.from({ length: 200 }, (_, i) => persOf(folkId('a', 'n' + i)))).size).toBe(Object.keys(PERSON).length); expect(folkId('a', 'b')).toMatch(FOLK_ID);
  });
  it('holds a post alone, gives up a shop for it, and needs the bank to be there', () => {
    const h = home(2), a = who(0).id, b = who(1).id, hall = { ...me, hall: true }; folkAct(h, { op: 'job', id: a, job: 'cook' }, hall); h.npc![shopKey(a)] = { x: 1, z: 1 };
    expect(folkAct(h, { op: 'job', id: a, job: 'hall' }, hall)!.home).toBe(true); expect(h.npc).toEqual({ s_cook: { x: 1, z: 1 } }); expect(mayBuild(h.folk, shopKey(a))).toBe(false); // it stays, empty
    folkAct(h, { op: 'job', id: b, job: 'hall' }, hall); expect([h.folk![a].job, h.folk![b].job]).toEqual([undefined, 'hall']);
    expect(folkAct(h, { op: 'job', id: a, job: 'bank' }, hall)).toBe(null); h.npc!.bank = { x: 5, z: 5 }; expect(folkAct(h, { op: 'job', id: a, job: 'bank' }, hall)!.all.job).toBe('bank');
  });
  it('is given a job only by the mayor or a co-mayor, and only at a meeting', () => {
    const h = home(1), id = who(0).id, hall = { ...me, hall: true }; expect(folkAct(h, { op: 'job', id, job: 'cook' }, me)).toBe(null); expect(folkAct(h, { op: 'job', id, job: 'cook' }, { ...guest, hall: true })).toBe(null); expect(folkAct(h, { op: 'job', id, job: 'king' }, hall)).toBe(null);
    expect(mayBuild(h.folk, shopKey(id))).toBe(false); expect(folkAct(h, { op: 'job', id, job: 'cook' }, hall)!.all).toMatchObject({ op: 'job', job: 'cook' }); expect(mayBuild(h.folk, shopKey(id))).toBe(true); expect(mayBuild(h.folk, id)).toBe(true); expect(mayBuild(h.folk, 'thomas')).toBe(false); expect(mayBuild(h.folk, '__proto__')).toBe(false);
    h.npc![shopKey(id)] = { x: 1, z: 1 }; h.npc![id] = { x: 9, z: 9 }; expect(folkAct(h, { op: 'job', id, job: 'smith' }, hall)!.home).toBe(true); expect(Object.keys(h.npc!).sort()).toEqual(['s_cook', id].sort());
    expect(folkAct(h, { op: 'job', id, job: '' }, hall)!.home).toBe(false); expect(h.npc![id]).toBeTruthy();
    folkAct(h, { op: 'job', id, job: 'heal' }, hall); h.npc![shopKey(id)] = { x: 1, z: 1 }; folkAct(h, { op: 'leave', id }, me); expect(Object.keys(h.npc!).sort()).toEqual(['s_cook', 's_heal']); // their house goes when they do, and the shop waits for someone new
  });
  it('can work in a shop that was built before anybody had the job', () => {
    const h = home(2), a = who(0).id, b = who(1).id, hall = { ...me, hall: true }, job = (id: string, j: string) => folkAct(h, { op: 'job', id, job: j }, hall)!.home;
    expect(mayBuild(h.folk, 's_cook', h.npc)).toBe(true); expect(mayBuild(h.folk, 's_king', h.npc)).toBe(false); h.npc!.s_cook = { x: 1, z: 1, v: 'pirate' }; expect(mayBuild(h.folk, 's_cook', h.npc)).toBe(false);
    expect(job(b, 'smith')).toBe(false); expect(job(a, 'cook')).toBe(true); expect(h.npc).toEqual({ [shopKey(a)]: { x: 1, z: 1, v: 'pirate' } }); expect(mayBuild(h.folk, 's_cook', h.npc)).toBe(false);
    job(b, 'cook'); expect(mayBuild(h.folk, shopKey(b), h.npc)).toBe(true); expect(job(a, '')).toBe(true); expect(Object.keys(h.npc!)).toEqual([shopKey(b)]); // the other cook had none, and takes it over
  });
  it('has a shop for every trade, in every look the world maker has', () => { expect([...SHOP_LOOKS].sort()).toEqual(THEMES.map(t => t.k).sort()); expect([...TRADES].sort()).toEqual(Object.keys(SHOPS).sort()); for (const t of TRADES) expect(WORK_LINES[t].hello.length).toBeGreaterThan(0); expect(shopLook('moon')).toBe('cosy'); expect(shopOwner(shopKey('v_abc'))).toBe('v_abc'); expect(shopOwner('thomas')).toBe(''); expect(signFor('cook', 'Bella')).toBe('Bella\'s Kitchen'); });
  it('is found at home some of the time, the same for everyone', () => { let n = 0; for (let i = 0; i < 4000; i++) if (atHome('v_abc', i * 300)) n++; expect(Math.abs(n / 4000 - HOME_ODDS)).toBeLessThan(.05); expect(atHome('v_abc', 12345)).toBe(atHome('v_abc', 12345)); });
});
