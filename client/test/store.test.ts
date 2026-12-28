// The phone's storage filling up: the towns kept for the sea chart's pictures make room for everything else.
import { afterEach, expect, test, vi } from 'vitest';
import { store } from '../src/save/store';

afterEach(() => vi.unstubAllGlobals());
function phone(room: number) {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => { m.delete(k); },
    setItem: (k: string, v: string) => { let n = v.length; for (const [q, s] of m) if (q !== k) n += s.length; if (n > room) throw new Error('full'); m.set(k, v); },
  });
  return m;
}
test('a full phone drops the chart\'s towns to save what matters', () => {
  const m = phone(100); store.set('th_towns', 'x'.repeat(60)); store.set('th_player', 'y'.repeat(70));
  expect(store.get('th_player', '')).toBe('y'.repeat(70)); expect(m.has('th_towns')).toBe(false);
  expect(store.trySet('th_towns', 'x'.repeat(60))).toBe(false); expect(store.get('th_player', '')).toBe('y'.repeat(70)); // and never the other way round
  expect(store.trySet('th_islands', 'z'.repeat(60))).toBe(false);
});
