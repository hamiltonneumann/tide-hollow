import { expect, test } from 'vitest';
import { DOWN, downCode, readDown, type DownMsg } from '../src/core/revive';

test('what goes out comes back the same', () => {
  const all: DownMsg[] = [{ left: 0 }, { left: 1 }, { left: DOWN.secs }, ...[0, 1, 2, 3].flatMap(slot => (['stop', 'start', 'done'] as const).map(step => ({ slot, step })))];
  for (const m of all) expect(readDown(downCode(m))).toEqual(m);
  expect(new Set(all.map(downCode)).size).toBe(all.length); expect(downCode({ left: .2 })).toBe(1); // still down until it says 0
});
