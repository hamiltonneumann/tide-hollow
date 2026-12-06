/**
 * Tidehollow: Google Sheets database + API.
 *
 * Setup (once):
 *   1. Make a blank Google Sheet, open Extensions → Apps Script, paste this file in.
 *   2. Choose the `setup` function and press Run. Approve the permissions prompt.
 *      It creates the tabs with their header rows and a SERVER_SECRET. Running it again later only adds missing tabs.
 *   3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 *      Only callers that send the SERVER_SECRET can read or write; keep it on the room server, never in the game page.
 */

const TABS = {
  Accounts:      ['player_id', 'google_sub', 'created_at', 'last_login_at', 'status'],
  Players:       ['player_id', 'username', 'level', 'xp', 'shells', 'fruit', 'home_island_code', 'updated_at'],
  Customization: ['player_id', 'height', 'head', 'skin', 'hair', 'hair_color', 'brows', 'eyes', 'eye_color', 'nose', 'mouth',
                  'eyewear', 'eyewear_color', 'top', 'top_color', 'bottom_color', 'shoe_color', 'updated_at'],
  Islands:       ['island_code', 'name', 'owner_id', 'seed', 'created_at', 'last_saved_at', 'save_version', 'players_online'],
  IslandSaves:   ['island_code', 'save_version', 'saved_at', 'reason', 'items_json', 'world_json'],
  Visits:        ['island_code', 'player_id', 'first_joined_at', 'last_seen_at', 'intro_done'],
  Sessions:      ['at', 'island_code', 'player_id', 'event', 'detail'],
  WorldStats:    ['island_code', 'total_visits', 'unique_visitors', 'items_placed', 'shells_collected', 'fruit_picked', 'play_minutes', 'updated_at'],
  // One row per player per island. Edit by hand to manage an island: role is visitor, islander, co_mayor or banned
  // (the mayor is always Islands.owner_id). To lift a ban set role to visitor and kicks to 0. Clear house_x and house_z to let someone place their house again.
  Members:       ['island_code', 'player_id', 'username', 'role', 'kicks', 'house_ready', 'house_x', 'house_z', 'house_rot', 'joined_at', 'updated_at', 'roof_color', 'wall_color', 'mail_color'],
  // Islands their mayor deleted. Admins only: to restore one, copy its island_json fields back into a new Islands row and delete it here.
  // Its saves, members and visits are never deleted, so a restored island comes back as it was.
  Archive:       ['island_code', 'name', 'owner_id', 'seed', 'created_at', 'deleted_at', 'deleted_by', 'island_json'],
};
const KEYS = { Accounts: ['player_id'], Players: ['player_id'], Customization: ['player_id'], Islands: ['island_code'],
               Visits: ['island_code', 'player_id'], WorldStats: ['island_code'], Members: ['island_code', 'player_id'] };
const TAB_COLORS = ['#ff6b5b', '#ffc93c', '#ff7ac6', '#19bfd0', '#2ec4b6', '#6bd968', '#8f6bff', '#ff9f43', '#3a2342', '#8a8a8a'];
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/* ---------- one-time setup ---------- */
// FULL WORLD RESET (hamilton 2026-12-06). Run by hand from the Apps Script editor (pick wipeWorld, press Run). Cannot be undone.
// Empties every island tab: Islands, IslandSaves, Visits, Sessions, WorldStats, Members, Archive, and clears Players.home_island_code.
// Keeps Accounts, Players (names, levels) and Customization. There is no web endpoint for this on purpose.
function wipeWorld() {
  ['Islands', 'IslandSaves', 'Visits', 'Sessions', 'WorldStats', 'Members', 'Archive'].forEach(tab => {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getMaxColumns()).clearContent();
  });
  const pl = sheet('Players'), col = TABS.Players.indexOf('home_island_code') + 1;
  if (pl.getLastRow() > 1) pl.getRange(2, col, pl.getLastRow() - 1, 1).clearContent();
  Logger.log('World wiped. Accounts, Players and Customization kept.');
}

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach((name, i) => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    const head = TABS[name];
    sh.getRange(1, 1, 1, head.length).setValues([head])
      .setFontWeight('bold').setBackground('#3a2342').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    head.forEach((h, j) => { if (/_id$|_code$|google_sub/.test(h)) sh.getRange(1, j + 1, sh.getMaxRows(), 1).setNumberFormat('@'); }); // keep IDs as text
    sh.setTabColor(TAB_COLORS[i]);
    sh.autoResizeColumns(1, head.length);
    const extra = sh.getMaxColumns() - head.length;
    if (extra > 0) sh.deleteColumns(head.length + 1, extra);
  });
  const def = ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  ss.setActiveSheet(ss.getSheetByName('Islands'));
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SERVER_SECRET')) props.setProperty('SERVER_SECRET', Utilities.getUuid() + Utilities.getUuid());
  Logger.log('Tabs ready. SERVER_SECRET (give this to the room server only): ' + props.getProperty('SERVER_SECRET'));
}

