// The ready-made worlds have to come out the same every time, fit inside an area's limits, and be possible to finish.
import { describe, expect, it } from 'vitest';
import { READY } from '../src/maker/worlds';
import { BEASTS, isBeast, type BeastKind } from '../src/core/beasts';
import { madeFrom, RECAST } from '../src/core/recast';
import { tradeOf } from '../src/area/shops';
import { AFLOAT, BOATS } from '../src/area/boatkinds';
import { landing } from '../src/area/landing';
import { sizeOf, tidyDoc, unpackHeights } from '../src/area/doc';

describe.each(READY)('$n', ({ world, n }) => {
  const made = world(); // building one takes a second or two, so both tests look at the same one
  it('is a huge area inside every limit, and always the same', async () => {
    const w = await made, d = w.doc(), { max } = sizeOf(384), json = JSON.stringify(d);
    expect(JSON.stringify((await world()).doc())).toBe(json); expect(d.name).toBe(n); expect(d.n).toBe(384);
    expect(json.length).toBeLessThan(900_000); // the server takes 950,000
    expect(w.objs.length).toBeLessThan(max.objs); expect(w.objs.length - d.objs.length).toBeLessThan(30); /* what a boss needed out of its way */ expect(d.foes.reduce((s, f) => s + f.n, 0)).toBeLessThanOrEqual(max.foes); expect(d.npcs.length).toBe(w.npcs.length);
    expect(JSON.stringify(tidyDoc(JSON.parse(json)))).toBe(json); // nothing was cut short
    const words = (w.npcs as any[]).flatMap(p => [p.name, ...p.say, ...(p.after || [])]), kept = d.npcs.flatMap(p => [p.name, ...p.say, ...(p.after || [])]); expect(kept).toEqual(words);
    expect(new Set([...d.objs, ...d.foes, ...d.npcs, ...d.chests, ...d.zones].map(o => o.i)).size).toBe(d.objs.length + d.foes.length + d.npcs.length + d.chests.length + d.zones.length);
  }, 30_000);
  it('has a shop to walk into for everyone with a trade', async () => {
    const d = (await made).doc(), traders = d.npcs.filter(p => p.work); expect(traders.length).toBeGreaterThanOrEqual(5); expect(new Set(traders.map(p => p.in)).size).toBe(traders.length);
    for (const p of traders) { const o = d.objs.find(q => q.i === p.in)!; expect(tradeOf(o.k), p.name).toBe(p.work!.job); expect(o.v).toBeTruthy(); }
  }, 30_000);
  it('has its own dock for the ship, with nothing in the way', async () => {
    const d = (await made).doc(), h = new Float32Array(385 * 385); unpackHeights(d.h, h); const l = landing(d, h); expect(l?.own).toBe(true); expect(l!.away).toEqual([]);
  }, 30_000);
  it('has every boat you can drive in the water, since one on land stays there', async () => {
    const w = await made; for (const o of w.doc().objs) if (BOATS[o.k]) expect(w.wet(o.x, o.z) - w.y(o.x, o.z), `${o.k} at ${o.x}, ${o.z}`).toBeGreaterThan(AFLOAT);
  }, 30_000);
  it('has someone to befriend and treasures to find in every area, and a shop far from town', async () => {
    const w = await made, d = w.doc(), inside = (q: { x: number; z: number; rx: number; rz: number }, o: { x: number; z: number }) => Math.hypot((o.x - q.x) / q.rx, (o.z - q.z) / q.rz) < 1.1;
    const friends = d.npcs.filter(p => !p.work && p.talk !== 'none' && p.say.length); expect(friends.length).toBeGreaterThanOrEqual(13);
    for (const q of w.regions) { expect(friends.some(p => inside(q, p)), q.name).toBe(true); expect(d.finds.filter(f => inside(q, f)).length, q.name).toBeGreaterThanOrEqual(2); }
    expect(d.finds.filter(f => f.k.startsWith('t:') && f.n === 1).length).toBeGreaterThanOrEqual(5);
    const who = RECAST.find(q => madeFrom(d) === q)!; expect(d.foes.filter(f => isBeast(f.k)).length).toBe(who.swaps.length + who.more.filter(m => !m[5]).length); for (const m of who.more) expect(d.foes.some(f => f.k === m[2] && Math.hypot(f.x - (m[4] || m)[0], f.z - (m[4] || m)[1]) < 3.5), m.join()).toBe(true); expect(d.foes.filter(f => BEASTS[f.k as BeastKind]?.boss).length).toBe(1);
    expect(d.foes.reduce((s, f) => s + f.n * (f.k === 'puddlet' ? 3 : f.k === 'hollow' ? 5 : 1), 0)).toBeLessThanOrEqual(100); // with the ones that wait out of sight
    // every creature on the list found its spot
    expect(d.zones.some(z => z.k === 'heal')).toBe(false); // no healing pools (hamilton): healers, cooks and food do that
    for (const t of ['cook', 'shop', 'smith', 'heal']) expect(d.npcs.some(p => p.work?.job === t), t).toBe(true);
    expect(d.npcs.some(p => p.work?.job === 'cook' && Math.hypot(p.x - d.start.x, p.z - d.start.z) > 100)).toBe(true);
  }, 30_000);
  it('hands out every key it asks for, and has a calm, level place to land', async () => {
    const d = (await made).doc(), given = new Set([...d.chests.map(c => c.item), ...d.npcs.map(p => p.gift || ''), ...d.foes.flatMap(f => (f.drops || []).filter(q => q.p === 100).map(q => q.k))].filter(k => k.startsWith('k:')).map(k => k.slice(2)));
    for (const o of d.objs) if (o.l?.k === 'key') expect(given.has(o.l.key), o.l.key).toBe(true);
    for (const k of d.keys!) expect(d.objs.some(o => o.l?.key === k.i), k.n).toBe(true);
    const h = new Float32Array(385 * 385); unpackHeights(d.h, h); const { x, z } = d.start, near: number[] = [];
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (Math.hypot(i, j) <= 4) near.push(h[(Math.round(z) + 192 + j) * 385 + Math.round(x) + 192 + i]);
    expect(Math.min(...near)).toBeGreaterThan(-.2); expect(Math.max(...near) - Math.min(...near)).toBeLessThan(1);
    for (const f of d.foes) expect(Math.hypot(f.x - x, f.z - z)).toBeGreaterThan(30);
    const lv = d.foes.filter(f => f.name).map(f => f.lv); expect(lv.filter(l => l === 3)).toHaveLength(1); expect(lv).toContain(1); expect(lv).toContain(2); expect(lv.every(Boolean)).toBe(true); // one legendary, the last boss's
  }, 30_000);
});
