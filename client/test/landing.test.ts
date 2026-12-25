// Every world the ship sails to needs a dock it can reach and you can walk ashore from.
import { describe, expect, it, vi } from 'vitest';
import { READY } from '../src/maker/worlds';
import { coast, startDoc, unpackHeights, type AreaDoc } from '../src/area/doc';
import { BERTH, LANE, dockObj, landing } from '../src/area/landing';

const find = (d: AreaDoc) => { const h = new Float32Array((d.n + 1) ** 2); unpackHeights(d.h, h); return { h, l: landing(d, h) }; };
const height = (d: AreaDoc, h: Float32Array, x: number, z: number) => h[Math.max(0, Math.min(d.n, Math.round(z + d.n / 2))) * (d.n + 1) + Math.max(0, Math.min(d.n, Math.round(x + d.n / 2)))];

describe('the ship\'s landing place', () => {
  it.each(READY)('$n: uses the pier by the start, and takes the place of a ship tied up there', async ({ world }) => {
    const d = (await world()).doc(), { h, l } = find(d); expect(l).not.toBeNull();
    expect(l!.own).toBe(true); expect(Math.hypot(l!.x - d.start.x, l!.z - d.start.z)).toBeLessThan(30);
    expect(l!.away).toEqual([]); // its berth is kept free, and one put there for show makes way
    const show = { i: 'show', k: 'pirateship', x: l!.x + l!.c * BERTH, z: l!.z - l!.s * BERTH }, again = landing({ ...d, objs: [...d.objs, show] }, h)!; expect([again.x, again.z, again.own, again.away]).toEqual([l!.x, l!.z, true, ['show']]);
  }, 30_000);
  it.each([['meadow', 96], ['hills', 96], ['meadow', 192], ['peak', 192], ['hills', 384]])('a new %s of %i gets a dock of its own on the shore', (kind, size) => {
    const d = startDoc(kind as string, 'x', size as number), { h, l } = find(d); expect(l).not.toBeNull(); expect(l!.own).toBe(false);
    expect(height(d, h, l!.x, l!.z)).toBeGreaterThan(-.1); // from dry land
    for (let u = BERTH; u < BERTH + LANE; u += 3) expect(height(d, h, l!.x + u * l!.c, l!.z - u * l!.s)).toBeLessThan(-1.2); // out over open sea
    // that dock, saved into the area, is one it would use
    const again = landing({ ...d, objs: [dockObj(l!)] }, h)!; expect(again.own).toBe(true); expect([again.x, again.z]).toEqual([expect.closeTo(l!.x, 3), expect.closeTo(l!.z, 3)]);
  });
  it('has nowhere to go without a sea, until the area is given a coast', () => {
    // about 1 valley in 50 has walls that cut the start off from every shore (the maker says so), so this one is always the same
    const dice = vi.spyOn(Math, 'random').mockReturnValue(.3);
    for (const kind of ['valley', 'flat']) { const d = startDoc(kind, 'x', 96); expect(find(d).l).toBeNull(); expect(find(coast(d)).l).not.toBeNull(); }
    dice.mockRestore();
  });
});
