// Pure helpers for the room server: the ground codec, input cleaning, session tokens and sheet-row mapping.
// Kept apart from index.js (which needs the Workers runtime) so they can be unit-tested in Node.
// painted ground, packed (efficiency pass 2026-12-07): one letter per 1 m cell of the 96x96 grid, run-length encoded ("812.3p40.") so the whole island is a few hundred bytes
import { worldKind, worldLv } from '../../client/src/core/worldlocks.ts'; // the level a world opens at
export const GN = 96, GO = 48, GCODE = { path: 'p', cobble: 'c', grass: 'g', sand: 's', water: 'w' }, GNAME = { p: 'path', c: 'cobble', g: 'grass', s: 'sand', w: 'water' };
export function packGround(obj) { const a = new Array(GN * GN).fill('.'); for (const k in obj) { const [x, z] = k.split(',').map(Number), i = (z + GO) * GN + (x + GO); if (x >= -GO && x < GO && z >= -GO && z < GO && GCODE[obj[k]]) a[i] = GCODE[obj[k]]; }
  let out = '', run = 1; for (let i = 1; i <= a.length; i++) { if (i < a.length && a[i] === a[i - 1]) run++; else { out += run + a[i - 1]; run = 1; } } return out; }
export function unpackGround(str) { const obj = {}; let i = 0; for (const m of String(str || '').matchAll(/(\d+)([.a-z])/g)) { const n = +m[1], c = m[2]; if (c !== '.' && GNAME[c]) for (let j = 0; j < n; j++) { const k = i + j; obj[(k % GN - GO) + ',' + (Math.floor(k / GN) - GO)] = GNAME[c]; } i += n; if (i > GN * GN) break; } return obj; }
export const rotOf = v => { const r = +v; return Number.isFinite(r) ? Math.round((((r % 6.2832) + 6.2832) % 6.2832) * 100) / 100 : 0; };
export const clean = (s, n) => String(s ?? '').replace(/[^\w ]/g, '').slice(0, n).trim();
export const normCode = c => { const v = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return v.slice(0, 4) + '-' + v.slice(4, 8); };
// ---- session tokens: "<player_id>.<expiry>.<hmac>", signed with the server-only SHEETS_SECRET ----
// EPOCH: which fresh start the game is on (hamilton 2026-12-30: every account from scratch). It's part of the signature, so everyone
// signed in from before has to sign in again. Same number as WORLD_EPOCH in client/src/save/profile.ts.
export const EPOCH = 3;
export const TOKEN_DAYS = 60;
export const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function hmac(env, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('tidehollow-session:' + EPOCH + ':' + env.SHEETS_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)));
}
export async function signToken(env, pid) { const body = pid + '.' + (Date.now() + TOKEN_DAYS * 864e5); return body + '.' + await hmac(env, body); }
export async function verifyToken(env, tok) {
  const parts = String(tok || '').split('.');
  if (parts.length !== 3 || !/^p_[A-Za-z0-9]{4,20}$/.test(parts[0]) || !(+parts[1] > Date.now())) return null;
  return (await hmac(env, parts[0] + '.' + parts[1])) === parts[2] ? parts[0] : null;
}
/** The creator's choices (race, ears, eyes, mouth, pattern, palette: 2026-12-21, and later the rewards worn and the passport background) ride in the sheet's unused eyewear
 *  column as a little JSON, so the sheet keeps its columns. */
