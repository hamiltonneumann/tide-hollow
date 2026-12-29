import { describe, it, expect } from 'vitest';
import { DISHES } from '../src/core/dishes';
import { along, legs, newWork, tidyRoute, tidyWork, JOBS, MAX_STOPS, MAX_WARES } from '../src/area/jobs';
import { tidyNpc, tidyFoe } from '../src/area/doc';

describe('jobs', () => {
  it('keeps every job as it was set up', () => { for (const j of JOBS) if (j.k) { const w = newWork(j.k); expect(tidyWork(JSON.parse(JSON.stringify(w)))).toEqual(w); } });
  it('drops nonsense and clamps prices', () => {
    expect(tidyWork(null)).toBeUndefined(); expect(tidyWork({ job: 'king' })).toBeUndefined(); expect(tidyWork({ job: '' })).toBeUndefined();
    const w = tidyWork({ job: 'shop', wares: [{ k: 'sword', p: -5 }, { k: 'sword', p: 3 }, { k: '<b>', p: 1 }, null, { k: 'w:hat:crown', p: 1e9 }], mins: 'x' })!;
    expect(w.wares).toEqual([{ k: 'sword', p: 0 }, { k: 'w:hat:crown', p: 99999 }]); expect(w.mins).toBe(15);
    expect(tidyWork({ job: 'shop', wares: Array.from({ length: 60 }, (_, i) => ({ k: 'x' + String.fromCharCode(97 + i % 26) + String.fromCharCode(97 + Math.floor(i / 26)), p: 1 })) })!.wares.length).toBe(MAX_WARES);
  });
  it('gives every dish something', () => { for (const d of Object.values(DISHES)) expect(d.hp + d.en).toBeGreaterThan(0); });
  it('leaves people and enemies from before untouched', () => { const n = tidyNpc({ name: 'Bo' }), f = tidyFoe({}); expect('work' in n || 'mv' in n).toBe(false); expect('mv' in f).toBe(false); });
});
describe('paths', () => {
  const d = { x: 0, z: 0, path: [{ x: 10, z: 0, w: 2 }, { x: 10, z: 10, w: 0 }] };
  it('walks round, waiting where told', () => {
    const p = legs(d); expect(p.length).toBe(3); expect(along(p, 1, 5)).toMatchObject({ x: 5, z: 0, moving: true }); expect(along(p, 1, 11)).toMatchObject({ x: 10, z: 0, moving: false }); expect(along(p, 1, 17)).toMatchObject({ x: 10, z: 5, moving: true });
  });
  it('goes there and back', () => { const p = legs({ ...d, back: true }); expect(p.map(q => [q.x, q.z])).toEqual([[0, 0], [10, 0], [10, 10], [10, 0]]); });
  it('never jumps', () => { const p = legs(d); let a = along(p, 1, 0); for (let t = .1; t < 80; t += .1) { const b = along(p, 1, t); expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(.16); a = b; } });
  it('copes with no path, one spot, and bad data', () => { expect(along(legs({ x: 1, z: 2 }), 1, 9)).toMatchObject({ x: 1, z: 2, moving: false }); expect(along(legs({ x: 1, z: 2, path: [{ x: 1, z: 2, w: 0 }] }), 1, 9).moving).toBe(false); const r = tidyRoute({ mv: 'fly', path: [{ x: 'a' }, ...Array(50).fill({ x: 999, z: 0, w: -1 })] }); expect(r.mv).toBeUndefined(); expect(r.path!.length).toBeLessThanOrEqual(MAX_STOPS); expect(r.path![0]).toEqual({ x: 47.5, z: 0, w: 0 }); });
});
