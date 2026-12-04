// Tidehollow room server.
// - Serves the game from ../public
// - /api/*: login, create island, look up island (via the Google Sheets Apps Script API)
// - /ws/<CODE>: live room for one island, run by the Island Durable Object
import { DurableObject } from 'cloudflare:workers';

const MAX_PLAYERS = 4;
const AUTOSAVE_MS = 3 * 60 * 1000;
const CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
const clean = (s, n) => String(s ?? '').replace(/[^\w ]/g, '').slice(0, n).trim();
const normCode = c => { const v = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return v.slice(0, 4) + '-' + v.slice(4, 8); };

async function sheets(env, action, data) {
  if (!env.SHEETS_URL || !env.SHEETS_SECRET) throw new Error('server not configured: SHEETS_URL / SHEETS_SECRET missing');
  const res = await fetch(env.SHEETS_URL, { method: 'POST', redirect: 'follow', headers: { 'content-type': 'text/plain' },
    body: JSON.stringify({ secret: env.SHEETS_SECRET, action, data }) });
  const text = await res.text();
  let out; try { out = JSON.parse(text); } catch { throw new Error('sheets returned non-JSON (' + res.status + ')'); }
  if (!out.ok) throw new Error('sheets: ' + out.error);
  return out.data;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p === '/api/health') return json({ ok: true, service: 'tidehollow-rooms', configured: !!(env.SHEETS_URL && env.SHEETS_SECRET) });
      if (p === '/api/login' && req.method === 'POST') {
        const { guest_id } = await req.json();
        if (!/^p_[a-z0-9]{4,20}$/.test(guest_id || '')) return json({ ok: false, error: 'bad guest_id' }, 400);
        // Until Google sign-in is added, a guest's browser id stands in for the Google account.
        return json({ ok: true, data: await sheets(env, 'login', { google_sub: 'guest:' + guest_id }) });
      }
      if (p === '/api/island' && req.method === 'POST') {
        const { name, player_id } = await req.json();
        const n = clean(name, 20) || 'Island';
        return json({ ok: true, data: { ...(await sheets(env, 'createIsland', { name: n, owner_id: clean(player_id, 20) })), name: n } });
      }
      const m = p.match(/^\/api\/island\/([A-Za-z0-9-]+)$/);
      if (m) {
        const code = normCode(m[1]);
        if (!CODE_RE.test(code)) return json({ ok: false, error: 'bad code' }, 400);
        const r = await sheets(env, 'getIsland', { island_code: code });
        return json({ ok: true, data: r && { code: r.island.island_code, name: r.island.name, seed: Number(r.island.seed), owner: r.island.owner_id } });
      }
      const w = p.match(/^\/ws\/([A-Za-z0-9-]+)$/);
      if (w) {
        if (req.headers.get('upgrade') !== 'websocket') return json({ ok: false, error: 'expected websocket' }, 426);
        const code = normCode(w[1]);
        if (!CODE_RE.test(code)) return json({ ok: false, error: 'bad code' }, 400);
        return env.ISLAND.get(env.ISLAND.idFromName(code)).fetch(req);
      }
      if (p.startsWith('/api/')) return json({ ok: false, error: 'not found' }, 404);
      return env.ASSETS.fetch(req);
    } catch (e) {
      return json({ ok: false, error: String(e.message || e) }, 500);
    }
  },
};