const CREATOR = ['race', 'ears', 'eyes', 'mouth', 'pattern', 'pal', 'cape', 'trail', 'plate', 'bg'];
function creatorFrom(v) {
  try { const o = JSON.parse(v); if (!o || typeof o !== 'object') return {}; const r = {}; for (const k of CREATOR) if (o[k] !== undefined) r[k] = k === 'race' || k === 'bg' ? clean(String(o[k]), 12) : k === 'cape' || k === 'trail' ? (/^#[0-9a-f]{6}$/i.test(o[k]) ? o[k] : undefined) : +o[k] || 0; return r; } catch { return {}; }
}
export function appFromRow(l) {
  if (!l || !(l.head || l.skin)) return null;
  return { height: +l.height || 1, head: l.head, skin: l.skin, hair: l.hair, hairC: l.hair_color, brows: l.brows, gender: l.eyes === 'girl' ? 'girl' : 'boy', eyeC: l.eye_color,
    nose: l.nose, top: l.top, topC: l.top_color, botC: l.bottom_color, shoeC: l.shoe_color, ...creatorFrom(l.eyewear) };
}
/** Who may open the world maker: the player ids listed in the MAKER_IDS setting. With nobody listed, nobody can. */
export function isMaker(env, pid) { return !!pid && String(env.MAKER_IDS || '').split(/[\s,]+/).filter(Boolean).includes(pid); }
export const AREA_ID = /^[a-z0-9]{6,20}$/;
export const AREA_MAX = 950000; // characters of JSON in one area
/** What an area made in the world maker is called on lists. The game tidies the rest when it loads it (client/src/area/doc.ts). */
export function areaHead(doc) { const t = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n); return { name: t(doc && doc.name, 28) || 'New area', blurb: t(doc && doc.blurb, 90), listed: !doc || doc.listed !== false, lv: worldLv(doc), k: worldKind(doc) }; }
export const BUILD_MAX = 120000, BUILDS_MAX = 60; // characters of JSON in one saved build, and how many are kept
/** A build to keep: a name and what it's made of. The game tidies each piece when it loads them. */
export function buildFrom(b) { const objs = Array.isArray(b.objs) ? b.objs.filter(o => o && typeof o === 'object' && typeof o.k === 'string').slice(0, 600) : []; return objs.length ? { id: String(b.id), name: String(b.name ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 24) || 'My build', objs } : null; }
/** The keys an area uses, kept on the list so every other area can use them too. */
export function areaKeys(doc) { return (Array.isArray(doc.keys) ? doc.keys : []).slice(0, 40).filter(k => k && /^[a-z0-9]{3,10}$/.test(String(k.i))).map(k => ({ i: String(k.i), n: String(k.n ?? '').slice(0, 24), c: String(k.c ?? '').slice(0, 7) })); }
export function isAdmin(role) { return role === 'mayor' || role === 'co_mayor'; }
export function memberFromRow(m) {
  const num = v => (v === '' || v == null || !Number.isFinite(+v)) ? null : +v;
  const hx = num(m.house_x), hz = num(m.house_z);
  return { name: String(m.username || ''), role: String(m.role) === 'resident' ? 'islander' : ['co_mayor', 'islander', 'banned'].includes(String(m.role)) ? String(m.role) : 'visitor', kicks: +m.kicks || 0,
    ready: String(m.house_ready).toUpperCase() === 'TRUE', style: m.roof_color || m.wall_color || m.mail_color ? { roof: String(m.roof_color || ''), wall: String(m.wall_color || ''), mail: String(m.mail_color || '') } : null, house: hx != null && hz != null ? { x: hx, z: hz, rot: num(m.house_rot) || 0 } : null };
}
export function lookRow(p) {
  const a = p.app || {}, cr = {};
  for (const k of CREATOR) if (a[k] !== undefined) cr[k] = a[k];
  return { player_id: p.id, height: a.height, head: a.head, skin: a.skin, hair: a.hair, hair_color: a.hairC, brows: a.brows, eyes: a.gender || '', eye_color: a.eyeC, /* the sheet's old eyes column carries boy/girl from before the creator */
    nose: a.nose, mouth: a.mouth, eyewear: Object.keys(cr).length ? JSON.stringify(cr) : '', eyewear_color: a.wearC, top: a.top, top_color: a.topC, bottom_color: a.botC, shoe_color: a.shoeC };
}

/* ---------- progress kept online ---------- */
/** Letters in one save, at most. A Durable Object holds 2 MB in one value, and a letter can take two bytes. */
export const SAVE_MAX = 900000;
/** Looks like a save from the game (client/src/save/cloud.ts Saved)? */
export function isSave(p) { if (typeof p !== 'string' || p.length > SAVE_MAX) return false; try { const o = JSON.parse(p); return !!o && !!o.P && typeof o.P === 'object' && !Array.isArray(o.P) && Number.isFinite(o.P.level) && Array.isArray(o.isles); } catch { return false; } }
/** A device sends its progress: { save } to keep, { rev } if a newer one from it is in already, or { clash } when another device has saved since the version it follows on from. */
export function takeSave(cur, b, now) {
  if (cur && cur.rev !== b.base) { if (!b.dev || cur.dev !== b.dev) return { clash: true, rev: cur.rev }; }
  if (cur && cur.dev === b.dev && b.at < (cur.sent || 0)) return { rev: cur.rev }; // two on their way at once, and they swapped places
  return { save: { rev: (cur ? cur.rev : 0) + 1, at: now, sent: b.at, dev: b.dev, p: b.p } };
}

/** The four codes (harbor.js): which one this island has, or else the first that's free. -1: all four are taken. */
export const freeBerth = (berths, code) => { const i = berths.findIndex(b => b && b.code === code); return i >= 0 ? i : berths.indexOf(null); };
/** Gives an island a code, or keeps the one it has. Only someone who may open it (its mayor) gets it a new one. */
export function takeBerth(berths, { code, name, seed, owner, area, open }, until) {
  const i = freeBerth(berths, code), b = berths[i];
  if (!b && !open) return { ok: false, why: 'not_live' };
  if (i < 0) return { ok: false, why: 'harbor_full' };
  const q = berths[i] = b || { code, name, seed, owner, rooms: [''], until: 0 };
  Object.assign(q, { name, seed, owner, until: Math.max(q.until, until) });
  if (area && !q.rooms.includes(area)) q.rooms.push(area);
  return { ok: true };
}
