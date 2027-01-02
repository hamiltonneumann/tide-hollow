import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/area/plans';
import { FISH } from '../src/core/fish';
import { signFor, SHOPS } from '../src/area/shops';
import { known, shopRank, skillBox, skillOf, SKILL_ODDS, starsOf, TELL_ODDS, TELL_TRADE, type Trade, atHome, HOME_ODDS, mayBuild, SHOP_LOOKS, shopKey, shopLook, shopOwner, TRADES, WORK_LINES, dayOf, folkAct, folkDay, folkId, FOLK_ID, FOLK_MAX, HEARTS, HEARTS_IN, IDLE_DAYS, PERSON, likes, NO_GIFT, giftsFor, giftsToday, noteGift, type Gifts, persOf, saysYes, tasteOf, TASTES, yesOdds, GO_DAYS, STAY_HEARTS, PLEA, type FolkHome } from '../src/core/villagers';

const now = Date.UTC(2026, 11, 24, 12), me = { pid: 'p_mayor', islander: true, admin: true, now }, guest = { pid: 'p_guest', islander: false, admin: false, now };
const who = (n: number) => ({ id: folkId('area', 'npc' + n), name: 'Villager ' + n, app: { race: 'cat' }, s: 1 });
/** Good at this, whatever chance says. */
const good = (h: FolkHome, id: string, t: Trade) => { h.folk![id].sk = { t, r: 2, at: 3 }; };
const home = (n = 0): FolkHome => { const h: FolkHome = { npc: {} }; for (let i = 0; i < n; i++) folkAct(h, { op: 'join', v: who(i) }, me); return h; };

const ids4 = (t: string): string => { for (let i = 0; ; i++) if (tasteOf(folkId('a', 'n' + i)) === t) return folkId('a', 'n' + i); };