export class Island extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.players = new Map(); // ws -> player
    this.island = null;       // {code,name,seed}
    this.items = [];
    this.dirty = false;
    this.loading = null;
  }

  async load(code) {
    const r = await sheets(this.env, 'getIsland', { island_code: code });
    if (!r) return false;
    this.island = { code: r.island.island_code, name: r.island.name, seed: Number(r.island.seed) };
    this.items = (r.save && r.save.items) || [];
    return true;
  }

  async fetch(req) {
    const code = normCode(new URL(req.url).pathname.split('/').pop());
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const fail = (error) => { server.send(JSON.stringify({ t: 'error', error })); server.close(4000, error); return new Response(null, { status: 101, webSocket: client }); };
    if (this.players.size >= MAX_PLAYERS) return fail('full');
    if (!this.island) {
      try { this.loading = this.loading || this.load(code); const ok = await this.loading; this.loading = null; if (!ok) return fail('no_island'); }
      catch (e) { this.loading = null; return fail('load_failed'); }
    }
    server.addEventListener('message', ev => this.onMessage(server, ev.data).catch(e => console.log('msg error', e)));
    server.addEventListener('close', () => this.onLeave(server));
    server.addEventListener('error', () => this.onLeave(server));
    return new Response(null, { status: 101, webSocket: client });
  }

  hostId() { let h = null; for (const p of this.players.values()) if (p.ready && (!h || p.joined < h.joined)) h = p; return h && h.id; }
  list() { return [...this.players.values()].filter(p => p.ready).sort((a, b) => a.joined - b.joined).map(p => this.pub(p)); }
  pub(p) { return { id: p.id, s: p.slot, name: p.name, app: p.app, level: p.level, xp: p.xp, x: p.x, z: p.z, yaw: p.yaw }; }
  freeSlot() { const used = new Set([...this.players.values()].map(p => p.slot)); for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i; return -1; }
  othersRaw(ws, s) { for (const [w, p] of this.players) if (w !== ws && p.ready) try { w.send(s); } catch {} }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  others(ws, o) { const s = JSON.stringify(o); for (const [w, p] of this.players) if (w !== ws && p.ready) try { w.send(s); } catch {} }
  log(player_id, event, detail) { this.ctx.waitUntil(sheets(this.env, 'logSession', { island_code: this.island.code, player_id, event, detail }).catch(() => {})); }

  async onMessage(ws, raw) {
    const p = this.players.get(ws);
    if (raw.charCodeAt(0) === 91) { // '[': compact move packet [1, x*100, z*100, yaw*100, vx*100, vz*100]
      if (!p || !p.ready) return;
      let a; try { a = JSON.parse(raw); } catch { return; }
      if (a[0] !== 1 || a.length !== 6) return;
      const q = a.map(n => Math.round(+n || 0));
      p.x = q[1] / 100; p.z = q[2] / 100; p.yaw = q[3] / 100;
      this.othersRaw(ws, '[1,' + p.slot + ',' + q.slice(1).join(',') + ']');
      return;
    }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello' && !p) {
      if (this.players.size >= MAX_PLAYERS) { this.send(ws, { t: 'error', error: 'full' }); return ws.close(4000, 'full'); }
      const id = clean(m.id, 20);
      for (const [w, q] of this.players) if (q.id === id) { this.players.delete(w); try { w.close(4001, 'replaced'); } catch {} }
      const me = { id, name: clean(m.name, 14) || 'Islander', app: m.app && typeof m.app === 'object' ? m.app : {}, level: +m.level || 1, xp: +m.xp || 0,
        shells: +m.shells || 0, fruit: +m.fruit || 0, x: +m.x || 0, z: +m.z || 0, yaw: 0, joined: Date.now(), ready: false, slot: -1 };
      me.slot = this.freeSlot();
      this.players.set(ws, me);
      const oldHost = this.hostId();
      let intro_needed = true;
      try { intro_needed = (await sheets(this.env, 'visit', { island_code: this.island.code, player_id: id })).intro_needed; } catch {}
      if (!this.players.has(ws)) return;
      me.ready = true;
      const online = this.list().length;
      this.send(ws, { t: 'welcome', island: this.island, items: this.items, players: this.list(), host: this.hostId(), you: id, intro_needed });
      this.others(ws, { t: 'join', player: this.pub(me) });
      if (oldHost !== this.hostId()) this.others(null, { t: 'host', host: this.hostId() });
      this.log(id, 'join', me.name);
      this.ctx.waitUntil(sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: online }).catch(() => {}));
      if (online === 1) this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
      return;
    }
    if (!p || !p.ready) return;
    switch (m.t) {
      case 'place': {
        const it = m.item || {};
        if (!/^[\w]{1,24}$/.test(it.id || '') || !/^[a-z]{2,12}$/.test(it.k || '') || this.items.length >= 600) return;
        if (this.items.some(i => i.id === it.id)) return;
        const item = { id: it.id, k: it.k, x: +it.x || 0, z: +it.z || 0, rot: +it.rot || 0, by: p.id };
        this.items.push(item); this.dirty = true;
        this.others(ws, { t: 'place', item });
        break;
      }
      case 'remove': {
        const i = this.items.findIndex(x => x.id === m.id);
        if (i < 0) return;
        this.items.splice(i, 1); this.dirty = true;
        this.others(ws, { t: 'remove', id: m.id });
        break;
      }
      case 'look':
        p.app = m.app && typeof m.app === 'object' ? m.app : p.app; p.name = clean(m.name, 14) || p.name;
        this.others(ws, { t: 'look', id: p.id, app: p.app, name: p.name });
        this.ctx.waitUntil(sheets(this.env, 'saveLook', lookRow(p)).catch(() => {}));
        break;
      case 'stats':
      { const lv = p.level;
        p.level = +m.level || p.level; p.xp = +m.xp || 0; p.shells = +m.shells || 0; p.fruit = +m.fruit || 0;
        if (p.level !== lv) this.others(ws, { t: 'lv', id: p.id, level: p.level }); } // only level-ups go out; XP stays server-side
        break;
      case 'intro_done':
        this.ctx.waitUntil(sheets(this.env, 'introDone', { island_code: this.island.code, player_id: p.id }).catch(() => {}));
        this.ctx.waitUntil(sheets(this.env, 'saveLook', lookRow(p)).catch(() => {}));
        break;
      case 'emote':
        this.others(ws, { t: 'emote', id: p.id, e: clean(m.e, 12) });
        break;
    }
  }

  onLeave(ws) {
    const p = this.players.get(ws);
    if (!p) return;
    const oldHost = this.hostId();
    this.players.delete(ws);
    if (!p.ready) return;
    this.others(null, { t: 'leave', id: p.id });
    const newHost = this.hostId();
    if (newHost && newHost !== oldHost) { this.others(null, { t: 'host', host: newHost }); this.log(newHost, 'host_key', 'from ' + p.id); }
    this.log(p.id, 'leave', p.name);
    this.ctx.waitUntil(sheets(this.env, 'savePlayer', { player_id: p.id, username: p.name, level: p.level, xp: p.xp, shells: p.shells, fruit: p.fruit }).catch(() => {}));
    const online = this.list().length;
    if (online === 0) this.ctx.waitUntil(this.save('last_player_left', 0));
    else this.ctx.waitUntil(sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: online }).catch(() => {}));
  }

  async save(reason, online) {
    if (!this.island) return;
    if (!this.dirty) {
      if (reason === 'last_player_left') { await sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: 0 }).catch(() => {}); if (this.players.size === 0) { this.island = null; this.items = []; } }
      return;
    }
    this.dirty = false;
    try { await sheets(this.env, 'saveIsland', { island_code: this.island.code, reason, items: this.items, players_online: online ?? this.list().length }); }
    catch (e) { this.dirty = true; console.log('save failed', e); }
    if (online === 0 && this.players.size === 0) { this.island = null; this.items = []; } // next visitor reloads from the sheet
  }

  async alarm() {
    if (this.list().length === 0) return;
    await this.save('autosave');
    this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
  }
}

function lookRow(p) {
  const a = p.app || {};
  return { player_id: p.id, height: a.height, head: a.head, skin: a.skin, hair: a.hair, hair_color: a.hairC, brows: a.brows, eyes: a.eyes, eye_color: a.eyeC,
    nose: a.nose, mouth: a.mouth, eyewear: a.wear, eyewear_color: a.wearC, top: a.top, top_color: a.topC, bottom_color: a.botC, shoe_color: a.shoeC };
}
