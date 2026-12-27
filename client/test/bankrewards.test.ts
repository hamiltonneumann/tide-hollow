import { describe, it, expect } from 'vitest';
import { DEEDS } from '../src/core/deeds';
import { BANK_ONLY, CLOTHS, COATS, COAT0, REWARDS, RODS, SHOVELS, bankWear, reached, rewardName, tidyWon, tierState, unlockedIds, waiting } from '../src/core/bankrewards';
import { WEAR, closet, fixApp } from '../src/entities/appearance';
import { colsOf } from '../src/entities/species';

const fish = DEEDS.find(d => d.k === 'fish')!;
describe('bank rewards', () => {
  it('has three for every achievement with tiers, all different, and all real', () => {
    expect(Object.keys(REWARDS).sort()).toEqual(DEEDS.filter(d => d.at).map(d => d.k).sort());
    const all = Object.values(REWARDS).flat(); expect(new Set(all.map(rewardName)).size).toBe(27);
    for (const r of all) if (r.kind === 'wear') for (const [s, id] of r.wear) expect(WEAR[s][id]).toBeTruthy(); else expect(r.kind === 'cloth' ? CLOTHS[r.id] : r.kind === 'coat' ? COATS.find(c => c.id === r.id) : r.kind === 'shovel' ? SHOVELS[r.id] : RODS[r.id]).toBeTruthy();
  });
  it('waits at the counter from the moment a tier is finished until it is pressed', () => {
    expect([9, 10, 49, 50, 250].map(n => waiting({ fish: n }, []))).toEqual([0, 1, 1, 2, 3]);
    expect([0, 1, 2].map(t => tierState(fish, t, { fish: 60 }, ['fish:0']))).toEqual(['won', 'ready', 'locked']); expect(waiting({ fish: 60 }, ['fish:0', 'fish:1'])).toBe(0);
  });
  it('says which tiers a total has just passed', () => {
    expect(reached('fish', 9, 10)).toEqual(['Bronze']); expect(reached('fish', 10, 11)).toEqual([]); expect(reached('spent', 0, 1200)).toEqual(['Bronze', 'Silver']); expect(reached('kos', 0, 50)).toEqual([]);
  });
  it('gives clothes and colors you own on every island', () => {
    expect(bankWear(['earned:0', 'earned:2'], 'hat')).toEqual(['tophat']); expect(closet({ ward: { pants: ['pants', 'chaps'] }, won: ['earned:0'] }, 'pants')).toEqual(['pants', 'chaps', 'banker']); expect(closet({ won: [] }, 'hat')).toEqual(['none']);
    expect(unlockedIds(['finds:0', 'finds:2'], 'shovel')).toEqual(['copper', 'gold']); expect(BANK_ONLY.has('hat:tophat')).toBe(true); expect(BANK_ONLY.has('hat:crown')).toBe(false);
  });
  it('keeps a palette from the bank on an animal, and not on a human', () => {
    const cat = fixApp({ race: 'cat', pal: COAT0 + 2 }); expect(cat.pal).toBe(COAT0 + 2); expect(colsOf(cat)).toEqual(COATS[2].c); expect(fixApp({ race: 'cat', pal: 999 }).pal).toBe(0); expect(fixApp({ race: 'human', pal: COAT0 }).pal).toBe(0);
  });
  it('drops nonsense from what was saved', () => { expect(tidyWon(['fish:0', 'fish:0', 'fish:7', 'junk', 3, 'kos:0'])).toEqual(['fish:0']); expect(tidyWon(null)).toEqual([]); });
});
