// Tidehollow room server.
// - Serves the game from ../public
// - /api/*: sign in (Google, or username-only when no Google client id is set), profile, create island, look up island
//   (all data goes through the Google Sheets Apps Script API)
// - /ws/<CODE>: live room for one island, run by the Island Durable Object
import { DurableObject } from 'cloudflare:workers';

const DROP_LIFE_MS = 5 * 60e3;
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

// ---- session tokens: "<player_id>.<expiry>.<hmac>", signed with the server-only SHEETS_SECRET ----
const TOKEN_DAYS = 60;
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(env, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('tidehollow-session:' + env.SHEETS_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)));
}
async function signToken(env, pid) { const body = pid + '.' + (Date.now() + TOKEN_DAYS * 864e5); return body + '.' + await hmac(env, body); }
async function verifyToken(env, tok) {
  const parts = String(tok || '').split('.');
  if (parts.length !== 3 || !/^p_[A-Za-z0-9]{4,20}$/.test(parts[0]) || !(+parts[1] > Date.now())) return null;
  return (await hmac(env, parts[0] + '.' + parts[1])) === parts[2] ? parts[0] : null;
}
// Google ID token check (Google's tokeninfo endpoint validates the signature; we check audience, issuer and expiry).
async function googleSub(env, credential) {
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
  if (!r.ok) return null;
  const t = await r.json();
  if (t.aud !== env.GOOGLE_CLIENT_ID) return null;
  if (t.iss !== 'accounts.google.com' && t.iss !== 'https://accounts.google.com') return null;
  if (!(+t.exp * 1000 > Date.now())) return null;
  return t.sub || null;
}
function appFromRow(l) {
  if (!l || !l.head) return null;
  return { height: +l.height || 1, head: l.head, skin: l.skin, hair: l.hair, hairC: l.hair_color, brows: l.brows, eyes: l.eyes, eyeC: l.eye_color,
    nose: l.nose, mouth: l.mouth, wear: l.eyewear, wearC: l.eyewear_color, top: l.top, topC: l.top_color, botC: l.bottom_color, shoeC: l.shoe_color };
}
async function session(env, google_sub) {
  const { player_id } = await sheets(env, 'login', { google_sub });
  const r = await sheets(env, 'getPlayer', { player_id }).catch(() => ({}));
  const pl = r.player || {};
  return { player_id, token: await signToken(env, player_id), username: pl.username || '', level: +pl.level || 1, xp: +pl.xp || 0, app: appFromRow(r.look) };
}
const body = async req => { try { return await req.json(); } catch { return {}; } };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p === '/api/health') return json({ ok: true, service: 'tidehollow-rooms', configured: !!(env.SHEETS_URL && env.SHEETS_SECRET), google_client_id: env.GOOGLE_CLIENT_ID || '' });
      if (p === '/api/auth' && req.method === 'POST') { // Google sign-in
        if (!env.GOOGLE_CLIENT_ID) return json({ ok: false, error: 'google sign-in is not set up' }, 400);
        const { credential } = await body(req);
        const sub = credential && await googleSub(env, credential);
        if (!sub) return json({ ok: false, error: 'google sign-in failed' }, 401);
        return json({ ok: true, data: await session(env, 'google:' + sub) });
      }
      if (p === '/api/login' && req.method === 'POST') { // username-only accounts, only while Google sign-in is not configured
        if (env.GOOGLE_CLIENT_ID) return json({ ok: false, error: 'use google sign-in' }, 400);
        const { guest_id } = await body(req);
        if (!/^p_[a-z0-9]{4,20}$/.test(guest_id || '')) return json({ ok: false, error: 'bad guest_id' }, 400);
        return json({ ok: true, data: await session(env, 'guest:' + guest_id) });
      }
      if (p === '/api/profile' && req.method === 'POST') { // set username (and look) for the signed-in account
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        const username = clean(b.username, 14);
        if (!username) return json({ ok: false, error: 'pick a username' }, 400);
        await sheets(env, 'savePlayer', { player_id: pid, username });
        if (b.app && typeof b.app === 'object') await sheets(env, 'saveLook', lookRow({ id: pid, app: b.app }));
        return json({ ok: true, data: { username } });
      }
      if (p === '/api/island' && req.method === 'POST') {
        const { name, token } = await body(req), pid = await verifyToken(env, token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        const n = clean(name, 20) || 'Island';
        return json({ ok: true, data: { ...(await sheets(env, 'createIsland', { name: n, owner_id: pid })), name: n } });
      }
      const m = p.match(/^\/api\/island\/([A-Za-z0-9-]+)$/);
      if (m) {
        const code = normCode(m[1]);
        if (!CODE_RE.test(code)) return json({ ok: false, error: 'bad code' }, 400);
        const r = await sheets(env, 'getIsland', { island_code: code });
        return json({ ok: true, data: r && { code: r.island.island_code, name: r.island.name, seed: Number(r.island.seed), owner: r.island.owner_id } });
      }
      // mail: photos sent to a friend wait in their mailbox (one Mailbox object per player) until they keep or discard them
      const mm = p.match(/^\/api\/mail\/(send|list|count|take)$/);
      if (mm && req.method === 'POST') {
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'auth' }, 401);
        const box = id => env.MAILBOX.get(env.MAILBOX.idFromName(id));
        if (mm[1] === 'send') {
          const to = String(b.to || ''), img = String(b.img || '');
          if (!/^p_[A-Za-z0-9]{4,20}$/.test(to) || to === pid) return json({ ok: false, error: 'bad recipient' }, 400);
          if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img) || img.length > 300000) return json({ ok: false, error: 'bad photo' }, 400);
          const r = await box(to).fetch('https://mail/add', { method: 'POST', body: JSON.stringify({ from: pid, fromName: clean(b.fromName, 14) || 'A friend', img, note: clean(b.note, 80) }) });
          return json(await r.json());
        }
        const r = await box(pid).fetch('https://mail/' + mm[1], { method: 'POST', body: JSON.stringify({ id: String(b.id || '') }) });
        return json(await r.json());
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
    this.drops = [];  // items set down on the ground: shared, live only while someone is on the island
    this.dirty = false;
    this.loading = null;
  }

  async load(code) {
    const r = await sheets(this.env, 'getIsland', { island_code: code });
    if (!r) return false;
    this.island = { code: r.island.island_code, name: r.island.name, seed: Number(r.island.seed) };
    this.items = ((r.save && r.save.items) || []).filter(i => i && i.k === 'sign'); // signs are the only placeable item for now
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

  hostTzo() { const id = this.hostId(); for (const p of this.players.values()) if (p.id === id) return p.tzo; return null; }
  hostId() { let h = null; for (const p of this.players.values()) if (p.ready && (!h || p.joined < h.joined)) h = p; return h && h.id; }
  list() { return [...this.players.values()].filter(p => p.ready).sort((a, b) => a.joined - b.joined).map(p => this.pub(p)); }
  pub(p) { return { id: p.id, s: p.slot, eq: p.eq | 0, home: p.home || '', name: p.name, app: p.app, level: p.level, xp: p.xp, x: p.x, z: p.z, yaw: p.yaw }; }
  freeSlot() { const used = new Set([...this.players.values()].map(p => p.slot)); for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i; return -1; }
  othersRaw(ws, s) { for (const [w, p] of this.players) if (w !== ws && p.ready) try { w.send(s); } catch {} }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  others(ws, o) { const s = JSON.stringify(o); for (const [w, p] of this.players) if (w !== ws && p.ready) try { w.send(s); } catch {} }
  log(player_id, event, detail) { this.ctx.waitUntil(sheets(this.env, 'logSession', { island_code: this.island.code, player_id, event, detail }).catch(() => {})); }

  async onMessage(ws, raw) {
    const p = this.players.get(ws);
    if (raw.charCodeAt(0) === 91) { // '[': compact packets
      if (!p || !p.ready) return;
      let a; try { a = JSON.parse(raw); } catch { return; }
      if (!Array.isArray(a)) return;
      const q = a.map(n => Math.round(+n || 0));
      if (q[0] === 1 && q.length === 6) { // move [1, x*100, z*100, yaw*100, vx*100, vz*100]
        p.x = q[1] / 100; p.z = q[2] / 100; p.yaw = q[3] / 100;
        this.othersRaw(ws, '[1,' + p.slot + ',' + q.slice(1).join(',') + ']');
      } else if (q[0] === 2 && q.length === 3 && q[1] >= 1 && q[1] <= 9) { // effect [2, kind, arg]: 1 jump (style), 2 wave, 3 shake tree #arg, 4 whack, 5 axe swing, 6 emote, 7 hold item
        if (q[1] === 7) p.eq = q[2] >= 0 && q[2] <= 3 ? q[2] : 0; // remembered so late joiners see what you hold
        this.othersRaw(ws, '[2,' + p.slot + ',' + q[1] + ',' + q[2] + ']');
      }
      return;
    }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello' && !p) {
      if (this.players.size >= MAX_PLAYERS) { this.send(ws, { t: 'error', error: 'full' }); return ws.close(4000, 'full'); }
      const id = await verifyToken(this.env, m.token);
      if (!id) { this.send(ws, { t: 'error', error: 'auth' }); return ws.close(4003, 'auth'); }
      for (const [w, q] of this.players) if (q.id === id) { this.players.delete(w); try { w.close(4001, 'replaced'); } catch {} }
      const me = { id, name: clean(m.name, 14) || 'Islander', home: clean(m.home, 20), app: m.app && typeof m.app === 'object' ? m.app : {}, level: +m.level || 1, xp: +m.xp || 0,
        shells: +m.shells || 0, fruit: +m.fruit || 0, x: +m.x || 0, z: +m.z || 0, yaw: 0, eq: [0, 1, 2, 3].includes(+m.eq) ? +m.eq : 0,
        tzo: Number.isFinite(+m.tzo) && Math.abs(+m.tzo) <= 840 ? Math.round(+m.tzo) : 0, joined: Date.now(), ready: false, slot: -1 }; // tzo: minutes ahead of UTC (the host's clock sets island time)
      me.slot = this.freeSlot();
      this.players.set(ws, me);
      const oldHost = this.hostId();
      let intro_needed = true;
      try { intro_needed = (await sheets(this.env, 'visit', { island_code: this.island.code, player_id: id })).intro_needed; } catch {}
      if (!this.players.has(ws)) return;
      me.ready = true;
      const online = this.list().length;
      this.send(ws, { t: 'welcome', island: this.island, items: this.items, drops: this.liveDrops(), players: this.list(), host: this.hostId(), tzo: this.hostTzo(), you: id, intro_needed });
      this.others(ws, { t: 'join', player: this.pub(me) });
      if (oldHost !== this.hostId()) this.others(null, { t: 'host', host: this.hostId(), tzo: this.hostTzo() });
      this.log(id, 'join', me.name);
      this.ctx.waitUntil(sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: online }).catch(() => {}));
      if (online === 1) this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
      return;
    }
    if (!p || !p.ready) return;
    switch (m.t) {
      case 'sign': { // place / edit / remove a sign; saved with the island
        const txt = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (m.op === 'add') {
          const it = m.item || {}, text = txt(it.text);
          if (!/^s_[a-z0-9]{4,12}$/.test(it.id || '') || !text || this.items.length >= 200 || this.items.some(i => i.id === it.id)) return;
          const item = { id: it.id, k: 'sign', x: Math.round(+it.x || 0), z: Math.round(+it.z || 0), rot: Math.round((+it.rot || 0) * 1000) / 1000, text, by: p.id };
          if (Math.abs(item.x) > 60 || Math.abs(item.z) > 60 || this.items.some(i => i.x === item.x && i.z === item.z)) return;
          this.items.push(item);
          this.others(ws, { t: 'sign', op: 'add', item });
        } else if (m.op === 'edit') {
          const it = this.items.find(i => i.id === m.id), text = txt(m.text);
          if (!it || !text) return;
          it.text = text;
          this.others(ws, { t: 'sign', op: 'edit', id: it.id, text });
        } else if (m.op === 'remove') {
          const i = this.items.findIndex(x => x.id === m.id);
          if (i < 0) return;
          this.items.splice(i, 1);
          this.others(ws, { t: 'sign', op: 'remove', id: m.id });
        } else return;
        this.dirty = true;
        this.log(p.id, 'sign_' + m.op, String(m.id || (m.item && m.item.id) || ''));
        // save within 30 s of a change (the regular autosave is every 3 minutes)
        this.ctx.waitUntil(this.ctx.storage.getAlarm().then(a => { if (!a || a > Date.now() + 30000) return this.ctx.storage.setAlarm(Date.now() + 30000); }));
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
      case 'chat': { // speech above your head, for everyone on the island
        const text = String(m.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
        const now = Date.now(); if (!text || now - (p.chatT || 0) < 700) return; p.chatT = now; // at most a message every 0.7 s
        this.others(ws, { t: 'chat', id: p.id, text });
        break;
      }
      case 'mailping': { // tell a friend on this island that mail just arrived for them
        const to = String(m.to || '');
        for (const [w, q] of this.players) if (q.id === to && q.ready) this.send(w, { t: 'mail', from: p.name });
        break;
      }
      case 'drop': { // an item set down on the ground: everyone sees it, anyone can pick it up (not saved with the island)
        const k = ['sign', 'axe', 'camera', 'map'].includes(m.k) ? m.k : null, x = +m.x, z = +m.z;
        if (!k || !/^d_[a-z0-9]{4,16}$/.test(String(m.id || '')) || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 60 || Math.abs(z) > 60 || this.drops.length >= 60 || this.drops.some(d => d.id === m.id)) return;
        const d = { id: m.id, k, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, by: p.id, at: Date.now() };
        this.liveDrops(); this.drops.push(d);
        this.others(ws, { t: 'drop', op: 'add', item: { ...d, age: 0 } });
        break;
      }
      case 'pick': { // first one to ask gets it
        this.liveDrops(); const i = this.drops.findIndex(d => d.id === m.id);
        if (i < 0) { this.send(ws, { t: 'pick', id: String(m.id || '').slice(0, 24), ok: false }); break; }
        const [d] = this.drops.splice(i, 1);
        this.send(ws, { t: 'pick', id: d.id, k: d.k, ok: true });
        this.others(ws, { t: 'drop', op: 'remove', id: d.id, by: p.id, name: p.name });
        break;
      }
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
    if (newHost && newHost !== oldHost) { this.others(null, { t: 'host', host: newHost, tzo: this.hostTzo() }); this.log(newHost, 'host_key', 'from ' + p.id); }
    this.log(p.id, 'leave', p.name);
    this.ctx.waitUntil(sheets(this.env, 'savePlayer', { player_id: p.id, username: p.name, level: p.level, xp: p.xp, shells: p.shells, fruit: p.fruit }).catch(() => {}));
    const online = this.list().length;
    if (online === 0) { this.drops = []; this.ctx.waitUntil(this.save('last_player_left', 0)); }
    else this.ctx.waitUntil(sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: online }).catch(() => {}));
  }

  liveDrops() { const now = Date.now(); this.drops = this.drops.filter(d => now - d.at < DROP_LIFE_MS); return this.drops.map(d => ({ ...d, age: now - d.at })); } // unclaimed drops vanish after 5 minutes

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