describe('villagers', () => {
  it('might say yes at any number of hearts, likelier with each, and surely with all of them', () => { for (let h = 0; h <= HEARTS; h++) { expect(saysYes(h, () => 0)).toBe(true); expect(yesOdds(h)).toBeGreaterThan(h ? yesOdds(h - 1) : 0); if (h < HEARTS) expect(saysYes(h, () => .99)).toBe(false); } expect(saysYes(HEARTS, () => .999)).toBe(true); });
  it('loves one kind of thing, always the same one, and every kind has its fans', () => {
    const ids = Array.from({ length: 400 }, (_, i) => folkId('a', 'n' + i)), n: Record<string, number> = {}; for (const id of ids) { n[tasteOf(id)] = (n[tasteOf(id)] || 0) + 1; expect(tasteOf(id)).toBe(tasteOf(id)); if (persOf(id) === 'foodie') expect(tasteOf(id)).toBe('food'); }
    for (const t of Object.keys(TASTES)) expect(n[t]).toBeGreaterThan(50); for (const t of NO_GIFT) expect(t).toContain('{want}');
    for (const t of [...Object.values(TASTES).flatMap(q => q.hint), ...TELL_TRADE]) { const n = t.split('_').length; expect(n > 1 && n % 2, t).toBe(1); } // something lit up in each, and every mark has its other half
  });
  it('is only offered what it loves, and each kind once a day', () => {
    const id = ids4('fish'), all = ['sword', 'fruit', 'f:perch', 'f:trout'], p: Gifts = {}; expect(giftsFor(id, all, undefined, 5)).toEqual(['f:perch', 'f:trout']);
    noteGift(p, 'f:perch', 5); expect(giftsFor(id, all, p, 5)).toEqual(['f:trout']); noteGift(p, 'f:trout', 5); expect(giftsFor(id, all, p, 5)).toEqual([]); expect(giftsFor(id, all, p, 6)).toEqual(['f:perch', 'f:trout']);
    noteGift(p, 'f:trout', 6); expect(giftsToday(p, 6)).toEqual(['f:trout']); expect(giftsToday({ last: 'f:perch', day: 6 }, 6)).toEqual(['f:perch']);
  });
  it('takes anything of its kind, and nothing else', () => {
    const kinds = (k: string) => Object.keys(TASTES).filter(t => TASTES[t as keyof typeof TASTES].has(k)).join();
    for (const [k, t] of [['sword', 'weapon'], ['greatsword', 'weapon'], ['bow', 'weapon'], ['t:shell', 'find'], ['t:pearl', 'find'], ['fruit', 'food'], ['c:' + FISH[0].k, 'food'], ['f:' + FISH[0].k, 'fish'], ['camera', ''], ['map', ''], ['coins', ''], ['t:nothing', '']]) expect(kinds(k), k).toBe(t);
  });
  it('moves in until the island is full, and only for an islander', () => {
    const h = home(FOLK_MAX); expect(Object.keys(h.folk!).length).toBe(FOLK_MAX); expect(folkAct(h, { op: 'join', v: who(99) }, me)!.me).toMatchObject({ t: 'folk_no', why: 'full' });
    expect(folkAct(home(), { op: 'join', v: who(1) }, guest)!.me.why).toBe('role'); expect(folkAct(home(), { op: 'join', v: { ...who(1), id: '__proto__' } }, me)!.me.why).toBe('role');
    folkAct(h, { op: 'leave', id: who(0).id }, me); expect(folkAct(h, { op: 'join', v: who(99) }, me)!.all.op).toBe('in');
  });
  it('gains a heart for every right present, as many a day as you like', () => {
    const h = home(1), id = who(0).id, v = h.folk![id], [w, wrong] = ['sword', 't:shell', 'fruit', 'f:' + FISH[0].k].sort((a, b) => +likes(id, b) - +likes(id, a)); expect(v.h).toBe(HEARTS_IN);
    for (const m of [{ k: wrong, n: 1 }, { k: w, n: 5 }, { n: 1 }]) expect(folkAct(h, { op: 'give', id, ...m }, me)!.me.why).toBe('late'); expect(v.h).toBe(HEARTS_IN);
    expect(folkAct(h, { op: 'give', id, k: w, n: 1 }, guest)!.all).toMatchObject({ op: 'gave', by: guest.pid, k: w }); expect(v.h).toBe(HEARTS_IN + 1); for (let i = 0; i < 4; i++) expect(folkAct(h, { op: 'give', id, k: w, n: 1 }, me)!.all.op).toBe('gave'); expect(v.h).toBe(HEARTS);
  });
  it('is only asked to leave by the mayor or a co-mayor, and the house comes down too', () => { const h = home(1), id = who(0).id; h.npc![id] = { x: 1, z: 1 }; expect(folkAct(h, { op: 'leave', id }, guest)).toBe(null); expect(folkAct(h, { op: 'leave', id }, me)!.home).toBe(true); expect(h.npc![id]).toBeUndefined(); expect(h.folk![id]).toBeUndefined(); });
  it('drifts away if nobody brings anything, on days somebody plays', () => {
    const h = home(1), id = who(0).id; h.npc![id] = { x: 1, z: 1 }; let days = 0, left: { name: string }[] = []; h.folkDay = dayOf(now);
    while (!left.length && days < 99) { days++; left = folkDay(h, now + days * 864e5).left; } expect(days).toBe(HEARTS_IN * IDLE_DAYS + GO_DAYS); expect(left[0].name).toBe('Villager 0'); expect(h.npc![id]).toBeUndefined();
    const k = home(1); k.folkDay = dayOf(now); folkDay(k, now + 300 * 864e5); expect(k.folk![id].h).toBe(HEARTS_IN); /* a long break counts as one day */ expect(folkDay(k, now + 300 * 864e5).changed).toBe(false);
  });
  it('packs after the last heart, and stays for the right words or a present', () => {
    const pack = () => { const h = home(1), v = h.folk![who(0).id]; h.folkDay = dayOf(now); v.h = 1; v.idle = IDLE_DAYS - 1; folkDay(h, now + 864e5); return { h, v, id: v.id }; };
    const a = pack(), day2 = { ...guest, now: now + 864e5 }; expect([a.v.h, a.v.go]).toEqual([0, GO_DAYS]); expect(folkAct(home(1), { op: 'stay', id: a.id, say: 0 }, me)).toBe(null);
    expect(folkAct(a.h, { op: 'stay', id: a.id, say: 2 }, day2)!.me.op).toBe('nostay'); expect(folkAct(a.h, { op: 'stay', id: a.id, say: 0 }, day2)).toBe(null); expect(a.v.go).toBe(GO_DAYS); // one try a day
    expect(folkAct(a.h, { op: 'stay', id: a.id, say: 0 }, { ...me, now: day2.now })!.all.op).toBe('stay'); expect([a.v.h, a.v.go, a.v.pled]).toEqual([STAY_HEARTS, undefined, undefined]); // a friend still can
    const b = pack(), k = ['sword', 't:shell', 'fruit', 'f:' + FISH[0].k].find(k => likes(b.id, k)); folkAct(b.h, { op: 'give', id: b.id, k, n: 1 }, me); expect([b.v.h, b.v.go]).toEqual([STAY_HEARTS, undefined]);
    expect(Object.keys(PLEA)).toEqual(Object.keys(PERSON)); for (const p of Object.values(PLEA)) expect(p.why.split('_').length).toBe(3);
  });
  it('rarely has a present, for close friends, one chance a day each', () => {
    const h = home(1), id = who(0).id, v = h.folk![id]; expect(folkAct(h, { op: 'chat', id }, me, () => 0)).toBe(null); v.h = HEARTS;
    expect(folkAct(h, { op: 'chat', id }, me, () => 0)!.me.op).toBe('gift'); expect(folkAct(h, { op: 'chat', id }, me, () => 0)).toBe(null); expect(folkAct(h, { op: 'chat', id }, guest, () => .5)).toEqual({}); expect(folkAct(h, { op: 'chat', id }, { ...me, now: now + 864e5 }, () => 0)!.me.op).toBe('gift');
  });
  it('has a personality with something to say for everything', () => {
    for (const p of Object.values(PERSON)) { for (const t of p.ask) expect(t).toContain('{want}'); expect(p.home.length).toBeGreaterThan(4); expect(p.bye.length).toBeGreaterThan(1); expect(p.low.length && p.thanks.length && p.maybe.length).toBeTruthy(); }
    expect(new Set(Array.from({ length: 200 }, (_, i) => persOf(folkId('a', 'n' + i)))).size).toBe(Object.keys(PERSON).length); expect(folkId('a', 'b')).toMatch(FOLK_ID);
  });
  it('holds a post alone, gives up a shop for it, and needs the bank to be there', () => {
    const h = home(2), a = who(0).id, b = who(1).id, hall = { ...me, hall: true }; good(h, a, 'cook'); folkAct(h, { op: 'job', id: a, job: 'cook' }, hall); h.npc![shopKey(a)] = { x: 1, z: 1 };
    expect(folkAct(h, { op: 'job', id: a, job: 'hall' }, hall)!.home).toBe(true); expect(h.npc).toEqual({ s_cook: { x: 1, z: 1 } }); expect(mayBuild(h.folk, shopKey(a))).toBe(false); // it stays, empty
    folkAct(h, { op: 'job', id: b, job: 'hall' }, hall); expect([h.folk![a].job, h.folk![b].job]).toEqual([undefined, 'hall']);
    expect(folkAct(h, { op: 'job', id: a, job: 'bank' }, hall)).toBe(null); h.npc!.bank = { x: 5, z: 5 }; expect(folkAct(h, { op: 'job', id: a, job: 'bank' }, hall)!.all.job).toBe('bank');
    for (const k of ['shelter', 'museum']) { expect(folkAct(h, { op: 'job', id: a, job: k }, hall)).toBe(null); h.npc![k] = { x: 5, z: 5 }; expect(folkAct(h, { op: 'job', id: a, job: k }, hall)!.all.job).toBe(k); }
  });
  it('is given a job only by the mayor or a co-mayor, and only at a meeting', () => {
    const h = home(1), id = who(0).id, hall = { ...me, hall: true }; good(h, id, 'cook'); expect(folkAct(h, { op: 'job', id, job: 'cook' }, me)).toBe(null); expect(folkAct(h, { op: 'job', id, job: 'cook' }, { ...guest, hall: true })).toBe(null); expect(folkAct(h, { op: 'job', id, job: 'king' }, hall)).toBe(null);
    expect(mayBuild(h.folk, shopKey(id))).toBe(false); expect(folkAct(h, { op: 'job', id, job: 'cook' }, hall)!.all).toMatchObject({ op: 'job', job: 'cook' }); expect(mayBuild(h.folk, shopKey(id))).toBe(true); expect(mayBuild(h.folk, id)).toBe(true); expect(mayBuild(h.folk, 'thomas')).toBe(false); expect(mayBuild(h.folk, '__proto__')).toBe(false);
    h.npc![shopKey(id)] = { x: 1, z: 1 }; h.npc![id] = { x: 9, z: 9 }; expect(folkAct(h, { op: 'job', id, job: 'smith' }, hall)).toBe(null); expect(h.npc![shopKey(id)]).toBeTruthy(); // only what they're good at
    expect(folkAct(h, { op: 'job', id, job: '' }, hall)!.home).toBe(true); expect(Object.keys(h.npc!).sort()).toEqual(['s_cook', id].sort());
    good(h, id, 'heal'); folkAct(h, { op: 'job', id, job: 'heal' }, hall); h.npc![shopKey(id)] = { x: 1, z: 1 }; folkAct(h, { op: 'leave', id }, me); expect(Object.keys(h.npc!).sort()).toEqual(['s_cook', 's_heal']); // their house goes when they do, and the shop waits for someone new
  });
  it('can work in a shop that was built before anybody had the job', () => {
    const h = home(2), a = who(0).id, b = who(1).id, hall = { ...me, hall: true }, job = (id: string, j: string) => { if (j) good(h, id, j as Trade); return folkAct(h, { op: 'job', id, job: j }, hall)!.home; };
    expect(mayBuild(h.folk, 's_cook', h.npc)).toBe(true); expect(mayBuild(h.folk, 's_king', h.npc)).toBe(false); h.npc!.s_cook = { x: 1, z: 1, v: 'pirate' }; expect(mayBuild(h.folk, 's_cook', h.npc)).toBe(false);
    expect(job(b, 'smith')).toBe(false); expect(job(a, 'cook')).toBe(true); expect(h.npc).toEqual({ [shopKey(a)]: { x: 1, z: 1, v: 'pirate' } }); expect(mayBuild(h.folk, 's_cook', h.npc)).toBe(false);
    job(b, 'cook'); expect(mayBuild(h.folk, shopKey(b), h.npc)).toBe(true); expect(job(a, '')).toBe(true); expect(Object.keys(h.npc!)).toEqual([shopKey(b)]); // the other cook had none, and takes it over
  });
  it('has a shop for every trade, in every look the world maker has', () => { expect([...SHOP_LOOKS].sort()).toEqual(THEMES.map(t => t.k).sort()); expect([...TRADES].sort()).toEqual(Object.keys(SHOPS).sort()); for (const t of TRADES) expect(WORK_LINES[t].hello.length).toBeGreaterThan(0); expect(shopLook('moon')).toBe('cosy'); expect(shopOwner(shopKey('v_abc'))).toBe('v_abc'); expect(shopOwner('thomas')).toBe(''); expect(signFor('cook', 'Bella')).toBe('Bella\'s Kitchen'); });
  it('is found at home some of the time, the same for everyone', () => { let n = 0; for (let i = 0; i < 4000; i++) if (atHome('v_abc', i * 300)) n++; expect(Math.abs(n / 4000 - HOME_ODDS)).toBeLessThan(.05); expect(atHome('v_abc', 12345)).toBe(atHome('v_abc', 12345)); });
  it('has a specialty and a rarity, the same for everyone on an island and different on the next', () => {
    const n = [0, 0, 0, 0], t: Record<string, number> = {}; let same = 0;
    for (let i = 0; i < 8000; i++) { const id = folkId('a', 'n' + i % 400), isle = 'ABCD-' + (1000 + (i / 400 | 0)), s = skillOf(id, isle); expect(skillOf(id, isle)).toEqual(s); n[s.r]++; t[s.t] = (t[s.t] || 0) + 1; if (skillOf(id, 'WXYZ-1234').t === s.t) same++; }
    SKILL_ODDS.forEach((o, r) => expect(Math.abs(n[r] / 8000 - o)).toBeLessThan(.03)); for (const k of TRADES) expect(Math.abs(t[k] / 8000 - .2)).toBeLessThan(.04); expect(same / 8000).toBeLessThan(.3);
  });
  it('tells you sooner the more ordinary they are, a bit likelier with every heart, and always by the last', () => {
    const at = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]); for (let i = 0; i < 20000; i++) { const s = skillOf(folkId('a', 'n' + i), 'ABCD-1234'); expect(s.at).toBeGreaterThan(0); at[s.r][s.at - 1]++; }
    at.forEach((n, r) => { const all = n.reduce((a, b) => a + b); let sum = 0; n.forEach((k, i) => { sum += k; expect(Math.abs(sum / all - TELL_ODDS[r][i])).toBeLessThan(.05); expect(TELL_ODDS[r][i]).toBeLessThanOrEqual(r ? TELL_ODDS[r - 1][i] : 1); }); });
    const s = { t: 'cook' as Trade, r: 3, at: 5 }; expect([3, 4, 5].map(h => starsOf(s, { h }))).toEqual([0, 0, 4]); expect(known({ ...s, r: 0, at: 1 }, { h: 1 })).toEqual({ trade: true, rare: true }); expect(known({ ...s, at: 4 }, { h: 4 })).toEqual({ trade: true, rare: false });
  });
  it('doesn\'t take back what you\'d been told when everyone told you at three hearts', () => {
    const h = home(2), [a, b] = [0, 1].map(i => h.folk![who(i).id]); h.folkDay = dayOf(now); let isle = ''; for (let i = 0; !isle; i++) if (skillOf(a.id, 'I' + i).at === 5 && skillOf(b.id, 'I' + i).at === 5) isle = 'I' + i;
    a.sk = { t: 'cook', r: 3 } as any; a.h = 1; a.top = 3; b.sk = { t: 'smith', r: 2 } as any; b.h = b.top = 2; expect(folkDay(h, now, isle).changed).toBe(true); expect([a.sk, b.sk]).toEqual([{ t: 'cook', r: 3, at: 3 }, { t: 'smith', r: 2, at: 5 }]); expect(known(a.sk!, a).trade).toBe(true); expect(folkDay(h, now, isle).changed).toBe(false);
  });
  it('lets you in on it as you become friends, and it stays known', () => {
    const h = home(1), v = h.folk![who(0).id]; v.sk = { t: 'cook', r: 2, at: 3 }; v.h = v.top = 2; expect([skillBox(v.sk, v), shopRank(v)]).toEqual(['', 0]);
    v.h = 3; expect(skillBox(v.sk, v)).toContain('Cook, 1 of 4 stars'); expect(shopRank(v)).toBe(0); v.h = 4; expect([starsOf(v.sk, v), shopRank(v)]).toEqual([2, 1]); expect(starsOf({ t: 'cook', r: 0, at: 3 }, v)).toBe(1);
    v.h = v.top = 5; expect(skillBox(v.sk, v)).toContain('Cook, 3 of 4 stars'); expect([0, 1, 2, 3].map(r => starsOf({ t: 'cook', r, at: 3 }, v))).toEqual([1, 2, 3, 4]); expect(shopRank(v)).toBe(2);
    h.folkDay = dayOf(now); for (let i = 1; i <= IDLE_DAYS * 4; i++) folkDay(h, now + i * 864e5); expect(v.h).toBe(1); expect(known(v.sk!, v)).toEqual({ trade: true, rare: true });
  });
  it('can\'t be given a shop before you know what they\'re good at', () => { const h = home(1), v = h.folk![who(0).id], hall = { ...me, hall: true }; good(h, v.id, 'smith'); v.h = v.top = 2; expect(folkAct(h, { op: 'job', id: v.id, job: 'smith' }, hall)).toBe(null); expect(folkAct(h, { op: 'job', id: v.id, job: 'hall' }, hall)!.all.job).toBe('hall'); v.h = 3; expect(folkAct(h, { op: 'job', id: v.id, job: 'smith' }, hall)!.all.job).toBe('smith'); });
  it('brings the hearts you won along', () => { const h = home(), at = (n: number, hh: unknown) => { folkAct(h, { op: 'join', v: { ...who(n), h: hh } }, me); return h.folk![who(n).id].h; }; expect([at(0, undefined), at(1, 1), at(2, 4), at(3, 99), at(4, 'x')]).toEqual([HEARTS_IN, HEARTS_IN, 4, HEARTS, HEARTS_IN]); });
  it('gives those who lived here already a specialty: the shop they have, if they have one', () => {
    const h = home(3), [a, b, c] = [0, 1, 2].map(i => h.folk![who(i).id]); for (const v of [a, b, c]) { delete v.sk; delete v.top; } a.job = 'heal'; a.h = 1; b.job = 'hall'; h.folkDay = dayOf(now);
    expect(folkDay(h, now, 'ABCD-1234').changed).toBe(true); expect(a.sk!.t).toBe('heal'); expect(known(a.sk!, a).trade).toBe(true); expect(b.sk).toEqual(skillOf(b.id, 'ABCD-1234')); expect(c.sk).toEqual(skillOf(c.id, 'ABCD-1234')); expect([a.job, b.job]).toEqual(['heal', 'hall']); expect(folkDay(h, now, 'ABCD-1234').changed).toBe(false);
  });
});
