import { describe, expect, it } from 'vitest';
import { LAYOUTS, THEMES, boxOf, makePlan, onMap, overlaps } from '../src/area/plans';
/// <reference types="vite/client" />
import a1 from '../src/area/props.ts?raw';
import a2 from '../src/area/packprops.ts?raw';
import a3 from '../src/area/pirateprops.ts?raw';
import a4 from '../src/area/fishingprops.ts?raw';
import { SIZES, tidyObj } from '../src/area/doc';

/** The names in the catalogue, read from its source: loading it needs a browser. */
const cat = new Set([a1, a2, a3, a4].flatMap(t => [...t.matchAll(/(?<=[\s,{])(\w+): (?:\{ n: ['"]|\w+\()/g)].map(m => m[1])));
const all = THEMES.flatMap(t => LAYOUTS[t.k].flatMap(([l]) => ([0, 1, 2] as const).flatMap(s => [1, 2, 3, 77, 4242].map(seed => ({ t: t.k, l, s, seed, p: makePlan(t.k, l, s, seed) })))));
/** Meant to touch: walls and their towers, screens, fences, and what stands on a square or a mat. */
const JOINED = new Set(['castlewall', 'castletower', 'castlegate', 'drawbridge', 'shoji', 'netfence', 'torii', 'mine', 'minecart', 'scarecrow', 'pumpkin']);

describe('ready-made builds', () => {
  it('is the same every time for the same seed, and different for another', () => {
    expect(makePlan('cosy', 'village', 1, 5)).toEqual(makePlan('cosy', 'village', 1, 5)); expect(makePlan('cosy', 'village', 1, 5).objs).not.toEqual(makePlan('cosy', 'village', 1, 6).objs);
  });
  it('only uses things that exist, survive saving, and fit in a small area', () => {
    for (const { t, l, s, p } of all) { for (const o of p.objs) { expect(cat.has(o.k) || /^[of]_/.test(o.k), o.k).toBe(true); expect(tidyObj({ ...o, i: 'abc123', g: 'grp123' })).toMatchObject({ k: o.k, x: o.x, z: o.z, g: 'grp123' }); } expect(Math.max(p.hw, p.hd), `${t} ${l} ${s}`).toBeLessThan(47); expect(p.objs.length).toBeLessThan(SIZES[0].max.objs / 3); }
  });
  it('starts with a piece that faces the front', () => { for (const { p } of all) expect(p.objs[0].r || 0).toBe(0); });
  it('never stands one thing inside another', () => {
    const bad: string[] = []; for (const { t, l, s, seed, p } of all) for (let i = 0; i < p.objs.length; i++) for (let j = 0; j < i; j++) { const a = p.objs[i], b = p.objs[j]; if (JOINED.has(a.k) && JOINED.has(b.k)) continue; if (overlaps(boxOf(a), boxOf(b), -.12)) bad.push(`${t} ${l} ${s} ${seed}: ${a.k} in ${b.k}`); } expect(bad).toEqual([]);
  });
  it('puts up the homes a village of its size should have', () => {
    const homes = (p: { objs: { k: string }[] }) => p.objs.filter(o => ['house', 'dojo', 'saloon', 'store', 'sheriff', 'beachhut', 'dockhut', 'baitshop'].includes(o.k)).length;
    for (const { t, l, s, seed, p } of all) if (l === 'village' || l === 'street') expect(homes(p), `${t} ${l} ${s} ${seed}`).toBeGreaterThanOrEqual([3, 5, 8][s]);
  });
  it('closes the castle all the way round', () => {
    for (const { l, p } of all) { if (l !== 'fort') continue; const X = Math.max(...p.objs.filter(o => o.k === 'castletower').map(o => o.x)), Z = Math.max(...p.objs.filter(o => o.k === 'castletower').map(o => o.z)), solid = p.objs.filter(o => JOINED.has(o.k)).map(o => o.k === 'castlegate' ? { x: 0, z: o.z, r: 0, hw: 4, hd: 1 } : boxOf(o)), at = (x: number, z: number) => solid.some(b => overlaps(b, { x, z, r: 0, hw: .02, hd: .02 }, .05)); for (let u = -X; u <= X; u += .25) for (const z of [-Z, Z]) expect(at(u, z), `x ${u} z ${z}`).toBe(true); for (let v = -Z; v <= Z; v += .25) for (const x of [-X, X]) expect(at(x, v)).toBe(true); }
  });
  it('has nobody in it', () => { for (const { p } of all) expect(Object.keys(p).sort()).toEqual(['hd', 'hw', 'objs', 'path', 'paths']); });
  it('turns with the map', () => { const q = onMap(0, 5, { x: 10, z: 10, r: Math.PI / 2 }); expect(q.x).toBeCloseTo(15); expect(q.z).toBeCloseTo(10); });
});
