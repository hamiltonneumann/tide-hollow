// The release that brings the creatures updates and publishes the ready-made worlds by itself, so it must not lose anything of the maker's.
import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(ctx, env) { this.ctx = ctx; this.env = env; } } }));
import { Atlas } from '../src/index.js';
import { RECAST, creature } from '../../client/src/core/recast.ts';
import { isBeast } from '../../client/src/core/beasts.ts';
import { READY, readyDoc } from '../../client/src/maker/worlds';

const kinds = d => d.foes.filter(f => isBeast(f.k)).length, near = (f, [x, z]) => Math.hypot(f.x - x, f.z - z) < 3.5;
const ready = {}, before = {}, once = {}; // now, before any creatures (with healing pools), and after the first three kinds
beforeAll(async () => {
  for (const w of RECAST) {
    ready[w.k] = await readyDoc(w.k); const d = (await READY.find(r => r.k === w.k).world()).doc(true);
    before[w.k] = { ...d, zones: [...d.zones, { i: w.ids[0] + 'zzz', k: 'heal', x: 0, z: 0, rad: 2 }, { i: 'mine1', k: 'heal', x: 5, z: 5, rad: 2 }] };
    once[w.k] = { ...d, foes: d.foes.map(f => { const q = !f.name && w.swaps.find(q => near(f, q)); return q ? creature(f, q[2], q[3]) : f; }) };
  }
}, 90_000);
function atlas(entries, env = { AUTO_WORLDS: '1' }) {
  const m = new Map(Object.entries(entries)), st = {
    get: async k => structuredClone(m.get(k)), put: async (k, v) => { for (const [a, b] of typeof k === 'string' ? [[k, v]] : Object.entries(k)) m.set(a, structuredClone(b)); },
    delete: async k => { for (const a of [k].flat()) m.delete(a); }, list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort()), transaction: f => f(st),
  };
  const files = { fetch: async u => new Response(JSON.stringify(ready[u.match(/ready\/(\w+)\.json/)[1]])) };
  const make = () => new Atlas({ storage: st, blockConcurrencyWhile: f => f() }, { ASSETS: files, ...env }), call = async (o, op, b = {}) => (await o.fetch(new Request('https://atlas/' + op, { method: 'POST', body: JSON.stringify(b) }))).json();
  return { m, make, call };
}
const head = (id, at, doc, pub) => ({ ['a:' + id]: { id, name: doc.name, rev: 3, at, pub: pub ? { name: pub.name, blurb: '', listed: true, at: 1 } : null, keys: [] }, ['d:' + id]: doc, ...(pub ? { ['p:' + id]: pub, ['v:' + id + ':1']: pub } : {}) });

