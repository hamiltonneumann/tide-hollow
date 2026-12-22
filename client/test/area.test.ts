import { PACKS, PACK_MAX, fitPack, slotsOf } from '../src/core/packs';
import { describe, it, expect } from 'vitest';
import { packHeights, unpackHeights, packKinds, unpackKinds, packWater, unpackWater, tidyDoc, tidyFoe, startDoc, STARTS, MAX, MAX_H } from '../src/area/doc';
import { ITEM_ID, ID_ITEM } from '../src/entities/actions';
import { WEAR, OUTFITS } from '../src/entities/appearance';
import { ICON, INAME } from '../src/ui/icons';
import { GN } from '../src/world/ground';

const heights = (s: string) => { const o = new Float32Array((GN + 1) * (GN + 1)); unpackHeights(s, o); return o; }, kinds = (s: string) => { const o = new Uint8Array(GN * GN); unpackKinds(s, o); return o; }, waters = (s: unknown) => { const o = new Float32Array(GN * GN); unpackWater(s as any, o); return o; };

describe('area terrain codec', () => {
  it('keeps heights to within a few centimetres', () => {
    const h = new Float32Array((GN + 1) * (GN + 1)); for (let i = 0; i < h.length; i++) h[i] = Math.sin(i / 50) * 5 + 4;
    const back = heights(packHeights(h)); let worst = 0; for (let i = 0; i < h.length; i++) worst = Math.max(worst, Math.abs(back[i] - h[i]));
    expect(back.length).toBe(h.length); expect(worst).toBeLessThan(.06);
  });
  it('keeps ground kinds and water', () => {
    const g = new Uint8Array(GN * GN); for (let i = 0; i < g.length; i++) g[i] = 1 + i % 7;
    expect([...kinds(packKinds(g))]).toEqual([...g]);
    const w = new Float32Array(GN * GN).fill(-99); w[500] = 2.5; w[501] = 2.5; const back = waters(packWater(w));
    expect(back[499]).toBe(-99); expect(back[500]).toBeCloseTo(2.5, 1); expect(back[502]).toBe(-99);
  });
});

describe('area documents', () => {
  it('makes a usable area from every starting shape', () => {
    for (const s of STARTS) { const d = startDoc(s.k, 'Test'), h = heights(d.h); expect(d.name).toBe('Test'); expect(Math.max(...h)).toBeLessThanOrEqual(MAX_H); expect([...h].every(Number.isFinite)).toBe(true); }
  });
  it('turns junk into something safe', () => {
    for (const junk of [null, undefined, 5, 'x', [], { objs: 'no', foes: [null, 3, {}], npcs: {}, h: 7, start: { x: NaN, z: 1e9 } }]) {
      const d = tidyDoc(junk); expect(Array.isArray(d.objs)).toBe(true); expect(Number.isFinite(d.start.x)).toBe(true); expect(Math.abs(d.start.z)).toBeLessThan(50);
    }
  });
  it('keeps no respawn, a respawn time and the enemy type', () => {
    expect(tidyFoe({ rs: 0, k: 'bow' })).toMatchObject({ rs: 0, k: 'bow' }); expect(tidyFoe({ rs: 300 }).rs).toBe(300);
    expect(['sword', 'dual', 'dagger', 'bow', 'random']).toContain(tidyFoe({ k: 'dragon' } as any).k);
  });
  it('holds to the limits', () => {
    const d = tidyDoc({ objs: Array.from({ length: MAX.objs + 50 }, (_, i) => ({ i: 'o' + i, k: 'oak', x: 0, z: 0 })) }); expect(d.objs.length).toBeLessThanOrEqual(MAX.objs);
    expect(tidyDoc(JSON.parse(JSON.stringify(tidyDoc(d))))).toEqual(tidyDoc(d));
  });
});

describe('packs', () => {
  it('has every piece of every outfit in the wardrobe, with ids short enough to give away', () => {
    for (const [k, o] of Object.entries(OUTFITS)) { expect(('o:' + k).length).toBeLessThanOrEqual(16); for (const [slot, id] of Object.entries(o.wear)) { expect(WEAR[slot][id], slot + ':' + id).toBeTruthy(); expect(`w:${slot}:${id}`.length).toBeLessThanOrEqual(16); } }
  });
  it('gives every held item a matching number, and every weapon a name and a picture', () => {
    for (const [k, n] of Object.entries(ITEM_ID)) expect(ID_ITEM[n]).toBe(k);
    for (const k of ['sword', 'katana', 'dual', 'bow', 'dagger']) { expect(INAME[k]).toBeTruthy(); expect(ICON[k]).toContain('<svg'); }
  });
});

describe('backpacks', () => {
  it('names, draws and sizes every one, smallest first', () => {
    for (const [i, p] of PACKS.entries()) { expect(INAME[p.item]).toBe(p.name); expect(ICON[p.item]).toContain('<svg'); if (i) expect(p.slots).toBeGreaterThan(PACKS[i - 1].slots); }
    expect(slotsOf('brown')).toBe(4); expect(slotsOf('big')).toBe(7); expect(slotsOf(null)).toBe(0); expect(PACK_MAX).toBe(20);
  });
  it('never loses anything when moving to another size', () => {
    expect(fitPack(['map', null, 'sword'], 7)[0].slice(0, 3)).toEqual(['map', null, 'sword']);
    expect(fitPack([null, null, null, 'map', null, 'sword'], 2)).toEqual([['map', 'sword'], []]);
    expect(fitPack(['map', 'sword', 'camera'], 2)).toEqual([['map', 'sword'], ['camera']]);
  });
});
