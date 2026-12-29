import { describe, expect, it } from 'vitest';
import { DROP_ODDS, foeRank, leftBehind, LEGEND_ODDS, rarityOf, rankOf, UP_COST, UP_GEM, UP_MOST, upIn, upOut, upsOf } from '../src/core/rarity';
import { findOf } from '../src/core/finds';
import { BEASTS } from '../src/core/beasts';
import { newWork, tidyWork } from '../src/area/jobs';

describe('weapon rarity', () => {
  it('goes common, uncommon, rare, legendary, and stays there', () => { expect([0, 1, 2, 3, 4, 10].map(n => rarityOf(n).n)).toEqual(['Common', 'Uncommon', 'Rare', 'Legendary', 'Legendary', 'Legendary']); expect(rankOf(-2)).toBe(0); });
  it('reads whatever was saved', () => { expect(upsOf(undefined, 'sword')).toBe(0); expect(upsOf({ sword: 99 }, 'sword')).toBe(10); expect(upsOf({ sword: 'x' as any }, 'sword')).toBe(0); });
  it('leaves with the first one, not with the others', () => { expect(upOut({ sword: 2, bow: 1 }, 'sword', 0)).toEqual({ up: { bow: 1 }, lv: 2 }); expect(upOut({ sword: 2 }, 'sword', 1)).toEqual({ up: { sword: 2 }, lv: 0 }); });
  it('comes along when picked up', () => {
    expect(upIn({}, 'sword', 3, false)).toEqual({ sword: 3 }); expect(upIn({ sword: 1 }, 'sword', 3, true)).toEqual({ sword: 3 }); expect(upIn({ sword: 2 }, 'sword', undefined, true)).toEqual({ sword: 2 });
    expect(upIn({ sword: 2 }, 'sword', 0, false)).toEqual({}); // a new one is common, whatever became of the last
    expect(upIn({}, 'sword', 1e9, false)).toEqual({ sword: 10 });
  });
});

describe('what enemies carry', () => {
  const share = (hp: number) => { const n = [0, 0, 0, 0]; for (let i = 0; i < 1000; i++) n[foeRank(hp, (i + .5) / 1000)]++; return n; };
  it('is better the tougher they are', () => { expect(share(30)).toEqual([920, 80, 0, 0]); expect(share(150)[2]).toBe(250); expect(share(600)).toEqual([0, 350, 650, 0]); });
  it('is left behind less often the rarer it is', () => { expect([...DROP_ODDS].sort((a, b) => b - a)).toEqual(DROP_ODDS); expect(new Set(DROP_ODDS).size).toBe(3); });
  it('is only ever Legendary from a boss, and seldom', () => {
    const got = (lv: number, boss: boolean) => { const n = [0, 0, 0, 0, 0]; for (let i = 0; i < 1000; i++) n[leftBehind(lv, boss, (i + .5) / 1000) + 1]++; return n; };
    for (const lv of [0, 1, 2, 3]) { expect(got(lv, false)[4]).toBe(0); expect(got(lv, true)[4]).toBe(LEGEND_ODDS * 1000); } expect(got(2, false)[3]).toBe(10); expect(got(3, false)[0]).toBe(1000);
    for (const b of Object.values(BEASTS)) expect(b.arms?.lv ?? 0).toBeLessThan(3);
  });
});

describe('a blacksmith', () => {
  it('asks far more for each step, in coins and crystals', () => { expect(findOf(UP_GEM)?.n).toBe('Crystal'); for (let i = 1; i < UP_COST.length; i++) { expect(UP_COST[i].coins).toBeGreaterThan(UP_COST[i - 1].coins * 4); expect(UP_COST[i].gems).toBeGreaterThan(UP_COST[i - 1].gems * 2); } });
  it('never makes a Legendary, even one placed before that was so', () => { expect(rarityOf(UP_MOST).n).toBe('Rare'); expect(newWork('smith').upMax).toBe(2); expect(tidyWork({ job: 'smith', up: 60, upMax: 6 })).toMatchObject({ upMax: 2 }); expect(tidyWork({ job: 'smith', upMax: 0 })!.upMax).toBe(0); });
});