/* ---------- web app ---------- */
function doGet() { return json({ ok: true, service: 'tidehollow-sheets' }); }

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'bad_json' }); }
  if (!req.secret || req.secret !== PropertiesService.getScriptProperties().getProperty('SERVER_SECRET')) return json({ ok: false, error: 'unauthorized' });
  const fn = ACTIONS[req.action];
  if (!fn) return json({ ok: false, error: 'unknown_action' });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json({ ok: false, error: 'busy' });
  try { return json({ ok: true, data: fn(req.data || {}) }); }
  catch (err) { return json({ ok: false, error: String(err.message || err) }); }
  finally { lock.releaseLock(); }
}

const ACTIONS = {
  // Accounts: find by google_sub or create.
  login({ google_sub }) {
    if (!google_sub) throw new Error('google_sub required');
    const found = rows('Accounts').find(r => r.google_sub === String(google_sub));
    if (found) { upsert('Accounts', { player_id: found.player_id, last_login_at: now() }); return { player_id: found.player_id, created: false }; }
    const player_id = 'p_' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    upsert('Accounts', { player_id, google_sub: String(google_sub), created_at: now(), last_login_at: now(), status: 'active' });
    return { player_id, created: true };
  },
  getPlayer({ player_id }) {
    return { player: findBy('Players', { player_id }), look: findBy('Customization', { player_id }) };
  },
  savePlayer(p) { upsert('Players', Object.assign({}, p, { updated_at: now() })); return true; },
  saveLook(l) { upsert('Customization', Object.assign({}, l, { updated_at: now() })); return true; },

  createIsland({ name, owner_id }) {
    const taken = new Set(rows('Islands').map(r => r.island_code));
    let code;
    do { code = newCode(); } while (taken.has(code));
    const seed = Math.floor(Math.random() * 4294967295);
    upsert('Islands', { island_code: code, name, owner_id, seed, created_at: now(), last_saved_at: '', save_version: 0, players_online: 0 });
    upsert('WorldStats', { island_code: code, total_visits: 0, unique_visitors: 0, items_placed: 0, shells_collected: 0, fruit_picked: 0, play_minutes: 0, updated_at: now() });
    if (owner_id) upsert('Players', { player_id: owner_id, home_island_code: code, updated_at: now() });
    return { island_code: code, seed };
  },
  getIsland({ island_code }) {
    const island = findBy('Islands', { island_code: normCode(island_code) });
    if (!island) return null;
    const saves = rows('IslandSaves').filter(r => r.island_code === island.island_code);
    const latest = saves.sort((a, b) => Number(b.save_version) - Number(a.save_version))[0] || null;
    return { island, save: latest && { version: latest.save_version, items: parse(latest.items_json, []), world: parse(latest.world_json, {}) } };
  },
  saveIsland({ island_code, reason, items, world, players_online }) {
    const island = findBy('Islands', { island_code });
    if (!island) throw new Error('no such island');
    const v = Number(island.save_version || 0) + 1;
    append('IslandSaves', { island_code, save_version: v, saved_at: now(), reason: reason || 'autosave',
      items_json: JSON.stringify(items || []), world_json: JSON.stringify(world || {}) });
    upsert('Islands', { island_code, last_saved_at: now(), save_version: v, players_online: players_online == null ? island.players_online : players_online });
    return { save_version: v };
  },
  archiveIsland({ island_code, by }) { // the mayor deleted their island: move its row to Archive (saves, members and visits stay put)
    const island = findBy('Islands', { island_code });
    if (!island) return { gone: true };
    append('Archive', { island_code, name: island.name, owner_id: island.owner_id, seed: island.seed, created_at: island.created_at, deleted_at: now(), deleted_by: by || '', island_json: JSON.stringify(island) });
    const sh = sheet('Islands'), codes = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
    for (let i = codes.length - 1; i >= 0; i--) if (String(codes[i][0]) === String(island_code)) sh.deleteRow(i + 2);
    return { archived: true };
  },
  renameIsland({ island_code, name }) { if (!findBy('Islands', { island_code })) throw new Error('no such island'); upsert('Islands', { island_code, name: String(name || '').slice(0, 20) }); return true; },
  setOwner({ island_code, owner_id }) { upsert('Islands', { island_code, owner_id }); return true; }, // the mayor handed the island to someone
  setOnline({ island_code, players_online }) { upsert('Islands', { island_code, players_online }); return true; },

  // Visits: returns whether this player still needs the wake-up intro on this island.
  visit({ island_code, player_id }) {
    const v = findBy('Visits', { island_code, player_id });
    if (!v) {
      upsert('Visits', { island_code, player_id, first_joined_at: now(), last_seen_at: now(), intro_done: false });
      bump(island_code, { total_visits: 1, unique_visitors: 1 });
      return { intro_needed: true };
    }
    upsert('Visits', { island_code, player_id, last_seen_at: now() });
    bump(island_code, { total_visits: 1 });
    return { intro_needed: String(v.intro_done).toUpperCase() !== 'TRUE', member: findBy('Members', { island_code, player_id }) };
  },
  introDone({ island_code, player_id }) { upsert('Visits', { island_code, player_id, intro_done: true }); return true; },

  // Members: roles (co_mayor, islander, banned), kick counts and houses for each island.
  getMembers({ island_code }) { return rows('Members').filter(r => r.island_code === String(island_code)); },
  setMember(m) {
    if (!m.island_code || !m.player_id) throw new Error('island_code and player_id required');
    const had = findBy('Members', { island_code: m.island_code, player_id: m.player_id });
    upsert('Members', Object.assign({}, m, { joined_at: had ? undefined : now(), updated_at: now() }));
    return true;
  },

  logSession({ island_code, player_id, event, detail }) { append('Sessions', { at: now(), island_code, player_id, event, detail: detail || '' }); return true; },
  addStats({ island_code, ...deltas }) { bump(island_code, deltas); return true; },
};

