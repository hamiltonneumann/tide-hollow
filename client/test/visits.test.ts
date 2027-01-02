import { describe, expect, it } from 'vitest';
import { askers, ASKERS, ASKS, DONE, favorOf, WANTS } from '../src/core/favors';
import { cartOf, KEEPS, keepOne, LASTS, landsAt, PRIZES, prizeFor, ranked, rivalFish, RIVALS, total, worthIt, SLOT, STARS, visitAt, visitIn } from '../src/core/visits';
import { findOf, findPrice } from '../src/core/finds';
import { dayOf, folkAct, folkId, HEARTS, HEARTS_IN, type FolkHome } from '../src/core/villagers';

const ids = Array.from({ length: 8 }, (_, i) => folkId('a', 'n' + i)), isle = 'ABCD-1234';

describe('favors', () => {
  it('asks a few villagers a day, the same ones whoever looks', () => {
    for (let d = 1; d < 40; d++) { const l = askers(ids, isle, d); expect(l.length).toBe(ASKERS); expect(askers([...ids].reverse(), isle, d)).toEqual(l); } expect(askers([ids[0]], isle, 1)).toEqual([ids[0]]); expect(askers([], isle, 1)).toEqual([]);
    expect(new Set(Array.from({ length: 40 }, (_, d) => askers(ids, isle, d)).flat()).size).toBe(ids.length); // everyone's turn comes
  });
  it('asks for something that can be done', () => {
    const kinds = new Set<string>(); for (let d = 0; d < 200; d++) for (const id of ids) { const f = favorOf(id, ids, isle, d); kinds.add(f.kind); expect(f.coins).toBeGreaterThan(0); if (f.kind === 'word') { expect(ids).toContain(f.to); expect(f.to).not.toBe(id); } if (f.kind === 'bring') expect(WANTS[f.what!]).toBeDefined(); expect(favorOf(id, [id], isle, d).kind).not.toBe('word'); }
    expect([...kinds].sort()).toEqual(Object.keys(ASKS).sort()); for (const l of [...Object.values(ASKS), ...Object.values(DONE)].flat()) expect(l.split('_').length % 2, l).toBe(1);
    expect([WANTS.fish.has('f:perch'), WANTS.fish.has('c:perch'), WANTS.fish.has('f:boot'), WANTS.treasure.has('t:shell'), WANTS.treasure.has('t:runefire')]).toEqual([true, false, false, true, false]);
  });
  it('gives a heart once a day, whoever does it', () => {
    const now = Date.UTC(2027, 0, 2, 12), me = { pid: 'p_a', islander: true, admin: false, now }, h: FolkHome = { npc: {} }, id = ids[0]; folkAct(h, { op: 'join', v: { id, name: 'Bella', app: {}, s: 1 } }, me);
    expect(folkAct(h, { op: 'favor', id }, me)!.all).toMatchObject({ op: 'favor', by: 'p_a' }); expect(h.folk![id]).toMatchObject({ h: HEARTS_IN + 1, top: HEARTS_IN + 1, idle: 0, fav: dayOf(now) }); expect(folkAct(h, { op: 'favor', id }, { ...me, pid: 'p_b' })).toBe(null);
    for (let d = 1; d < 5; d++) folkAct(h, { op: 'favor', id }, { ...me, now: now + d * 864e5 }); expect(h.folk![id].h).toBe(HEARTS); expect(folkAct(h, { op: 'favor', id: 'v_nobody' }, me)).toBe(null);
  });
});

describe('visiting events', () => {
  it('comes now and then, inside its half hour, with stars only after dark', () => {
    const n: Record<string, number> = {}; for (let s = 1e6; s < 1e6 + 2000; s++) { const v = visitIn(isle, s, 0); n[v?.kind || 'none'] = (n[v?.kind || 'none'] || 0) + 1; if (!v) continue;
      expect(v.from).toBeGreaterThanOrEqual(s * SLOT); expect(v.to).toBeLessThan((s + 1) * SLOT); expect(v.to - v.from).toBe(LASTS[v.kind]); expect(visitAt(isle, v.from, 0)).toEqual(v); expect(visitAt(isle, v.to, 0)).toBe(null);
      const hour = v.from / 36e5 % 24; if (v.kind === 'meteors') expect(hour >= 20.75 || hour < 4.75).toBe(true); if (v.kind === 'contest') expect(hour >= 4.75 && hour < 20.75).toBe(true); }
    for (const k of ['merchant', 'contest', 'meteors', 'none']) expect(n[k], k).toBeGreaterThan(150); expect(landsAt(STARS - 1)).toBeLessThan(LASTS.meteors);
  });
  it('sells nothing for less than a merchant would pay for it', () => { for (let i = 0; i < 50; i++) { const l = cartOf(isle, 'v' + i); expect(new Set(l.map(q => q.k)).size).toBe(l.length); for (const q of l) { expect(q.p).toBeGreaterThan(0); if (findOf(q.k)) expect(q.p).toBeGreaterThan(findPrice(q.k)); } } });
  it('has rivals whose points only go up, and a prize for everyone who caught something', () => {
    for (let n = 0; n < RIVALS; n++) { let was = 0; for (let t = 0; t <= LASTS.contest; t += 2e4) { const l = rivalFish(isle, 'v1', n, t), p = total(l); expect(l.length).toBeLessThanOrEqual(KEEPS); expect(p).toBeGreaterThanOrEqual(was); was = p; } expect(was).toBeGreaterThan(0); expect(total(rivalFish(isle, 'v1', n, LASTS.contest * 9))).toBe(was); }
    expect([1, 2, 3, 4, 7].map(p => prizeFor(p, 3))).toEqual([...PRIZES, PRIZES[3]]); expect(prizeFor(1, 0)).toBe(0); expect(ranked([{ k: 'me', pts: 3 }, { k: 'a', pts: 3 }, { k: 'b', pts: 9 }]).map(q => q.k)).toEqual(['b', 'me', 'a']);
  });
  it('counts five fish, and a sixth takes the place of the smallest', () => {
    let l: string[] = []; for (const k of ['salmon', 'sardine', 'tuna', 'perch', 'bass']) { expect(worthIt(l, k)).toBe(true); const q = keepOne(l, k); expect(q.out).toBe(''); l = q.list; } expect(total(l)).toBe(11);
    expect(worthIt(l, 'trout')).toBe(false); expect(worthIt(l, 'koi')).toBe(true); const q = keepOne(l, 'koi'); expect(q.out).toBe('sardine'); expect(q.list).toHaveLength(KEEPS); expect(total(q.list)).toBe(15);
  });
  it('has rivals who are good at it', () => {
    const mean = (n: number) => { let s = 0; for (let i = 0; i < 300; i++) s += total(rivalFish(isle, 'v' + i, n, LASTS.contest)); return s / 300; }, m = [0, 1, 2].map(mean); expect(m[0]).toBeGreaterThan(9); expect(m[1]).toBeGreaterThan(m[0]); expect(m[2]).toBeGreaterThan(m[1]); expect(m[2]).toBeLessThan(40);
  });
});
