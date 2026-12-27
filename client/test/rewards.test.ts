import { describe, expect, it } from 'vitest';
import { hasReward, nextReward, REWARD_EVERY, REWARDS, rewardsBetween, statueLook } from '../src/core/rewards';
import { EM_REWARD, EMOTES } from '../src/entities/actions';
import { appFromRow, lookRow } from '../../server/src/lib.js';

describe('level rewards', () => {
  it('come every fifth level', () => {
    expect(REWARDS.map(r => r.at)).toEqual(REWARDS.map((_, i) => (i + 1) * REWARD_EVERY));
    expect([hasReward('cape', 9), hasReward('cape', 10)]).toEqual([false, true]);
    expect(nextReward(0)!.k).toBe('emotes'); expect(nextReward(5)!.k).toBe('cape'); expect(nextReward(30)).toBeNull();
  });
  it('are handed out once, even over several levels at once', () => {
    expect(rewardsBetween(4, 5).map(r => r.k)).toEqual(['emotes']); expect(rewardsBetween(5, 6)).toEqual([]);
    expect(rewardsBetween(3, 11).map(r => r.k)).toEqual(['emotes', 'cape']);
  });
  it('every emote that waits for a level is a real one, after the ones that were there before', () => {
    for (const k in EM_REWARD) expect(EMOTES.indexOf(k)).toBeGreaterThan(3);
  });
  it('a statue keeps how you look, and nothing big or odd', () => {
    expect(statueLook({ race: 'cat', eyes: 2, cape: '#e8505b', sword: true, pack: 'big', x: { a: 1 }, long: 'a'.repeat(400), bad: NaN })).toEqual({ race: 'cat', eyes: 2, cape: '#e8505b' });
    expect(Object.keys(statueLook(Object.fromEntries(Array.from({ length: 90 }, (_, i) => ['k' + i, i])))).length).toBe(32); expect(statueLook(null)).toEqual({});
  });
  it('what you wear from them is still there when you sign in again', () => {
    const row = lookRow({ id: 'p', app: { skin: '#fff', race: 'cat', cape: '#4d9bff', trail: 'red;}', plate: 1 } }), a = appFromRow({ ...row }) as any;
    expect([a.cape, a.trail, a.plate]).toEqual(['#4d9bff', undefined, 1]);
  });
});
