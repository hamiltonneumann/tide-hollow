// Tidehollow room server.
// World epoch (full resets: hamilton 2026-12-06 and 2026-12-30): islands and mailboxes live in Durable Objects named WORLD + code or
// player, so raising EPOCH (lib.js) starts them all fresh. Accounts start over the first time each one signs in (session). What the
// world maker built is in the Atlas, which isn't part of it. The sheet's old rows stay where they are, but the game no longer opens those islands.
const WORLD = 'w' + EPOCH + ':';
const OBJ_KINDS = ['bridge', 'fountain', 'lamp', 'flagpole', 'flag', 'statue', 'dummy', 'plot', 'campfire', 'cave', 'fishdock', 'rowboat', 'sailboat', 'motorboat'];
const NPC_IDS = ['thomas', 'bank', 'shelter', 'museum']; // the bank, the animal shelter and the museum aren't anyone's home, but they're built and moved like one
// island NPCs pin notes on the town hall board now and then, in character (hamilton 2026-12-07)
const NPC_NOTES = { thomas: ["Lost: one sunny nap spot. Last seen by the dock. Reward: a purr.", "Reminder: the palms on {island}'s beach are best for napping between 2 and 4.", "Fish of the week: whoever catches it, please share. I'm not asking for me. (I am.)", "Please do not move my favourite rock. You know which one.", "Town meeting idea: more benches in the sun.", "Found: one shiny shell. It is mine now. Finders keepers.", "Paths are nice, but have you tried walking on warm sand? Highly recommend.", "If you hear singing at night, it's the crickets. Not me. Definitely not me.", "Welcome to all new islanders! Say hi to the cat. I am the cat.", "The tide comes in and out every day and nobody asks how it's doing. How are you, tide?", "Pond rules: no splashing the cat.", "Trees make shade. Shade makes naps. Plant more trees. Thank you.", "To whoever left a fish by the town hall: I know nothing about where it went.", "Today's weather report: warm, breezy, perfect for doing nothing.", "Help wanted: someone to throw a stick. I will not fetch it.", "{island} is the best island. I have checked all of them. (I have checked one.)", "Look at the stars tonight. I'll be up on a roof somewhere, judging them.", "Please wave when you pass me. I will pretend not to notice. I notice.", "Beach cleanup sign-up: ____ ____ ____ (Thomas will supervise)", "To Sailor Sam: please bring me back a fish. Any fish. A big fish.", "The mayor is doing a great job. This note was not written in exchange for a snack."] }; // NPCs the mayor can build a home for
// - Serves the game from ../public
// - /api/*: sign in (Google, or username-only when no Google client id is set), profile, create island, look up island
//   (all data goes through the Google Sheets Apps Script API)
// - /ws/<CODE>: live room for one island, run by the Island Durable Object
import { DurableObject } from 'cloudflare:workers';
import { GN, GO, GCODE, GNAME, packGround, unpackGround, rotOf, clean, normCode, TOKEN_DAYS, b64u, hmac, signToken, verifyToken, EPOCH, appFromRow, isAdmin, memberFromRow, lookRow, isMaker, AREA_ID, AREA_MAX, areaHead, areaKeys, buildFrom, BUILD_MAX, BUILDS_MAX, SAVE_MAX, isSave, takeSave } from './lib.js';
import { harbor } from './harbor.js';
export { Harbor } from './harbor.js';
import { onPlot } from '../../client/src/core/plot.ts';
import { statueLook } from '../../client/src/core/rewards.ts';
import { isFlag } from '../../client/src/core/flag.ts';
import { PLOT_MAX, farmAct } from '../../client/src/core/farm.ts'; // garden beds and what grows in them
import { donate, tidyMuseum } from '../../client/src/core/museum.ts'; // what's been given to the museum
import { RECAST, madeFrom, recast } from '../../client/src/core/recast.ts'; // the creatures in the ready-made worlds
import { isLook } from '../../client/src/core/homelooks.ts'; // the styles a house can have
import { tidyHome } from '../../client/src/core/homewares.ts'; // how a house is furnished
import { worldKind, worldLv, worldOpen } from '../../client/src/core/worldlocks.ts'; // the level each world opens at
import { boatWare, takeBoat, tidyOwn, withBoat } from '../../client/src/core/boatshop.ts'; // the boats Sailor Sam sells
import { GIVE_MOST } from '../../client/src/core/money.ts';
import { homeKey, putDown, takeUp, tidySpare } from '../../client/src/core/prices.ts'; // what's been dug up goes back up for free. The coins themselves are the game's business
import { isDelve, newDelve } from '../../client/src/core/delve.ts'; // the dungeon: no area anybody built, just an id each game lays out the same way
import { everBuilt, tidyWins } from '../../client/src/core/unlocks.ts'; // which buildings are unlocked
import { FOLK_MAX, folkAct, folkDay, mayBuild, moveIntoShops, shopLook, shopOwner } from '../../client/src/core/villagers.ts'; // the rules for villagers, shared with the game
/** Too close to the town hall (8 by 4 cells, whichever way it's turned) for a house's middle to be here. */
const nearHall = (th, x, z) => onPlot(th, x, z, 6, 4);

const BOAT_SEATS = { rowboat: 2, sailboat: 3, motorboat: 4 }, BOAT_HOME_MS = 180e3; // as in client/src/area/boatkinds.ts and boats.ts
const boatState = (i, b) => ({ i, x: b.x, z: b.z, r: b.r, who: b.who, ago: b.who.length ? 0 : Date.now() - b.at });
const DROP_LIFE_MS = 5 * 60e3;
// A host whose connection drops keeps playing on their own screen, and the room is kept for them: nobody else gets in until
// they're back, or until this long has passed. SILENT_MS: a host who hasn't been heard from for this long has lost it, even
// if the socket never closed (the game sends a ping every 4 s; see client/src/net/steady.ts).
const HOLD_MS = 2 * 60e3, SILENT_MS = 30e3;
const STALE_MS = 5 * 60e3;
const MAX_PLAYERS = 4;
const SAVES_KEPT = 5;
const AUTOSAVE_MS = 3 * 60 * 1000;
const CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });

async function sheets(env, action, data) {
  if (!env.SHEETS_URL || !env.SHEETS_SECRET) throw new Error('server not configured: SHEETS_URL / SHEETS_SECRET missing');
  const res = await fetch(env.SHEETS_URL, { method: 'POST', redirect: 'follow', headers: { 'content-type': 'text/plain' },
    body: JSON.stringify({ secret: env.SHEETS_SECRET, action, data }) });
  const text = await res.text();
  let out; try { out = JSON.parse(text); } catch { throw new Error('sheets returned non-JSON (' + res.status + ')'); }
  if (!out.ok) throw new Error('sheets: ' + out.error);
  return out.data;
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
async function session(env, google_sub) {
  const { player_id, created } = await sheets(env, 'login', { google_sub });
  // the first time since the last fresh start: no name, level or looks. The player id stays, and with it who may open the world maker
  const box = env.MAILBOX.get(env.MAILBOX.idFromName(WORLD + player_id));
  if (!(await (await box.fetch('https://mail/begun', { method: 'POST' })).json()).begun) {
    // what it was goes into its new mailbox first, so a fresh start can be taken back. No copy, no fresh start: signing in fails and can be tried again
    if (!created) await box.fetch('https://mail/keep', { method: 'POST', body: JSON.stringify(await sheets(env, 'getPlayer', { player_id })) });
    if (!created) await Promise.all([
      sheets(env, 'savePlayer', { player_id, username: '', level: 1, xp: 0, shells: 0, fruit: 0, home_island_code: '' }),
      sheets(env, 'saveLook', Object.fromEntries(Object.entries(lookRow({ id: player_id })).map(([k, v]) => [k, v ?? '']))),
    ]);
    await box.fetch('https://mail/begin', { method: 'POST' });
  }
  const r = await sheets(env, 'getPlayer', { player_id }).catch(() => ({}));
  const pl = r.player || {};
  return { player_id, token: await signToken(env, player_id), username: pl.username || '', level: +pl.level || 1, xp: +pl.xp || 0, app: appFromRow(r.look) };
}
/** A binary frame [9, 0, gzipped JSON] (client/src/net/protocol.ts readDoc). */
async function squash(o) {
  const z = new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()), out = new Uint8Array(z.length + 2);
  out[0] = 9; out.set(z, 2); return out;
}
/** A page still open from before the fresh start would bring its old level along. */
const OLD_GAME = 'the game was updated. Close it and open it again';
/** An island as its own room knows it, or null if there's no such island. */
async function islandInfo(env, code) {
  const r = await (await env.ISLAND.get(env.ISLAND.idFromName(WORLD + code)).fetch('https://island/info?code=' + code)).json();
  if (!r.ok) throw new Error(r.error || 'island lookup failed'); return r.data;
}
/** A player's one island. Which it is is kept in their mailbox object. Someone with several from before that gets the first of `hints`
 *  (the game sends the last one played first) that's really theirs. The others stay as they are, they're just not on the menu. */
