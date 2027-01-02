// The harbor: which islands are open right now (hamilton 2027-01-02). There are four codes. An island takes one when its mayor opens it
// and keeps it for as long as anybody is there, or out in a world with its crew. Everyone signed in sees those islands and can join them.
// One object for the whole game. It never trusts its own memory about who is where: it asks the islands' rooms each time, so a room
// that disappeared without a word can't keep a code.
import { DurableObject } from 'cloudflare:workers';
import { EPOCH, freeBerth, takeBerth } from './lib.js';

const WORLD = 'w' + EPOCH + ':';
/** A code is kept this long for a crew on its way there, and for an island everybody just left (they may only be sailing out). */
const COMING_MS = 60e3, LEFT_MS = 25e3, AGAIN_MS = 10 * 60e3;
const json = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });

/** Asks the harbor: claim, left, drop or list. */
export const harbor = async (env, op, b = {}) => (await env.HARBOR.get(env.HARBOR.idFromName(WORLD + 'harbor')).fetch('https://harbor/' + op, { method: 'POST', body: JSON.stringify(b) })).json();

export class Harbor extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.told = new Map(); // code -> when everyone last heard that it opened
    this.berths = [null, null, null, null]; // one for each code: {code, name, seed, owner, rooms, until}
    ctx.blockConcurrencyWhile(async () => { const b = await ctx.storage.get('berths'); if (Array.isArray(b)) this.berths = b; });
  }
  save() { return this.ctx.storage.put('berths', this.berths); }

  /** Who is on each island now. Islands that nobody is on, or on the way to, give their code back. */
  async look() {
    const all = this.berths.filter(Boolean), now = new Map();
    await Promise.all(all.map(async b => {
      const rooms = await Promise.all(b.rooms.map(async r => { try { return await (await this.env.ISLAND.get(this.env.ISLAND.idFromName(WORLD + b.code + (r ? ':a:' + r : ''))).fetch('https://island/count')).json(); } catch { return { n: 0, held: true }; } })); // no answer: better to keep it than to give its code away
      if (rooms[0].name) b.name = rooms[0].name;
      b.rooms = b.rooms.filter((r, i) => !r || !rooms[i] || rooms[i].n || rooms[i].held || b.until > Date.now());
      now.set(b.code, { n: rooms.reduce((a, r) => a + (r.n | 0), 0), who: rooms.flatMap(r => r.who || []), held: rooms.some(r => r.held) });
    }));
    let gone = false; this.berths = this.berths.map(b => { const s = b && now.get(b.code); if (!s || s.n || s.held || b.until > Date.now()) return b; gone = true; return null; });
    if (gone) await this.save();
    return now;
  }

  /** An island opened: everybody playing on the others hears about it. Not again for one that was only gone for a moment, and not where its crew is coming from. */
  async tell({ code, name, from }) {
    if (Date.now() - (this.told.get(code) || 0) < AGAIN_MS) return; this.told.set(code, Date.now());
    await Promise.all(this.berths.filter(q => q && q.code !== code && q.code !== from).flatMap(q => q.rooms.map(r => this.env.ISLAND.get(this.env.ISLAND.idFromName(WORLD + q.code + (r ? ':a:' + r : ''))).fetch('https://island/news', { method: 'POST', body: JSON.stringify({ code, name }) }).catch(() => {}))));
  }

  async fetch(req) {
    const op = new URL(req.url).pathname.slice(1), b = await req.json().catch(() => ({}));
    if (op === 'left') { const q = this.berths.find(q => q?.code === b.code); if (q) { q.until = Math.max(q.until, Date.now() + LEFT_MS); await this.save(); } return json({ ok: true }); }
    if (op === 'drop') { this.berths = this.berths.map(q => q?.code === b.code ? null : q); await this.save(); return json({ ok: true }); }
    const now = await this.look();
    if (op === 'claim') { // area: the world they're in, if they aren't on the island itself. open: may this player open it?
      const had = this.berths.some(q => q?.code === b.code), r = takeBerth(this.berths, b, Date.now() + COMING_MS); if (!r.ok) return json(r);
      if (!had) this.ctx.waitUntil(this.tell(b)); await this.save(); return json({ ok: true, n: now.get(b.code)?.n || 0 });
    }
    // list: what to show, and whether the island `mine` could be opened
    return json({ live: this.berths.filter(q => q && (now.get(q.code)?.n || now.get(q.code)?.held)).map(q => ({ code: q.code, name: q.name, seed: q.seed, owner: q.owner, n: now.get(q.code).n, who: now.get(q.code).who })), open: freeBerth(this.berths, b.mine) >= 0 });
  }
}
