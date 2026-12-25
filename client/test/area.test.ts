import { PACKS, PACK_MAX, fitPack, slotsOf } from '../src/core/packs';
import { describe, it, expect } from 'vitest';
import { packHeights, unpackHeights, packKinds, unpackKinds, packWater, unpackWater, tidyDoc, tidyFoe, startDoc, STARTS, SIZES, enlarge, MAX_H } from '../src/area/doc';
import { ITEM_ID, ID_ITEM } from '../src/entities/actions';
import { WEAR, OUTFITS } from '../src/entities/appearance';
import { ICON, INAME } from '../src/ui/icons';
import { GN } from '../src/world/ground';
import { energyColor } from '../src/core/util';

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
    expect(tidyFoe({ rs: 0, k: 'bow' })).toMatchObject({ rs: 0, k: 'bow' }); expect(tidyFoe({ rs: 300 }).rs).toBe(300); expect(tidyFoe({ coin: 120 }).coin).toBe(120); expect(tidyFoe({ coin: 9999 }).coin).toBe(200);
    expect([0, 3, 4, '2', undefined].map(lv => tidyFoe({ lv }).lv)).toEqual([0, 3, undefined, undefined, undefined]); // how good its weapon is
    expect(['sword', 'dual', 'dagger', 'bow', 'random']).toContain(tidyFoe({ k: 'dragon' } as any).k);
  });
  it('holds to the limits', () => {
    const d = tidyDoc({ objs: Array.from({ length: SIZES[0].max.objs + 50 }, (_, i) => ({ i: 'o' + i, k: 'oak', x: 0, z: 0 })) }); expect(d.objs.length).toBeLessThanOrEqual(SIZES[0].max.objs);
    expect(tidyDoc(JSON.parse(JSON.stringify(tidyDoc(d))))).toEqual(tidyDoc(d));
  });
});

describe('bigger areas', () => {
  const at = (s: string, n: number, x: number, z: number) => { const o = new Float32Array((n + 1) * (n + 1)); unpackHeights(s, o); return o[(z + n / 2) * (n + 1) + x + n / 2]; };
  it('starts every shape at every size, inside the server\'s limit', () => {
    for (const s of STARTS) for (const z of SIZES) { const d = startDoc(s.k, 'Big', z.n); expect(d.n).toBe(z.n); expect(JSON.stringify(d).length).toBeLessThan(650000); const o = new Uint8Array(z.n * z.n); unpackKinds(d.g, o); expect(packKinds(o)).toBe(d.g); }
  });
  it('treats an area from before there were sizes as a small one', () => { const { n, ...old } = startDoc('hills', 'Old'); expect(n).toBe(96); expect(tidyDoc(old).n).toBe(96); expect(tidyDoc({ ...old, n: 5000 }).n).toBe(96); });
  it('keeps everything where it was when an area grows', () => {
    for (const s of STARTS) for (const land of [true, false]) {
      const d = tidyDoc({ ...startDoc(s.k, 'Grow'), objs: [{ i: 'tree1', k: 'oak', x: 12.5, z: -40 }], fence: { '-47,10': 2 } }), b = enlarge(d, 384, land);
      expect(b.n).toBe(384); expect(b.objs).toEqual(d.objs); expect(b.fence).toEqual(d.fence); expect(b.start).toEqual(d.start);
      for (const [x, z] of [[0, 0], [10, -7], [-15, 12], ...(land ? [] : [[25, 25], [-44, 30]])]) expect(at(b.h, 384, x, z)).toBeCloseTo(at(d.h, 96, x, z), 2);
      if (!d.sea || land) expect(at(b.h, 384, 100, 100)).toBeCloseTo(land ? .3 : -1.9, 1);
    }
  });
  it('allows things far out only where there\'s ground for them', () => {
    const far = { objs: [{ i: 'far1', k: 'oak', x: 180, z: -180 }], npcs: [{ i: 'npc1', x: 0, z: 0, mv: 'path', path: [{ x: 170, z: 4 }] }], fence: { '-150,120': 2 } };
    expect(tidyDoc({ n: 384, ...far }).objs[0].x).toBe(180); expect(tidyDoc({ n: 384, ...far }).npcs[0].path![0].x).toBe(170); expect(tidyDoc({ n: 384, ...far }).fence).toEqual(far.fence); expect(tidyDoc(far).objs[0].x).toBe(47.5);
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

describe('the pirate pack', () => {
  it('keeps a pirate enemy, a hired pirate and the cutlass', () => {
    expect(tidyFoe({ i: 'a', k: 'cutlass', x: 0, z: 0 })!.k).toBe('cutlass'); expect(ID_ITEM[ITEM_ID.cutlass]).toBe('cutlass'); expect(ICON.cutlass && INAME.cutlass).toBeTruthy();
    for (const k of ['captain', 'pirate']) for (const [slot, id] of Object.entries(OUTFITS[k].wear)) expect(WEAR[slot][id]).toBeTruthy();
    for (const [slot, set] of Object.entries(WEAR)) for (const id of Object.keys(set)) expect(`w:${slot}:${id}`).toMatch(/^[a-zA-Z:]{2,16}$/);
  });
  it('fades the energy ring from green to yellow to red', () => {
    expect(energyColor(1)).toBe('rgb(95,207,82)'); expect(energyColor(.5)).toBe('rgb(255,201,60)'); expect(energyColor(0)).toBe('rgb(255,75,75)');
  });
});

describe('looks that go with an area', () => {
  it('keeps glowing water and peeling paint, and leaves them out when they are off', () => {
    const d = tidyDoc({ ...startDoc('flat', 'Bay'), glow: true, objs: [{ i: 'a', k: 'house', x: 0, z: 0, w: true }, { i: 'b', k: 'house', x: 5, z: 0 }] });
    expect(d.glow).toBe(true); expect(d.objs[0].w).toBe(true); expect('w' in d.objs[1]).toBe(false); expect('glow' in tidyDoc(startDoc('flat', 'Bay'))).toBe(false);
  });
});
