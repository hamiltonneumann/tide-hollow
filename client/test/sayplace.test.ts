// Speech bubbles: over a head when there's room, beside it when there isn't, and never on the face or the boxes in the corners.
import { describe, expect, it } from 'vitest';
import { place, type Head, type Screen } from '../src/ui/sayplace';

const S: Screen = { w: 874, h: 402, left: 245, leftDown: 80, right: 700, rightDown: 66 }, head = (x: number, y: number, r = 25): Head => ({ x, y, r, over: y - r * 1.4 });
const box = (p: Head, w: number, h: number, s = S) => { const q = place(p, w, h, s); return { ...q, l: q.x - w / 2, r: q.x + w / 2, t: q.y - h, b: q.y }; };
describe('speech bubbles', () => {
  it('sits over the head when there is room', () => { const p = head(437, 250), b = box(p, 260, 60); expect(b.tail).toBe('down'); expect(b.b).toBe(p.over); expect(b.x).toBe(437); });
  it('goes beside a head near the top, like a shopkeeper behind the counter', () => { const p = head(437, 110), b = box(p, 260, 60); expect(b.tail).toBe('left'); expect(b.l).toBeGreaterThan(p.x + p.r); });
  it('goes to the other side when the near one runs off the screen', () => { const p = head(780, 130), b = box(p, 260, 60); expect(b.tail).toBe('right'); expect(b.r).toBeLessThan(p.x - p.r); });
  it('never covers the face, leaves the screen or touches the corner boxes', () => {
    for (let x = 20; x <= 850; x += 15) for (let y = 40; y <= 380; y += 10) for (const [w, h] of [[120, 40], [280, 44], [300, 84]]) {
      const p = head(x, y), b = box(p, w, h), t = b.t - 15; // with the name on top
      expect(b.l).toBeGreaterThanOrEqual(0); expect(b.r).toBeLessThanOrEqual(S.w); expect(t).toBeGreaterThanOrEqual(0); expect(b.b).toBeLessThanOrEqual(S.h);
      expect(b.l < x + 20 && b.r > x - 20 && b.t < y + 20 && b.b > y - 20).toBe(false);
      expect(b.l < S.left && t < S.leftDown).toBe(false); expect(b.r > S.right && t < S.rightDown).toBe(false);
    }
  });
  it('does not flicker between the two', () => { const p = head(437, 121); p.over = 84; expect(place(p, 200, 60, S).tail).toBe('down'); expect(place(p, 200, 60, S, 'left').tail).toBe('left'); });
});