describe('the ready-made worlds go live with their creatures', () => {
  it('publishes all five when the maker has none, once', async () => {
    const { m, make, call } = atlas({}), r = await call(make(), 'public'); expect(r.data.map(a => a.name).sort()).toEqual(['Castle Kingdom', 'Fisherman\'s Coast', 'Pirate Bay', 'Samurai World', 'Wild West']);
    for (const a of r.data) expect(kinds((await call(make(), 'doc', { id: a.id })).data.doc)).toBeGreaterThan(5);
    await call(make(), 'unpublish', { id: r.data[0].id }); expect((await call(make(), 'public')).data).toHaveLength(4); expect(m.get('up:creatures5').log).toHaveLength(5);
  });
  it('keeps the maker\'s own changes, and leaves unpublished work out of what players see', async () => {
    const pub = structuredClone(before.pirate), gone = pub.foes.findIndex(f => near(f, RECAST[1].swaps[0])), took = pub.foes.splice(gone, 1)[0]; pub.objs = pub.objs.slice(5); pub.name = 'My Bay';
    const draft = structuredClone(pub); draft.name = 'My Bay, half done'; const { m, make, call } = atlas(head('mybay1', 50, draft, pub)); await call(make(), 'public');
    const p = m.get('p:mybay1'), d = m.get('d:mybay1'); expect(p.name).toBe('My Bay'); expect(d.name).toBe('My Bay, half done'); expect(m.get('a:mybay1')).toMatchObject({ rev: 4, pub: { name: 'My Bay' } });
    for (const q of [p, d]) { expect(pub.objs.length - q.objs.length).toBeLessThan(40); expect(q.objs.every(o => pub.objs.some(e => e.i === o.i))).toBe(true); expect(q.foes.some(f => f.i === took.i)).toBe(false); expect(kinds(q)).toBe(kinds(ready.pirate) - 1); expect(q.zones.filter(z => z.k === 'heal').map(z => z.i)).toEqual(['mine1']); }
    const kept = [...m.keys()].filter(k => k.startsWith('v:mybay1:')).sort(); expect(kept).toHaveLength(3); expect(kept.map(k => m.get(k))).toEqual([pub, draft, p]); // both as they were, then the new one expect(m.has('a:readypirate')).toBe(false);
  });
  it('publishes the newest of several drafts, and not one the maker deleted', async () => {
    const { m, make, call } = atlas({ ...head('older1', 10, before.castle), ...head('newer1', 20, before.castle), 't:gone11': { id: 'gone11', doc: before.cowboy }, ...head('own111', 30, { name: 'Mine', foes: [], zones: [], keys: [] }) });
    const live = (await call(make(), 'public')).data.map(a => a.id).sort(); expect(live).toEqual(['newer1', 'readyfishing', 'readypirate', 'readysamurai']); expect(m.get('a:older1').pub).toBe(null); expect([...m].some(([k, v]) => k.startsWith('v:newer1:') && kinds(v) === 0)).toBe(true);
    expect((await call(make(), 'creatures')).data).toEqual(expect.arrayContaining(['castle: published from a draft', 'castle: another draft, updated', 'cowboy: deleted by the maker, left out', 'samurai: new'])); expect(m.get('d:own111').name).toBe('Mine'); expect(m.get('a:own111').rev).toBe(3);
  });
  it('does nothing without its switch, and a failure keeps nobody out', async () => {
    const off = atlas({}, {}); expect((await off.call(off.make(), 'public')).data).toEqual([]);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {}), bad = atlas(head('mybay1', 5, before.pirate, before.pirate), { AUTO_WORLDS: '1', ASSETS: { fetch: async () => new Response('', { status: 404 }) } });
    expect((await bad.call(bad.make(), 'public')).data.map(a => a.id)).toEqual(['mybay1']); expect(bad.m.has('up:creatures5')).toBe(false); expect(bad.m.get('p:mybay1')).toEqual(before.pirate); err.mockRestore();
  });
  it('brings the second lot to worlds that had the first, and publishes nothing that isn\'t', async () => {
    const mine = structuredClone(once.fishing), den = RECAST[4].more.find(q => q[2] === 'hollow'), hut = { i: 'myhut001', k: 'house', x: den[4][0], z: den[4][1] }; mine.objs.push(hut); mine.zones.push({ i: 'f2pool', k: 'heal', x: 0, z: 0, rad: 2 });
    const { m, make, call } = atlas({ 'up:creatures': { at: 1, log: [] }, ...head('pirate1', 9, once.pirate, once.pirate), ...head('castle1', 8, once.castle), ...head('fishin1', 7, mine, mine), ...head('samura1', 6, ready.samurai, ready.samurai) });
    expect((await call(make(), 'public')).data.map(a => a.id).sort()).toEqual(['fishin1', 'pirate1', 'samura1']); expect([...m.keys()].some(k => k.startsWith('a:ready'))).toBe(false);
    expect(m.get('p:pirate1').foes).toEqual(ready.pirate.foes); expect(m.get('p:pirate1').objs).toEqual(ready.pirate.objs); expect(m.get('a:castle1').pub).toBe(null); expect(m.get('d:castle1').foes.some(f => f.k === 'silkmaw')).toBe(true);
    const f = m.get('p:fishin1'); expect(f.foes.some(q => q.k === 'hollow')).toBe(false); const two = RECAST[4].more.find(q => q[2] === 'marktwo')[4]; expect(f.objs).toEqual(mine.objs.filter(o => Math.hypot(o.x - two[0], o.z - two[1]) >= 9)); expect(f.objs.some(o => o.i === hut.i)).toBe(true); expect(f.zones.slice(0, -1)).toEqual(mine.zones); expect(f.zones.at(-1).text).toBe('Queen Mark Two\'s Workshop'); expect(kinds(f)).toBe(kinds(ready.fishing) - 1); // built on, so left alone
    expect(m.get('a:samura1').rev).toBe(3); expect((await call(make(), 'creatures')).data).toContain('samurai: nothing to change');
  });
});