/* ---------- helpers ---------- */
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function now() { return new Date().toISOString(); }
function parse(s, d) { try { return JSON.parse(s); } catch (e) { return d; } }
function newCode() { let s = ''; for (let i = 0; i < 8; i++) { s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; if (i === 3) s += '-'; } return s; }
function normCode(c) { const v = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return v.slice(0, 4) + '-' + v.slice(4, 8); }
function sheet(tab) { const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab); if (!sh) throw new Error('missing tab ' + tab + ': run setup()'); return sh; }
function rows(tab) {
  const sh = sheet(tab), n = sh.getLastRow() - 1, head = TABS[tab];
  if (n < 1) return [];
  return sh.getRange(2, 1, n, head.length).getValues().map((r, i) => { const o = { _row: i + 2 }; head.forEach((h, j) => o[h] = r[j] === '' ? '' : String(r[j])); return o; });
}
function findBy(tab, match) { return rows(tab).find(r => Object.keys(match).every(k => r[k] === String(match[k]))) || null; }
function append(tab, obj) { sheet(tab).appendRow(TABS[tab].map(h => obj[h] === undefined ? '' : obj[h])); }
function upsert(tab, obj) {
  const keys = KEYS[tab], head = TABS[tab];
  const hit = findBy(tab, Object.fromEntries(keys.map(k => [k, obj[k]])));
  if (!hit) return append(tab, obj);
  const merged = head.map(h => obj[h] === undefined ? hit[h] : obj[h]);
  sheet(tab).getRange(hit._row, 1, 1, head.length).setValues([merged]);
}
function bump(island_code, deltas) {
  const ws = findBy('WorldStats', { island_code }) || { island_code };
  const out = { island_code, updated_at: now() };
  Object.keys(deltas).forEach(k => { if (TABS.WorldStats.includes(k)) out[k] = Number(ws[k] || 0) + Number(deltas[k] || 0); });
  upsert('WorldStats', out);
}
