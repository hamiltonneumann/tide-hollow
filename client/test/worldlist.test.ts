import { describe, it, expect, vi } from 'vitest';
vi.mock('cloudflare:workers', () => ({ DurableObject: class { ctx: unknown; env: unknown; constructor(c: unknown, e: unknown) { this.ctx = c; this.env = e; } } }));
// @ts-ignore: the room server is plain JavaScript
import { Atlas } from '../../server/src/index.js';

describe('the list of worlds', () => {
  it('gives worlds that were live before there were levels theirs, once, and leaves the rest of them alone', async () => {
    const m = new Map<string, any>(), get = vi.fn(async (k: string) => structuredClone(m.get(k)));
    const storage = { get, put: async (k: string, v: unknown) => { m.set(k, structuredClone(v)); }, list: async ({ prefix }: { prefix: string }) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) };
    const old = (id: string, name: string, foe: string, listed = true) => { m.set('a:' + id, { id, name, rev: 4, at: 1, pub: { name, blurb: '', listed, at: 1 } }); m.set('p:' + id, { name, foes: [{ i: foe }] }); };
    old('one', 'Castle Kingdom', 'c2001'); old('two', 'My wood', 'zz1'); old('hid', 'Behind a door', 'p2001', false);
    const atlas = new (Atlas as any)({ storage }, {}), ask = async () => Object.fromEntries((await (await atlas.fetch(new Request('https://atlas/public', { method: 'POST', body: '{}' }))).json()).data.map((a: any) => [a.id, a.lv]));
    expect(await ask()).toEqual({ one: 6, two: 0 }); expect(m.get('a:one')).toEqual({ id: 'one', name: 'Castle Kingdom', rev: 4, at: 1, pub: { name: 'Castle Kingdom', blurb: '', listed: true, at: 1, lv: 6, k: 'castle' } });
    get.mockClear(); expect(await ask()).toEqual({ one: 6, two: 0 }); expect(get).not.toHaveBeenCalledWith('p:one');
  });
});
