// The release that brings the creatures updates and publishes the ready-made worlds by itself, so it must not lose anything of the maker's.
import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(ctx, env) { this.ctx = ctx; this.env = env; } } }));
import { Atlas } from '../src/index.js';
import { RECAST, creature } from '../../client/src/core/recast.ts';
import { readyDoc } from '../../client/src/maker/worlds';

const NEW = ['puddlet', 'bones', 'grubbin'], kinds = d => d.foes.filter(f => NEW.includes(f.k)).length;
const ready = {}, before = {};
beforeAll(async () => {
  for (const w of RECAST) {
    const d = ready[w.k] = await readyDoc(w.k); // and as it was before: people where the creatures are, and a healing pool
    before[w.k] = { ...d, foes: d.foes.map(f => NEW.includes(f.k) ? { ...creature(f, 'sword', 2), fit: 'pirate' } : f), zones: [...d.zones, { i: w.ids[0] + 'zzz', k: 'heal', x: 0, z: 0, rad: 2 }, { i: 'mine1', k: 'heal', x: 5, z: 5, rad: 2 }] };
  }
}, 60_000);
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
    await call(make(), 'unpublish', { id: r.data[0].id }); expect((await call(make(), 'public')).data).toHaveLength(4); expect(m.get('up:creatures').log).toHaveLength(5);
  });
  it('keeps the maker\'s own changes, and leaves unpublished work out of what players see', async () => {
    const pub = structuredClone(before.pirate), gone = pub.foes.findIndex(f => f.k === 'sword' && !f.name), took = pub.foes.splice(gone, 1)[0]; pub.objs = pub.objs.slice(5); pub.name = 'My Bay';
    const draft = structuredClone(pub); draft.name = 'My Bay, half done'; const { m, make, call } = atlas(head('mybay1', 50, draft, pub)); await call(make(), 'public');
    const p = m.get('p:mybay1'), d = m.get('d:mybay1'); expect(p.name).toBe('My Bay'); expect(d.name).toBe('My Bay, half done'); expect(m.get('a:mybay1')).toMatchObject({ rev: 4, pub: { name: 'My Bay' } });
    for (const q of [p, d]) { expect(q.objs).toEqual(pub.objs); expect(q.foes.some(f => f.i === took.i)).toBe(false); expect(kinds(q)).toBe(kinds(ready.pirate) - 1); expect(q.zones.filter(z => z.k === 'heal').map(z => z.i)).toEqual(['mine1']); }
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
    expect((await bad.call(bad.make(), 'public')).data.map(a => a.id)).toEqual(['mybay1']); expect(bad.m.has('up:creatures')).toBe(false); expect(bad.m.get('p:mybay1')).toEqual(before.pirate); err.mockRestore();
  });
});
