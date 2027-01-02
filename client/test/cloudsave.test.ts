// Which save wins when a device and the account don't agree, and what the server does with one that comes in.
import { expect, test } from 'vitest';
import { decide, markOf, type Online, type Tie } from '../src/core/cloudsave';
import { isSave, takeSave } from '../../server/src/lib.js';

const P = (coins: number, more = {}): any => ({ level: 2, xp: 5, coins, metThomas: coins > 0, inv: [null, null], ...more });
const on = (rev: number, p: any, dev = 'other'): Online => ({ rev, dev, P: p }), tie = (rev: number, p: any, pid = 'me'): Tie => ({ pid, rev, mark: markOf(p), sum: '' });
const go = (here: any, t: Tie | null, online: Online | null) => decide(here, t, 'me', 'this', online);

test('progress from before online saving goes up, and a new phone gets it', () => {
  expect(go(P(50), null, null)).toBe('send'); expect(go(P(0), null, null)).toBe('same');
  expect(go(P(0), null, on(3, P(50)))).toBe('take'); expect(go(P(0, { level: 20 }), null, on(3, P(50)))).toBe('take'); // signing in brings the level along by itself
  expect(go(P(50), null, on(1, P(0)))).toBe('send');
});
test('nobody loses anything when two devices were both played on', () => {
  expect(go(P(50), null, on(1, P(70)))).toBe('ask'); expect(go(P(50), null, on(1, P(50)))).toBe('same');
  expect(go(P(60), tie(1, P(50)), on(2, P(70)))).toBe('ask'); expect(go(P(50), tie(1, P(50)), on(2, P(70)))).toBe('take');
  expect(go(P(60), tie(1, P(50)), on(1, P(50)))).toBe('send'); expect(go(P(60), tie(1, P(50)), on(2, P(55), 'this'))).toBe('send'); // its own, the answer got lost
});
test('another account on this device never gets this one\'s things', () => { expect(go(P(50), tie(4, P(50), 'you'), null)).toBe('fresh'); expect(go(P(50), tie(4, P(50), 'you'), on(1, P(9)))).toBe('take'); });
test('tidying a save up isn\'t playing', () => {
  expect(markOf(P(5, { inv: ['map'], chest: [], fish: {}, hp: 3 }))).toBe(markOf({ hp: 90, inv: ['map', null, null], coins: 5, xp: 5, level: 2 })); expect(markOf(P(5))).not.toBe(markOf(P(6)));
});
test('the server keeps the newest and never writes over another device', () => {
  const p = JSON.stringify({ P: P(5), isles: [] }); expect(isSave(p)).toBe(true); expect(isSave('{}')).toBe(false); expect(isSave('x')).toBe(false);
  const a = takeSave(undefined, { base: 0, dev: 'a', at: 10, p }, 1).save!; expect(a.rev).toBe(1);
  expect(takeSave(a, { base: 0, dev: 'b', at: 20, p }, 2)).toEqual({ clash: true, rev: 1 }); expect(takeSave(a, { base: 1, dev: 'b', at: 5, p }, 2).save!.rev).toBe(2);
  expect(takeSave(a, { base: 0, dev: 'a', at: 20, p }, 2).save!.rev).toBe(2); expect(takeSave(a, { base: 0, dev: 'a', at: 5, p }, 2)).toEqual({ rev: 1 });
});
