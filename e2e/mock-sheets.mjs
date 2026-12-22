// In-memory stand-in for the Google Sheets Apps Script, so the browser tests can run the real
// Worker locally without a spreadsheet. It answers the same actions the Worker sends (see
// apps-script/README.md) and forgets everything when it stops.
import http from 'node:http';

const PORT = Number(process.env.MOCK_SHEETS_PORT || 8790);
const DB = { acc: {}, players: {}, looks: {}, islands: {}, saves: {}, members: [], visits: {} };
const pick = (s) => s[Math.floor(Math.random() * s.length)];
const code = () => { let c = ''; for (let i = 0; i < 8; i++) c += pick('ABCDEFGHJKMNPQRSTUVWXYZ23456789'); return c.slice(0, 4) + '-' + c.slice(4); };

function act(a, d) {
  switch (a) {
    case 'login': {
      const s = d.google_sub || d.username;
      if (DB.acc[s]) return { player_id: DB.acc[s], created: false };
      // a guest id starting p_e2e keeps it as the player id, so a test can sign in as an account named in MAKER_IDS
      const fixed = /^guest:(p_e2e[a-z0-9]+)$/.exec(s); if (fixed) { DB.acc[s] = fixed[1]; return { player_id: fixed[1], created: true }; }
      let pid = 'p_'; for (let i = 0; i < 8; i++) pid += pick('abcdefghijklmnopqrstuvwxyz');
      DB.acc[s] = pid; return { player_id: pid, created: true };
    }
    case 'getPlayer': return { player: DB.players[d.player_id] || null, look: DB.looks[d.player_id] || null };
    case 'savePlayer': DB.players[d.player_id] = { ...(DB.players[d.player_id] || {}), ...d }; return true;
    case 'saveLook': DB.looks[d.player_id] = d; return true;
    case 'createIsland': {
      const c = code(), seed = Math.floor(Math.random() * 2 ** 32);
      DB.islands[c] = { island_code: c, name: d.name, owner_id: d.owner_id, seed }; return { island_code: c, seed };
    }
    case 'getIsland': {
      const i = DB.islands[d.island_code]; if (!i) return null;
      return { island: i, save: DB.saves[i.island_code] || null };
    }
    case 'saveIsland': {
      const v = ((DB.saves[d.island_code] || {}).version || 0) + 1;
      DB.saves[d.island_code] = { version: v, items: d.items || [], world: d.world || {} }; return { save_version: v };
    }
    case 'visit': {
      const k = d.island_code + '|' + d.player_id; if (!(k in DB.visits)) DB.visits[k] = false;
      return { intro_needed: !DB.visits[k], member: null };
    }
    case 'introDone': DB.visits[d.island_code + '|' + d.player_id] = true; return true;
    case 'getMembers': return DB.members.filter((m) => m.island_code === d.island_code);
    case 'setMember': DB.members.push(d); return true;
    case 'archiveIsland': delete DB.islands[d.island_code]; return { archived: true };
    case 'renameIsland': DB.islands[d.island_code].name = d.name; return true;
    default: return true;
  }
}

http.createServer((req, res) => {
  if (req.method !== 'POST') { res.writeHead(200).end('mock sheets ok'); return; }
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    let out;
    try { const b = JSON.parse(body); out = { ok: true, data: act(b.action, b.data || {}) }; } catch (e) { out = { ok: false, error: String(e) }; }
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
  });
}).listen(PORT, '127.0.0.1', () => console.log('mock sheets on', PORT));
