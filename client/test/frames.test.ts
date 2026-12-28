import { describe, expect, it } from 'vitest';
import { FRAMES, FrameMeter } from '../src/core/frames';

const run = (m: FrameMeter, sec: number, fps: number) => { for (let i = 0; i < sec * fps; i++) m.add(1 / fps); };
describe('the frame rate counter', () => {
  it('has nothing to say before the first frame', () => { expect(new FrameMeter().read()).toEqual({ fps: 0, worst: 0 }); });
  it('counts frames a second, on any screen', () => { for (const fps of [30, 60, 120]) { const m = new FrameMeter(); run(m, 5, fps); expect(m.read()).toEqual({ fps, worst: Math.round(1000 / fps) }); } });
  it('shows a freeze the average hides, and forgets it later', () => {
    const m = new FrameMeter(); run(m, 5, 60); m.add(.09); run(m, 2, 60); expect(m.read()).toEqual({ fps: 60, worst: 90 });
    run(m, FRAMES.worst + 1, 60); expect(m.read().worst).toBe(17);
  });
  it('follows the last second, not the ones before', () => { const m = new FrameMeter(); run(m, 5, 60); run(m, 2, 20); expect(m.read().fps).toBe(20); });
  it('one very long frame is still a frame rate', () => { const m = new FrameMeter(); run(m, 1, 60); m.add(4); expect(m.read()).toEqual({ fps: 0, worst: 4000 }); });
  it('starts over after a break', () => { const m = new FrameMeter(); run(m, 5, 10); m.reset(); run(m, 1, 60); expect(m.read().worst).toBe(17); });
});