const MAIL_MAX = 30;
export class Mailbox extends DurableObject {
  async fetch(req) {
    const op = new URL(req.url).pathname.slice(1), b = await req.json().catch(() => ({})), st = this.ctx.storage;
    const all = async () => [...(await st.list({ prefix: 'm:' })).values()];
    if (op === 'add') {
      const t = Date.now(), id = t.toString(36) + Math.random().toString(36).slice(2, 7);
      await st.put('m:' + id, { id, t, from: b.from, fromName: b.fromName, img: b.img, note: b.note || '' });
      const keys = [...(await st.list({ prefix: 'm:' })).keys()];
      if (keys.length > MAIL_MAX) await st.delete(keys.slice(0, keys.length - MAIL_MAX)); // oldest go first
      return json({ ok: true, data: { id } });
    }
    if (op === 'count') return json({ ok: true, data: { n: (await st.list({ prefix: 'm:' })).size } });
    if (op === 'list') return json({ ok: true, data: { items: await all() } });
    if (op === 'take') { await st.delete('m:' + b.id); return json({ ok: true, data: {} }); }
    return json({ ok: false, error: 'not found' }, 404);
  }
}

function lookRow(p) {
  const a = p.app || {};
  return { player_id: p.id, height: a.height, head: a.head, skin: a.skin, hair: a.hair, hair_color: a.hairC, brows: a.brows, eyes: a.eyes, eye_color: a.eyeC,
    nose: a.nose, mouth: a.mouth, eyewear: a.wear, eyewear_color: a.wearC, top: a.top, top_color: a.topC, bottom_color: a.botC, shoe_color: a.shoeC };
}
