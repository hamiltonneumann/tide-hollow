import { describe, expect, it } from 'vitest';
import { DROP_ODDS, foeRank, rarityOf, rankOf, upIn, upOut, upsOf } from '../src/core/rarity';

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
  it('is better the tougher they are', () => { expect(share(30)).toEqual([920, 80, 0, 0]); expect(share(60)[3]).toBe(10); expect(share(150)[2]).toBe(200); expect(share(600)).toEqual([0, 350, 400, 250]); });
  it('is left behind less often the rarer it is', () => { expect([...DROP_ODDS].sort((a, b) => b - a)).toEqual(DROP_ODDS); expect(new Set(DROP_ODDS).size).toBe(4); });
});