async function mainIsle(env, pid, hints, keep = true) {
  const box = env.MAILBOX.get(env.MAILBOX.idFromName(WORLD + pid)), kept = (await (await box.fetch('https://mail/isle', { method: 'POST' })).json()).code || '';
  for (const c of new Set([kept, ...(Array.isArray(hints) ? hints : []).slice(0, 12).map(normCode)])) {
    if (!CODE_RE.test(c)) continue; const i = await islandInfo(env, c);
    if (i && i.owner === pid) { if (keep && c !== kept) await setIsle(env, pid, c); return i; }
  }
  return null;
}
/** Where your friends live, for Sailor Sam's list: [{id, code}], the code being the island of theirs you know from before, if any. */
async function friendIsles(env, pid, friends) {
  const all = await Promise.all((Array.isArray(friends) ? friends : []).slice(0, 30).map(async f => {
    const id = String(f?.id || ''); if (!/^p_[A-Za-z0-9]{4,20}$/.test(id) || id === pid) return null;
    try { const i = await mainIsle(env, id, [String(f.code || '')], false); return i && { id, code: i.code, name: i.name, seed: i.seed, owner: id }; } catch { return null; }
  }));
  return all.filter(Boolean);
}
const setIsle = (env, pid, code) => env.MAILBOX.get(env.MAILBOX.idFromName(WORLD + pid)).fetch('https://mail/isle-set', { method: 'POST', body: JSON.stringify({ code }) });
const body = async req => { try { return await req.json(); } catch { return {}; } };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p === '/api/health') return json({ ok: true, service: 'tidehollow-rooms', configured: !!(env.SHEETS_URL && env.SHEETS_SECRET), google_client_id: env.GOOGLE_CLIENT_ID || '' });
      if (p === '/api/auth' && req.method === 'POST') { // Google sign-in
        if (!env.GOOGLE_CLIENT_ID) return json({ ok: false, error: 'google sign-in is not set up' }, 400);
        const { credential, epoch } = await body(req);
        if (epoch !== EPOCH) return json({ ok: false, error: OLD_GAME }, 409);
        const sub = credential && await googleSub(env, credential);
        if (!sub) return json({ ok: false, error: 'google sign-in failed' }, 401);
        return json({ ok: true, data: await session(env, 'google:' + sub) });
      }
      if (p === '/api/login' && req.method === 'POST') { // username-only accounts, only while Google sign-in is not configured
        if (env.GOOGLE_CLIENT_ID) return json({ ok: false, error: 'use google sign-in' }, 400);
        const { guest_id, epoch } = await body(req);
        if (epoch !== EPOCH) return json({ ok: false, error: OLD_GAME }, 409);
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
        const { name, token, mine } = await body(req), pid = await verifyToken(env, token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        if (await mainIsle(env, pid, mine)) return json({ ok: false, error: 'have_island' }, 409); // one each
        const n = clean(name, 20) || 'Island';
        const made = await sheets(env, 'createIsland', { name: n, owner_id: pid }), code = normCode(made.island_code);
        // a new island has no dock: Thomas asks its mayor for one after the town hall. 
        // It also marks the island as made since the last fresh start: without that it can't be opened, so it's asked twice before giving up
        const begin = () => env.ISLAND.get(env.ISLAND.idFromName(WORLD + code)).fetch('https://island/new', { method: 'POST' });
        await begin().catch(begin); await setIsle(env, pid, code);
        return json({ ok: true, data: { ...made, name: n } });
      }
      if (p === '/api/isles' && req.method === 'POST') { // the islands anyone can join right now, and your own. quick: only the first, `mine` being the one you have
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        const mine = b.quick ? null : await mainIsle(env, pid, b.mine), [r, friends] = await Promise.all([harbor(env, 'list', { mine: b.quick ? normCode(String(b.mine || '')) : mine?.code }), friendIsles(env, pid, b.friends)]);
        return json({ ok: true, data: { ...r, friends, ...(b.quick ? {} : { mine }), max: MAX_PLAYERS } });
      }
      const rn = p.match(/^\/api\/island\/([A-Za-z0-9-]+)\/rename$/);
      if (rn && req.method === 'POST') { // the mayor renames their island; everyone on it sees the new name at once
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        const code = normCode(rn[1]), name = clean(b.name, 20);
        if (!CODE_RE.test(code)) return json({ ok: false, error: 'bad code' }, 400);
        if (!name) return json({ ok: false, error: 'pick a name' }, 400);
        const r = await sheets(env, 'getIsland', { island_code: code });
        if (!r) return json({ ok: false, error: 'no_island' }, 404);
        if (String(r.island.owner_id) !== pid) return json({ ok: false, error: 'not_mayor' }, 403);
        try { await sheets(env, 'renameIsland', { island_code: code, name }); }
        catch (e) { return json({ ok: false, error: /unknown_action/.test(String(e.message || e)) ? 'sheet_update_needed' : String(e.message || e) }, 503); }
        await env.ISLAND.get(env.ISLAND.idFromName(WORLD + code)).fetch('https://island/rename', { method: 'POST', body: JSON.stringify({ name }) }).catch(() => {});
        return json({ ok: true, data: { name } });
      }
      const dm = p.match(/^\/api\/island\/([A-Za-z0-9-]+)\/delete$/);
      if (dm && req.method === 'POST') { // the mayor deletes their island: it moves to the Archive tab (admins can restore it by hand) and everyone on it is sent home
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        const code = normCode(dm[1]);
        if (!CODE_RE.test(code)) return json({ ok: false, error: 'bad code' }, 400);
        const r = await sheets(env, 'getIsland', { island_code: code });
        if (!r) return json({ ok: true, data: { gone: true } });
        if (String(r.island.owner_id) !== pid) return json({ ok: false, error: 'not_mayor' }, 403);
        try { await sheets(env, 'archiveIsland', { island_code: code, by: pid }); }
        catch (e) { return json({ ok: false, error: /unknown_action/.test(String(e.message || e)) ? 'sheet_update_needed' : String(e.message || e) }, 503); }
        await env.ISLAND.get(env.ISLAND.idFromName(WORLD + code)).fetch('https://island/close').catch(() => {}); await harbor(env, 'drop', { code }).catch(() => {});
        return json({ ok: true, data: { deleted: true } });
      }
      const m = p.match(/^\/api\/island\/([A-Za-z0-9-]+)$/);
      if (m) {
        const code = normCode(m[1]);
        if (!CODE_RE.test(code)) return json({ ok: false, error: 'bad code' }, 400);
        // the island's own room looks it up and keeps it, so stepping ashore a moment later doesn't wait for the sheet again
        const r = await (await env.ISLAND.get(env.ISLAND.idFromName(WORLD + code)).fetch('https://island/info?code=' + code)).json();
        return json(r, r.ok ? 200 : 500);
      }
      // mail: photos sent to a friend wait in their mailbox (one Mailbox object per player) until they keep or discard them
      const mm = p.match(/^\/api\/mail\/(send|list|count|take)$/);
      if (mm && req.method === 'POST') {
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'auth' }, 401);
        const box = id => env.MAILBOX.get(env.MAILBOX.idFromName(WORLD + id));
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
      // progress kept online: one save for each account, in its mailbox object (client/src/save/cloud.ts)
      const sv = p.match(/^\/api\/save\/(get|put|spare)$/);
      if (sv && req.method === 'POST') {
        if (+(req.headers.get('content-length') || 0) > SAVE_MAX * 3) return json({ ok: false, error: 'too_big' }, 413);
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        if (b.epoch !== EPOCH) return json({ ok: false, error: OLD_GAME }, 409);
        if (sv[1] !== 'get' && !isSave(b.p)) return json({ ok: false, error: 'bad save' }, 400);
        const r = await env.MAILBOX.get(env.MAILBOX.idFromName(WORLD + pid)).fetch('https://mail/save-' + sv[1], { method: 'POST', body: JSON.stringify({ rev: b.rev | 0, base: b.base | 0, at: +b.at || 0, keep: !!b.keep, dev: clean(b.dev, 24), p: b.p }) });
        return json(await r.json());
      }
      // areas built in the world maker. Players see the published ones; only accounts in MAKER_IDS can change anything
      const atlas = (op, b) => env.ATLAS.get(env.ATLAS.idFromName('atlas')).fetch('https://atlas/' + op, { method: 'POST', body: JSON.stringify(b || {}) });
      if (p === '/api/areas/update') return json(await (await atlas('creatures')).json()); // what the last update did with each ready-made world, for the deploy log
      if (p === '/api/areas') return json(await (await atlas('public')).json());
      const mk = p.match(/^\/api\/maker\/(me|list|get|save|publish|unpublish|delete|versions|restore|builds|buildsave|builddel)$/);
      if (mk && req.method === 'POST') {
        if (+(req.headers.get('content-length') || 0) > AREA_MAX * 3) return json({ ok: false, error: 'too_big' }, 413);
        const b = await body(req), pid = await verifyToken(env, b.token);
        if (!pid) return json({ ok: false, error: 'signed out' }, 401);
        if (mk[1] === 'me') return json({ ok: true, data: { maker: isMaker(env, pid) } });
        if (!isMaker(env, pid)) return json({ ok: false, error: 'not_maker' }, 403);
        delete b.token;
        const r = await atlas(mk[1], b);
        return json(await r.json(), r.status);
      }
      const w = p.match(/^\/ws\/([A-Za-z0-9-]+)$/);
      if (w) {
        if (req.headers.get('upgrade') !== 'websocket') return json({ ok: false, error: 'expected websocket' }, 426);
        const code = normCode(w[1]);
        if (!CODE_RE.test(code)) return json({ ok: false, error: 'bad code' }, 400);
        const area = url.searchParams.get('area') || '';
        if (area && !AREA_ID.test(area)) return json({ ok: false, error: 'bad area' }, 400);
        return env.ISLAND.get(env.ISLAND.idFromName(WORLD + code + (area ? ':a:' + area : ''))).fetch(req); // each island's players share their own copy of an area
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
    this.members = new Map(); // player_id -> { name, role, kicks, ready, house }
    this.hall = null;         // town meeting in progress
    this.voyage = null;       // a trip on the pirate ship being called: {by, name, area, title}
    this.drops = [];  // items set down on the ground: shared, live only while someone is on the island
    this.boats = new Map(); // areas: who sits in each boat, and where it was left
    this.dirty = false;
    this.loading = null;
    this.held = null;         // the host lost their connection: {id, name, until}. The room waits for them
    this.area = null;         // {id, doc} when this room is an area rather than the island itself: nothing is built or saved there
  }

  /** The Shifting Dungeon: the floor the last crew from this island reached, and how many of them are still on it. Asked of the island's own room. */
  async delving(code) { const id = await this.ctx.storage.get('delve'); return id ? { id, n: (await (await this.env.ISLAND.get(this.env.ISLAND.idFromName(WORLD + code + ':a:' + id)).fetch('https://island/count')).json()).n | 0 } : { id: '', n: 0 }; }
  /** Where somebody going into the cave ends up: with friends, if some are down there and there's room, or else in a new shuffle for a crew this big.
      Whoever is right behind them goes to the same one, though nobody has got there yet. */
  delveInto(pid, crew) {
    const r = this.delved; if (r && Date.now() - r.at < 30_000 && !r.who.has(pid)) { r.who.add(pid); return r.id; }
    const find = async () => { try { const at = await this.delving(this.island.code); if (at.n && at.n < MAX_PLAYERS) return at.id; } catch (e) { console.log('delve lookup failed', e.message || e); } return newDelve(crew); };
    this.delved = { at: Date.now(), who: new Set([pid]), id: find() }; return this.delved.id;
  }

  /** A room in an area: the island's members (for bans) and the area as it's published right now. */
  async loadArea(code, id) {
    if (isDelve(id)) {
      if (!await this.load(code, true)) return 'no_island'; await this.env.ISLAND.get(this.env.ISLAND.idFromName(WORLD + code)).fetch('https://island/delve?code=' + code + '&id=' + id);
      this.area = { id, doc: {} }; this.areaZ = null; this.items = []; this.drops = []; this.boats.clear(); return '';
    }
    const [ok, r] = await Promise.all([this.load(code, true), this.env.ATLAS.get(this.env.ATLAS.idFromName('atlas')).fetch('https://atlas/doc', { method: 'POST', body: JSON.stringify({ id }) }).then(q => q.json())]);
    if (!ok) return 'no_island';
    if (!r.ok) return 'no_area';
    this.area = { id, doc: r.data.doc }; this.areaZ = null; this.items = []; this.drops = []; this.boats.clear();
    return '';
  }

  /** Made since the last fresh start? Islands from before it are still in the sheet, but nobody can go there. */
  async born(code, area) { return area ? (await (await this.env.ISLAND.get(this.env.ISLAND.idFromName(WORLD + code)).fetch('https://island/born')).json()).born : !!await this.ctx.storage.get('born'); }

  async load(code, area = false) {
    if (!await this.born(code, area)) return false;
    // both sheet reads at once: each one is a full round trip to Google
    const [r, rows] = await Promise.all([sheets(this.env, 'getIsland', { island_code: code }),
      sheets(this.env, 'getMembers', { island_code: code }).catch(e => { console.log('members unavailable (old sheet script?)', e.message || e); return []; })]);
    if (!r) return false;
    this.island = { code: r.island.island_code, name: r.island.name, seed: Number(r.island.seed), owner: String(r.island.owner_id || '') };
    this.members = new Map(); // roles, kicks and houses live in the Members tab so they can be edited by hand in the sheet
    for (const m of Array.isArray(rows) ? rows : []) if (String(m.island_code || this.island.code) === this.island.code) this.members.set(String(m.player_id), memberFromRow(m));
    this.items = ((r.save && r.save.items) || []).filter(i => i && i.k === 'sign'); // signs are the only placeable item for now
    return true;
  }

  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === '/count') { // someone whose phone has been put away for a while still has their place, but doesn't keep the island open
      this.sweep(); const here = [...this.players.values()].filter(p => p.ready && Date.now() - p.seen < STALE_MS); return json({ n: here.length, who: here.map(p => p.name), held: !!this.holding(), ...(this.island && !this.area ? { name: this.island.name } : {}) });
    }
    if (path === '/info') {
      if (!this.island) try { this.loading = this.loading || this.load(normCode(new URL(req.url).searchParams.get('code'))); await this.loading; } catch (e) { return json({ ok: false, error: String(e.message || e) }); } finally { this.loading = null; }
      const i = this.island; return json({ ok: true, data: i ? { code: i.code, name: i.name, seed: i.seed, owner: i.owner } : null });
    }
    if (path === '/news') { const m = await req.json().catch(() => ({})); this.others(null, { t: 'isle', code: m.code, name: m.name }); return json({ ok: true }); } // another island just opened
    if (path === '/delve') { const q = new URL(req.url).searchParams, id = q.get('id'); if (id) { await this.ctx.storage.put('delve', id); } return json({ ok: true }); }
    if (path === '/born') return json({ born: await this.born() });
    if (path === '/new') { await this.ctx.storage.put('born', Date.now()); if (!await this.ctx.storage.get('civic')) { (await this.loadCivic()).dock = null; await this.saveCivic(); } return json({ ok: true }); }
    if (path === '/rename') { const { name } = await req.json().catch(() => ({})); if (this.island && name) { this.island.name = String(name); this.others(null, { t: 'island_name', name: this.island.name }); } return json({ ok: true }); }
    if (path === '/close') { // the island was deleted: send everyone home and forget it
      for (const w of this.players.keys()) { this.send(w, { t: 'error', error: 'deleted' }); try { w.close(4008, 'deleted'); } catch {} }
      this.players.clear(); this.island = null; this.items = []; this.drops = []; this.hall = null; this.voyage = null; this.held = null; this.dirty = false;
      return json({ ok: true });
    }
    const code = normCode(path.split('/').pop());
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const fail = (error) => { server.send(JSON.stringify({ t: 'error', error })); server.close(4000, error); return new Response(null, { status: 101, webSocket: client }); };
    if (this.players.size >= MAX_PLAYERS) return fail('full');
    const area = new URL(req.url).searchParams.get('area') || '';
    if (area) {
      if (!this.area || (this.players.size === 0 && !this.holding())) { // an empty room picks up the newest version
        try { this.loading = this.loading || this.loadArea(code, area); const bad = await this.loading; this.loading = null; if (bad) return fail(bad); }
        catch (e) { this.loading = null; return fail('load_failed'); }
      }
    } else if (!this.island) {
      try { this.loading = this.loading || this.load(code); const ok = await this.loading; this.loading = null; if (!ok) return fail('no_island'); }
      catch (e) { this.loading = null; return fail('load_failed'); }
    }
    server.addEventListener('message', ev => this.onMessage(server, ev.data).catch(e => console.log('msg error', e)));
    // 1006: it just went dead; 4002: the game noticed first. Anything else is somebody leaving, or being asked to
    server.addEventListener('close', ev => this.onLeave(server, ev.code === 1006 || ev.code === 4002));
    server.addEventListener('error', () => this.onLeave(server, true));
    return new Response(null, { status: 101, webSocket: client });
  }

  async thomasReply(p, text, ctx) {
    const day = 'thomas:' + new Date().toISOString().slice(0, 10), n = (await this.ctx.storage.get(day)) || 0;
    if (n >= THOMAS_DAY_MAX) return THOMAS_TIRED;
    const oops = THOMAS_OOPS[Math.floor(Math.random() * THOMAS_OOPS.length)];
    if (!this.env.AI) return 'Mrrp! My chatting whiskers aren\'t switched on here, but I\'m happy you stopped by.';
    if (THOMAS_BAD.test(text)) return 'Let\'s keep things kind on the island. Want to hear about the best napping spot instead?';
    const hist = this.thomasHist || (this.thomasHist = []);
    const who = String(p.name || 'a visitor').slice(0, 24);
    const msgs = [{ role: 'system', content: thomasPrompt(this.island, ctx, (await this.loadCivic()).dock !== null) }, ...hist, { role: 'user', content: `${who} says: ${text}` }];
    try {
      const r = await Promise.race([this.env.AI.run(this.env.THOMAS_MODEL || THOMAS_MODEL, { messages: msgs, max_tokens: 90, temperature: 0.8 }), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000))]);
      let out = thomasClean(r && (r.response ?? (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content)));
      if (!out || THOMAS_BAD.test(out)) return oops;
      hist.push({ role: 'user', content: `${who} says: ${text}` }, { role: 'assistant', content: out }); while (hist.length > THOMAS_MEMORY) hist.shift();
      await this.ctx.storage.put(day, n + 1);
      return out;
    } catch (e) { console.log('thomas ai failed', e && (e.message || e)); return oops; }
  }

  hostTzo() { const id = this.hostId(); for (const p of this.players.values()) if (p.id === id) return p.tzo; return null; }
  /** The player who has been here longest. Someone who was the host in the room they sailed from (lead) stays the host here, even
   *  if a friend's faster phone got in first: otherwise a trip hands the crown to whoever loads quickest. */
  hostId() { let h = null; for (const p of this.players.values()) if (p.ready && (!h || (p.lead === h.lead ? p.joined < h.joined : p.lead))) h = p; return h && h.id; }
  list() { return [...this.players.values()].filter(p => p.ready).sort((a, b) => a.joined - b.joined).map(p => this.pub(p)); }
  pub(p) { return { id: p.id, s: p.slot, eq: p.eq | 0, in: p.in | 0, home: p.home || '', name: p.name, app: p.app, level: p.level, xp: p.xp, x: p.x, z: p.z, yaw: p.yaw }; }
  freeSlot() { const used = new Set([...this.players.values()].map(p => p.slot)); for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i; return -1; }
  othersRaw(ws, s) { for (const [w, p] of this.players) if (w !== ws && p.ready) try { w.send(s); } catch {} }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  others(ws, o) { const s = JSON.stringify(o); for (const [w, p] of this.players) if (w !== ws && p.ready) try { w.send(s); } catch {} }
  log(player_id, event, detail) { this.ctx.waitUntil(sheets(this.env, 'logSession', { island_code: this.island.code, player_id, event, detail }).catch(() => {})); }

  /** Is the room being kept for a host who lost their connection? */
  holding() { if (this.held && Date.now() > this.held.until) { this.held = null; if (!this.players.size) { this.drops = []; this.boats.clear(); } } return this.held; }
  /** A host gone quiet without the socket closing (no signal, a dead battery). Phones that put the game aside said so first. */
  sweep() { const id = this.hostId(); for (const [w, q] of this.players) if (q.id === id && q.pings && !q.away && Date.now() - q.seen > SILENT_MS) { this.onLeave(w, true); try { w.close(4009, 'silent'); } catch {} return; } }

  /** Takes one of the four codes for this island, or keeps the one it has (harbor.js). '' when it's open, or why it isn't. */
  async berth(open) {
    const { code, name, seed, owner } = this.island;
    try { const r = await harbor(this.env, 'claim', { code, name, seed, owner, open, area: this.area ? this.area.id : '' }); return r.ok ? '' : r.why || ''; } catch (e) { console.log('harbor unreachable', e.message || e); return ''; } // better too many islands than nobody getting in
  }

  async onMessage(ws, raw) {
    const p = this.players.get(ws);
    if (p) { if (p.ready && Date.now() - p.seen > STALE_MS) this.ctx.waitUntil(this.berth(true)); p.seen = Date.now(); } // back after a long while: the island may need a code again
    if (typeof raw !== 'string') { // binary Int16: [1, x, z, yaw, vx, vz] move (all *100) or [2, kind, arg] effect or [3, enemies...]; relayed as [kind, slot, ...]
      if (!p || !p.ready || raw.byteLength > 1202 || raw.byteLength % 2) return;
      const a = new Int16Array(raw), k = a[0];
      if (k === 1 && a.length === 6) { p.x = a[1] / 100; p.z = a[2] / 100; p.yaw = a[3] / 100; }
      else if (k === 2 && a.length === 3 && a[1] >= 1 && a[1] <= 18) { if (a[1] === 7) p.eq = a[2] >= 0 && a[2] <= 20 ? a[2] : 0; if (a[1] === 11) p.in = a[2] > 0 ? a[2] : 0; } // 11: inside a home (hidden), remembered for late joiners // held item is remembered for late joiners
      else if (!(k === 3 && a.length > 1 && (a.length - 1) % 6 === 0)) return; // 3: where the enemies are, 6 numbers each, from the player who runs them
      const out = new Int16Array(a.length + 1); out[0] = k; out[1] = p.slot; out.set(a.subarray(1), 2);
      for (const [w, q] of this.players) if (w !== ws && q.ready) try { w.send(out); } catch {}
      return;
    }
    if (raw.charCodeAt(0) === 91) return; // the old text packets: retired
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello' && !p) {
      if (this.players.size >= MAX_PLAYERS) { this.send(ws, { t: 'error', error: 'full' }); return ws.close(4000, 'full'); }
      const id = await verifyToken(this.env, m.token);
      if (!id) { this.send(ws, { t: 'error', error: 'auth' }); return ws.close(4003, 'auth'); }
      if (!this.list().length) { // the first one here: is the island open? Its mayor can open it, and so can whoever was running it when they lost their connection
        const shut = await this.berth(id === this.island.owner || !!m.resume); if (shut) { this.send(ws, { t: 'error', error: shut }); return ws.close(4011, shut); }
      }
      let was = null; // back before the room noticed they were gone: they keep their place, and the host key
      for (const [w, q] of this.players) if (q.id === id) { this.players.delete(w); this.leaveBoats(q); if (m.resume && q.ready) was = q; try { w.close(4001, 'replaced'); } catch {} }
      this.sweep();
      const held = this.holding();
      if (held && held.id === id) this.held = null;
      else if (held) { this.send(ws, { t: 'error', error: 'host_away', name: held.name, secs: Math.ceil((held.until - Date.now()) / 1000) }); return ws.close(4010, 'host_away'); }
      const me = { id, name: clean(m.name, 14) || 'Islander', home: clean(m.home, 20), app: m.app && typeof m.app === 'object' ? m.app : {}, level: +m.level || 1, xp: +m.xp || 0,
        x: +m.x || 0, z: +m.z || 0, yaw: 0, eq: [0, 1, 2, 3].includes(+m.eq) ? +m.eq : 0,
        tzo: Number.isFinite(+m.tzo) && Math.abs(+m.tzo) <= 840 ? Math.round(+m.tzo) : 0, joined: was ? was.joined : Date.now(), lead: was ? was.lead : !!m.lead, seen: Date.now(), ready: false, slot: -1 }; // tzo: minutes ahead of UTC (the host's clock sets island time)
      me.slot = was ? was.slot : this.freeSlot();
      this.players.set(ws, me);
      const oldHost = this.hostId();
      let intro_needed = true;
      if (this.area) {
        if (this.roleOf(id) === 'banned') { this.players.delete(ws); this.send(ws, { t: 'error', error: 'banned' }); return ws.close(4006, 'banned'); }
        // a big area is hundreds of kilobytes of text: it goes out squashed, once per room, just ahead of the welcome
        let area = this.area;
        if (m.resume) area = { id: area.id }; // they never left: they still have it
        else if (m.gz) try { const z = await (this.areaZ = this.areaZ || squash(area.doc)); if (!this.players.has(ws)) return; ws.send(z); area = { id: area.id }; } catch (e) { console.log('squash failed', e.message || e); }
        me.ready = true;
        this.send(ws, { t: 'welcome', island: this.island, area, items: [], drops: this.liveDrops(), boats: [...this.boats].map(([i, b]) => boatState(i, b)), owner: this.island.owner, players: this.list(), host: this.hostId(), tzo: this.hostTzo(), now: Date.now(), you: id, intro_needed: false, sail: this.sailPub() });
        if (!was) this.others(ws, { t: 'join', player: this.pub(me) });
        if (oldHost !== this.hostId()) this.others(null, { t: 'host', host: this.hostId(), tzo: this.hostTzo() });
        return;
      }
      const seenKey = 'seen:' + this.island.code + ':' + id, seen = await this.ctx.storage.get(seenKey);
      const visit = sheets(this.env, 'visit', { island_code: this.island.code, player_id: id }).then(v => {
        if (v.member) this.members.set(id, memberFromRow(v.member)); // fresh from the sheet, so a hand-edited ban or unban counts
        return v;
      });
      if (seen) { // been here before: let them in now, check the sheet in the background
        intro_needed = false;
        this.ctx.waitUntil(visit.then(() => {
          if (this.roleOf(id) !== 'banned' || this.players.get(ws) !== me) return;
          this.send(ws, { t: 'error', error: 'banned' }); try { ws.close(4006, 'banned'); } catch {}
        }).catch(() => {}));
      } else {
        try { const v = await visit; intro_needed = v.intro_needed; if (!intro_needed) this.ctx.waitUntil(this.ctx.storage.put(seenKey, 1)); } catch {}
      }
      if (!this.players.has(ws)) return;
      if (this.roleOf(id) === 'banned') { this.players.delete(ws); this.send(ws, { t: 'error', error: 'banned' }); return ws.close(4006, 'banned'); }
      { const mm = this.members.get(id); if (mm && mm.name !== me.name) { mm.name = me.name; this.persist(id); } }
      me.ready = true; me.catchUp = !!m.resume || !!m.late; // sending what they did offline, all at once
      { const cv = await this.loadCivic(), r = folkDay(cv, Date.now(), this.island.code); // the first arrival of the day: a neglected villager may have gone
        if (r.changed) { await this.saveCivic(); this.others(ws, { t: 'folk', folk: cv.folk }); if (r.left.length) this.others(ws, { t: 'civic', ...this.civicPub(false) }); }
        me.missed = r.left; }
      const online = this.list().length;
      this.send(ws, { t: 'welcome', island: this.island, items: SIGNS_LIVE ? this.items : [], drops: this.liveDrops(), boats: [...this.boats].map(([i, b]) => boatState(i, b)), owner: this.island.owner, members: this.memberList(), players: this.list(), host: this.hostId(), tzo: this.hostTzo(), now: Date.now(), you: id, intro_needed, civic: this.civicPub(), along: this.along || {}, sail: this.sailPub() });
      for (const q of me.missed) this.others(null, { t: 'folk', op: 'out', id: q.id, name: q.name, folk: this.civic.folk }); me.missed = null;
      if (!was) this.others(ws, { t: 'join', player: this.pub(me) });
      this.npcNote().catch(() => {});
      if (this.hall) { // a meeting is on: you're summoned straight to your seat
        const h = this.hall; if (h.by !== id && !h.seats.includes(id)) h.seats.push(id);
        this.send(ws, { t: 'hall', op: 'call', by: h.by, name: h.name, role: h.role, seats: h.seats, floor: h.floor, now: true });
        if (h.vote) this.send(ws, { t: 'hall', op: 'vote', id: h.vote.id, name: h.vote.name, secs: 20, yes: h.vote.yes.size, no: h.vote.no.size });
        this.others(ws, { t: 'hall', op: 'seat', id });
      }
      if (oldHost !== this.hostId()) this.others(null, { t: 'host', host: this.hostId(), tzo: this.hostTzo() });
      this.log(id, 'join', me.name);
      this.ctx.waitUntil(sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: online }).catch(() => {}));
      if (online === 1) this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
      return;
    }
    if (!p || !p.ready) return;
    if (m.t === 'ping') { p.pings = true; p.away = !!m.h; this.send(ws, { t: 'pong', n: +m.n || 0 }); this.sweep(); return; } // h: the game is in the background
    if (m.t === 'sync') { // after sending what they did while offline: how everything stands now
      const o = { t: 'sync', drops: this.liveDrops() };
      if (!this.area) { await this.loadCivic(); Object.assign(o, { owner: this.island.owner, members: this.memberList(), civic: this.civicPub() }); p.catchUp = false; }
      this.send(ws, o); return;
    }
    if (this.area && !['look', 'stats', 'chat', 'mailping', 'drop', 'pick', 'give', 'foe', 'boat', 'sail'].includes(m.t)) return; // no building in an area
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
        p.level = +m.level || p.level; p.xp = +m.xp || 0;
        if (p.level !== lv) this.others(ws, { t: 'lv', id: p.id, level: p.level }); } // only level-ups go out; XP stays server-side
        break;
      case 'intro_done':
        this.ctx.waitUntil(this.ctx.storage.put('seen:' + this.island.code + ':' + p.id, 1));
        this.ctx.waitUntil(sheets(this.env, 'introDone', { island_code: this.island.code, player_id: p.id }).catch(() => {}));
        this.ctx.waitUntil(sheets(this.env, 'saveLook', lookRow(p)).catch(() => {}));
        break;
      case 'thomas': { // a player spoke to Thomas: he thinks, then answers in a bubble everyone on the island sees
        const text = String(m.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
        const now = Date.now(); if (!text || now - (p.thomasT || 0) < THOMAS_GAP_MS || this.thomasBusy) return; p.thomasT = now;
        this.thomasBusy = true; const all = o => { const s = JSON.stringify(o); for (const [w, q] of this.players) if (q.ready) try { w.send(s); } catch {} };
        all({ t: 'thomas', op: 'think', id: p.id });
        this.ctx.waitUntil(this.thomasReply(p, text, m.ctx).then(r => all({ t: 'thomas', op: 'say', id: p.id, text: r })).finally(() => { this.thomasBusy = false; }));
        break;
      }
      case 'thsay': { // Thomas's scripted lines (tutorials, tips, facts) from one player's chat with him: everyone nearby sees the bubble too
        const text = String(m.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 170);
        const now = Date.now(); if (!text || THOMAS_BAD.test(text) || now - (p.thsayT || 0) < 400) return; p.thsayT = now;
        this.others(ws, { t: 'thsay', id: p.id, text });
        break;
      }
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
        const k = ['sign', 'axe', 'camera', 'map', 'backpack', 'sword', 'katana', 'greatsword', 'cutlass', 'dual', 'bow', 'dagger', 'satchel', 'bigpack', 'trailpack', 'giantpack', 'titanpack', 'pole', 'finepole', 'masterpole', 'spade', 'arrows', 'fruit', 'coins'].includes(m.k) ? m.k : null, x = +m.x, z = +m.z, n = Math.floor(+m.n);
        if (!k || (k === 'coins' && !(n >= 1 && n <= GIVE_MOST)) || !/^d_[a-z0-9]{4,16}$/.test(String(m.id || '')) || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > (this.area ? 200 : 60) || Math.abs(z) > (this.area ? 200 : 60) || this.drops.length >= 60 || this.drops.some(d => d.id === m.id)) { if (k && m.id) this.send(ws, { t: 'drop_no', id: String(m.id).slice(0, 24), k }); return; } // refused: the sender gets it back
        const d = { id: m.id, k, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, by: p.id, at: Date.now() }, u = Math.round(+m.u) || 0, lv = Math.round(+m.lv) || 0; if (u > 0) d.u = Math.min(100, u); if (lv > 0) d.lv = Math.min(10, lv); if (['fire', 'ice', 'wind', 'earth'].includes(m.rn)) d.rn = m.rn; if (k === 'coins') d.n = n; // u: how worn a weapon is (or how many arrows are gone from a pack), lv: how many upgrades it has, rn: the rune in it
        this.liveDrops(); this.drops.push(d);
        this.others(ws, { t: 'drop', op: 'add', item: { ...d, age: 0 } });
        break;
      }
      case 'boat': { // getting in and out of the boats placed in an area, or built on the island. The first aboard steers; the server only keeps who sits where
        if (m.op === 'in') {
          const o = this.area ? (this.area.doc.objs || []).find(q => q.i === m.i && BOAT_SEATS[q.k]) : ((await this.loadCivic()).objs || []).filter(q => q.id === m.i && BOAT_SEATS[q.k]).map(q => ({ i: q.id, k: q.k, x: q.x, z: q.z, r: q.rot }))[0]; if (!o) break;
          let b = this.boats.get(o.i); if (!b || (!b.who.length && Date.now() - b.at > BOAT_HOME_MS)) this.boats.set(o.i, b = { x: +o.x || 0, z: +o.z || 0, r: +o.r || 0, who: [], at: Date.now() });
          if (!b.who.length && ['x', 'z', 'r'].every(k => Number.isFinite(m[k])) && Math.abs(m.x) <= 320 && Math.abs(m.z) <= 320) { b.x = m.x; b.z = m.z; b.r = m.r; } // back after a lost connection, still aboard
          if (!b.who.includes(p.id)) { this.leaveBoats(p); if (b.who.length < BOAT_SEATS[o.k]) b.who.push(p.id); }
          const s = { t: 'boat', ...boatState(o.i, b) }; this.send(ws, s); this.others(ws, s);
        } else if (m.op === 'out') this.leaveBoats(p, m);
        break;
      }
      case 'pick': { // first one to ask gets it (had: they took it while they were offline)
        this.liveDrops(); const i = this.drops.findIndex(d => d.id === m.id);
        if (i < 0) { if (!m.had) this.send(ws, { t: 'pick', id: String(m.id || '').slice(0, 24), ok: false }); break; }
        const [d] = this.drops.splice(i, 1);
        if (!m.had) this.send(ws, { t: 'pick', id: d.id, k: d.k, ...(d.u ? { u: d.u } : {}), ...(d.lv ? { lv: d.lv } : {}), ...(d.rn ? { rn: d.rn } : {}), ...(d.n ? { n: d.n } : {}), ok: true });
        this.others(ws, { t: 'drop', op: 'remove', id: d.id, by: p.id, name: p.name });
        break;
      }
      case 'give': { // coins for a friend who's here, passed straight on. The answer says whether they got them: if not, the giver keeps them
        const n = Math.floor(+m.n), i = String(m.i || '').slice(0, 24), to = [...this.players].find(([w, q]) => q.id === m.to && q.ready && w !== ws); let ok = false;
        if (to && n >= 1 && n <= GIVE_MOST) try { to[0].send(JSON.stringify({ t: 'give', id: p.id, name: p.name, n })); ok = true; } catch {}
        this.send(ws, { t: 'gave', i, n, ok, name: to ? to[1].name : '' });
        break;
      }
      case 'foe': { // shared enemies (co-op): the lowest-slot player runs them and sends their state and actions; others send their hits (p: an area's people running from someone). Passed along, small and stamped with the sender
        const s = JSON.stringify(m); if (s.length > 1500) break;
        this.others(ws, { t: 'foe', e: m.e, s: m.s, o: m.o, h: m.h, a: m.a, p: m.p, by: p.id });
        break;
      }
      case 'sail': await this.onSail(ws, p, m); break;
      case 'delve': { // into the cave. Whoever asks goes now; the others hear about it and can follow
        if (this.area || this.hall || !((await this.loadCivic()).objs || []).some(o => o.k === 'cave')) return;
        const id = await this.delveInto(p.id, Math.max(1, Math.min(this.list().length, MAX_PLAYERS, m.crew | 0))); if (!this.players.has(ws)) return;
        this.log(p.id, 'delve', id); this.send(ws, { t: 'delve', id }); this.others(ws, { t: 'delve', by: p.id, name: p.name }); break;
      }
      case 'hall': this.onHall(ws, p, m); break;
      case 'house': { // place your one house; it can't be moved afterwards
        const mm = this.members.get(p.id), x = +m.x, z = +m.z;
        if (!mm || !mm.ready || mm.house || !['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id))) return;
        if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) > 34) return;
        const gx = Math.round(x), gz = Math.round(z); // houses sit on the grid, 4 by 4 cells each
        for (const o of this.members.values()) if (o.house && Math.abs(o.house.x - gx) < 4 && Math.abs(o.house.z - gz) < 4) return this.send(ws, { t: 'house_no' });
        { const cv = await this.loadCivic(), th = cv.th; if (th && nearHall(th, gx, gz)) return this.send(ws, { t: 'house_no', what: 'townhall' }); for (const k in cv.npc || {}) { const o = cv.npc[k]; if (Math.abs(o.x - gx) < 4 && Math.abs(o.z - gz) < 4) return this.send(ws, { t: 'house_no' }); } } // the town hall is 8 by 4 cells
        mm.house = { x: gx, z: gz, rot: Math.round((+m.rot || 0) * 100) / 100 }; mm.ready = false;
        if (isLook(m.v)) { (await this.loadCivic()).looks[p.id] = m.v; await this.saveCivic(); }
        this.persist(p.id); this.log(p.id, 'house', mm.house.x + ',' + mm.house.z);
        this.ctx.waitUntil(sheets(this.env, 'addStats', { island_code: this.island.code, items_placed: 1 }).catch(() => {}));
        this.others(null, { t: 'member', ...this.pubMember(p.id) });
        break;
      }
      case 'house_style': { // your own house: the colours of its roof, walls and mailbox, which the sheet keeps, and its style, which is kept here
        const mm = this.members.get(p.id), hex = v => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '';
        if (!mm || !mm.house) return;
        mm.style = { roof: hex(m.roof), wall: hex(m.wall), mail: hex(m.mail) };
        if (isLook(m.k)) { const cv = await this.loadCivic(); if (cv.looks[p.id] !== m.k) { cv.looks[p.id] = m.k; await this.saveCivic(); } }
        this.persist(p.id); this.others(null, { t: 'member', ...this.pubMember(p.id) });
        break;
      }
      case 'room': { // how your own house is furnished, so whoever visits sees it too. What's unlocked is checked by the game
        if (!m.h || !Array.isArray(m.h.put) || !['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id))) return;
        const cv = await this.loadCivic(), h = tidyHome(m.h); cv.rooms[p.id] = h; await this.ctx.storage.put('room:' + p.id, h); this.others(null, { t: 'room', id: p.id, h });
        break;
      }
      case 'house_lift': { // the shovel: you pick up your own house; it goes back to New Constructions (its look, and later its inside, are kept)
        const mm = this.members.get(p.id);
        if (!mm || !mm.house || !['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id))) return;
        mm.house = null; mm.ready = false; this.persist(p.id); this.log(p.id, 'house_lift', '');
        this.others(null, { t: 'member', ...this.pubMember(p.id) });
        break;
      }
      case 'fence': { // islanders paint fence cells in batches: {cells: [[x, z, v | null]]}, v = colour * 2 + lone direction
        if (!Array.isArray(m.cells)) return;
        const cv = await this.loadCivic(); if (!['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id))) return; cv.fence = cv.fence || {}; const done = [];
        for (const c of m.cells.slice(0, 64)) { const x = Math.round(+c[0]), z = Math.round(+c[1]), v = c[2] == null ? null : Math.round(+c[2]), k = x + ',' + z;
          if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 47 || Math.abs(z) > 47) continue;
          if (v != null) { if (!(v >= 0 && v < 64)) continue; if (!(k in cv.fence) && Object.keys(cv.fence).length >= 1500) continue; if (!(k in cv.fence)) putDown(cv.spare, 'fence'); cv.fence[k] = v; } else { if (!(k in cv.fence)) continue; delete cv.fence[k]; takeUp(cv.spare, 'fence'); } done.push([x, z, v]); }
        if (done.length) { this.saveCivicSoon(); this.others(ws, { t: 'fence', cells: done }); }
        break;
      }
      case 'farm': { // a garden bed: anyone waters, islanders plant and pick. Everyone hears it, and whoever did it pays for the seeds or gets the harvest then
        const cv = await this.loadCivic(), r = farmAct(cv.objs || [], m, { pid: p.id, islander: ['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id)), now: Date.now() }); if (!r) return;
        this.saveCivicSoon(); this.others(null, r); break;
      }
      case 'museum': { // anyone here gives the museum a fish or a treasure it hasn't got. Everyone hears it, and only then does it leave the giver's bag
        const cv = await this.loadCivic(), r = cv.npc && cv.npc.museum && donate(cv.museum, m.k, { pid: p.id, name: p.name }); if (!r) return;
        await this.saveCivic(); this.log(p.id, 'museum', r.k); this.others(null, r); break;
      }
      case 'obj': { // outdoor objects (bridge, fountain, lamp post): islanders build them; whoever built one, or the mayor / co-mayor, lifts it
        const cv = await this.loadCivic(), role = this.roleOf(p.id); cv.objs = cv.objs || [];
        if (!['mayor', 'co_mayor', 'islander'].includes(role)) return;
        if (m.op === 'add') {
          const k = String(m.k || ''), x = Math.round(+m.x * 2) / 2, z = Math.round(+m.z * 2) / 2, c = String(m.c || '');
          if (!OBJ_KINDS.includes(k) || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 60 || Math.abs(z) > 60 /* boats and fishing docks lie off the shore */ || !/^#[0-9a-f]{6}$/i.test(c) || cv.objs.length >= 60) return this.send(ws, { t: 'obj_no', id: m.id }); // paid for: they get it back
          if (cv.objs.some(o => o.id === m.id)) return; if (cv.objs.some(o => Math.hypot(o.x - x, o.z - z) < 1)) return this.send(ws, { t: 'obj_no', id: m.id });
          const oid = /^o[a-z0-9]{8,16}$/.test(m.id || '') ? m.id : 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); if (cv.objs.some(o => o.id === oid)) return;
          if (k === 'statue' && cv.objs.some(o => o.k === 'statue' && o.by === p.id)) return; // a level reward, one each (the level may be from another island, so the game checks that)
          if (boatWare(k)) { const own = takeBoat(cv.own, cv.objs, p.id, k, Math.max(0, p.level - 1), !!m.buy); if (!own) return; cv.own = own; }
          if (k === 'cave' && cv.objs.some(o => o.k === 'cave')) return this.send(ws, { t: 'obj_no', id: m.id }); // one for the island
          if (k === 'plot' && cv.objs.filter(o => o.k === 'plot').length >= PLOT_MAX) return this.send(ws, { t: 'obj_no', id: m.id });
          putDown(cv.spare, k); cv.objs.push({ id: oid, k, x, z, rot: rotOf(m.rot), c, by: p.id, ...(k === 'statue' ? { look: statueLook(p.app), who: p.name } : {}) });
        } else if (m.op === 'lift') {
          const i = cv.objs.findIndex(o => o.id === m.id); if (i < 0) return;
          if (cv.objs[i].by !== p.id && role !== 'mayor' && role !== 'co_mayor') return;
          if (boatWare(cv.objs[i].k)) cv.own = withBoat(cv.own, cv.objs[i].by, cv.objs[i].k); // still theirs: Sam brings it back
          takeUp(cv.spare, cv.objs[i].k); cv.objs.splice(i, 1); this.boats.delete(m.id);
        } else return;
        await this.saveCivic(); this.log(p.id, 'obj', m.op + ' ' + (m.k || m.id));
        this.others(null, { t: 'civic', ...this.civicPub(false) });
        break;
      }
      case 'dock': { // the mayor moves the dock: lift it (everyone then arrives at the town hall), or place it again
        const cv = await this.loadCivic();
        if (this.roleOf(p.id) !== 'mayor') return;
        if (m.op === 'lift') { if (cv.dock === null) return; cv.dock = null; this.callOff(); }
        else if (m.op === 'place') {
          const x = Math.round(+m.x), z = Math.round(+m.z);
          if (cv.dock !== null || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 47 || Math.abs(z) > 47) return;
          cv.dock = { x, z, rot: rotOf(m.rot) };
        } else return;
        await this.saveCivic(); this.log(p.id, 'dock', m.op);
        this.others(null, { t: 'civic', ...this.civicPub(false) });
        break;
      }
      case 'house_del': { // the mayor clears a vacant home (its owner is no longer an islander); they get a new one if they're voted back in
        const id = String(m.id || ''), mm = this.members.get(id);
        if (this.roleOf(p.id) !== 'mayor' || !mm || !mm.house || ['mayor', 'co_mayor', 'islander'].includes(this.roleOf(id))) return;
        mm.house = null; mm.ready = false; mm.style = null; this.persist(id); this.log(p.id, 'house_del', id); { const cv = await this.loadCivic(); delete cv.rooms[id]; delete cv.looks[id]; await this.saveCivic(); } await this.ctx.storage.delete('room:' + id); this.others(null, { t: 'room', id, h: null });
        this.others(null, { t: 'member', ...this.pubMember(id) });
        break;
      }
      case 'thomas_th': { // Thomas hands a new mayor the town hall, before their house
        const cv = await this.loadCivic(); if (this.roleOf(p.id) !== 'mayor' || cv.th || cv.thReady) return;
        cv.thReady = true; await this.saveCivic(); this.send(ws, { t: 'civic', ...this.civicPub(false) });
        break;
      }
      case 'townhall': { // the mayor places the town hall (8 by 4 cells), or digs it up with the shovel: it goes back into their pockets
        const cv = await this.loadCivic(), x = +m.x, z = +m.z;
        if (m.op === 'lift') { if (this.roleOf(p.id) !== 'mayor' || !cv.th) return; cv.th = null; cv.thReady = true; await this.saveCivic(); this.log(p.id, 'townhall_lift', ''); this.others(null, { t: 'civic', ...this.civicPub(false) }); break; }
        if (this.roleOf(p.id) !== 'mayor' || cv.th || !cv.thReady || !Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) > 34) return;
        const gx = Math.round(x), gz = Math.round(z), th = { x: gx, z: gz, rot: (((Math.round((+m.rot || 0) / (Math.PI / 2)) % 4) + 4) % 4) * Math.PI / 2 }; // quarter turns only
        for (const o of this.members.values()) if (o.house && nearHall(th, o.house.x, o.house.z)) return this.send(ws, { t: 'house_no', what: 'townhall' });
        for (const k in cv.npc || {}) { const o = cv.npc[k]; if (nearHall(th, o.x, o.z)) return this.send(ws, { t: 'house_no', what: 'townhall' }); }
        cv.th = th; cv.thReady = false; await this.saveCivic(); this.log(p.id, 'townhall', gx + ',' + gz);
        this.ctx.waitUntil(sheets(this.env, 'addStats', { island_code: this.island.code, items_placed: 1 }).catch(() => {}));
        this.others(null, { t: 'civic', ...this.civicPub(false) });
        break;
      }
      case 'path': // older clients: a sand path tile
      case 'ground': { // islanders paint 1 m cells (free, no approval): path, cobble, grass, sand, water, or null to undo. A drag arrives as one batch: {cells: [[x, z, g], ...]}
        if (Array.isArray(m.cells)) {
          const cv = await this.loadCivic(); if (!['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id))) return; const done = [];
          for (const c of m.cells.slice(0, 64)) { const x = Math.round(+c[0]), z = Math.round(+c[1]), g = ['path', 'cobble', 'grass', 'sand', 'water'].includes(c[2]) ? c[2] : null, k = x + ',' + z;
            if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 47 || Math.abs(z) > 47) continue;
            if (g) { if (!(k in cv.ground) && Object.keys(cv.ground).length >= 6000) continue; if (cv.ground[k] !== g) { takeUp(cv.spare, cv.ground[k]); putDown(cv.spare, g); } cv.ground[k] = g; } else { if (!(k in cv.ground)) continue; takeUp(cv.spare, cv.ground[k]); delete cv.ground[k]; } done.push([x, z, g]); }
          if (done.length) { this.saveCivicSoon(); this.others(ws, { t: 'ground', cells: done }); }
          break;
        }
        const cv = await this.loadCivic(), x = Math.round(+m.x), z = Math.round(+m.z);
        if (!['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id)) || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 47 || Math.abs(z) > 47) return;
        const g = m.t === 'path' ? (m.op === 'remove' ? null : 'path') : (['path', 'cobble', 'grass', 'sand', 'water'].includes(m.g) ? m.g : null), k = x + ',' + z;
        if (g) { if (!(k in cv.ground) && Object.keys(cv.ground).length >= 6000) return; cv.ground[k] = g; } else { if (!(k in cv.ground)) return; delete cv.ground[k]; }
        this.saveCivicSoon();
        this.others(ws, { t: 'ground', x, z, g });
        break;
      }
      case 'tree': { // islanders plant a tree or palm or place a rock, or clear one (the island's own are remembered by their cell)
        const cv = await this.loadCivic(), x = Math.round(+m.x), z = Math.round(+m.z), T = cv.trees;
        if (!['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id)) || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 47 || Math.abs(z) > 47) return;
        const i = T.add.findIndex(a => a[0] === x && a[1] === z), k = x + ',' + z, kind = ['palm', 'rock'].includes(m.k) ? m.k : 'tree';
        if (m.op === 'add') { if (i >= 0 || T.add.length >= 400) return; T.add.push([x, z, kind, rotOf(m.rot)]); putDown(cv.spare, kind); }
        else if (i >= 0) takeUp(cv.spare, T.add.splice(i, 1)[0][2]);
        else { if (T.rm.includes(k) || T.rm.length >= 2000) return; T.rm.push(k); }
        this.saveCivicSoon();
        this.others(ws, { t: 'tree', op: m.op === 'add' ? 'add' : 'remove', x, z, k: kind, rot: rotOf(m.rot) });
        break;
      }
      case 'flag': { // the island's flag, painted in the town hall: any islander can paint a new one, and it flies for everybody
        const cv = await this.loadCivic(), now = Date.now();
        if (!['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id)) || !isFlag(m.flag) || now - (p.flagT || 0) < 500) return;
        p.flagT = now; cv.flag = m.flag; await this.saveCivic(); this.log(p.id, 'flag', '');
        this.others(null, { t: 'flag', flag: cv.flag, by: p.id, name: String(p.name || '').slice(0, 24) });
        break;
      }
      case 'note': { // the town hall notice board (hamilton 2026-12-07): anyone on the island pins a note; you take down your own, the mayor and co-mayors any
        const cv = await this.loadCivic(), N = cv.notes, role = this.roleOf(p.id);
        if (m.op === 'add') {
          const text = String(m.text || '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
          if (!text || THOMAS_BAD.test(text)) { this.send(ws, { t: 'note_no', why: text ? 'kind' : 'empty' }); return; }
          const now = Date.now(); if (!p.catchUp && now - (p.noteT || 0) < 8000) { this.send(ws, { t: 'note_no', why: 'slow' }); return; }
          if (N.length >= 12) { this.send(ws, { t: 'note_no', why: 'full' }); return; }
          if (N.filter(n => n.by === p.id).length >= 3) { this.send(ws, { t: 'note_no', why: 'mine' }); return; }
          const nid = /^n[a-z0-9]{8,16}$/.test(m.id || '') ? m.id : 'n' + now.toString(36) + Math.random().toString(36).slice(2, 5); if (N.some(n => n.id === nid)) return; // the game names it, so something sent twice after a lost connection counts once
          p.noteT = now; N.push({ id: nid, by: p.id, name: String(p.name || '').slice(0, 24), text, c: Math.max(0, Math.min(4, m.c | 0)), at: now });
        } else if (m.op === 'del') {
          const i = N.findIndex(n => n.id === m.id); if (i < 0) return;
          if (N[i].by !== p.id && !['mayor', 'co_mayor'].includes(role)) return;
          N.splice(i, 1);
        } else return;
        this.saveCivicSoon();
        this.others(null, { t: 'notes', notes: N });
        break;
      }
      case 'npc_home': { // the mayor builds a home for an island NPC (Thomas for now): one each, 4 by 4 cells, can't be moved afterwards
        const cv = await this.loadCivic(), id = String(m.npc || ''), x = +m.x, z = +m.z;
        if (m.op === 'lift') { if (this.roleOf(p.id) !== 'mayor' || !cv.npc || !cv.npc[id]) return; takeUp(cv.spare, homeKey(cv, id)); delete cv.npc[id]; await this.saveCivic(); this.log(p.id, 'npc_home_lift', id); this.others(null, { t: 'civic', ...this.civicPub(false) }); break; } // the shovel: back to New Constructions
        if (m.op === 'look') { // another style for a villager's house, or Thomas's, where it stands
          const h = cv.npc && Object.hasOwn(cv.npc, id) && cv.npc[id]; if (!h || !isAdmin(this.roleOf(p.id)) || !isLook(m.v) || h.v === m.v || shopOwner(id) || id !== 'thomas' && NPC_IDS.includes(id)) return;
          h.v = m.v; await this.saveCivic(); this.others(null, { t: 'civic', ...this.civicPub(false) }); break;
        }
        const lives = mayBuild(cv.folk, id, cv.npc); // villagers' houses and shops can go up by any islander's hand, Thomas's only by the mayor's
        if (!(lives ? ['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id)) : this.roleOf(p.id) === 'mayor' && NPC_IDS.includes(id) && (id === 'thomas' || cv.th)) || (cv.npc && cv.npc[id]) || !Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) > 34) return this.send(ws, { t: 'house_no', what: 'gone' }); // it's paid for: they get it back
        const gx = Math.round(x), gz = Math.round(z);
        for (const o of this.members.values()) if (o.house && Math.abs(o.house.x - gx) < 4 && Math.abs(o.house.z - gz) < 4) return this.send(ws, { t: 'house_no' });
        for (const k in cv.npc || {}) { const o = cv.npc[k]; if (Math.abs(o.x - gx) < 4 && Math.abs(o.z - gz) < 4) return this.send(ws, { t: 'house_no' }); }
        if (cv.th && nearHall(cv.th, gx, gz)) return this.send(ws, { t: 'house_no', what: 'townhall' });
        cv.npc = { ...(cv.npc || {}), [id]: { x: gx, z: gz, rot: rotOf(m.rot), ...(shopOwner(id) ? { v: shopLook(m.v) } : (lives || id === 'thomas') && isLook(m.v) ? { v: m.v } : {}) } }; putDown(cv.spare, homeKey(cv, id)); moveIntoShops(cv); cv.had = everBuilt(cv.had, cv); await this.saveCivic(); this.log(p.id, 'npc_home', id + ' ' + gx + ',' + gz);
        this.others(null, { t: 'civic', ...this.civicPub(false) });
        break;
      }
      case 'folk': { // villagers: someone who said yes moves in, a present, a chat, or being asked to leave
        const cv = await this.loadCivic(), role = this.roleOf(p.id), r = folkAct(cv, m, { pid: p.id, islander: ['mayor', 'co_mayor', 'islander'].includes(role), admin: isAdmin(role), now: Date.now(), hall: !!this.hall, isle: this.island.code });
        if (!r) return; if (r.me && !r.all && r.me.t === 'folk_no') return this.send(ws, r.me);
        await this.saveCivic(); if (r.all) { this.others(null, r.all); if (r.all.op !== 'gave' && r.all.op !== 'favor') this.log(p.id, 'villager_' + r.all.op, r.all.id); } if (r.me) this.send(ws, r.me);
        if (r.home) this.others(null, { t: 'civic', ...this.civicPub(false) });
        break;
      }
      case 'along': { // "follow me": which villagers are out with whom. Only for as long as that player is here, so it's never saved
        const folk = (await this.loadCivic()).folk || {}, was = JSON.stringify(this.along ||= {});
        for (const id of (Array.isArray(m.ids) ? m.ids.slice(0, FOLK_MAX) : []).map(String)) if (m.on ? Object.hasOwn(folk, id) : this.along[id] === p.id) { if (m.on) this.along[id] = p.id; else delete this.along[id]; }
        if (JSON.stringify(this.along) !== was) this.others(null, { t: 'along', along: this.along });
        break;
      }
      case 'wins': { // someone is back from a trip on which a world boss was beaten: it counts for the whole island. What it takes to unlock a building is checked by the game
        const cv = await this.loadCivic(), wins = tidyWins([...cv.wins, ...(Array.isArray(m.k) ? m.k.slice(0, 20) : [])]); if (wins.length === cv.wins.length) return;
        cv.wins = wins; await this.saveCivic(); this.log(p.id, 'wins', wins.join()); this.others(null, { t: 'civic', ...this.civicPub(false) });
        break;
      }
      case 'house_take': { // an islander (mayor included) takes their one house permit at the town hall
        const mm = this.member(p.id); if (mm.house || !['mayor', 'co_mayor', 'islander'].includes(this.roleOf(p.id))) return;
        if (!mm.ready) { mm.ready = true; mm.name = p.name; this.persist(p.id); } this.send(ws, { t: 'member', ...this.pubMember(p.id) });
        break;
      }
      case 'thomas_house': { // older clients: Thomas handed the mayor their house in the intro
        if (this.roleOf(p.id) !== 'mayor') return;
        const mm = this.member(p.id); if (mm.house || mm.ready) return;
        mm.ready = true; this.persist(p.id); this.send(ws, { t: 'member', ...this.pubMember(p.id) });
        break;
      }
    }
  }

  /** lost: the connection dropped, rather than the player leaving. */
  onLeave(ws, lost = false) {
    const p = this.players.get(ws);
    if (!p) return;
    const oldHost = this.hostId();
    if (lost && p.ready && p.id === oldHost && !p.away && this.island) { // the host: everyone else waits outside until they're back
      this.held = { id: p.id, name: p.name, until: Date.now() + HOLD_MS };
      const rest = [...this.players.keys()].filter(w => w !== ws);
      for (const w of rest) { this.send(w, { t: 'error', error: 'host_away', name: p.name, secs: HOLD_MS / 1000 }); try { w.close(4010, 'host_away'); } catch {} }
      for (const w of rest) this.onLeave(w);
    }
    this.players.delete(ws);
    if (!p.ready) return;
    this.others(null, { t: 'leave', id: p.id });
    if (Object.values(this.along || {}).includes(p.id)) { this.along = Object.fromEntries(Object.entries(this.along).filter(([, q]) => q !== p.id)); this.others(null, { t: 'along', along: this.along }); }
    if (this.voyage) { if (this.voyage.by === p.id) this.callOff(); else if (p.aboard) this.sailNews(); }
    if (this.hall && this.hall.by === p.id) this.endHall('left');
    else if (this.hall) {
      if (this.hall.floor === p.id) { this.hall.floor = this.hall.by; this.others(null, { t: 'hall', op: 'floor', id: this.hall.by, name: this.hall.name }); }
      if (this.hall.vote) this.tryResolve();
    }
    const newHost = this.hostId();
    if (newHost && newHost !== oldHost) { this.others(null, { t: 'host', host: newHost, tzo: this.hostTzo() }); if (!this.area) this.log(newHost, 'host_key', 'from ' + p.id); }
    if (!this.area) this.log(p.id, 'leave', p.name);
    this.ctx.waitUntil(sheets(this.env, 'savePlayer', { player_id: p.id, username: p.name, level: p.level, xp: p.xp }).catch(() => {}));
    const online = this.list().length; if (!online) this.ctx.waitUntil(harbor(this.env, 'left', { code: this.island.code }).catch(() => {}));
    if (this.area) { this.leaveBoats(p); if (online === 0 && !this.held) { this.drops = []; this.boats.clear(); } return; }
    this.leaveBoats(p); if (online === 0) { if (!this.held) { this.drops = []; this.boats.clear(); } this.hall = null; this.voyage = null; if (this.civicT) this.ctx.waitUntil(this.saveCivic()); this.ctx.waitUntil(this.save('last_player_left', 0)); }
    else this.ctx.waitUntil(sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: online }).catch(() => {}));
  }

  // ---------- roles ----------
  roleOf(id) { if (this.island && id === this.island.owner) return 'mayor'; const m = this.members.get(id); return m ? m.role : 'visitor'; }
  // the island's shared builds: town hall + sand paths, kept in this island's own storage (not the sheet)
  async loadCivic() {
    if (!this.civic) {
      const c = await this.ctx.storage.get('civic') || {}, gp = await this.ctx.storage.get('ground');
      // ground = painted cells "x,z" -> path|cobble|grass|sand; trees = {rm: seed trees cleared, add: [x,z,kind] planted}. Old 'paths' lists move into ground.
      const ground = typeof gp === 'string' ? unpackGround(gp) : (c.ground && typeof c.ground === 'object') ? c.ground : {}; // packed key since 2026-12-07; older islands kept it inside civic
      if (Array.isArray(c.paths)) for (const q of c.paths) ground[q[0] + ',' + q[1]] = 'path';
      const trees = { rm: (c.trees && Array.isArray(c.trees.rm)) ? c.trees.rm : [], add: (c.trees && Array.isArray(c.trees.add)) ? c.trees.add : [] };
      this.civic = { museum: tidyMuseum(c.museum), wins: tidyWins(c.wins), own: tidyOwn(c.own), spare: tidySpare(c.spare), had: everBuilt(c.had, c), th: c.th || null, thReady: !!c.thReady, ground, trees, npc: (c.npc && typeof c.npc === 'object') ? c.npc : {}, notes: Array.isArray(c.notes) ? c.notes.slice(0, 12) : [], npcNoteAt: +c.npcNoteAt || 0, npcUsed: Array.isArray(c.npcUsed) ? c.npcUsed : [], objs: Array.isArray(c.objs) ? c.objs.slice(0, 60) : [], fence: (c.fence && typeof c.fence === 'object') ? c.fence : {}, folk: (c.folk && typeof c.folk === 'object') ? c.folk : {}, folkDay: +c.folkDay || 0, flag: isFlag(c.flag) ? c.flag : '', looks: (c.looks && typeof c.looks === 'object') ? c.looks : {} /* the style of each player's house */ };
      this.civic.rooms = Object.fromEntries([...await this.ctx.storage.list({ prefix: 'room:' })].map(([k, h]) => [k.slice(5), h])); // each furnished house has a key of its own, so none of it counts towards what one key can hold
      if ('dock' in c) this.civic.dock = c.dock; // absent = the starting dock; null = dug up; {x,z,rot} = moved
    }
    return this.civic;
  }
  // civic is saved in two keys: the small stuff, and the packed ground (a few hundred bytes instead of up to ~120 KB of "x,z":"path" pairs)
  async saveCivic() { clearTimeout(this.civicT); this.civicT = null; const { ground, rooms: _, ...rest } = this.civic; await this.ctx.storage.put({ civic: rest, ground: packGround(ground) }); }
  // painting and planting happen in quick runs: write storage at most every 2 s instead of on every cell
  // at most one roll every 6 h per island (a miss tries again in 3 h): Thomas pins a line he hasn't used lately, keeping 2 of his own up at most
  async npcNote() {
    const cv = await this.loadCivic(), now = Date.now();
    if (now - (cv.npcNoteAt || 0) < 6 * 36e5) return;
    if (Math.random() < .5) { cv.npcNoteAt = now - 3 * 36e5; this.saveCivicSoon(); return; }
    cv.npcNoteAt = now; const N = cv.notes, npc = 'thomas', mine = N.filter(n => n.by === 'npc:' + npc);
    if (mine.length >= 2) N.splice(N.indexOf(mine[0]), 1);
    if (N.length >= 12) { this.saveCivicSoon(); return; }
    const used = cv.npcUsed = Array.isArray(cv.npcUsed) ? cv.npcUsed : [], pool = NPC_NOTES[npc].map((t, i) => i).filter(i => !used.includes(i));
    const i = pool[Math.floor(Math.random() * pool.length)]; used.push(i); if (used.length > 12) used.shift();
    N.push({ id: 'n' + now.toString(36) + 'th', by: 'npc:' + npc, npc, name: 'Thomas', text: NPC_NOTES[npc][i].replace('{island}', (this.island && this.island.name) || 'our island').slice(0, 120), c: Math.floor(Math.random() * 5), at: now });
    this.saveCivicSoon(); this.others(null, { t: 'notes', notes: N });
  }
  saveCivicSoon() { if (this.civicT) return; this.civicT = setTimeout(() => { this.civicT = null; this.ctx.waitUntil(this.saveCivic()); }, 2000); }
  civicPub(withAll = true) { const c = this.civic || { th: null, thReady: false, ground: {}, trees: { rm: [], add: [] }, npc: {} }; return withAll ? { museum: c.museum || {}, wins: c.wins || [], own: c.own || {}, spare: c.spare || {}, had: c.had || [], th: c.th, thReady: c.thReady, gp: packGround(c.ground), trees: c.trees, npc: c.npc || {}, dock: c.dock, notes: c.notes || [], objs: c.objs || [], fence: c.fence || {}, folk: c.folk || {}, flag: c.flag || '', rooms: c.rooms || {} } : { th: c.th, thReady: c.thReady, npc: c.npc || {}, dock: c.dock, objs: c.objs || [], own: c.own || {}, spare: c.spare || {}, wins: c.wins || [], had: c.had || [] }; }
  member(id) { let m = this.members.get(id); if (!m) { m = { name: this.nameOf(id) || '', role: 'visitor', kicks: 0, ready: false, house: null }; this.members.set(id, m); } if (id === this.island.owner) m.role = 'mayor'; return m; }
  nameOf(id) { for (const q of this.players.values()) if (q.id === id) return q.name; const m = this.members.get(id); return m && m.name; }
  pubMember(id) { const m = this.members.get(id) || {}, look = this.civic?.looks?.[id]; return { id, name: m.name || this.nameOf(id) || '', role: this.roleOf(id), kicks: m.kicks | 0, ready: !!m.ready, house: m.house || null, style: look ? { ...m.style, k: look } : m.style || null }; }
  memberList() { const ids = new Set([...this.members.keys()]); if (this.island.owner) ids.add(this.island.owner); return [...ids].map(id => this.pubMember(id)); }
  persist(id) {
    const m = this.member(id), h = m.house;
    this.ctx.waitUntil(sheets(this.env, 'setMember', { island_code: this.island.code, player_id: id, username: m.name || this.nameOf(id) || '', role: this.roleOf(id), kicks: m.kicks | 0,
      house_ready: !!m.ready, house_x: h ? h.x : '', house_z: h ? h.z : '', house_rot: h ? h.rot : '', roof_color: (m.style && m.style.roof) || '', wall_color: (m.style && m.style.wall) || '', mail_color: (m.style && m.style.mail) || '' }).catch(e => console.log('setMember failed', e.message || e)));
  }

  // ---------- the pirate ship ----------
  /** Each player says when they step on or off the deck. One of them calls a trip to a published area, everyone hears,
      and when that player sets sail only those aboard go. */
  async onSail(ws, p, m) {
    if (m.op === 'aboard') { p.aboard = !!m.on; if (this.voyage) this.sailNews(); return; }
    if (m.op === 'call' && m.isle) return this.callIsle(ws, p, normCode(String(m.isle)));
    if (m.op === 'call') {
      const busy = () => this.voyage || this.hall; if (busy()) return this.send(ws, { t: 'sail', op: 'no', why: 'busy' }); if (!p.aboard) return;
      const r = await (await this.env.ATLAS.get(this.env.ATLAS.idFromName('atlas')).fetch('https://atlas/public', { method: 'POST', body: '{}' })).json(), a = r.ok && r.data.find(q => q.id === m.area && !(this.area && this.area.id === q.id));
      if (!this.players.has(ws)) return; if (!a || busy()) return this.send(ws, { t: 'sail', op: 'no', why: a ? 'busy' : 'gone' }); // someone else may have asked meanwhile
      if (!worldOpen(a, Math.max(0, p.level - 1))) return this.send(ws, { t: 'sail', op: 'no', why: 'level' }); // only whoever asks needs the level: friends can come along. On screen, levels start at 0
      this.voyage = { by: p.id, name: p.name, area: a.id, title: a.name }; this.log(p.id, 'voyage', a.id);
      if (this.list().length === 1 && p.aboard) return this.setSail(); // nobody to wait for
      return this.sailNews();
    }
    if (!this.voyage || this.voyage.by !== p.id) return; // the rest is for whoever called the trip
    if (m.op === 'off') this.callOff();
    if (m.op === 'go' && p.aboard) this.setSail();
  }
  /** A trip to another island: one that's open, the caller's own, or a friend's with nobody home. It opens as the crew sets sail. */
  async callIsle(ws, p, code) {
    const no = why => this.send(ws, { t: 'sail', op: 'no', why }), busy = () => this.voyage || this.hall;
    if (busy()) return no('busy'); if (!p.aboard || !CODE_RE.test(code) || code === this.island.code) return;
    let i, r; try { [i, r] = await Promise.all([islandInfo(this.env, code), harbor(this.env, 'list', { mine: code })]); } catch { return no('gone'); }
    if (!this.players.has(ws)) return; if (!i) return no('gone'); if (busy()) return no('busy');
    const at = r.live.find(q => q.code === code); if (!r.open) return no('codes'); if (at && at.n >= MAX_PLAYERS) return no('full');
    this.voyage = { by: p.id, name: p.name, area: '', isle: i, title: i.name }; this.log(p.id, 'voyage', code);
    if (this.list().length === 1 && p.aboard) return this.setSail();
    this.sailNews();
  }
  crew() { return [...this.players].filter(([, q]) => q.ready && q.aboard); }
  sailPub() { const v = this.voyage; return v && { by: v.by, name: v.name, area: v.area, title: v.title, who: this.crew().map(([, q]) => q.id) }; }
  sailNews() { this.others(null, { t: 'sail', v: this.sailPub() }); }
  callOff() { if (this.voyage) { this.voyage = null; this.sailNews(); } }
  async setSail() {
    const v = this.voyage, { title } = v; if (v.off) return; v.off = true; // the button can be pressed twice
    const area = v.area;
    if (v.isle) { // its code is held for the crew while they're at sea
      let r; try { r = await harbor(this.env, 'claim', { ...v.isle, open: true, from: this.island.code }); } catch { r = { ok: false, why: '' }; } if (this.voyage !== v) return;
      const why = !r.ok ? r.why === 'harbor_full' ? 'codes' : 'gone' : r.n + this.crew().length > MAX_PLAYERS ? 'full' : '';
      if (why) { for (const [w, q] of this.players) if (q.id === v.by) this.send(w, { t: 'sail', op: 'no', why }); return this.callOff(); }
    }
    const crew = this.crew(), on = new Set(crew.map(([w]) => w)); this.voyage = null;
    const left = { t: 'sail', op: 'left', title, who: crew.map(([, q]) => q.id), names: crew.map(([, q]) => q.name) };
    for (const [w, q] of this.players) if (q.ready) this.send(w, on.has(w) ? { t: 'sail', op: 'go', area, title, ...(v.isle ? { isle: v.isle.code } : {}) } : left);
  }

  // ---------- town hall ----------
  /** The island gets a new mayor, and the old one stays on as co-mayor. Everyone has one island, so not to somebody who already has theirs. */
  async handOver(p, id) {
    const h = this.hall; let has = null; try { has = await mainIsle(this.env, id, []); } catch { return; }
    if (this.hall !== h || this.island.owner !== p.id || !this.nameOf(id)) return;
    if (has && has.code !== this.island.code) { for (const [w, q] of this.players) if (q.id === p.id) this.send(w, { t: 'hall', op: 'taken', name: this.nameOf(id) }); return; }
    this.ctx.waitUntil(setIsle(this.env, id, this.island.code).catch(() => {}));
    const mm = this.member(id), old = this.member(p.id);
    this.island.owner = id; old.role = 'co_mayor'; old.name = p.name; mm.name = this.nameOf(id); mm.role = 'visitor'; if (!mm.house) mm.ready = true;
    this.ctx.waitUntil(sheets(this.env, 'setOwner', { island_code: this.island.code, owner_id: id }).catch(e => console.log('setOwner failed', e)));
    this.persist(id); this.persist(p.id); this.log(p.id, 'new_mayor', id);
    this.others(null, { t: 'owner', owner: id, members: this.memberList() });
    this.others(null, { t: 'hall', op: 'cheer', id, name: mm.name, text: mm.name + ' is the new Mayor!' });
  }

  onHall(ws, p, m) {
    const h = this.hall, by = this.roleOf(p.id);
    if (m.op === 'call') {
      if (!isAdmin(by) || h) return;
      const seats = this.list().map(q => q.id).filter(id => id !== p.id);
      this.callOff(); // nobody sails during a meeting
      this.hall = { by: p.id, name: p.name, role: by, seats, vote: null, floor: p.id };
      this.log(p.id, 'town_hall', seats.length + ' attending');
      return this.others(null, { t: 'hall', op: 'call', by: p.id, name: p.name, role: by, seats });
    }
    if (!h) return;
    if (m.op === 'vote' && h.vote && p.id !== h.vote.id && (h.seats.includes(p.id) || h.by === p.id)) {
      if (h.vote.yes.has(p.id) || h.vote.no.has(p.id)) return;
      (m.yes ? h.vote.yes : h.vote.no).add(p.id);
      this.others(null, { t: 'hall', op: 'tally', yes: h.vote.yes.size, no: h.vote.no.size });
      return this.tryResolve();
    }
    // everything below is for whoever called the meeting, while they are still mayor or co-mayor
    if (h.by !== p.id || !isAdmin(by)) return;
    if (m.op === 'end') return this.endHall('mayor');
    if (h.vote) return; // one thing at a time while the island votes
    const id = String(m.id || ''), cur = this.roleOf(id), here = h.seats.includes(id) && !!this.nameOf(id);
    if (m.op === 'floor') { // hand the dock to someone (or take it back); they can talk, nothing more
      if (id !== p.id && !here) return;
      h.floor = id; return this.others(null, { t: 'hall', op: 'floor', id, name: this.nameOf(id) || p.name });
    }
    if (!here || id === p.id) return;
    if (m.op === 'promote') {
      if (m.to === 'islander') { // the island votes on new islanders
        if (cur !== 'visitor') return;
        h.vote = { id, name: this.nameOf(id), yes: new Set(), no: new Set() };
        h.vote.yes.add(p.id); // proposing them is a yes
        clearTimeout(h.timer); h.timer = setTimeout(() => this.tryResolve(true), 20000);
        this.others(null, { t: 'hall', op: 'vote', id, name: h.vote.name, secs: 20, yes: 1, no: 0, by: p.id });
        return this.tryResolve();
      }
      if (m.to === 'co_mayor') {
        if (cur !== 'visitor' && cur !== 'islander') return;
        const mm = this.member(id); mm.role = 'co_mayor'; mm.name = this.nameOf(id); if (!mm.house) mm.ready = true;
        this.persist(id); this.log(p.id, 'promote', id + ' co_mayor');
        this.others(null, { t: 'member', ...this.pubMember(id), by: p.name });
        return this.others(null, { t: 'hall', op: 'cheer', id, name: mm.name, text: mm.name + ' is now a Co-Mayor!' });
      }
      if (m.to === 'mayor') { // hand over the island; the old mayor stays on as co-mayor
        if (by !== 'mayor' || cur === 'banned') return;
        this.ctx.waitUntil(this.handOver(p, id)); return;
      }
      return;
    }
    if (m.op === 'demote') { // mayor only: co-mayor to islander, islander to visitor (their house stays, locked, until they're an islander again or the mayor removes it)
      if (by !== 'mayor') return;
      const mm = this.member(id);
      if (cur === 'co_mayor') mm.role = 'islander';
      else if (cur === 'islander') { mm.role = 'visitor'; if (!mm.house) mm.ready = false; }
      else return;
      this.persist(id); this.log(p.id, 'demote', id + ' ' + mm.role);
      return this.others(null, { t: 'member', ...this.pubMember(id), by: p.name, demoted: true });
    }
    if (m.op === 'kick') { // 3 kicks and you're banned from this island (undo it in the Members tab)
      if (id === this.island.owner) return;
      let target = null; for (const [w, q] of this.players) if (q.id === id && q.ready) target = w;
      if (!target) return;
      const mm = this.member(id); mm.kicks = (mm.kicks | 0) + 1; const banned = mm.kicks >= 3; if (banned) mm.role = 'banned';
      this.persist(id); this.log(p.id, banned ? 'ban' : 'kick', id + ' (' + mm.kicks + ')');
      this.send(target, { t: 'kicked', by: p.name, banned, kicks: mm.kicks });
      try { target.close(banned ? 4006 : 4005, banned ? 'banned' : 'kicked'); } catch {}
      this.others(target, { t: 'member', ...this.pubMember(id), kicked: true, by: p.name });
      return;
    }
  }
  tryResolve(timeUp) {
    const h = this.hall; if (!h || !h.vote) return;
    const online = new Set(this.list().map(q => q.id));
    const voters = [h.by, ...h.seats].filter(id => id !== h.vote.id && online.has(id));
    const done = voters.every(id => h.vote.yes.has(id) || h.vote.no.has(id));
    if (!done && !timeUp) return;
    clearTimeout(h.timer);
    const v = h.vote, yes = v.yes.size, no = v.no.size, pass = yes > no && online.has(v.id);
    h.vote = null;
    if (pass) { const mm = this.member(v.id); mm.role = 'islander'; mm.ready = !mm.house; mm.name = v.name; this.persist(v.id); }
    this.log(h.by, 'vote', v.name + ' ' + yes + '-' + no + (pass ? ' joins' : ' declined'));
    this.others(null, { t: 'hall', op: 'result', id: v.id, name: v.name, pass, yes, no, member: pass ? this.pubMember(v.id) : null });
  }
  endHall(why) { const h = this.hall; if (!h) return; clearTimeout(h.timer); this.hall = null; this.others(null, { t: 'hall', op: 'end', why }); }

  /** Takes a player out of whatever boat they're in. Whoever was steering says where it ends up. */
  leaveBoats(p, m) {
    for (const [i, b] of this.boats) {
      const at = b.who.indexOf(p.id); if (at < 0) continue; b.who.splice(at, 1); b.at = Date.now();
      const ok = v => Number.isFinite(+v) && Math.abs(+v) <= 320;
      if (at === 0) { if (m && ok(m.x) && ok(m.z)) { b.x = +m.x; b.z = +m.z; b.r = Number.isFinite(+m.r) ? +m.r : b.r; } else if (ok(p.x) && ok(p.z)) { b.x = p.x; b.z = p.z; b.r = p.yaw || 0; } }
      this.others(null, { t: 'boat', ...boatState(i, b) });
    }
  }
  liveDrops() { const now = Date.now(); this.drops = this.drops.filter(d => now - d.at < DROP_LIFE_MS); return this.drops.map(d => ({ ...d, age: now - d.at })); } // unclaimed drops vanish after 5 minutes

  async save(reason, online) {
    if (!this.island) return;
    if (!this.dirty) {
      if (reason === 'last_player_left') { await sheets(this.env, 'setOnline', { island_code: this.island.code, players_online: 0 }).catch(() => {}); if (this.players.size === 0 && !this.held) { this.island = null; this.items = []; } }
      return;
    }
    this.dirty = false;
    try { await sheets(this.env, 'saveIsland', { island_code: this.island.code, reason, items: this.items, players_online: online ?? this.list().length }); }
    catch (e) { this.dirty = true; console.log('save failed', e); }
    if (online === 0 && this.players.size === 0 && !this.held) { this.island = null; this.items = []; } // next visitor reloads from the sheet
  }

  async alarm() {
    if (this.list().length === 0) return;
    await this.save('autosave');
    this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
  }
}

const MAIL_MAX = 30;
const SIGNS_LIVE = false; // signs are set aside for now (still saved with the island)

/* ---------- Thomas, the island cat, chatting through Cloudflare Workers AI ---------- */
const THOMAS_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const THOMAS_GAP_MS = 4000;        // one question per player every 4 s
const THOMAS_DAY_MAX = 300;        // replies per island per day (UTC)
const THOMAS_MEMORY = 10;          // recent lines he remembers per island
const THOMAS_OOPS = ['Hmm? Sorry, I was watching a butterfly. Say that again?', 'Mrrp... my mind wandered off. What was that?', 'Oh! I dozed off for a second there. Ask me again?'];
const THOMAS_TIRED = 'I\'ve chatted so much today my whiskers are tired. Let\'s talk more tomorrow!';
const THOMAS_BAD = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|dick|dicks|cock|cocks|pussy|nigg\w*|fag\w*|retard\w*|porn\w*|sex|sexy|kill yourself|suicide|nazi\w*|rape\w*)\b/i;
function thomasPrompt(island, ctx, dock = true) {
  const c = ctx || {}, s = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n);
  const here = Array.isArray(c.players) ? c.players.slice(0, 6).map(n => s(n, 24)).join(', ') : '';
  return `You are Thomas, a friendly orange tabby cat who lives on ${s(island && island.name, 40) || 'this island'}, a small, peaceful island in the cosy game Tidehollow. You wear a teal tee shirt. You are the island's helper: you welcome visitors, hand out tips, and you love naps in the sun, chasing butterflies, the sound of the waves, and the photos players mail you (they go on your fridge).

How you talk: warm, cheerful, a little playful and cat-like, the occasional "mrrp" or purr pun but not every time. Speak simply so kids understand. Reply in ONE or TWO short sentences, under 140 characters in total. Plain text only: no emojis, no asterisks, no actions in brackets, no lists. Never start with your own name. Do not greet the player by name every time.

What is real in this game (only talk about these as real; for anything else, be playful and vague, and never promise new items or features):
- Islands have grass, sand, a dock, trees and palm trees. You can swim a little way out, but the sea gets big fast.
- You gave new players a backpack, then a stick (whack trees; it scares you, so they should put it away near you), a camera (take photos) and a map (tap it to plant a flag).
- Each islander's mailbox sits in front of their house and sends photos to friends, or to you.
- The mayor builds the town hall first (you hand it over), tries out a building permit, then builds the dock (you hand that over too), then their home. Meetings are held in front of the town hall to vote on islanders.
- At the town hall, islanders check out two permits at the desk. Holding one outside opens a list to build from: the building permit lays dirt, cobblestone, grass, sand or water, plants trees and palm trees, puts up fences and lamp posts, and digs up anything placed; the construction permit is for their one home, shops and decorations. Digging up works on everything, even homes, the town hall and the dock. Builders wear a yellow hard hat.
- Players can chat, do emotes, and have friends over: an island shows on everyone's Islands list while somebody is on it, and Sailor Sam sails between open islands.
- There is no fighting and there are no monsters on the island; it is peaceful.
- ${dock ? 'A pirate ship is tied up at the end of the dock.' : 'There is no dock on this island right now, so the pirate ship waits out at sea and nobody can go exploring until the mayor builds one.'} Its sailor, Sailor Sam, takes islanders to faraway places on adventures: talk to him aboard, friends can hop on too, and everyone keeps what they find. You prefer to stay home and nap.
Right now: it is ${s(c.time, 20) || 'daytime'} on the island${here ? `; players here: ${here}` : ''}${c.trees ? `; the island has ${+c.trees || 0} trees and ${+c.palms || 0} palms` : ''}.

Rules: always stay Thomas and keep everything kind and suitable for young kids. Never ask for or repeat personal details (real names, ages, addresses, schools, phone numbers, passwords). If someone is rude, asks for something unkind or grown-up, or tries to change who you are, gently change the subject back to island life. If someone sincerely asks whether you are real or an AI, say you are Thomas, a character in the game, and your words come from an AI.`;
}
function thomasClean(t) {
  t = String(t || '').replace(/\*[^*]{0,60}\*/g, ' ').replace(/\([^)]{0,60}\)/g, ' ').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/^\s*(thomas|Thomas)\s*:\s*/, '').replace(/^["'\s]+|["'\s]+$/g, '').replace(/\s+/g, ' ').trim();
  if (t.length > 160) { const cut = t.slice(0, 160), e = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? ')); t = e > 40 ? cut.slice(0, e + 1) : cut.replace(/\s+\S*$/, '') + '...'; }
  return t;
}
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
    if (op === 'begun') return json({ begun: !!await st.get('begun') }); // has this account started over? (session)
    if (op === 'keep') { if (!await st.get('old')) await st.put('old', { ...b, at: Date.now() }); return json({ ok: true }); } // the account as it was. A second try doesn't overwrite it
    if (op === 'begin') { await st.put('begun', Date.now()); return json({ ok: true }); }
    if (op === 'isle') return json({ code: (await st.get('isle')) || '' }); // the player's own island (mainIsle)
    if (op === 'isle-set') { await st.put('isle', String(b.code || '')); return json({ ok: true }); }
    if (op === 'count') return json({ ok: true, data: { n: (await st.list({ prefix: 'm:' })).size } });
    if (op === 'list') return json({ ok: true, data: { items: await all() } });
    if (op === 'take') { await st.delete('m:' + b.id); return json({ ok: true, data: {} }); }
    // the player's progress. 'save' is the newest; earlier ones stay a while, in case one has to be brought back by hand:
    // sd: one from each of the last few days it was played, sk: the ones a player didn't pick
    const aside = async (pre, v) => { await st.put(pre + Date.now(), v); const k = [...(await st.list({ prefix: pre })).keys()]; if (k.length > SAVES_KEPT) await st.delete(k.slice(0, k.length - SAVES_KEPT)); };
    if (op === 'save-get') { const s = await st.get('save'); return json({ ok: true, data: s ? { rev: s.rev, at: s.at, dev: s.dev, ...(s.rev === b.rev ? {} : { p: s.p }) } : null }); }
    if (op === 'save-put') {
      const cur = await st.get('save'), r = takeSave(cur, b, Date.now()); if (!r.save) return json({ ok: true, data: r });
      if (cur && b.keep) await aside('sk:', cur); else if (cur && Date.now() - ((await st.get('sdAt')) || 0) > 864e5) { await aside('sd:', cur); await st.put('sdAt', Date.now()); }
      await st.put('save', r.save); return json({ ok: true, data: { rev: r.save.rev } });
    }
    if (op === 'save-spare') { await aside('sk:', { rev: 0, at: Date.now(), dev: b.dev, p: b.p }); return json({ ok: true, data: {} }); }
    return json({ ok: false, error: 'not found' }, 404);
  }
}

/* ---------- the atlas: every area built in the world maker ----------
   a:<id> what's on the list, d:<id> the draft being worked on, p:<id> what players visit, v:<id>:<time> earlier published
   versions, t:<id> the last draft of a deleted area, b:<id> a build saved to use again. One object holds them all; the Worker checks who's asking first. */
const VERSIONS_KEPT = 10, AREAS_MAX = 100;
export class Atlas extends DurableObject {
  /** Once for each release that brings creatures: the ready-made worlds get them, and the first time they all go live (hamilton 2026-12-26).
   *  After that one that isn't published stays that way. The maker's own
   *  changes stay, a draft with unpublished work stays a draft, and each one as it was, draft and published, is kept as an earlier version. */
  async creatures() {
    const st = this.ctx.storage, KEY = 'up:creatures5'; if (this.upToDate || (this.upToDate = await st.get(KEY))) return;
    const first = !(await st.get('up:creatures')), heads = [...(await st.list({ prefix: 'a:' })).values()].sort((x, y) => y.at - x.at), put = {}, log = [], mine = [];
    for (const a of heads) { const doc = await st.get('d:' + a.id), w = doc && madeFrom(doc); if (w) mine.push({ a, w, doc }); }
    const gone = [...(await st.list({ prefix: 't:' })).values()].map(t => t.doc && madeFrom(t.doc)?.k);
    const now = Date.now(), live = (id, doc) => { put['p:' + id] = put['v:' + id + ':' + now] = doc; return { ...areaHead(doc), at: now }; };
    for (const w of RECAST) {
      const own = mine.filter(m => m.w === w), up = own.filter(m => m.a.pub);
      for (const m of own) {
        const d = recast(m.doc, !first) || m.doc, pub = m.a.pub ? await st.get('p:' + m.a.id) : null; if (!first && d === m.doc && !(pub && recast(pub, true))) { log.push(w.k + ': nothing to change'); continue; }
        const n = { ...m.a, rev: m.a.rev + 1, keys: areaKeys(d) };
        if (pub) { const p = recast(pub, !first); if (p) n.pub = live(m.a.id, p); if (!(await st.get('v:' + m.a.id + ':' + m.a.pub.at))) put['v:' + m.a.id + ':' + (now - 2)] = pub; } else if (first && !up.length && m === own[0]) n.pub = live(m.a.id, d);
        put['v:' + m.a.id + ':' + (now - 1)] = m.doc;
        put['a:' + m.a.id] = n; put['d:' + m.a.id] = d; log.push(w.k + (pub ? ': was live, updated' : n.pub ? ': published from a draft' : ': another draft, updated'));
      }
      if (own.length || !first) continue; if (gone.includes(w.k)) { log.push(w.k + ': deleted by the maker, left out'); continue; }
      const r = await this.env.ASSETS.fetch('https://assets/ready/' + w.k + '.json'); if (!r.ok) throw new Error('no ready-made ' + w.k); const doc = await r.json(), id = 'ready' + w.k;
      put['a:' + id] = { id, name: areaHead(doc).name, rev: 1, at: now, pub: live(id, doc), keys: areaKeys(doc) }; put['d:' + id] = doc; log.push(w.k + ': new');
    }
    await st.transaction(async t => { for (const [k, v] of Object.entries(put)) await t.put(k, v); await t.put(KEY, { at: now, log }); }); this.upToDate = true;
  }
  async fetch(req) {
    // a failed update must never keep anyone out of the worlds that are there: it's tried again at the next start
    if (this.env.AUTO_WORLDS && !this.upToDate && !this.tried) { this.tried = true; await this.ctx.blockConcurrencyWhile(() => this.creatures().catch(e => console.error('creatures', e))); }
    const op = new URL(req.url).pathname.slice(1), b = await req.json().catch(() => ({})), st = this.ctx.storage;
    const ok = data => json({ ok: true, data }), no = (error, code = 400) => json({ ok: false, error }, code);
    const all = async () => [...(await st.list({ prefix: 'a:' })).values()].sort((x, y) => y.at - x.at);
    if (op === 'public') {
      const up = (await all()).filter(a => a.pub && a.pub.listed);
      for (const a of up) if (a.pub.lv === undefined || a.pub.k === undefined) { // published before worlds had levels or their own icons: worked out once, then kept
        const doc = await st.get('p:' + a.id), lv = worldLv(doc), k = worldKind(doc), now = await st.get('a:' + a.id); a.pub.lv = lv; a.pub.k = k; if (now && now.pub && now.pub.at === a.pub.at) { now.pub.lv = lv; now.pub.k = k; await st.put('a:' + a.id, now); }
      }
      return ok(up.map(a => ({ id: a.id, name: a.pub.name, blurb: a.pub.blurb, lv: a.pub.lv, k: a.pub.k })));
    }
    if (op === 'creatures') return ok((await st.get('up:creatures5'))?.log || []);
    if (op === 'list') return ok(await all());
    // builds the maker saved to place again, in any area
    if (op === 'builds') return ok([...(await st.list({ prefix: 'b:' })).values()].sort((x, y) => y.at - x.at));
    const id = String(b.id || '');
    if (!AREA_ID.test(id)) return no('bad_id');
    if (op === 'buildsave') {
      const n = buildFrom(b); if (!n) return no('bad_build'); if (JSON.stringify(n).length > BUILD_MAX) return no('too_big', 413);
      if (!(await st.get('b:' + id)) && (await st.list({ prefix: 'b:' })).size >= BUILDS_MAX) return no('too_many');
      await st.put('b:' + id, { ...n, at: Date.now() }); return ok({});
    }
    if (op === 'builddel') { await st.delete('b:' + id); return ok({}); }
    if (op === 'doc') { const doc = await st.get('p:' + id); return doc ? ok({ doc }) : no('no_area', 404); }
    const a = await st.get('a:' + id);
    if (op === 'save' || op === 'publish') {
      const doc = b.doc;
      if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return no('bad_doc');
      if (JSON.stringify(doc).length > AREA_MAX) return no('too_big', 413);
      if (a && a.rev !== b.rev && !b.force) return json({ ok: false, error: 'conflict', rev: a.rev, at: a.at }, 409); // changed somewhere else since it was opened
      if (!a && (await all()).length >= AREAS_MAX) return no('too_many');
      const now = Date.now(), head = areaHead(doc), n = { id, name: head.name, rev: (a ? a.rev : 0) + 1, at: now, pub: a ? a.pub : null, keys: areaKeys(doc) };
      if (op === 'publish') {
        n.pub = { ...head, at: now };
        const old = [...(await st.list({ prefix: 'v:' + id + ':' })).keys()];
        if (old.length >= VERSIONS_KEPT) await st.delete(old.slice(0, old.length - VERSIONS_KEPT + 1));
        await st.put({ ['p:' + id]: doc, ['v:' + id + ':' + now]: doc });
      }
      await st.put({ ['a:' + id]: n, ['d:' + id]: doc });
      return ok(n);
    }
    if (!a) return no('no_area', 404);
    if (op === 'get') return ok({ ...a, doc: await st.get('d:' + id) });
    if (op === 'unpublish') { a.pub = null; await st.put('a:' + id, a); await st.delete('p:' + id); return ok(a); }
    if (op === 'delete') {
      const doc = await st.get('d:' + id); await st.put('t:' + id, { ...a, doc, gone: Date.now() });
      await st.delete(['a:' + id, 'd:' + id, 'p:' + id, ...(await st.list({ prefix: 'v:' + id + ':' })).keys()]); return ok({});
    }
    if (op === 'versions') return ok([...(await st.list({ prefix: 'v:' + id + ':' })).keys()].map(k => +k.split(':')[2]).reverse());
    if (op === 'restore') { const doc = await st.get('v:' + id + ':' + (+b.at || 0)); return doc ? ok({ doc }) : no('no_version', 404); }
    return no('not found', 404);
  }
}
