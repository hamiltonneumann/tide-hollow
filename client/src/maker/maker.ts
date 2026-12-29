// The world maker: hamilton's own editor for areas. Shape the land, place everything, set out enemies and people, try it
// out, publish it. It loads only for an account the server lists as a maker, and the server checks again on every save.
import { PACKS } from '../core/packs';
import * as THREE from 'three';
import './maker.css';
import { game } from '../core/state';
import { $, clamp } from '../core/util';
import { keys, gp } from '../core/keys';
import { gW, gH } from '../core/screen';
import { cv, cam, scene } from '../render/scene';
import { view } from '../camera/view';
import { NET } from '../net/room';
import { store } from '../save/store';
import { loadIsland } from '../flow/titletown';
import { showTitle, hideGameUI, startPlay } from '../flow/flow';
import { closeModals } from '../ui/modals';
import { makeMe } from '../entities/player';
import { toSpawn } from '../world/grid';
import { sailIn } from '../world/ship';
import { dockObj, landing, type Landing } from '../area/landing';
import { landY, isSwim } from '../world/terrain';
import { toast } from '../entities/critters';
import { buildChar, setHeld } from '../entities/character';
import { BOSS_HP, RARITY, rarityOf, UP_COST, UP_MOST } from '../core/rarity';
import { tintWeapons } from '../entities/sword';
import { randomApp, wearOutfit, WEAPON_ACCENT, HAIRS, SKIN, HAIRC, WEAR, WEAR_DEF, OUTFITS, SPECIAL_BLADES, foeFit, foeCols, wearPal, outfitPalOf } from '../entities/appearance';
import { RACES, raceOf, EYES, OUTFIT_PALS } from '../entities/species';
import { INAME } from '../ui/icons';
import { FENCE_COL } from '../world/fence';
import { AREA, waterAt } from '../area/state';
import { foes, folk, gainCoins } from '../entities/combat';
import { beastBody } from '../entities/beastbody';
import { BEASTS, isBeast, partOf } from '../core/beasts';
import { topAt } from '../area/perch';
import { FALL } from '../area/walk';
import { READY, readyDoc } from './worlds';
import { MAX_WORLD_LV, worldLv } from '../core/worldlocks';
import { KINDS, ENEMIES, STARTS, SIZES, sizeOf, reach, enlarge, coast, landlocked, newId, startDoc, tidyDoc, tidyObj, tidyFoe, tidyNpc, HIGHEST, FOLK_HP, packHeights, packKinds, packWater, zoneMax, type AreaDoc, type AreaFoe, type AreaNpc, type AreaObj, type AreaDoor, type AreaChest, type AreaZone } from '../area/doc';
import { live, syncArea, npcApp, drawRim, restY } from '../area/build';
import { LAYOUTS, THEMES, boxOf, makePlan, onMap, overlaps, type Layout, type Plan, type Theme } from '../area/plans';
import { FRONT, JOINTS, findJoin, neat, type Join } from '../area/joins';
import { water } from '../world/island';
import { CATS, catalogue, propMesh, propCols, canPeel, type Cat } from '../area/props';
import { endChat, stroll } from '../area/play';
import { resetGot } from '../area/keyring';
import { GATES, hasDoor } from '../area/ways';
import { KEY_COLS, MAX_KEYS, MAX_LOOT, keyCode, keyId, type Key, type Lock } from '../core/locks';
import { G } from '../world/terrain';
import { groundUnder, sculpt, ramp, begin, settle, showAll, paintCells, paintAll, dig, dry, flood, steepness, levelFor, levelUnder, paintPaths, type LandTool, type WaterTool } from './terrain';
import { el, button, buttons, slider, toggle, choose, text, number, lines, stepper, colour, palette, ask } from './ui';
import { dropWaiting } from './thumbs';
import { allShops, copyStaff, keepStaff, openUp, shopPanel, worksIn } from './shops';
import { ACTS, HOLDS, jobOf } from '../entities/tools';
import { tradeOf } from '../area/shops';
import { smallTalk, type Talk } from '../area/talk';
import { DISHES } from '../core/dishes';
import { JOBS, MERC_WK, MAX_WARES, MAX_STOPS, UP_STEP, buysFinds, legs, newWork, type Job, type Move, type Route, type Ware, type Work } from '../area/jobs';
import { sendHome, myMerc } from '../area/merc';
import { wareName, openShop } from '../area/shop';
import { ARROWS, ARROWS_P } from '../core/arrows';
import { BANK_ONLY } from '../core/bankrewards';
import { FINDS, FIND_THEMES, FIND_WARES, MAX_AT, findName, findOf, findPrice, worth, type FindSpot } from '../core/finds';
import { clear as openGround, resetFinds } from '../area/finds';
import { FISH_WARES, POLES, fishName, fishOf, fishPrice, poleOf } from '../core/fish';
import { bagOf, takeItem } from '../ui/inventory';

type Tool = 'pick' | 'build' | 'land' | 'paint' | 'water' | 'place' | 'fence' | 'foe' | 'npc' | 'door' | 'chest' | 'zone' | 'find' | 'start';
type Kind = 'obj' | /** a build: everything marked as one */ 'grp' | 'foe' | 'npc' | 'door' | 'chest' | 'zone' | 'find' | 'start';
type Item = AreaObj | AreaFoe | AreaNpc | AreaDoor | AreaChest | AreaZone | FindSpot;
interface Row { id: string; name: string; rev: number; at: number; pub: { name: string; at: number; listed: boolean } | null }

const icon = (b: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
const TOOLS: { k: Tool; n: string; i: string; key: string }[] = [
  { k: 'pick', n: 'Select', key: '1', i: '<path d="M5 3l13 8-6 1.5L9 19z" fill="#fff"/>' },
  { k: 'land', n: 'Land', key: '2', i: '<path d="M2 20 9 7l4 7 2.5-4L22 20z" fill="#5fcf52"/>' },
  { k: 'paint', n: 'Ground', key: '3', i: '<path d="M14 4l6 6-8 8H6v-6z" fill="#ffc93c"/><path d="M4 21h16"/>' },
  { k: 'water', n: 'Water', key: '4', i: '<path d="M12 3c4 5 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.600 8 8 12 3z" fill="#4fc3f7"/>' },
  { k: 'place', n: 'Objects', key: '5', i: '<path d="M12 3 5 13h4l-4 5h14l-4-5h4z" fill="#3fae5a"/><path d="M12 18v3"/>' },
  { k: 'build', n: 'Builds', key: 'b', i: '<path d="M3 12 8 6l5 6v8H3z" fill="#ff8a8a"/><path d="M13 20v-6l4-5 4 5v6z" fill="#ffc93c"/><path d="M7 20v-4h2v4"/>' },
  { k: 'fence', n: 'Fence', key: '6', i: '<path d="M5 21V7l2-2 2 2v14zM15 21V7l2-2 2 2v14z" fill="#fff"/><path d="M2 11h20M2 16h20"/>' },
  { k: 'foe', n: 'Enemies', key: '7', i: '<path d="M4 20 17 7l3-4-4 3L3 19zM14 15l5 5M17 13l-5 5" fill="#ff8a8a"/>' },
  { k: 'npc', n: 'People', key: '8', i: '<circle cx="12" cy="7.5" r="4" fill="#ffd9b0"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7z" fill="#4d9bff"/>' },
  { k: 'door', n: 'Doors', key: '9', i: '<path d="M5 21V11a7 7 0 0 1 14 0v10z" fill="#8f6bff"/>' },
  { k: 'chest', n: 'Chests', key: '0', i: '<path d="M3 11a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v9H3z" fill="#c98d5a"/><path d="M3 12h18M12 10.500v4"/>' },
  { k: 'zone', n: 'Zones', key: '-', i: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M12 8v8M8 12h8"/>' },
  { k: 'find', n: 'Finds', key: ';', i: '<path d="M12 3l2.600 5.800 6.200.7-4.600 4.300 1.300 6.200-5.500-3.200L6.500 20l1.300-6.200L3.200 9.500l6.200-.7z" fill="#ff9fb2"/>' },
  { k: 'start', n: 'Player', key: '=', i: '<path d="M6 21V4M6 4l12 4-12 5z" fill="#ff6b5b"/>' },
];
/** Everything a chest or a person can hand over. */
const GIFTS: [string, string][] = [['', 'Nothing'], ...['sword', 'katana', 'greatsword', 'cutlass', 'dual', 'bow', 'dagger', 'arrows', 'spade', ...POLES.map(p => p.k), 'camera', 'map', ...PACKS.map(p => p.item)].map(k => [k, INAME[k] || k] as [string, string]),
  ...Object.entries(OUTFITS).map(([k, o]) => ['o:' + k, 'Outfit: ' + o.name] as [string, string]),
  ...Object.entries(WEAR).flatMap(([slot, set]) => Object.entries(set).filter(([id]) => WEAR_DEF[slot] !== id && !BANK_ONLY.has(slot + ':' + id)).map(([id, n]) => [`w:${slot}:${id}`, 'Clothes: ' + n] as [string, string]))];
/** What a merchant can trade in: everything above, by its own name. */
const GOODS: [string, string][] = [...GIFTS.slice(1), ['fruit', INAME.fruit || 'Fruit'], ...FISH_WARES.map(k => [k, 'Fish: ' + fishName(k)] as [string, string]), ...FIND_WARES.map(k => [k, 'Treasure: ' + findName(k)] as [string, string])];
/** What an enemy can be set to leave. Its weapon isn't here: weapons drop by themselves now and then. */
const LOOT: [string, string][] = GOODS.filter(([k]) => k !== 'fruit' && ![...MERC_WK, 'bow'].includes(k));
const deg = (v: number) => Math.round(v * 180 / Math.PI) + '°', m1 = (v: number) => v + ' m', x1 = (v: number) => '×' + v;

/* ---------- what's open ---------- */
const S = {
  id: '', rev: 0, dirty: false, saving: false, tool: 'pick' as Tool, sel: null as null | { k: Kind; i: string },
  land: 'raise' as LandTool, brush: { size: 4, power: 1, hard: false }, target: 3, paint: 2, paintSize: 2, wet: 'dig' as WaterTool, depth: 1.2, fill: 1,
  lay: { rad: 8, n: 4, k: '', back: 20 } as Omit<FindSpot, 'i' | 'x' | 'z'>, cat: 'nature' as Cat, item: 'oak', find: '', rot: 0, scale: 1, color: '', vary: false, spray: false, snap: false, join: true, fenceC: 0, unfence: false, steep: false, lit: true, settings: false,
  bd: { theme: 'cosy' as Theme | 'mine', layout: 'village' as Layout, size: 1 as 0 | 1 | 2, seed: 1, mine: '', level: true, paths: true, clear: true }, pick: null as null | { x: number; z: number; rad: number; name: string },
  route: '', foe: tidyFoe({ coin: 6 }), pub: null as Row['pub'],
};
let root: HTMLElement | null = null, rows: Row[] = [], open = false, testing = false;
const doc = (): AreaDoc => AREA.doc!;
const api = (path: string, body: object = {}) => NET.api('/api/maker/' + path, { token: NET.token, ...body });
const listOf = (k: Kind): Item[] => { const d = doc(); return k === 'obj' ? d.objs : k === 'foe' ? d.foes : k === 'npc' ? d.npcs : k === 'door' ? d.doors : k === 'chest' ? d.chests : k === 'zone' ? d.zones : k === 'find' ? d.finds : []; };
/** What an area this size can hold. */
const max = () => sizeOf(doc().n).max;
const selected = (): Item | null => S.sel && S.sel.k !== 'start' ? listOf(S.sel.k).find(o => o.i === S.sel!.i) || null : null;

/* ---------- builds: things that move as one ---------- */
/** The mark on the build that's being tried out. It's drawn like the rest, but isn't part of the area until it's placed. */
const TRY = 'tryout';
const placed = (): AreaObj[] => doc().objs.filter(o => o.g !== TRY), members = (g: string): AreaObj[] => doc().objs.filter(o => o.g === g);
const onGroup = (): boolean => S.sel?.k === 'grp';

/* ---------- undo ---------- */
interface Snap { json: string; h: Float32Array; g: Uint8Array; w: Float32Array }
let past: Snap[] = [], future: Snap[] = [], now: Snap | null = null;
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
function snap(prev: Snap | null): Snap {
  const { h: _h, g: _g, w: _w, ...rest } = doc(); rest.objs = placed();
  return { json: JSON.stringify(rest), h: prev && same(prev.h, AREA.h) ? prev.h : AREA.h.slice(), g: prev && same(prev.g, AREA.g) ? prev.g : AREA.g.slice(), w: prev && same(prev.w, AREA.w) ? prev.w : AREA.w.slice() };
}
/** One finished change: remembered for undo, and saved in a moment. */
function commit(): void {
  const n = snap(now); if (now && n.json === now.json && n.h === now.h && n.g === now.g && n.w === now.w) return;
  if (now) { past.push(now); if (past.length > 80 * 96 / doc().n) past.shift(); } now = n; future = []; S.dirty = true; dirtyAt = performance.now(); topBar(); portSoon();
}
function put(s: Snap): void {
  const d = JSON.parse(s.json); if (d.n !== doc().n) { build({ ...d, h: packHeights(s.h), g: packKinds(s.g), w: packWater(s.w) }); now = snap(null); S.dirty = true; dirtyAt = performance.now(); if (!still()) S.sel = null; topBar(); side(); return; } // it was another size then
  now = s; const keep = doc(), trying = members(TRY); AREA.doc = { ...keep, ...JSON.parse(s.json) }; AREA.doc!.objs.push(...trying); AREA.h.set(s.h); AREA.g.set(s.g); AREA.w.set(s.w);
  water.visible = doc().sea; syncArea(); showAll(); syncMarks(); S.dirty = true; dirtyAt = performance.now(); if (!still()) S.sel = null; topBar(); side();
}
const undo = () => { const s = past.pop(); if (s && now) { future.push(now); put(s); } };
const redo = () => { const s = future.pop(); if (s && now) { past.push(now); put(s); } };
/** Whether what was picked is still there. */
const still = () => S.sel?.k === 'start' || (onGroup() ? members(S.sel!.i).length > 0 : !!selected());
/** Shows a change to what's placed. */
/* ---------- where the pirate ship ties up ---------- */
const NO_PORT = 'The pirate ship can\'t get in here. It needs deep, open water by the shore: turn on the sea, or clear some space.';
let port: Landing | null = null, portT: ReturnType<typeof setTimeout> | 0 = 0;
function findPort(): Landing | null { return port = landing({ ...doc(), objs: placed() }, AREA.h); }
/** Looks again once you've stopped changing things: the whole coast takes a moment to search. */
function portSoon(): void { if (portT) clearTimeout(portT); portT = setTimeout(() => { portT = 0; if (game.mode !== 'maker' || !AREA.doc) return; const was = JSON.stringify(port); if (JSON.stringify(findPort()) !== was) { syncMarks(); if (S.tool === 'start' || S.sel?.k === 'start') side(); } }, 500); }
function changed(done = true): void { keepStaff(doc()); syncArea(); syncMarks(); if (done) commit(); }

/* ---------- saving ---------- */
let dirtyAt = 0, saveMsg = '';
function packed(): AreaDoc { return { ...doc(), objs: placed(), h: packHeights(AREA.h), g: packKinds(AREA.g), w: packWater(AREA.w) }; }
const keepLocal = () => store.set('th_mk', { id: S.id, rev: S.rev, at: Date.now(), doc: packed() });
async function save(publish = false): Promise<boolean> {
  if (S.saving) return false; S.saving = true; saveMsg = publish ? 'Publishing…' : 'Saving…'; topBar();
  const d = packed(), at = dirtyAt; keepLocal(); let force = false, ok = false;
  for (let tries = 0; tries < 2; tries++) try {
    const r = await api(publish ? 'publish' : 'save', { id: S.id, rev: S.rev, doc: d, ...(force ? { force } : {}) }); S.rev = r.rev; S.pub = r.pub; ok = true; break;
  } catch (e: any) {
    if (e.message === 'conflict' && !force) { const c = await ask('Changed somewhere else', 'This area was saved from another tab or device since you opened it. Which one should stay?', [{ t: 'Keep this one', cls: 'go' }, { t: 'Decide later' }]); if (c === 0) { force = true; continue; } }
    saveMsg = e.message === 'too_big' ? 'Too big to save' : 'Not saved yet'; break;
  }
  S.saving = false; if (ok) { if (dirtyAt === at) S.dirty = false; saveMsg = publish ? 'Published' : 'Saved'; if (!S.dirty) store.set('th_mk', null); } else dirtyAt = performance.now() + 20000;
  topBar(); return ok;
}
async function publish(): Promise<void> {
  const port = findPort();
  const c = await ask('Publish ' + doc().name + '?', doc().listed ? (port ? 'Sailor Sam will take players here. Anyone inside the old version keeps it until they leave.' : NO_PORT + ' Players will appear at the start instead.') : 'It stays off Sam\'s list, so players only reach it through a door.', [{ t: 'Not yet' }, { t: 'Publish', cls: 'go' }]);
  if (c === 1 && await save(true)) toast(doc().name + ' is live!'); else if (c === 1) toast('It could not be published. Try again.');
}

/* ---------- opening and closing ---------- */
export function openMaker(): void {
  if (open) return; open = true; closeModals(); hideGameUI(); $('#title').classList.add('hide'); document.documentElement.classList.add('making');
  root = el('div'); root.id = 'mk'; $('#app').append(root); game.mode = 'maker'; void home();
}
/** The game's own lens back: the maker's sees further. */
const lens = () => { cam.near = .1; cam.far = 500; cam.updateProjectionMatrix(); };
function quit(): void {
  open = false; root?.remove(); root = null; clearMarks(); ring.visible = false; ghostOff(); steepness(false); view.maker = null; view.focus = null; lens(); document.documentElement.classList.remove('making'); AREA.leave = null; AREA.lit = false;
  if (AREA.on) game.island = null; showTitle();
}
let newN = 192;
async function home(): Promise<void> {
  S.id = ''; root!.innerHTML = ''; const w = el('div'), c = el('div', 'mkc'); w.id = 'mkHome'; w.append(c); root!.append(w);
  const top = el('div', 'mkt'); top.append(el('h2', '', 'World maker'), button('Close', quit)); c.append(top);
  const st = el('div', 'mkst'), sz = el('div'); const sizes = () => { sz.innerHTML = ''; sz.append(buttons(SIZES.map(s => ({ t: s.name, on: s.n === newN, fn: () => { newN = s.n; sizes(); } }))), el('p', '', `${newN} by ${newN} metres. ${sizeOf(newN).d}. You can make it bigger later.`)); }; sizes();
  for (const s of STARTS) { const b = button('', () => { const d = startDoc(s.k, 'New area', newN); edit(newId() + newId().slice(0, 4), 0, d, null); S.dirty = true; }); b.append(el('b', '', s.n), el('small', '', s.d)); st.append(b); }
  c.append(el('h4', '', 'Start a new area'), sz, st);
  // the ready-made worlds: opening one makes a draft of your own, which players can't see until it's published
  const rw = el('div', 'mkst mkrw'); for (const r of READY) { const b = button('', async () => { if (b.disabled) return; b.disabled = true; try { await openReady(r.k, r.n); } finally { b.disabled = false; } }); b.append(el('b', '', r.n), el('small', '', r.d)); rw.append(b); }
  c.append(el('h4', '', 'Ready-made worlds'), el('p', '', 'Five huge worlds, ready to play. Open one to look around, change anything you like, then publish it. Until you do, only you can see it.'), rw);
  const l = el('div', 'mkl'); c.append(l); l.append(el('p', '', 'Loading your areas…'));
  try { rows = await api('list'); } catch (e: any) { l.innerHTML = ''; l.append(el('p', '', 'Your areas could not load (' + e.message + ').'), button('Try again', () => void home())); return; }
  if (S.id || !open) return; l.innerHTML = '';
  const kept = store.get<any>('th_mk', null); if (kept && kept.doc && !rows.some(r => r.id === kept.id && r.rev > kept.rev)) { const d = el('div'); d.append(el('b', '', kept.doc.name), el('small', '', 'Changes on this device that weren\'t saved'), button('Pick up where you left off', () => { edit(kept.id, kept.rev, kept.doc, rows.find(r => r.id === kept.id)?.pub || null); S.dirty = true; dirtyAt = performance.now(); }, 'go')); l.append(d); }
  if (!rows.length && !l.childNodes.length) l.append(el('p', '', 'Nothing here yet. Pick a starting shape above.'));
  const live = rows.filter(r => r.pub), drafts = rows.filter(r => !r.pub);
  for (const r of [...live, ...drafts]) {
    if (r === live[0]) l.append(el('h4', '', 'Playable now')); if (r === drafts[0]) l.append(el('h4', '', 'Drafts, only you can see these'));
    const d = el('div'), a = el('div', 'ac'); d.append(el('b', '', r.name), el('small', '', (r.pub ? 'Live since ' + new Date(r.pub.at).toLocaleDateString() + (r.pub.listed ? '' : ', not listed') : 'Draft') + ' · edited ' + new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })), a); l.append(d);
    a.append(button('Edit', () => void load(r.id), 'go'), button('Copy', async () => { const g = await api('get', { id: r.id }); const n = tidyDoc(g.doc); n.name = (n.name + ' copy').slice(0, 28); edit(newId() + newId().slice(0, 4), 0, n, null); S.dirty = true; }));
    if (r.pub) a.append(button('Take down', async () => { if (await ask('Take down ' + r.name + '?', 'Players can\'t visit it until you publish it again. Your draft stays.', [{ t: 'Keep it up' }, { t: 'Take down', cls: 'hot' }]) === 1) { await api('unpublish', { id: r.id }); void home(); } }));
    const del = button('Delete', async () => {
      if (await ask('Delete ' + r.name + '?', 'It disappears for players and from this list.', [{ t: 'Keep it' }, { t: 'Delete', cls: 'hot' }]) !== 1) return;
      const all = d.querySelectorAll('button'); all.forEach(x => { x.disabled = true; }); d.classList.add('going'); del.textContent = 'Deleting…'; // say so at once: the server can take a few seconds
      try { await api('delete', { id: r.id }); toast(r.name + ' was deleted'); if (open && !S.id) void home(); }
      catch (e: any) { all.forEach(x => { x.disabled = false; }); d.classList.remove('going'); del.textContent = 'Delete'; toast('It could not be deleted: ' + e.message); }
    }); a.append(del);
  }
}
async function load(id: string): Promise<void> { try { const r = await api('get', { id }); edit(id, r.rev, r.doc, r.pub); } catch (e: any) { toast('That area could not open: ' + e.message); } }
/** Opens a ready-made world as a new draft, or puts it in place of the one with its name you already have. One undo brings the old one back. */
async function openReady(k: string, n: string): Promise<void> {
  const mine: Row[] = (await api('list').catch(() => rows)).filter((r: Row) => r.name === n), had = mine.find(r => r.pub) || mine[0]; if (!open || S.id) return;
  const c = had ? await ask('You already have ' + n, 'Put the newest version in its place? ' + (had.pub ? 'Players keep the one they have until you press Publish. ' : '') + 'Changes you made to yours aren\'t in it, but Undo brings yours back until you close it.', [{ t: 'Start a separate one' }, { t: 'Replace mine', cls: 'go' }]) : 0; if (c < 0) return;
  toast('Building ' + n + '…'); await new Promise(f => setTimeout(f, 60)); const d = await readyDoc(k); if (!d || !open || S.id) return;
  if (c && had) { await load(had.id); if (S.id !== had.id) return; build(d); Object.assign(C, { x: d.start.x, z: d.start.z }); commit(); side(); } else { edit(newId() + newId().slice(0, 4), 0, d, null); S.dirty = true; dirtyAt = performance.now(); }
}
/** Opens an area for editing. */
function edit(id: string, rev: number, d: unknown, pub: Row['pub']): void {
  trial = null; Object.assign(S, { id, rev, dirty: false, pick: null, sel: null, pub, settings: false }); saveMsg = ''; past = []; future = [];
  const first = !testing; if (first) S.tool = 'pick'; /* an area always opens with Select, so a stray tap or drag changes nothing (hamilton 2026-12-26) */ build(d); now = snap(null);
  if (first) { const s = doc().start; Object.assign(C, { x: s.x, z: s.z, yaw: 0, pitch: .85, dist: 34 }); }
  screen();
}
function build(d: unknown): void {
  game.mode = 'maker'; game.island = null; AREA.lit = S.lit; loadIsland({ code: 'MAKER', name: 'Maker', seed: 1, items: [] }, true, { id: '', doc: d }); findPort(); clearMarks(); syncMarks(); view.maker = camTick; view.focus = { x: C.x, y: 0, z: C.z };
  cam.near = .5; cam.far = 1100; cam.updateProjectionMatrix(); if (!ring.parent) scene.add(ring, dial, nose, joint); steepness(S.steep, scene);
}

/* ---------- trying it out ---------- */
function test(here: boolean): void {
  dropTry();  const d = packed(); if (here) d.start = { x: C.x, z: C.z, r: Math.PI + C.yaw }; keepLocal(); testing = true; resetGot(); resetFinds(); ghostOff(); clearMarks(); ring.visible = false; steepness(false); AREA.lit = false; const realStart = { ...doc().start };
  root!.innerHTML = ''; root!.append(button('Back to building', stop, 'mkc sky')); (root!.lastChild as HTMLElement).id = 'mkPlay'; view.maker = null; view.focus = null; lens();
  game.island = null; loadIsland({ code: 'MAKER', name: d.name, seed: 1, items: [] }, false, { id: '', doc: d, test: true }); AREA.leave = stop; game.party = [{ id: game.P.id, you: true } as any]; view.camSnap = true;
  AREA.bySea = !here; makeMe(); toSpawn(); if (!sailIn(startPlay)) startPlay();
  const P = game.P as any, hired = P.merc; P.merc = null; gainCoins(Math.max(0, 1000 - (P.coins || 0))); if (!bagOf().some(k => k === 'sword')) takeItem('sword'); /* something to try the shops and the enemies with */
  function stop(): void {
    if (P.merc) sendHome(); P.merc = hired;
    AREA.leave = null; endChat(); closeModals(); hideGameUI(); if (game.me) { scene.remove(game.me.c.g); game.me = null; } for (const b of game.drops) b.g && scene.remove(b.g); game.party = [];
    d.start = realStart; build(d); testing = false; screen();
  }
}

/* ---------- the camera ---------- */
const C = { x: 0, z: 0, y: 0, yaw: 0, pitch: .85, dist: 34 };
const eye = new THREE.Vector3(), look = new THREE.Vector3();
function camTick(c: THREE.PerspectiveCamera, dt: number): void {
  if (!typing()) {
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), s = C.dist * .9 * dt * (keys.ShiftLeft ? 2 : 1);
    if (!keys.ControlLeft && !keys.MetaLeft && !keys.ControlRight && !keys.MetaRight) { pan(r * s, f * s); C.yaw += ((keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0)) * dt * 1.6; }
  }
  const gy = Math.max(landY(C.x, C.z), waterAt(C.x, C.z), -1); C.y += (gy - C.y) * Math.min(1, dt * 6);
  look.set(C.x, C.y + 1, C.z); const h = Math.cos(C.pitch) * C.dist; eye.set(C.x + Math.sin(C.yaw) * h, C.y + 1 + Math.sin(C.pitch) * C.dist, C.z + Math.cos(C.yaw) * h);
  eye.y = Math.max(eye.y, landY(eye.x, eye.z) + 1.5); c.position.copy(eye); c.lookAt(look); c.updateMatrixWorld(); Object.assign(view.focus!, { x: C.x, y: C.y, z: C.z });
  if (hold && hold.p && hold.kind === 'stroke') stroke(dt);
  marksTick(); if (S.dirty && !S.saving && !hold && performance.now() - dirtyAt > 6000 && S.id) void save();
}
function pan(r: number, f: number): void { const s = Math.sin(C.yaw), c = Math.cos(C.yaw); C.x = clamp(C.x + r * c - f * s, -lim(), lim()); C.z = clamp(C.z - r * s - f * c, -lim(), lim()); }
/** How far the view can go from the middle, and how far back it can stand: enough to see a whole small area, and most of a bigger one. */
const lim = () => doc().n / 2 - 2, zoom = () => 95 + (doc().n - 96) * .75;
const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && (a as HTMLInputElement).type !== 'range' && (a as HTMLInputElement).type !== 'checkbox'; };

/* ---------- the pointer ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const aim = (p: { x: number; y: number }) => { ndc.set(p.x / gW() * 2 - 1, -(p.y / gH()) * 2 + 1); ray.setFromCamera(ndc, cam); };
const spot = (p: { x: number; y: number }): THREE.Vector3 | null => { aim(p); return groundUnder(ray.ray.origin, ray.ray.direction); };
/** What people would stand on where you're pointing: a porch, a dock, a roof. y is how far that is off the ground. Pointing at a wall means the ground in front of it. */
function surface(p: { x: number; y: number }): { at: THREE.Vector3; y: number | undefined } | null {
  aim(p); const R = ray.ray, ground = groundUnder(R.origin, R.direction), far = ground ? ground.distanceTo(R.origin) : 1e9, c = new THREE.Vector3(), n = new THREE.Vector3(); let best: THREE.Intersection | null = null;
  for (const L of live.values()) {
    if (L.kind !== 'obj' || L.tree) continue; c.set(L.x, L.g.position.y + 1, L.z); if (R.distanceToPoint(c) > Math.max(3, L.r + 1, (L.wide || 0) * 1.5)) continue;
    L.g.updateWorldMatrix(true, true); const q = ray.intersectObject(L.g, true).find(h => h.face && !(h.object as any).userData.isOl); if (q && q.distance < far && (!best || q.distance < best.distance)) best = q;
  }
  if (!best) return ground ? { at: ground, y: undefined } : null;
  n.copy(best.face!.normal).transformDirection(best.object.matrixWorld); const at = best.point.clone(); if (n.dot(R.direction) > 0) n.negate();
  if (n.y < .45) { at.addScaledVector(n.setY(0).normalize(), .5); return { at, y: undefined }; }
  const y = Math.round((at.y - landY(at.x, at.z)) * 100) / 100; return { at, y: y > .06 ? Math.min(y, HIGHEST) : undefined };
}
interface Hold { /** people: how far on screen the pointer is from their feet */ feet?: { x: number; y: number }; id: number; kind: 'stroke' | 'move' | 'turn' | 'look' | 'pan' | 'tap'; p: THREE.Vector3 | null; at: { x: number; y: number }; from: { x: number; y: number }; moved: boolean; off?: { x: number; z: number }; /** how it stood when it was picked up */ was?: { r: number; y: number }; /** a build, as it was when it was picked up */ grp?: Grab; last?: THREE.Vector3 }
const feetAt = (o: { x: number; z: number; y?: number }, g: { x: number; y: number }) => { const v = new THREE.Vector3(o.x, landY(o.x, o.z) + (o.y || 0), o.z).project(cam); return { x: (v.x * .5 + .5) * gW() - g.x, y: (-v.y * .5 + .5) * gH() - g.y }; };
let hold: Hold | null = null; const touches = new Map<number, { x: number; y: number }>(); let pinch: { d: number; a: number; x: number; y: number } | null = null;
const strokes = (): boolean => S.tool === 'land' || S.tool === 'paint' || S.tool === 'fence' || (S.tool === 'water' && S.wet !== 'fill') || (S.tool === 'place' && S.spray);
const active = () => open && game.mode === 'maker' && !!S.id && !$('#mkAsk');

cv.addEventListener('pointerdown', e => {
  if (!active()) return; (document.activeElement as HTMLElement | null)?.blur?.(); try { cv.setPointerCapture(e.pointerId); } catch { /* gone already */ }
  const g = gp(e); if (e.pointerType !== 'mouse') {
    touches.set(e.pointerId, g);
    if (touches.size === 2) { cancelHold(); const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; }
    if (touches.size > 2) return;
  }
  const base = { id: e.pointerId, at: g, from: g, moved: false };
  if (e.pointerType === 'mouse' && e.button === 2) { hold = { ...base, kind: 'look', p: null }; return; }
  if (e.pointerType === 'mouse' && e.button === 1) { hold = { ...base, kind: 'pan', p: null }; e.preventDefault(); return; }
  const px = e.pointerType === 'mouse' ? 16 : 30, da = dialAt(g, px); if (da !== null && (onKnob(g, px) || pickAt(g)?.i !== S.sel!.i)) { hold = { ...base, kind: 'turn', p: null, was: { r: turnable()!.r - da, y: 0 }, grp: onGroup() ? grab(S.sel!.i) : undefined }; syncDial(); return; }
  const p = spot(g); if (strokes() && p) { hold = { ...base, kind: 'stroke', p }; begin(p.x, p.z); drawn = null; return; }
  if (S.tool === 'build') { if (trial && p && inTry(p)) hold = { ...base, kind: 'move', p, off: { x: trial.x - p.x, z: trial.z - p.z }, grp: grab(TRY) }; else hold = { ...base, kind: 'tap', p }; return; }
  const hit = S.tool === 'place' || S.tool === 'water' ? null : pickAt(g);
  if (hit && onGroup() && hit.i === S.sel!.i && p) { const q = grab(hit.i); hold = { ...base, kind: 'move', p, off: { x: q.x - p.x, z: q.z - p.z }, grp: q }; return; }
  if (hit && S.sel && hit.i === S.sel.i && p) { const o: any = S.sel.k === 'start' ? doc().start : selected(); hold = { ...base, kind: 'move', p, off: { x: o.x - p.x, z: o.z - p.z }, was: S.sel.k === 'obj' ? stood(o) : undefined, feet: S.sel.k === 'npc' || S.sel.k === 'foe' ? feetAt(o, g) : undefined }; return; }
  hold = { ...base, kind: 'tap', p };
});
cv.addEventListener('pointermove', e => {
  if (!active()) return; const g = gp(e);
  if (touches.has(e.pointerId)) {
    touches.set(e.pointerId, g);
    if (pinch && touches.size >= 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, k = C.dist * 1.5 / gH(); C.dist = clamp(C.dist * pinch.d / Math.max(20, d), 5, zoom()); C.yaw += Math.atan2(Math.sin(an - pinch.a), Math.cos(an - pinch.a)); pan(-(x - pinch.x) * k, (y - pinch.y) * k); pinch = { d, a: an, x, y }; return; }
  }
  if (!hold || hold.id !== e.pointerId) { if (e.pointerType === 'mouse') hover(spot(g)); return; }
  const dx = g.x - hold.at.x, dy = g.y - hold.at.y; hold.at = g; if (Math.hypot(g.x - hold.from.x, g.y - hold.from.y) > 6) hold.moved = true;
  if (hold.kind === 'look') { C.yaw -= dx * .006; C.pitch = clamp(C.pitch + dy * .005, .12, 1.54); return; }
  if (hold.kind === 'pan' || (hold.kind === 'tap' && hold.moved)) { const k = C.dist * 1.1 / gH(); pan(-dx * k, dy * k); return; } // dragging the land where there's nothing to draw with moves you over it
  if (hold.kind === 'turn') { const a = dialAngle(g); if (a !== null) turnTo(hold.was!.r + a, e.shiftKey); return; }
  const p = spot(g); if (p) { hold.p = p; hover(p); }
  if (hold.kind === 'move' && hold.moved && hold.feet) { const q = surface({ x: g.x + hold.feet.x, y: g.y + hold.feet.y }), o: any = selected(); if (q && o) { if (q.y) o.y = q.y; else delete o.y; moveTo(q.at.x, q.at.z); } return; } // people step up onto whatever they're dragged over
  if (hold.kind === 'move' && hold.moved && p) moveTo(p.x + hold.off!.x, p.z + hold.off!.z);
});
const lift = (e: PointerEvent) => {
  touches.delete(e.pointerId); if (touches.size < 2) pinch = null; if (!hold || hold.id !== e.pointerId) return; const h = hold; hold = null; if (!active()) return;
  if (h.kind === 'stroke') { if (h.p) { if (!drawn) strokeAt(h.p, 1 / 30, true); if (S.tool === 'land' && S.land === 'ramp') ramp(h.p.x, h.p.z, S.brush); } settle(); commit(); return; }
  jointOff(); if (h.kind === 'turn') { if (h.grp) shift(true); commit(); syncMarks(); side(); return; }
  if (h.kind === 'move') { if (h.moved) { if (h.grp) shift(true); syncArea(); commit(); side(); return; } if (S.tool !== 'build') return; }
  if (h.kind === 'move' && !h.moved && S.tool === 'build') { tap(h.from, h.p); return; }
  if (h.kind === 'tap' && !h.moved && e.type !== 'pointercancel') tap(h.from, h.p);
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
/** A second finger landed: that was a camera move, not a stroke. */
function cancelHold(): void { if (hold && hold.kind === 'stroke' && drawn && now) { AREA.h.set(now.h); AREA.g.set(now.g); AREA.w.set(now.w); showAll(); const j = JSON.parse(now.json); doc().objs = j.objs; doc().fence = j.fence; syncArea(); } const h = hold; hold = null; jointOff(); if (h?.grp) shift(true); if (h && (h.kind === 'turn' || (h.kind === 'move' && h.moved))) { commit(); syncMarks(); side(); } }
addEventListener('wheel', e => { if (active() && e.target === cv) C.dist = clamp(C.dist * Math.exp(e.deltaY * .0012), 5, zoom()); }, { passive: true });
addEventListener('keydown', e => {
  if (!active() || typing()) return; const mod = e.ctrlKey || e.metaKey;
  if (mod && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; } if (mod && e.code === 'KeyY') { e.preventDefault(); redo(); return; } if (mod && e.code === 'KeyS') { e.preventDefault(); void save(); return; }
  if (mod && e.code === 'KeyD') { e.preventDefault(); duplicate(); return; } if (mod) return;
  if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); remove(); return; } if (e.code === 'Escape') { if (S.tool === 'build') setTool('pick'); else select(null); return; }
  if (e.code === 'KeyR') { spin(e.shiftKey ? -1 : 1); return; } if (e.code === 'BracketLeft' || e.code === 'BracketRight') { grow(e.code === 'BracketRight' ? 1 : -1); return; }
  const t = TOOLS.find(q => q.key === e.key); if (t) setTool(t.k);
});

/* ---------- drawing with a brush ---------- */
let drawn: THREE.Vector3 | null = null;
function stroke(dt: number): void { const p = hold!.p!; strokeAt(p, dt, false); }
function strokeAt(p: THREE.Vector3, dt: number, tapOnly: boolean): void {
  const far = !drawn || Math.hypot(p.x - drawn.x, p.z - drawn.z) > .35;
  if (S.tool === 'land') { if (S.land !== 'ramp') sculpt(S.land, p.x, p.z, S.brush, S.target, tapOnly ? .12 : dt); }
  else if (S.tool === 'paint') { if (far) along(p, q => paintCells(S.paint, q.x, q.z, S.paintSize)); }
  else if (S.tool === 'water') { if (S.wet === 'dry') dry(p.x, p.z, S.brush.size); else if (far) along(p, q => dig(S.wet === 'river', q.x, q.z, { ...S.brush, hard: false }, S.depth)); }
  else if (S.tool === 'fence') {
    if (!far) return; let last = drawn ? Math.floor(drawn.x) + ',' + Math.floor(drawn.z) : ''; const cell = (x: number, z: number) => { const k = x + ',' + z, f = doc().fence; if (S.unfence) delete f[k]; else if (f[k] !== undefined || Object.keys(f).length < max().fence) f[k] = S.fenceC * 2; };
    along(p, q => { const x = Math.floor(q.x), z = Math.floor(q.z), [lx, lz] = last ? last.split(',').map(Number) : [x, z]; if (lx !== x && lz !== z) cell(x, lz); cell(x, z); last = x + ',' + z; }); syncArea(); // pieces join side to side, so a diagonal step fills its corner
  }
  else if (S.tool === 'place') { const gap = Math.max(1, 1.5 * S.scale); if (drawn && Math.hypot(p.x - drawn.x, p.z - drawn.z) < gap) return; const a = Math.random() * 6.28, r = drawn ? Math.random() * gap * .7 : 0; if (!addObj(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)) return; syncArea(); }
  if (far || !drawn) drawn = p.clone();
}
/** Every step between the last point and this one, so a quick drag leaves no gaps. */
function along(p: THREE.Vector3, f: (q: { x: number; z: number }) => void): void { const a = drawn || p, n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.z - a.z) / .6)); for (let i = 1; i <= n; i++) f({ x: a.x + (p.x - a.x) * i / n, z: a.z + (p.z - a.z) * i / n }); }

/* ---------- placing and picking ---------- */
/** Where a piece would click onto its neighbours, unless that's switched off. */
const joinFor = (o: { i?: string; k: string; x: number; z: number; r?: number; s?: number }): Join | null => S.join && JOINTS[o.k] ? findJoin(o, doc().objs, restY) : null;
const clip = (o: AreaObj, q: Join) => { const e = reach(doc().n); if (Math.abs(q.x) > e || Math.abs(q.z) > e) return false; o.x = q.x; o.z = q.z; o.r = q.r; if (q.up) o.y = q.up; else delete o.y; return true; };
/** How a thing stands before it's dragged off. A height it only has from being clicked on isn't kept. */
const stood = (o: AreaObj) => { const q = joinFor(o); return { r: o.r || 0, y: q && Math.hypot(q.x - o.x, q.z - o.z) < .06 && Math.abs(q.up - (o.y || 0)) < .06 ? 0 : o.y || 0 }; };
const snapTo = (v: number) => S.snap ? Math.floor(v) + .5 : Math.round(v * 100) / 100;
function addObj(x: number, z: number): AreaObj | null {
  if (doc().objs.length >= max().objs) { toast('That\'s the most an area can hold (' + max().objs + ')'); return null; }
  if (S.item === 'bush' && doc().objs.filter(q => q.k === 'bush').length >= 400) { toast('That\'s the most bushes an area can hold'); return null; }
  const nature = ['nature', 'rocks'].includes(catalogue()[S.item].cat) && S.vary, o: AreaObj = { i: newId(), k: S.item, x: snapTo(x), z: snapTo(z) };
  const r = nature ? Math.random() * 6.28 : S.rot, s = nature ? S.scale * (.82 + Math.random() * .4) : S.scale; if (r) o.r = Math.round(r * 100) / 100; if (s !== 1) o.s = clamp(Math.round(s * 100) / 100, .3, 4); if (S.color) o.c = S.color; if (catalogue()[S.item].text) o.t = 'Hello!';
  if (!S.spray) { const q = joinFor(o); if (q) clip(o, q); }
  doc().objs.push(o); if (!S.spray) openUp(KEEP, o); return o;
}
/** What the shop panels need from here (shops.ts). */
const KEEP = { doc: () => doc(), max: () => max(), now: (f: () => void) => now1(f), select: (s: { k: 'obj' | 'npc'; i: string }) => select(s) };
function tap(g: { x: number; y: number }, p: THREE.Vector3 | null): void {
  if (S.route) { const o = selected() as (Item & Route) | null; if (o && o.i === S.route) { if (p) addStop(o, p); return; } S.route = ''; }
  if (S.tool === 'water') { if (p) { if (flood(p.x, p.z, S.fill)) { settle(); commit(); } else toast(S.fill < .1 ? 'Raise the water level first' : 'The water would run off the edge. Tap inside a hollow or a valley.'); } return; }
  if (S.tool === 'place') { if (p && addObj(p.x, p.z)) changed(); return; }
  if (S.tool === 'build') { if (p && S.pick) { S.pick.x = p.x; S.pick.z = p.z; syncMarks(); side(); } else if (p && trial) { const q = grab(TRY); rigid(q, p.x - trial.x, p.z - trial.z, 0); shift(true); syncMarks(); } return; }
  const folk = S.tool === 'npc' || S.tool === 'foe', hit = pickAt(g); if (hit && !(folk && p && hit.k !== S.tool)) { select(hit); return; } if (S.tool === 'pick' || !p) { select(null); return; }
  const top = folk ? surface(g) : null; if (top) p = top.at; const d = doc(), x = snapTo(p.x), z = snapTo(p.z), face = Math.round((C.yaw % 6.283) * 100) / 100, i = newId();
  if (S.tool === 'start') { Object.assign(d.start, { x: clamp(x, -lim() + 1, lim() - 1), z: clamp(z, -lim() + 1, lim() - 1) }); select({ k: 'start', i: 'start' }); }
  else if (S.tool === 'foe') { if (d.foes.reduce((n, f) => n + f.n, 0) >= max().foes) { toast('That\'s the most enemies an area can hold (' + max().foes + ')'); return; } d.foes.push({ ...S.foe, i, x, z, path: undefined, y: top?.y, ...(S.foe.mv === 'path' ? { mv: 'area' as Move } : {}) }); select({ k: 'foe', i }); }
  else if (S.tool === 'npc') { if (d.npcs.length >= max().npcs) { toast('That\'s the most people an area can hold (' + max().npcs + ')'); return; } d.npcs.push(tidyNpc({ i, x, z, y: top?.y, r: face, name: 'Islander', app: randomApp(), say: ['Hello there!'] })); select({ k: 'npc', i }); }
  else if (S.tool === 'door') { if (d.doors.length >= max().doors) return; d.doors.push({ i, x, z, r: face, to: 'home', name: 'Way home', look: 'arch', col: '#dfe6ff' }); select({ k: 'door', i }); }
  else if (S.tool === 'chest') { if (d.chests.length >= max().chests) return; d.chests.push({ i, x, z, r: face, coins: 10, item: '' }); select({ k: 'chest', i }); }
  else if (S.tool === 'zone') { if (d.zones.length >= max().zones) return; d.zones.push({ i, x, z, rad: 4, k: 'title', text: 'Somewhere new' }); select({ k: 'zone', i }); }
  else if (S.tool === 'find') { if (d.finds.length >= max().finds) { toast('That\'s the most an area can hold (' + max().finds + ')'); return; } d.finds.push({ i, x, z, ...S.lay }); select({ k: 'find', i }); }
  changed();
}
/** What's under a point on the screen. A piece of a build stands for the whole of it. */
function pickAt(g: { x: number; y: number }): { k: Kind; i: string } | null { const h = pickOne(g); if (h?.k !== 'obj') return h; const q = doc().objs.find(o => o.i === h.i)?.g; return q ? { k: 'grp', i: q } : h; }
/** The nearest thing the ray touches, or something standing right there. */
function pickOne(g: { x: number; y: number }): { k: Kind; i: string } | null {
  aim(g); const hits: { k: Kind; i: string; d: number }[] = [], R = ray.ray, v = new THREE.Vector3(), ground = groundUnder(R.origin, R.direction), gd = ground ? ground.distanceTo(R.origin) + .7 : 1e9;
  const near = (k: Kind, i: string, x: number, y: number, z: number, h: number, r: number) => { v.set(x, y + h / 2, z); const t = v.clone().sub(R.origin).dot(R.direction); if (t < 0 || t > gd + 2) return; const o = R.at(t, new THREE.Vector3()), dy = Math.max(0, Math.abs(o.y - v.y) - h / 2), dd = Math.hypot(o.x - v.x, o.z - v.z, dy); if (dd < r) hits.push({ k, i, d: t + dd }); };
  for (const L of live.values()) {
    if (L.kind === 'npc') { near('npc', L.id, L.x, L.g.position.y, L.z, 1.8, .6); continue; } if (L.kind === 'zone') continue;
    v.set(L.x, L.g.position.y + 1, L.z); if (R.distanceToPoint(v) > Math.max(2.5, L.r + 1)) continue;
    const q = ray.intersectObject(L.g, true).find(h => !(h.object as any).userData.isOl); if (q && q.distance < gd + 2) hits.push({ k: L.kind, i: L.id, d: q.distance });
  }
  for (const f of doc().foes) near('foe', f.i, f.x, landY(f.x, f.z) + (f.y || 0), f.z, 1.8 * f.size, .7 * f.size);
  for (const o of doc().objs) if (o.k === 'bush') near('obj', o.i, o.x, landY(o.x, o.z), o.z, 1, .7 * (o.s || 1));
  for (const z of doc().zones) near('zone', z.i, z.x, landY(z.x, z.z), z.z, 1.4, .8);
  for (const q of doc().finds) near('find', q.i, q.x, landY(q.x, q.z), q.z, 1.4, .8);
  for (const d of doc().doors) if (d.look === 'none') near('door', d.i, d.x, landY(d.x, d.z), d.z, 2, .9);
  { const s = doc().start; near('start', 'start', s.x, landY(s.x, s.z), s.z, 2, .7); }
  hits.sort((a, b) => a.d - b.d); return hits.length ? { k: hits[0].k, i: hits[0].i } : null;
}
function select(s: typeof S.sel): void { if (!s || s.i !== S.route) S.route = ''; S.sel = s; S.settings = false; syncMarks(); side(); }
function moveTo(x: number, z: number): void {
  if (hold?.grp) { rigid(hold.grp, x - hold.grp.ax, z - hold.grp.az, 0); shift(); syncDial(); return; }
  const o: any = S.sel && S.sel.k === 'start' ? doc().start : selected(); if (!o) return; const e = S.sel!.k === 'start' ? lim() - 1 : reach(doc().n); o.x = clamp(snapTo(x), -e, e); o.z = clamp(snapTo(z), -e, e);
  const was = hold?.was; if (was) { if (was.r) o.r = was.r; else delete o.r; if (was.y) o.y = was.y; else delete o.y; const q = joinFor(o); if (q && clip(o, q)) jointAt(q); else jointOff(); } syncArea(); syncMarks();
}
function remove(): void { if (!S.sel || S.sel.k === 'start' || S.tool === 'build') return; if (onGroup()) { const g = S.sel.i; doc().objs = doc().objs.filter(o => o.g !== g); S.sel = null; changed(); side(); return; } const l = listOf(S.sel.k), i = l.findIndex(o => o.i === S.sel!.i); if (i >= 0) l.splice(i, 1); S.sel = null; changed(); side(); }
function duplicate(): void {
  if (S.sel && onGroup()) { const l = members(S.sel.i), g = newId(); if (S.tool === 'build') return; if (placed().length + l.length > max().objs) { toast('There\'s no room for another'); return; } const q = grab(S.sel.i); for (const o of l) { const c = { ...JSON.parse(JSON.stringify(o)), i: newId(), g }; doc().objs.push(c); copyStaff(KEEP, o, c); } const n = grab(g); rigid(n, Math.min(q.far * 2 + 1, 30), 0, 0); S.sel = { k: 'grp', i: g }; changed(); side(); return; }
  const o = selected(); if (!o || !S.sel) return; const e = reach(doc().n), l = listOf(S.sel.k), cap = ({ obj: max().objs, foe: max().spawns, npc: max().npcs, door: max().doors, chest: max().chests, zone: max().zones, find: max().finds } as any)[S.sel.k]; if (l.length >= cap) { toast('There\'s no room for another'); return; }
  const n = { ...JSON.parse(JSON.stringify(o)), i: newId(), x: clamp(o.x + 1.5, -e, e), z: clamp(o.z + 1, -e, e) }; if (n.path) for (const p of n.path) { p.x = clamp(p.x + 1.5, -e, e); p.z = clamp(p.z + 1, -e, e); } (l as any[]).push(n); if (S.sel.k === 'obj') copyStaff(KEEP, o as AreaObj, n); S.sel = { k: S.sel.k, i: n.i }; changed(); side();
}
function spin(by: number): void { if (onGroup()) { const q = grab(S.sel!.i); rigid(q, 0, 0, by * Math.PI / 12); shift(true); if (S.tool !== 'build') commit(); syncMarks(); side(); return; } const step = S.snap ? Math.PI / 4 : Math.PI / 12, o: any = S.sel && S.sel.k === 'start' ? doc().start : selected(); if (S.tool === 'place') { S.rot = (S.rot + by * step) % (Math.PI * 2); ghostKey = ''; side(); } else if (o && 'r' in o || S.sel?.k === 'obj') { o.r = Math.round((((o.r || 0) + by * step) % (Math.PI * 2)) * 100) / 100; changed(); side(); } }
function grow(by: number): void {
  const o: any = selected(); if (S.tool === 'land' || S.tool === 'water') S.brush.size = clamp(S.brush.size + by, 1, 16); else if (S.tool === 'paint') S.paintSize = clamp(S.paintSize + by * .5, .5, 10); else if (S.tool === 'place') { S.scale = clamp(Math.round((S.scale + by * .1) * 10) / 10, .3, 4); ghostKey = ''; }
  else if (o && S.sel!.k === 'obj') { o.s = clamp(Math.round(((o.s || 1) + by * .1) * 10) / 10, .3, 4); changed(); } side();
}

/* ---------- builds: trying one out, and moving one as a whole ---------- */
/** A build as it was when it was picked up: every change is worked out from here, so nothing drifts. x, z is its middle, ax, az the spot it's held by. */
interface Grab { g: string; x: number; z: number; ax: number; az: number; r: number; far: number; was: { o: AreaObj; x: number; z: number; r: number }[]; t: { x: number; z: number; r: number } | null }
/** The build being tried out: where its middle is, and its plan. */
let trial: { x: number; z: number; r: number; plan: Plan } | null = null;
function grab(g: string): Grab {
  const l = members(g); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const o of l) { x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); }
  const t = g === TRY ? trial : null, x = t ? t.x : (x0 + x1) / 2, z = t ? t.z : (z0 + z1) / 2; return { g, x, z, ax: x, az: z, r: t ? t.r : l[0]?.r || 0, far: Math.max(x1 - x0, z1 - z0) / 2 + 1, was: l.map(o => ({ o, x: o.x, z: o.z, r: o.r || 0 })), t: t && { x: t.x, z: t.z, r: t.r } };
}
/** Moves and turns all of it as one stiff piece, and keeps it inside the area. */
function rigid(q: Grab, dx: number, dz: number, turn: number): void {
  const e = reach(doc().n), c = Math.cos(turn), s = Math.sin(turn), to = q.was.map(w => { const u = w.x - q.x, v = w.z - q.z; return { x: q.x + u * c + v * s, z: q.z - u * s + v * c }; });
  const keep = (l: number[], d: number) => { const lo = -e - Math.min(...l), hi = e - Math.max(...l); return lo > hi ? (lo + hi) / 2 : clamp(d, lo, hi); }; if (to.length) { dx = keep(to.map(v => v.x), dx); dz = keep(to.map(v => v.z), dz); }
  const two = (v: number) => Math.round(v * 100) / 100; q.was.forEach((w, i) => { w.o.x = two(clamp(to[i].x + dx, -e, e)); w.o.z = two(clamp(to[i].z + dz, -e, e)); const a = two((((w.r + turn) % 6.28319) + 6.28319) % 6.28319); if (a) w.o.r = a; else delete w.o.r; });
  if (q.t && trial) { trial.x = q.t.x + dx; trial.z = q.t.z + dz; trial.r = q.t.r + turn; }
}
let shiftAt = 0;
/** Shows a build in its new place. A big one takes a moment to redraw, so while it's being dragged that waits its turn. */
function shift(now = false): void { const t = performance.now(); if (!now && t < shiftAt) return; syncArea(); const d = performance.now() - t; shiftAt = performance.now() + Math.min(600, d * 3); if (now) syncMarks(); }
const inTry = (p: { x: number; z: number }): boolean => { if (!trial) return false; const c = Math.cos(trial.r), s = Math.sin(trial.r), dx = p.x - trial.x, dz = p.z - trial.z; return Math.abs(dx * c - dz * s) < trial.plan.hw && Math.abs(dx * s + dz * c) < trial.plan.hd; };
let saved: { id: string; name: string; objs: AreaObj[] }[] | null = null, seeds: number[] = [];
async function loadSaved(): Promise<void> { try { const l: any[] = await api('builds'); saved = l.map(b => ({ id: b.id, name: String(b.name), objs: (b.objs as any[]).map(o => tidyObj(o)).filter(o => o && catalogue()[o.k]) as AreaObj[] })); } catch { saved = null; toast('Your builds could not load'); } if (S.tool === 'build') side(); }
/** Takes away the one being tried out. */
function dropTry(): void { if (!trial) return; trial = null; doc().objs = placed(); if (S.sel?.i === TRY) S.sel = null; syncArea(); }
/** Puts the chosen build on the map to look at, where the last one was or in the middle of the view. */
function tryOut(): void {
  const B = S.bd, mine = B.theme === 'mine' ? saved?.find(b => b.id === B.mine) : null, at = trial ? { x: trial.x, z: trial.z, r: trial.r } : { x: C.x, z: C.z, r: 0 }; dropTry(); if (B.theme === 'mine' && !mine) { syncMarks(); return; }
  let plan: Plan; if (B.theme === 'mine') { let hw = 1, hd = 1; for (const o of mine!.objs) { const b = boxOf(o), m = Math.max(b.hw, b.hd); hw = Math.max(hw, Math.abs(o.x) + m); hd = Math.max(hd, Math.abs(o.z) + m); } plan = { objs: mine!.objs, paths: [], path: 3, hw, hd }; } else { if (!LAYOUTS[B.theme].some(l => l[0] === B.layout)) B.layout = LAYOUTS[B.theme][0][0]; plan = makePlan(B.theme, B.layout, B.size, B.seed); }
  trial = { ...at, plan }; doc().objs.push(...plan.objs.map(o => { const p = onMap(o.x, o.z, at), r = (o.r || 0) + at.r, n: AreaObj = { ...o, i: newId(), g: TRY, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 }; if (r) n.r = Math.round(r * 100) / 100; return n; }));
  S.sel = { k: 'grp', i: TRY }; rigid(grab(TRY), 0, 0, 0); C.dist = Math.max(C.dist, Math.min(zoom(), Math.max(plan.hw, plan.hd) * 2.3)); syncArea(); syncMarks();
}
/** Makes the one being tried out part of the area: levels its ground, clears what's in the way, lays its paths. */
function placeTry(): void {
  if (!trial) return; const B = S.bd, t = trial, l = members(TRY); if (placed().length + l.length > max().objs) { toast(`That's more than this area can hold (${max().objs} objects). Try a smaller one, or make the area bigger.`); return; }
  const cat = catalogue(), boxes = l.map(boxOf), ways = t.plan.paths.map(p => { const L = Math.hypot(p.x1 - p.x0, p.z1 - p.z0), m = onMap((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, t); return { x: m.x, z: m.z, r: (L ? Math.atan2(p.x1 - p.x0, p.z1 - p.z0) : 0) + t.r, hw: p.w, hd: L / 2 + (L ? 0 : p.w) }; });
  if (B.clear) doc().objs = doc().objs.filter(o => o.g || o.to || !(['nature', 'rocks'].includes(cat[o.k]?.cat) || cat[o.k]?.how === 'tree') || ![...boxes, ...ways].some(b => overlaps(b, boxOf(o), .2)));
  if (B.level) levelUnder(t, t.plan.hw, t.plan.hd, levelFor(t, t.plan.hw, t.plan.hd)); if (B.paths && t.plan.paths.length) paintPaths(t.plan.paths, t.plan.path, t);
  const g = newId(); for (const o of l) o.g = g; trial = null; syncArea(); if (B.level) showAll(); else settle(); S.sel = { k: 'grp', i: g }; seeds = []; B.seed = Math.floor(Math.random() * 1e6); setTool('pick'); commit(); toast('Placed. Undo takes it back.');
}
/** What's inside the ring that picks things to save. Buildings count by their middle. */
const inRing = (): AreaObj[] => S.pick ? placed().filter(o => Math.hypot(o.x - S.pick!.x, o.z - S.pick!.z) < S.pick!.rad) : [];
async function keepBuild(l: AreaObj[], name: string): Promise<boolean> {
  if (!l.length) { toast('There\'s nothing to save there'); return false; } let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const o of l) { x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); } const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, two = (v: number) => Math.round(v * 100) / 100;
  const objs = l.map(({ i: _i, g: _g, to: _to, l: _l, ...o }) => ({ ...o, x: two(o.x - mx), z: two(o.z - mz) })), id = newId() + newId().slice(0, 4); // where doors lead and what locks them belong to this area, not to the build
  try { await api('buildsave', { id, name: name.trim() || 'My build', objs }); } catch (e: any) { toast(e.message === 'too_many' ? 'You have as many saved builds as it can keep. Delete one first.' : e.message === 'too_big' ? 'That\'s too much for one build. Save a smaller part.' : 'It could not be saved: ' + e.message); return false; }
  S.bd.mine = id; saved = null; toast('Saved to My builds'); return true;
}
function buildPanel(b: HTMLElement): void {
  const B = S.bd, chips = el('div', 'mkchips'); if (S.pick) { pickPanel(b); return; }
  for (const [k, n] of [...THEMES.map(t => [t.k, t.n] as [Theme | 'mine', string]), ['mine', 'My builds'] as [Theme | 'mine', string]]) chips.append(button(n, () => { B.theme = k; seeds = []; if (k === 'mine') { if (!saved) void loadSaved(); else if (!saved.some(q => q.id === B.mine)) B.mine = saved[0]?.id || ''; } tryOut(); side(); }, k === B.theme ? 'on' : '')); b.append(chips); { const on = chips.querySelector<HTMLElement>('.on'); requestAnimationFrame(() => { if (on) chips.scrollLeft = on.offsetLeft - 40; }); }
  if (B.theme === 'mine') {
    if (!saved) { b.append(el('p', '', 'Loading your builds…')); return; } if (!saved.some(q => q.id === B.mine)) B.mine = saved[0]?.id || ''; if (!trial && B.mine) { tryOut(); }
    b.append(saved.length ? choose('Which one', saved.map(q => [q.id, `${q.name} (${q.objs.length})`]), B.mine, v => { B.mine = v; tryOut(); side(); }) : el('p', '', 'Nothing saved yet. Build something, then save it here to place it again in any area.'), button('Save something I\'ve built', () => { dropTry(); S.sel = null; S.pick = { x: C.x, z: C.z, rad: 8, name: '' }; syncMarks(); side(); }));
  } else {
    if (!trial) tryOut(); const t = B.theme; b.append(pickB<string>(LAYOUTS[t], B.layout, k => { B.layout = k as Layout; seeds = []; tryOut(); }), pickB<string>([['0', 'Small'], ['1', 'Medium'], ['2', 'Large']], String(B.size), k => { B.size = +k as 0 | 1 | 2; tryOut(); }));
    b.append(buttons([{ t: 'Shuffle', cls: 'sky', fn: () => { seeds.push(B.seed); B.seed = Math.floor(Math.random() * 1e6); tryOut(); side(); } }, ...(seeds.length ? [{ t: 'Last one', fn: () => { B.seed = seeds.pop()!; tryOut(); side(); } }] : [])]));
  }
  if (!trial) return; b.append(button('Place it here', placeTry, 'go'), el('p', '', 'Tap the ground to move it, or drag it. Drag the ring to turn it: the arrow is the way in.'), toggle('Level the ground under it', B.level, v => { B.level = v; }));
  if (B.theme !== 'mine') b.append(toggle('Lay its paths', B.paths, v => { B.paths = v; })); b.append(toggle('Clear trees and rocks in the way', B.clear, v => { B.clear = v; }), el('p', '', `${trial.plan.objs.length} objects. The area has ${placed().length} of ${max().objs}.`));
  if (B.theme === 'mine') b.append(button('Delete this build', async () => { const q = saved?.find(x => x.id === B.mine); if (q && await ask('Delete ' + q.name + '?', 'It goes from My builds. Any you\'ve already placed stay.', [{ t: 'Keep it' }, { t: 'Delete', cls: 'hot' }]) === 1) { try { await api('builddel', { id: q.id }); saved = saved!.filter(x => x !== q); B.mine = saved[0]?.id || ''; tryOut(); side(); } catch (e: any) { toast('It could not be deleted: ' + e.message); } } }, 'hot'));
}
function pickPanel(b: HTMLElement): void {
  const P = S.pick!, n = el('p', '', ''), count = () => { n.textContent = `${inRing().length} objects inside the ring.`; }; count();
  b.append(el('p', '', 'Tap the ground to put the ring around what you want to save.'), slider('Ring size', 2, 45, .5, P.rad, v => { P.rad = v; count(); syncMarks(); }, undefined, m1), n, text('Its name', P.name, 24, v => { P.name = v; }, 'My build'));
  b.append(button('Save it', async () => { if (await keepBuild(inRing(), P.name)) { S.pick = null; S.bd.theme = 'mine'; await loadSaved(); syncMarks(); side(); } }, 'go'), button('Group it here', () => { const l = inRing(); if (l.length < 2) { toast('Put the ring around at least two things'); return; } const g = newId(); for (const o of l) o.g = g; S.pick = null; setTool('pick'); S.sel = { k: 'grp', i: g }; changed(); side(); }), button('Back', () => { S.pick = null; syncMarks(); side(); }));
}
function groupPanel(b: HTMLElement): void {
  const g = S.sel!.i, l = members(g); b.append(el('p', '', `${l.length} objects that move as one. Paths stay on the ground.`)); let q: Grab | null = null, r0 = 0;
  b.append(slider('Turned', 0, 6.28, .05, l[0]?.r || 0, v => { if (!q) { q = grab(g); r0 = q.r; } rigid(q, 0, 0, v - r0); shift(); syncDial(); }, () => { q = null; shift(true); commit(); }, deg));
  b.append(button('Ungroup', () => { for (const o of members(g)) delete o.g; S.sel = null; changed(); side(); toast('Now each piece is on its own'); }), button('Level the ground under it', () => { const q = grab(g), at = { x: q.x, z: q.z, r: 0 }; let hw = 1, hd = 1; for (const o of members(g)) { const k = boxOf(o), m = Math.max(k.hw, k.hd); hw = Math.max(hw, Math.abs(o.x - q.x) + m); hd = Math.max(hd, Math.abs(o.z - q.z) + m); } levelUnder(at, hw, hd, levelFor(at, hw, hd)); showAll(); commit(); }));
  let name = ''; b.append(text('Save it to use again', '', 24, v => { name = v; }, 'Its name'), button('Save to My builds', () => void keepBuild(members(g), name)));
}

/* ---------- markers: the brush ring, the thing about to be placed, enemies, the start ---------- */
const ringG = new THREE.BufferGeometry(); ringG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(65 * 3), 3));
const ring = new THREE.Line(ringG, new THREE.LineBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true })); ring.frustumCulled = false; ring.renderOrder = 20; ring.visible = false;
function hover(p: THREE.Vector3 | null): void {
  if (!p || S.tool === 'pick' || S.tool === 'build') { ring.visible = false; ghostOff(); return; }
  const r = S.tool === 'land' || S.tool === 'water' ? (S.tool === 'water' && S.wet === 'fill' ? .4 : S.brush.size) : S.tool === 'paint' ? Math.max(.72, S.paintSize) : S.tool === 'fence' ? .5 : .6 * S.scale, a = ringG.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= 64; i++) { const q = i / 64 * Math.PI * 2, x = p.x + Math.cos(q) * r, z = p.z + Math.sin(q) * r; a.setXYZ(i, x, Math.max(landY(x, z), waterAt(x, z)) + .08, z); } a.needsUpdate = true; ring.visible = true; (ring.material as THREE.LineBasicMaterial).color.set(S.tool === 'water' ? '#7fe0ff' : '#ffffff');
  if (S.tool === 'place') ghostAt(p); else ghostOff();
}
let ghost: THREE.Object3D | null = null, ghostKey = '';
function ghostOff(): void { if (ghost) scene.remove(ghost); ghost = null; ghostKey = ''; nose.visible = false; if (!hold || hold.kind !== 'move') jointOff(); }
function ghostAt(p: THREE.Vector3): void {
  const k = S.item + S.color + S.scale; if (k !== ghostKey) { ghostOff(); ghostKey = k; ghost = propMesh({ i: 'ghost', k: S.item, x: 0, z: 0, c: S.color || undefined, t: 'Hello!' }); if (ghost) { ghost.scale.setScalar(S.scale); scene.add(ghost); } }
  if (ghost) { const x = snapTo(p.x), z = snapTo(p.z), q = S.spray ? null : joinFor({ k: S.item, x, z, r: S.rot, s: S.scale });
    if (q) { ghost.position.set(q.x, restY(S.item, q.x, q.z, q.up), q.z); ghost.rotation.y = q.r; jointAt(q); } else { ghost.position.set(x, restY(S.item, x, z), z); ghost.rotation.y = S.rot; jointOff(); }
    nose.position.copy(ghost.position); nose.position.y += .12; nose.rotation.y = ghost.rotation.y + (FRONT[S.item] || 0); nose.visible = true; }
}
/* where two pieces meet */
const joint = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), new THREE.MeshBasicMaterial({ color: '#5fe39a', transparent: true, depthTest: false })); joint.renderOrder = 21; joint.visible = false;
const jointAt = (q: Join) => { joint.position.set(q.at.x, landY(q.at.x, q.at.z) + .5, q.at.z); joint.visible = true; };
const jointOff = () => { joint.visible = false; };
/* the thing about to be placed gets an arrow out of its front */
const flat = (g: THREE.BufferGeometry, c: string, o = 1) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 7; return m; };
const arrowG = (from: number, to: number, w: number) => { const s = new THREE.Shape(); s.moveTo(-w * .32, from); s.lineTo(w * .32, from); s.lineTo(w * .32, to - w); s.lineTo(w, to - w); s.lineTo(0, to); s.lineTo(-w, to - w); s.lineTo(-w * .32, to - w); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); }; // lies flat, pointing out of the front
const nose = flat(arrowG(.4, 2.6, .42), '#ffc93c', .95); nose.visible = false;

/* ---------- the dial: a ring round what's picked, turned by dragging it, with an arrow out of its front ---------- */
const dial = new THREE.Group(); dial.visible = false; let dialKey = '', dialR = 2;
const turnable = (): { x: number; z: number; r: number; k: string; y: number } | null => {
  if (!S.sel || S.route || S.sel.k === 'foe' || S.sel.k === 'zone' || S.sel.k === 'find') return null; if (S.sel.k === 'start') { const s = doc().start; return { x: s.x, z: s.z, r: s.r, k: 'start', y: landY(s.x, s.z) }; }
  if (onGroup()) { if (!members(S.sel.i).length) return null; const q = grab(S.sel.i); return { x: q.x, z: q.z, r: q.r, k: 'grp', y: landY(q.x, q.z) }; }
  const o: any = selected(); if (!o) return null; const k = S.sel.k === 'obj' ? o.k : S.sel.k; return { x: o.x, z: o.z, r: o.r || 0, k, y: S.sel.k === 'obj' ? restY(k, o.x, o.z, o.y || 0) : landY(o.x, o.z) + (S.sel.k === 'npc' ? o.y || 0 : 0) };
};
function syncDial(): void {
  const o = turnable(); if (!o || !root) { dial.visible = false; dialKey = ''; return; }
  const ob: any = selected(), key = S.sel!.i + '|' + (ob?.s || 1) + (onGroup() ? members(S.sel!.i)[0].i : '');
  if (key !== dialKey) {
    dialKey = key; const L = live.get(S.sel!.i); let r = onGroup() ? Math.min(10, grab(S.sel!.i).far * .8) : 1.5;
    if (L && L.g && S.sel!.k !== 'npc') { L.g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(L.g); if (!b.isEmpty()) r = Math.max(b.max.x - o.x, o.x - b.min.x, b.max.z - o.z, o.z - b.min.z) + .5; }
    dialR = clamp(r, 1.5, 14); dial.traverse((m: any) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); dial.clear();
    const w = .07 + dialR * .02, band = flat(new THREE.RingGeometry(dialR - w, dialR + w, 72).rotateX(-Math.PI / 2), '#ffffff', .9); band.name = 'band';
    const at = new THREE.Group(); at.name = 'at'; at.add(flat(arrowG(dialR * .35, dialR + 1.1 + dialR * .14, .34 + dialR * .07), '#ffc93c')); const knob = flat(new THREE.CircleGeometry(.26 + dialR * .05, 24).rotateX(-Math.PI / 2), '#ff6b5b'); knob.position.z = dialR; knob.renderOrder = 8; at.add(knob);
    dial.add(band, at); for (let i = 0; i < 24; i++) { const big = i % 6 === 0, t = flat(new THREE.PlaneGeometry(big ? .14 : .07, big ? .6 : .32).rotateX(-Math.PI / 2), big ? '#ff6b5b' : '#ffffff', .9), a = i * Math.PI / 12; t.position.set(Math.sin(a) * dialR, 0, Math.cos(a) * dialR); t.rotation.y = a; dial.add(t); }
  }
  dial.position.set(o.x, Math.max(o.y, landY(o.x, o.z), waterAt(o.x, o.z)) + .15, o.z); dial.getObjectByName('at')!.rotation.y = o.r + (FRONT[o.k] || 0); dial.visible = true;
  ((dial.getObjectByName('band') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(hold?.kind === 'turn' ? '#ffc93c' : '#ffffff');
}
const DP = new THREE.Plane(), DV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** Which way a point on the screen is from the middle of the dial. */
function dialAngle(g: { x: number; y: number }): number | null { aim(g); DP.setFromNormalAndCoplanarPoint(UP, dial.position); const q = ray.ray.intersectPlane(DP, DV); return q ? Math.atan2(q.x - dial.position.x, q.z - dial.position.z) : null; }
/** The same, but only for a point on the ring itself, give or take some pixels. */
function dialAt(g: { x: number; y: number }, px: number): number | null {
  if (!dial.visible) return null; const a = dialAngle(g); if (a === null) return null;
  DV.set(dial.position.x + Math.sin(a) * dialR, dial.position.y, dial.position.z + Math.cos(a) * dialR).project(cam); return DV.z < 1 && Math.hypot((DV.x * .5 + .5) * gW() - g.x, (-DV.y * .5 + .5) * gH() - g.y) < px ? a : null;
}
/** Whether it's the round handle that's being touched. The rest of the ring gives way to the thing standing in front of it. */
function onKnob(g: { x: number; y: number }, px: number): boolean { const o = turnable()!, a = o.r + (FRONT[o.k] || 0); DV.set(o.x + Math.sin(a) * dialR, dial.position.y, o.z + Math.cos(a) * dialR).project(cam); return Math.hypot((DV.x * .5 + .5) * gW() - g.x, (-DV.y * .5 + .5) * gH() - g.y) < px * 1.3; }
function turnTo(r: number, fine: boolean): void {
  if (hold?.grp) { rigid(hold.grp, 0, 0, (fine ? r : neat(r)) - hold.grp.r); shift(); syncDial(); return; }
  const o: any = S.sel!.k === 'start' ? doc().start : selected(); if (!o) return; const v = fine ? Math.round((((r % 6.2832) + 6.2832) % 6.2832) * 100) / 100 : neat(r); if (v === (o.r || 0)) return; o.r = v; syncArea(); syncMarks();
}
interface Mark { g: THREE.Group; tag: HTMLElement; sig: string; top: number; up: number }
const marks = new Map<string, Mark>();
function clearMarks(): void { scene.remove(dots); dial.visible = nose.visible = joint.visible = false; dialKey = ''; for (const m of marks.values()) { scene.remove(m.g); m.tag.remove(); } marks.clear(); }
const every = (s: number) => s === 0 ? 'never back' : s < 60 ? 'back in ' + s + 's' : 'back in ' + Math.round(s / 6) / 10 + ' min';
const circle = (r: number, c: string) => { const m = new THREE.Mesh(new THREE.RingGeometry(Math.max(.05, r - .12), r, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, depthWrite: false, depthTest: false })); m.rotation.x = -Math.PI / 2; m.position.y = .1; m.renderOrder = 4; return m; };
/** Enemies, the start and zones have no body of their own while you build, so they get stand-ins with labels. */
function syncMarks(): void {
  if (!root) return; syncDial(); const want = new Set<string>();
  const mark = (id: string, x: number, z: number, label: string, look: string, top: number, make: (g: THREE.Group) => void, r = 0, up = 0) => {
    want.add(id); let m = marks.get(id); const on = !!S.sel && S.sel.i === id, sig = look + on; if (m && m.sig !== sig) { scene.remove(m.g); m.tag.remove(); marks.delete(id); m = undefined; }
    if (!m) { m = { g: new THREE.Group(), tag: el('div', 'mktag'), sig, top, up }; make(m.g); if (on && !dial.visible) m.g.add(circle(1.1, '#ff6b5b')); scene.add(m.g); root!.append(m.tag); marks.set(id, m); }
    m.up = up; m.g.position.set(x, landY(x, z) + up, z); m.g.rotation.y = r; m.tag.textContent = label; m.tag.classList.toggle('sel', on);
  };
  for (const f of doc().foes) mark(f.i, f.x, f.z, (f.name || ENEMIES.find(e => e.k === f.k)!.n) + (f.n > 1 ? ' ×' + f.n : '') + ' · ' + every(f.rs), JSON.stringify([f.k, f.lv, f.fit, f.race, f.col, f.size, f.n, f.rad, f.walk, f.see, f.mv]), 1.9 * f.size, g => {
    const ring = circle((f.n > 1 ? f.rad : 0) + (f.mv === 'path' ? .8 : f.mv === 'auto' ? 3.5 : f.walk), '#ff5d6c'), sees = () => { if (S.sel && S.sel.i === f.i) g.add(circle(f.see, '#ffc93c')); };
    if (isBeast(f.k)) { const c = beastBody(f.k, partOf(f.k, 0)); c.g.scale.setScalar(f.size); g.add(c.g, ring); sees(); return; }
    const wk = f.k === 'random' ? 'sword' : f.k, fit = foeFit(wk, f.fit), c = buildChar({ ...foeCols(wearOutfit(randomApp(Math.random, f.race), fit, WEAPON_ACCENT[wk]), f.col, fit), kat: SPECIAL_BLADES.includes(wk) ? wk : '', sword: wk !== 'bow', dual: wk === 'dual', brows: 'mad' }, ''); if (wk === 'bow') setHeld(c, 'bow'); if (f.lv) tintWeapons(c, f.lv); c.g.scale.setScalar(f.size); g.add(c.g, ring); sees();
  }, 0, f.y);
  { const s = doc().start; mark('start', s.x, s.z, 'Players start here', 'start', 2.4, g => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.2, 8), new THREE.MeshBasicMaterial({ color: '#3a2342' })), f = new THREE.Mesh(new THREE.ConeGeometry(.3, .8, 4), new THREE.MeshBasicMaterial({ color: '#ff6b5b' })), a = new THREE.Mesh(new THREE.ConeGeometry(.3, .7, 3), new THREE.MeshBasicMaterial({ color: '#ffc93c' })); p.position.y = 1.1; f.position.set(.4, 1.9, 0); f.rotation.z = -Math.PI / 2; a.position.set(0, .15, .9); a.rotation.x = Math.PI / 2; g.add(p, f, a, circle(.7, '#ff6b5b')); }, s.r); }
  if (port) { const o = dockObj(port); mark('port', o.x, o.z, 'The pirate ship ties up here', 'port' + port.own, 2, g => { if (!port!.own) g.add(new THREE.Mesh(new THREE.BoxGeometry(16, .12, 3), new THREE.MeshBasicMaterial({ color: '#ffc93c', transparent: true, opacity: .45 }))); }, port.r, Math.max(0, .4 - landY(o.x, o.z))); }
  for (const z of doc().zones) { const look = { heal: ['#5fe39a', 'Healing spot'], peace: ['#ffffff', 'No weapons'], title: ['#7cc0ff', 'Title: ' + (z.text || '...')] }[z.k]; mark(z.i, z.x, z.z, look[1], z.k + z.rad, 1.3, g => { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.35), new THREE.MeshBasicMaterial({ color: look[0] })); o.position.y = .9; g.add(o, circle(z.rad, look[0])); }); }
  for (const q of doc().finds) mark(q.i, q.x, q.z, findKind(q.k) + ' ×' + q.n, 'find' + q.rad, 1.3, g => { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.3), new THREE.MeshBasicMaterial({ color: '#ff9fb2' })); o.position.y = .8; g.add(o, circle(Math.max(.6, q.rad), '#ff9fb2')); });
  for (const d of doc().doors) mark(d.i, d.x, d.z, (d.name || 'Door') + (d.to ? '' : ' (goes nowhere yet)'), d.look, d.look === 'none' ? 1.4 : 3.6, g => { if (d.look === 'none') { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.35), new THREE.MeshBasicMaterial({ color: '#8f6bff' })); o.position.y = .9; g.add(o); } });
  const o = selected(); if (o && (S.sel!.k === 'obj' || S.sel!.k === 'npc' || S.sel!.k === 'chest')) mark(o.i, o.x, o.z, (S.sel!.k === 'obj' ? catalogue()[(o as AreaObj).k]?.n || 'Object' : S.sel!.k === 'npc' ? (o as AreaNpc).name : 'Chest') + (hold?.kind === 'turn' ? ' · ' + deg((o as any).r || 0) : ''), 's', 2.2, () => {});
  if (onGroup() && members(S.sel!.i).length) { const q = grab(S.sel!.i); mark(S.sel!.i, q.x, q.z, S.sel!.i === TRY ? 'Trying it out' : 'Build', 'g', 4, () => {}); }
  if (S.pick) mark('pickring', S.pick.x, S.pick.z, 'Saving what\'s in here', 'pick' + S.pick.rad, 2, g => g.add(circle(S.pick!.rad, '#5fe39a')));
  trail(o && (S.sel!.k === 'foe' || (S.sel!.k === 'npc' && (o as AreaNpc).act === 'walk')) && (o as Route).mv === 'path' ? o as Item & Route : null, mark);
  for (const [id, m] of marks) if (!want.has(id)) { scene.remove(m.g); m.tag.remove(); marks.delete(id); }
}
/* a path, drawn on the ground as dots with a numbered marker at each stop */
const dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffc93c', size: .34, transparent: true, depthTest: false })); dots.frustumCulled = false; dots.renderOrder = 6;
function trail(o: (Item & Route) | null, mark: (id: string, x: number, z: number, label: string, look: string, top: number, make: (g: THREE.Group) => void) => void): void {
  scene.remove(dots); if (!o || !o.path?.length) return; const pts = legs({ ...o, back: false }), at: number[] = [];
  pts.forEach((p, i) => { const q = pts[i + 1] || (o.back ? null : pts[0]); if (!q) return; const n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.z - p.z) / .6)); for (let k = 0; k < n; k++) { const x = p.x + (q.x - p.x) * k / n, z = p.z + (q.z - p.z) * k / n; at.push(x, landY(x, z) + .15, z); } });
  dots.geometry.dispose(); dots.geometry = new THREE.BufferGeometry(); dots.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); scene.add(dots);
  o.path.forEach((p, i) => mark('stop' + i, p.x, p.z, String(i + 1) + (p.w ? ' · waits ' + p.w + 's' : ''), 'stop', .7, g => g.add(circle(.45, '#ffc93c'))));
}
function addStop(o: Item & Route, p: { x: number; z: number }): void { o.path ||= []; if (o.path.length >= MAX_STOPS) { toast('That\'s the most stops a path can have (' + MAX_STOPS + ')'); return; } const e = reach(doc().n); o.path.push({ x: clamp(snapTo(p.x), -e, e), z: clamp(snapTo(p.z), -e, e), w: 0 }); changed(); side(); }
const MV = new THREE.Vector3();
function marksTick(): void { for (const m of marks.values()) { const y = landY(m.g.position.x, m.g.position.z) + m.up; m.g.position.y = y; MV.set(m.g.position.x, y + m.top, m.g.position.z); const far = MV.distanceTo(cam.position) > Math.max(85, C.dist * 1.25); MV.project(cam); const hide = far || MV.z > 1; m.tag.style.display = hide ? 'none' : ''; if (!hide) { m.tag.style.left = (MV.x * .5 + .5) * gW() + 'px'; m.tag.style.top = (-MV.y * .5 + .5) * gH() + 'px'; } } }

/* ---------- the screen ---------- */
let topEl: HTMLElement, sideEl: HTMLElement, railEl: HTMLElement;
function screen(): void {
  root!.innerHTML = ''; clearMarks(); topEl = el('div'); topEl.id = 'mkTop'; railEl = el('div', 'mkc'); railEl.id = 'mkRail'; sideEl = el('div', 'mkc'); sideEl.id = 'mkSide'; root!.append(topEl, railEl, sideEl);
  for (const t of TOOLS) { const b = button('', () => setTool(t.k)); b.innerHTML = icon(t.i); b.append(el('span', '', t.n)); b.title = t.n + ' (' + t.key + ')'; b.dataset.tool = t.k; railEl.append(b); } topBar(); setTool(S.tool); syncMarks();
}
function topBar(): void {
  if (!root || !S.id || testing || !topEl || !topEl.parentNode) return; topEl.innerHTML = '';
  const b = (t: string, f: () => void, c = '', off = false) => { const q = button(t, f, c); q.disabled = off; topEl.append(q); return q; };
  b('‹ Areas', async () => { if (S.dirty && !await save()) { if (await ask('Leave without saving?', 'The last changes couldn\'t reach the server. They\'re kept on this device.', [{ t: 'Stay' }, { t: 'Leave', cls: 'hot' }]) !== 1) return; } leaveEdit(); });
  b(doc().name + ' ⚙', () => { S.settings = !S.settings; S.sel = null; syncMarks(); side(); }, 'nm'); b('Undo', undo, '', !past.length); b('Redo', redo, '', !future.length);
  topEl.append(el('span', 'st', S.saving ? saveMsg : S.dirty ? 'Unsaved changes' : saveMsg), el('span', 'sp')); b(C.pitch > 1.3 ? 'Angle' : 'Top', () => { C.pitch = C.pitch > 1.3 ? .85 : 1.5; topBar(); });
  b('Test', async () => { const c = await ask('Try it out', 'Play the area as it is now. Nothing is sent to players.', [{ t: 'From the start', cls: 'sky' }, { t: 'From here', cls: 'sky' }]); if (c >= 0) test(c === 1); }, 'sky'); b('Publish', () => void publish(), 'go', S.saving);
}
function leaveEdit(): void { dropTry(); clearMarks(); ring.visible = false; ghostOff(); void home(); }
function setTool(t: Tool): void { if (t !== 'build') { dropTry(); S.pick = null; } S.tool = t; S.route = ''; S.settings = false; ghostOff(); ring.visible = false; if (S.sel && t !== 'pick' && S.sel.k !== t && !(t === 'build' && trial)) S.sel = null; if (t === 'start') S.sel = { k: 'start', i: 'start' }; for (const b of railEl.querySelectorAll<HTMLElement>('button')) b.classList.toggle('on', b.dataset.tool === t); syncMarks(); side(); }

/** The panel on the right: the tool's settings, or those of whatever is selected. */
function side(): void {
  if (!sideEl || !root || testing) return; dropWaiting(); const old = sideEl.querySelector('#mkBody'), top = old ? old.scrollTop : 0, was = sideEl.dataset.k, b = el('div'); b.id = 'mkBody';
  let title = TOOLS.find(t => t.k === S.tool)!.n; const o = selected();
  if (S.settings) { title = 'This area'; areaPanel(b); }
  else if (S.tool === 'build') buildPanel(b);
  else if (onGroup() && S.sel) { title = 'Build'; groupPanel(b); b.append(buttons([{ t: 'Copy it', fn: duplicate }, { t: 'Delete', cls: 'hot', fn: remove }])); }
  else if (o && S.sel) { title = S.sel.k === 'obj' ? catalogue()[(o as AreaObj).k]?.n || 'Object' : { foe: 'Enemies', npc: 'Person', door: 'Door', chest: 'Chest', zone: 'Zone', find: 'Treasures to find' }[S.sel.k as string]!; ({ obj: objPanel, foe: foePanel, npc: npcPanel, door: doorPanel, chest: chestPanel, zone: zonePanel, find: findPanel } as any)[S.sel.k](b, o); b.append(buttons([{ t: 'Copy it', fn: duplicate }, { t: 'Delete', cls: 'hot', fn: remove }])); }
  else if (S.tool === 'start' || S.sel?.k === 'start') { title = 'Player start'; const s = doc().start; b.append(el('p', '', 'Tap the ground to choose where players wake up after being knocked out, and where doors bring them.'), el('p', '', port ? 'They arrive on the pirate ship. It ties up at ' + (port.own ? 'the dock nearest here.' : 'a dock of its own, on the nearest shore. Place a Dock yourself to choose where.') : NO_PORT + ' Until then, players arrive here.'), slider('Facing', 0, 6.28, .05, ((s.r % 6.283) + 6.283) % 6.283, v => { s.r = v; syncMarks(); }, commit, deg)); }
  else toolPanel(b);
  sideEl.innerHTML = ''; const h = el('header'), shut = sideEl.classList.contains('shut'); h.append(el('h3', '', title), button(shut ? 'Show' : 'Hide', () => { sideEl.classList.toggle('shut'); side(); })); sideEl.append(h, b); const k = title + S.cat + (S.sel ? S.sel.i : ''); sideEl.dataset.k = k; if (was === k) b.scrollTop = top;
}
const pickB = <T extends string>(list: [T, string][], v: T, f: (k: T) => void) => buttons(list.map(([k, t]) => ({ t, on: k === v, fn: () => { f(k); side(); } })));
function toolPanel(b: HTMLElement): void {
  if (S.tool === 'pick') { b.append(el('p', '', 'Tap anything to change it, then drag it to move it. Drag the ring around it to turn it: the yellow arrow is its front. Drag the ground to look around.'), el('p', '', 'Mouse: right-drag to turn, wheel to zoom, WASD to move. Touch: two fingers to move, pinch and twist.'), counts()); }
  else if (S.tool === 'land') {
    b.append(pickB<LandTool>([['raise', 'Raise'], ['lower', 'Lower'], ['smooth', 'Smooth'], ['flat', 'Flatten'], ['level', 'Set height'], ['ramp', 'Ramp'], ['rough', 'Rough']], S.land, k => { S.land = k; }));
    b.append(el('p', '', { raise: 'Hold and drag to pull up hills and mountains.', lower: 'Hold and drag to press down valleys and pits.', smooth: 'Softens bumps and sharp edges.', flat: 'Levels the ground to the height where you start.', level: 'Brings the ground to one exact height. With a hard edge it cuts cliffs and terraces.', ramp: 'Drag from the bottom to the top for a straight slope.', rough: 'Adds natural bumps.' }[S.land]));
    b.append(slider('Brush size', 1, 16, .5, S.brush.size, v => { S.brush.size = v; }, undefined, m1)); if (S.land !== 'ramp') b.append(slider('Strength', .2, 3, .1, S.brush.power, v => { S.brush.power = v; }, undefined, x1)); if (S.land === 'level') b.append(slider('Height', -5, 28, .25, S.target, v => { S.target = v; }, undefined, m1));
    b.append(toggle('Hard edge (cliffs)', S.brush.hard, v => { S.brush.hard = v; }), toggle('Show what\'s too steep to climb', S.steep, v => { S.steep = v; steepness(v, scene); }));
  } else if (S.tool === 'paint') {
    b.append(pickB<string>(KINDS.map(k => [String(k.t), k.n]), String(S.paint), k => { S.paint = +k; }), slider('Brush size', .5, 10, .5, S.paintSize, v => { S.paintSize = v; }, undefined, m1), button('Paint the whole area', async () => { if (await ask('Paint everything?', 'All the ground becomes ' + KINDS.find(k => k.t === S.paint)!.n.toLowerCase() + '. You can undo it.', [{ t: 'Cancel' }, { t: 'Paint it all', cls: 'go' }]) === 1) { paintAll(S.paint); commit(); } }));
    b.append(toggle('Bare rock on steep slopes', doc().rocky, v => { doc().rocky = v; const u = (G.mesh?.material as any)?.userData.rocky; if (u) u.value = v ? 1 : 0; commit(); }));
  } else if (S.tool === 'water') {
    b.append(pickB<WaterTool>([['dig', 'Lake'], ['river', 'River'], ['fill', 'Fill'], ['dry', 'Dry up']], S.wet, k => { S.wet = k; })); b.append(el('p', '', { dig: 'Drag to dig a lake or pond, all at one level.', river: 'Drag from high ground to low. It steps down as the land drops.', fill: 'Tap a hollow or valley to fill it with water.', dry: 'Takes the water away and leaves the bed.' }[S.wet]));
    if (S.wet === 'fill') b.append(slider('How deep there', .2, 12, .1, S.fill, v => { S.fill = v; }, undefined, m1)); else b.append(slider('Brush size', 1, 16, .5, S.brush.size, v => { S.brush.size = v; }, undefined, m1)); if (S.wet === 'dig' || S.wet === 'river') b.append(slider('Depth', .4, 4, .1, S.depth, v => { S.depth = v; }, undefined, m1)); b.append(seaToggle());
  } else if (S.tool === 'place') {
    const cat = catalogue(), f = S.find.trim().toLowerCase(), keysOf = Object.keys(cat).filter(k => f ? cat[k].n.toLowerCase().includes(f) : cat[k].cat === S.cat), it = cat[S.item], sr = text('', S.find, 20, v => { S.find = v; clearTimeout(findT); findT = setTimeout(() => { side(); const i = sideEl.querySelector<HTMLInputElement>('input[type=text]'); i?.focus(); i?.setSelectionRange(v.length, v.length); }, 250); }, 'Search everything'); b.append(sr);
    if (!f) {
      const chips = el('div', 'mkchips'); // every group one tap away, themed packs first
      for (const c of CATS) { const q = button(c.n, () => { S.cat = c.k; const first = Object.keys(cat).find(k => cat[k].cat === c.k); if (first) { S.item = first; S.color = ''; ghostKey = ''; } side(); }, c.k === S.cat ? 'on' : ''); chips.append(q); }
      b.append(chips); const on = chips.querySelector<HTMLElement>('.on'); requestAnimationFrame(() => { if (on) chips.scrollLeft = on.offsetLeft - 40; });
    }
    b.append(palette(keysOf, S.item, k => { S.item = k; S.color = ''; ghostKey = ''; side(); })); if (!keysOf.length) b.append(el('p', '', 'Nothing by that name.'));
    b.append(slider('Size', .3, 4, .1, S.scale, v => { S.scale = v; ghostKey = ''; }, undefined, x1), slider('Turned', 0, 6.28, .05, S.rot < 0 ? S.rot + 6.283 : S.rot, v => { S.rot = v; }, undefined, deg)); if (it.c) b.append(colour('Colour', S.color || it.c, c => { S.color = c; ghostKey = ''; side(); }));
    b.append(toggle('Drag to scatter many', S.spray, v => { S.spray = v; }), toggle('Random size and turn for plants and rocks', S.vary, v => { S.vary = v; }), ...(JOINTS[S.item] ? [joinToggle()] : []), toggle('Snap to the grid', S.snap, v => { S.snap = v; }), el('p', '', 'R turns, [ and ] change the size.'));
  } else if (S.tool === 'fence') { b.append(el('p', '', 'Drag along the ground to build. Pieces join up by themselves.'), pickB<string>([['', 'Build'], ['1', 'Remove']], S.unfence ? '1' : '', k => { S.unfence = !!k; }), colour('Colour', FENCE_COL[S.fenceC], c => { S.fenceC = Math.max(0, FENCE_COL.indexOf(c)); side(); }, FENCE_COL)); }
  else if (S.tool === 'foe') { b.append(el('p', '', 'Tap the ground to add a spawn point with these settings.')); foePanel(b, S.foe); }
  else b.append(el('p', '', { npc: 'Tap the ground to add someone, then build them here.', door: 'Tap the ground to add a doorway to another area or back home.', chest: 'Tap the ground to add a treasure chest. Each player can open it once.', zone: 'Tap the ground to add a spot that shows a title, heals players, or keeps weapons away.', find: 'Tap the ground to scatter little treasures there. Players pick them up by walking over them, and sell them to merchants.' }[S.tool as string] || ''), S.tool === 'find' ? scatterPanel() : counts());
}
let findT: ReturnType<typeof setTimeout> | undefined;
const counts = () => { const d = doc(); return el('p', '', `${placed().length} of ${max().objs} objects, ${d.foes.reduce((n, f) => n + f.n, 0)} of ${max().foes} enemies, ${d.npcs.length} of ${max().npcs} people.`); };
const seaToggle = () => toggle('Sea all around', doc().sea, v => { doc().sea = v; water.visible = v; drawRim(); commit(); });
/** What's around the edge of the map. */
function edgePanel(b: HTMLElement): void {
  const d = doc(), kind = d.peaks ? 'peaks' : d.sea ? 'sea' : 'open';
  b.append(el('h4', '', 'Around the edge'), pickB<'sea' | 'peaks' | 'open'>([['sea', 'Ocean'], ['peaks', 'Mountains'], ['open', 'Open land']], kind, k => {
    if (k === kind) return;
    if (k === 'sea' && landlocked(AREA.h, d.n)) { build(coast(packed())); commit(); screen(); S.settings = true; toast('The outer strip is now a beach running into the sea. Undo takes it back.'); side(); return; }
    if (k === 'peaks') d.peaks = true; else { delete d.peaks; d.sea = k === 'sea'; } water.visible = d.sea; drawRim(); commit(); side();
  }), el('p', '', kind === 'peaks' ? 'A wall of mountains too tall to climb.' : kind === 'sea' ? 'Players can swim a little way out.' : 'Fields as far as you can see.'));
  if (d.peaks) b.append(toggle('Sea at the foot of the mountains', d.sea, v => { d.sea = v; water.visible = v; drawRim(); commit(); }));
}
/** Runs f, shows it, and keeps it as one undo step once the control is let go. */
const set = (f: () => void) => { f(); changed(false); }, fix = () => commit(), now1 = (f: () => void) => { f(); changed(); side(); };
const facing = (o: any) => slider('Turned', 0, 6.28, .05, (((o.r || 0) % 6.283) + 6.283) % 6.283, v => set(() => { o.r = v; }), fix, deg);
const joinToggle = () => toggle('Click pieces together', S.join, v => { S.join = v; });
function objPanel(b: HTMLElement, o: AreaObj): void {
  const p = catalogue()[o.k]; if (p?.text) b.append(text('What it says', o.t || '', 80, v => { o.t = v; }, '', () => changed()));
  if (JOINTS[o.k]) b.append(joinToggle()); b.append(facing(o)); if (o.k !== 'o_bridge') b.append(slider('Size', .3, 4, .05, o.s || 1, v => set(() => { o.s = v; }), fix, x1)); b.append(slider('Height off the ground', -3, 15, .1, o.y || 0, v => set(() => { o.y = v; }), fix, m1)); if (p?.c) b.append(colour('Colour', o.c || p.c, c => now1(() => { o.c = c; }))); shopPanel(KEEP, b, o); if (hasDoor(o.k) && !tradeOf(o.k) && !doc().npcs.some(n => n.in === o.i)) { b.append(choose('Its door leads to', [['', 'Nowhere, it\'s just for show'], ...wayList()], o.to || '', v => now1(() => { if (v) o.to = v; else { delete o.to; delete o.l; } }))); if (o.to) lockPanel(b, o); } if (GATES[o.k]) lockPanel(b, o); if (canPeel(o.k)) b.append(toggle('Peeling paint', !!o.w, v => now1(() => { if (v) o.w = true; else delete o.w; })));
}
/** How high a person or an enemy stands: on a roof, a stump, a wall. */
function highPanel(b: HTMLElement, o: AreaFoe | AreaNpc, live: (f: () => void) => void, done: () => void, now: (f: () => void) => void): void {
  const put = (v: number) => { if (v > 0) o.y = Math.round(v * 100) / 100; else delete o.y; };
  b.append(slider('Height off the ground', 0, HIGHEST, .1, o.y || 0, v => live(() => put(v)), done, m1), button('Put them on top', () => { const h = topAt(o.x, o.z, landY(o.x, o.z) + 60) - landY(o.x, o.z); if (h < .06) toast('There\'s nothing here to stand on. Move them onto a roof or a stump first.'); now(() => put(h < .06 ? 0 : h)); }, 'sky'), el('p', '', 'Set them higher than what they stand on and they fall. A drop of more than ' + FALL.safe + ' metres hurts them.'));
}
/** How a person or an enemy gets about. rad is where their circle's size is kept. */
function movePanel(b: HTMLElement, o: (AreaFoe | AreaNpc) & Route, rad: 'walk' | 'rad', placed: boolean, go: (f: () => void) => void): void {
  const mv: Move = o.mv || 'area', kinds: [Move, string][] = [['auto', 'Auto'], ['area', 'In a circle']]; if (placed) kinds.push(['path', 'On a path']);
  b.append(el('h4', '', 'Moves around'), buttons(kinds.map(([k, t]) => ({ t, on: k === mv, fn: () => go(() => { o.mv = k; S.route = k === 'path' && !o.path?.length ? o.i : ''; }) }))));
  if (mv === 'auto') b.append(el('p', '', 'They stroll about near their spot.'));
  if (mv === 'area') b.append(slider('Roams up to', rad === 'walk' ? 0 : 1, 25, .5, (o as any)[rad], v => { (o as any)[rad] = v; if (placed) syncMarks(); }, () => { if (placed) commit(); }, m1));
  if (mv !== 'path' || !placed) return; const path = o.path || [], drawing = S.route === o.i;
  b.append(el('p', '', drawing ? 'Tap the ground where they should walk next. They start from where they stand.' : path.length ? 'They walk through these stops in order.' : 'Add some stops to give them a path.'), button(drawing ? 'Done drawing' : path.length ? 'Add more stops' : 'Draw the path', () => { S.route = drawing ? '' : o.i; side(); }, drawing ? 'go' : 'sky'));
  if (path.length) b.append(buttons([{ t: 'Loop round', on: !o.back, fn: () => go(() => { o.back = false; }) }, { t: 'There and back', on: !!o.back, fn: () => go(() => { o.back = true; }) }]));
  path.forEach((p, i) => { const r = el('div', 'mkware'), n = el('input'); n.type = 'number'; n.min = '0'; n.max = '120'; n.value = String(p.w); n.setAttribute('aria-label', 'Seconds to wait at stop ' + (i + 1)); n.onchange = () => go(() => { p.w = clamp(+n.value || 0, 0, 120); }); const x = button('×', () => go(() => { path.splice(i, 1); }), 'hot'); x.setAttribute('aria-label', 'Remove stop ' + (i + 1)); r.append(el('b', '', 'Stop ' + (i + 1)), el('span', '', 'wait'), n, el('span', '', 's'), x); b.append(r); });
}
/** A list of things and their prices: change a price, take one off, add another. */
function warePanel(b: HTMLElement, title: string, list: Ware[], from: [string, string][], make: (k: string) => Ware, dishes = false): void {
  b.append(el('h4', '', title)); if (!list.length) b.append(el('p', '', 'Nothing yet. Add something below.'));
  const num = (label: string, v: number, hi: number, fn: (v: number) => void) => { const n = el('input'); n.type = 'number'; n.min = '0'; n.max = String(hi); n.value = String(v); n.setAttribute('aria-label', label); n.onchange = () => { fn(Math.round(clamp(+n.value || 0, 0, hi))); changed(); }; return n; };
  list.forEach((q, i) => {
    const r = el('div', 'mkware'), nm = wareName(q.k), x = button('×', () => now1(() => { list.splice(i, 1); }), 'hot'); x.setAttribute('aria-label', 'Take ' + nm + ' off'); r.append(el('b', '', nm), num('Coins for ' + nm, q.p, 99999, v => { q.p = v; }), el('span', '', 'coins'), x); b.append(r);
    if (dishes) { const s = el('div', 'mkware sub'); s.append(num('Health from ' + nm, q.hp || 0, 1000, v => { q.hp = v; }), el('span', '', 'health'), num('Seconds of energy from ' + nm, q.en || 0, 600, v => { q.en = v; }), el('span', '', 's energy')); b.append(s); }
  });
  const left = from.filter(([k]) => !list.some(q => q.k === k)); if (list.length < MAX_WARES && left.length) b.append(choose('Add', [['', 'Pick something…'], ...left], '', k => { if (k) now1(() => { const q = pickedKey(k); if (q) list.push(make(q)); }); })); for (const q of list) if (keyId(q.k)) keyEdit(b, keyId(q.k));
}
/* ---------- keys and locks ---------- */
/** Every key there is: this area's, then the ones made in your other areas. */
function allKeys(): Key[] { const out = [...(doc().keys || [])]; for (const r of rows) for (const k of (r as any).keys || []) if (!out.some(q => q.i === k.i)) out.push(k); return out; }
/** Makes sure this area knows a key it's about to use, so players see its name and colour. */
function useKey(id: string): void { const d = doc(), k = allKeys().find(q => q.i === id); if (!k || d.keys?.some(q => q.i === id)) return; if ((d.keys?.length || 0) >= MAX_KEYS) return; d.keys = [...(d.keys || []), { ...k }]; }
function newKey(): string { const d = doc(), n = allKeys().length, k: Key = { i: newId().slice(-8), n: 'Key ' + (n + 1), c: KEY_COLS[n % KEY_COLS.length] }; if ((d.keys?.length || 0) >= MAX_KEYS) { toast('That\'s the most keys an area can hold'); return ''; } d.keys = [...(d.keys || []), k]; return k.i; }
const NEW = 'k:new', keyRows = (): [string, string][] => [...allKeys().map(k => [keyCode(k.i), 'Key: ' + k.n] as [string, string]), [NEW, 'Key: make a new one…']];
/** Whatever was picked from a list with keys in it, with a new key made if that was asked for. */
function pickedKey(v: string): string { if (v === NEW) { const i = newKey(); return i ? keyCode(i) : ''; } if (keyId(v)) useKey(keyId(v)); return v; }
/** A key's name and colour, wherever it's used. */
function keyEdit(b: HTMLElement, id: string): void {
  const k = doc().keys?.find(q => q.i === id); if (!k) return;
  b.append(text('Name of this key', k.n, 24, v => { k.n = v; }, 'Crypt key', () => { k.n = k.n.trim() || 'Key'; changed(); side(); }), colour('Key colour', k.c, c => now1(() => { k.c = c; for (const L of live.values()) if (L.lock) L.sig = ''; }), KEY_COLS));
}
function giftPick(b: HTMLElement, label: string, v: string, fn: (v: string) => void): void { b.append(choose(label, [...GIFTS, ...keyRows()], v, q => now1(() => fn(pickedKey(q))))); if (keyId(v)) keyEdit(b, keyId(v)); }
/** Who gets in. */
function lockPanel(b: HTMLElement, o: { l?: Lock }): void {
  const l = o.l, kinds: [string, string][] = [['', 'Nobody, it\'s open'], ['lv', 'Until they reach a level'], ['coin', 'Until they have enough coins'], ['key', 'Until they have a key']];
  b.append(choose('Locked', kinds, l?.k || '', v => now1(() => { if (!v) delete o.l; else o.l = { k: v as Lock['k'], n: v === 'coin' ? 50 : 5, key: v === 'key' ? doc().keys?.[0]?.i || newKey() : '' }; }))); if (!l) return;
  if (l.k === 'lv') b.append(number('Level they need', l.n, 1, 99999, v => { l.n = Math.round(v); changed(); }));
  if (l.k === 'coin') b.append(number('Coins they need', l.n, 1, 99999, v => { l.n = Math.round(v); changed(); }), toggle('They pay the coins', !!l.pay, v => now1(() => { if (v) l.pay = true; else delete l.pay; })));
  if (l.k === 'key') { b.append(choose('Which key', keyRows(), keyCode(l.key), v => now1(() => { l.key = keyId(pickedKey(v)) || l.key; }))); keyEdit(b, l.key); b.append(toggle('The key is used up', !!l.use, v => now1(() => { if (v) l.use = true; else delete l.use; })), el('p', '', 'Players can get this key from an enemy, a chest, a person or a merchant. Pick it there too.')); }
  b.append(el('p', '', 'Once a player opens it, it stays open for them.'));
}
const wayList = (): [string, string][] => [['home', 'The player\'s island'], ...rows.filter(r => r.id !== S.id).map(r => [r.id, r.name + (r.pub ? '' : ' (not published yet)')] as [string, string])];
const priceOf = (w: Work, k: string) => w.wares.find(q => q.k === k)?.p;
function jobPanel(b: HTMLElement, d: AreaNpc): void {
  b.append(choose('Purpose', JOBS.map(j => [j.k, j.n + ': ' + j.d.toLowerCase()]), d.work?.job || '', v => now1(() => { d.work = v ? newWork(v as Job) : undefined; if (!v) delete d.in; }))); const w = d.work; if (!w) return;
  const nr = (label: string, k: 'fee' | 'mins' | 'upMax' | 'fix' | 'hp' | 'dmg', lo: number, hi: number) => number(label, w[k], lo, hi, v => { w[k] = Math.round(v); changed(); });
  if (w.job === 'shop') {
    warePanel(b, 'Sells', w.wares, [...GOODS, ...keyRows()], k => ({ k, p: fishPrice(k) || findPrice(k) || poleOf(k)?.p || (keyId(k) ? 50 : k === ARROWS ? ARROWS_P : 25) }));
    b.append(toggle('Buys players\' treasures, gear and fish', buysFinds(w), v => now1(() => { if (v) delete w.finds; else w.finds = false; })));
    b.append(toggle('Has its own prices for some things', w.buying, v => now1(() => { w.buying = v; if (v && !w.buys.length) w.buys = w.wares.filter(q => !/:/.test(q.k)).map(q => ({ k: q.k, p: Math.floor(q.p / 2) })); }))); if (w.buying) { warePanel(b, 'Buys', w.buys, GOODS.filter(([k]) => fishOf(k) || findOf(k) || !/:/.test(k)), k => ({ k, p: fishPrice(k) || findPrice(k) || Math.floor((priceOf(w, k) ?? 20) / 2) })); const rest = FISH_WARES.filter(k => !w.buys.some(q => q.k === k)); if (rest.length && w.buys.length + rest.length <= MAX_WARES) b.append(button('Buys every fish', () => now1(() => { w.buys.push(...rest.map(k => ({ k, p: fishPrice(k) }))); }))); if (w.buys.some(q => (priceOf(w, q.k) ?? 1e9) < q.p)) b.append(el('p', '', 'Careful: they pay more for something than they sell it for, so players could make endless coins.')); }
  }
  if (w.job === 'cook') warePanel(b, 'Menu', w.wares, Object.entries(DISHES).map(([k, q]) => [k, q.n]), k => ({ k, p: DISHES[k].p, hp: DISHES[k].hp, en: DISHES[k].en }), true);
  if (w.job === 'heal') b.append(nr('Price to heal (0 = free)', 'fee', 0, 99999));
  if (w.job === 'smith') { warePanel(b, 'Sells', w.wares, GOODS.filter(([k]) => [...MERC_WK, 'bow'].includes(k)), k => ({ k, p: 60 })); b.append(toggle('Buys players\' weapons', buysFinds(w), v => now1(() => { if (v) delete w.finds; else w.finds = false; })), el('h4', '', 'Repairs'), nr('Price to mend a broken weapon (0 = free)', 'fix', 0, 99999), el('p', '', 'Weapons wear out as players hit things. One that\'s only half worn costs half as much.'), el('h4', '', 'Upgrades'), nr('How many times each weapon can be upgraded', 'upMax', 0, UP_MOST)); if (w.upMax) b.append(el('p', '', 'Each one adds ' + Math.round(UP_STEP * 100) + '% damage. ' + UP_COST.slice(0, w.upMax).map((c, i) => rarityOf(i + 1).n + ' costs ' + c.coins.toLocaleString() + ' coins and ' + c.gems + ' crystals').join(', ') + '. Legendary weapons only come from bosses.')); }
  if (w.job === 'merc') b.append(nr('Price to hire', 'fee', 0, 99999), choose('Fights with', MERC_WK.map(k => [k, INAME[k] || k]), w.wk, v => now1(() => { w.wk = v; })), nr('Health', 'hp', 10, 5000), nr('Damage each hit', 'dmg', 1, 500), nr('Minutes they stay (0 = until sent home)', 'mins', 0, 240));
}
function foePanel(b: HTMLElement, f: AreaFoe): void {
  const isNew = f === S.foe, go = (g: () => void) => { g(); if (!isNew) changed(); Object.assign(S.foe, { ...f, i: S.foe.i }); side(); }, live1 = (g: () => void) => { g(); if (!isNew) syncMarks(); }, ok = () => { if (!isNew) commit(); Object.assign(S.foe, { ...f, i: S.foe.i }); };
  b.append(choose('Type', ENEMIES.map(e => [e.k, e.n + ': ' + e.d.toLowerCase()]), f.k, v => go(() => { const was = isBeast(f.k); f.k = v as AreaFoe['k']; if (isBeast(f.k)) { const { n, rad, hp, xp, coin } = BEASTS[f.k].start; Object.assign(f, { n, rad, hp, xp, coin, dmg: 1, spd: 1, size: 1 }); delete f.lv; } else if (was) Object.assign(f, { n: 1, hp: 60, xp: 15, coin: 6 }); })));
  const own = isBeast(f.k) ? BEASTS[f.k] : null; if (own) b.append(el('p', '', own.tip)); // a body and a way of fighting of its own: no weapon, clothes or kind to choose
  else b.append(choose('Weapon', [['', 'Better the tougher they are'], ...RARITY.map((q, i) => [String(i), q.n + (i ? ': +' + Math.round(i * UP_STEP * 100) + '% damage' : '')] as [string, string])], f.lv === undefined ? '' : String(f.lv), v => go(() => { if (v) f.lv = +v; else delete f.lv; })), el('p', '', 'Better weapons hit harder, and are left behind less often. Only a boss can leave a Legendary one: a world boss, or one enemy on its own with ' + BOSS_HP + ' health or more.'));
  b.append(el('h4', '', 'How tough'), buttons([['Easy', 35, .6, .85, 8, 3, 1], ['Normal', 60, 1, 1, 15, 6, 1], ['Tough', 140, 1.5, 1.1, 40, 20, 1.2], ['Boss', 600, 1.8, 1, 200, 120, 2]].map(([t, hp, dmg, spd, xp, coin, size]: any) => ({ t, on: f.hp === hp && f.dmg === dmg, fn: () => go(() => Object.assign(f, { hp, dmg, spd, xp, coin, size, ...(t === 'Boss' ? { n: 1 } : {}) })) }))));
  b.append(slider('How many', 1, 8, 1, f.n, v => live1(() => { f.n = v; }), ok)); if (f.n > 1) b.append(slider('Spread out over', 0, 12, .5, f.rad, v => live1(() => { f.rad = v; }), ok, m1));
  const presets = [0, 15, 40, 120, 300, 900, 3600]; b.append(choose('Come back after', [['0', 'Never (once beaten, gone)'], ['15', '15 seconds'], ['40', '40 seconds'], ['120', '2 minutes'], ['300', '5 minutes'], ['900', '15 minutes'], ['3600', '1 hour'], ['x', 'My own time…']], presets.includes(f.rs) ? String(f.rs) : 'x', v => go(() => { f.rs = v === 'x' ? 60 : +v; if (v === 'x') f.rs = 61; }))); if (!presets.includes(f.rs)) b.append(number('Seconds until they\'re back', f.rs, 1, 86400, v => go(() => { f.rs = v; })));
  b.append(slider('Health', 10, 2000, 5, Math.min(2000, f.hp), v => live1(() => { f.hp = v; }), ok), slider('Damage', 0, 5, .1, f.dmg, v => live1(() => { f.dmg = v; }), ok, x1), slider('Speed', .3, 2, .05, f.spd, v => live1(() => { f.spd = v; }), ok, x1), slider('Sees you from', 2, 30, 1, f.see, v => live1(() => { f.see = v; }), ok, m1), slider('XP each', 0, 500, 5, f.xp, v => live1(() => { f.xp = v; }), ok), slider('Coins each, about', 0, 200, 1, f.coin, v => live1(() => { f.coin = v; }), ok), slider('Body size', .6, 3, .1, f.size, v => live1(() => { f.size = v; }), ok, x1));
  const drops = f.drops || [], put = (l: typeof drops) => go(() => { if (l.length) f.drops = l; else delete f.drops; }); b.append(el('h4', '', 'Drops when beaten')); // always a new list: the next enemy placed starts from a copy of this one
  drops.forEach((q, i) => { const r = el('div', 'mkware'), n = el('input'), x = button('×', () => put(drops.filter((_, j) => j !== i)), 'hot'), nm = wareName(q.k); n.type = 'number'; n.min = '1'; n.max = '100'; n.value = String(q.p); n.setAttribute('aria-label', 'Chance of ' + nm + ' in percent'); n.onchange = () => put(drops.map((d, j) => j === i ? { ...d, p: Math.round(clamp(+n.value || 1, 1, 100)) } : d)); x.setAttribute('aria-label', 'Take ' + nm + ' off'); r.append(el('b', '', nm), n, el('span', '', '% chance'), x); b.append(r); if (keyId(q.k)) keyEdit(b, keyId(q.k)); });
  if (drops.length < MAX_LOOT) b.append(choose('Add', [['', 'Pick something…'], ...[...keyRows(), ...LOOT].filter(([k]) => !drops.some(q => q.k === k))], '', v => { const k = v && pickedKey(v); if (k) put([...drops, { k, p: keyId(k) ? 100 : 25 }]); }));
  if (!own) b.append(el('p', '', 'It also drops its weapon now and then, by itself.')); else if (own.leaves) b.append(el('p', '', 'It also leaves ' + own.leaves.n + ' now and then, by itself.'));
  if (!isNew) highPanel(b, f, live1, ok, go);
  movePanel(b, f, 'walk', !isNew, go);
  if (!own) b.append(choose('Who they are', RACES.map(r => [r.k, r.n]), f.race, v => go(() => { f.race = v; })), choose('Outfit', [['', 'What goes with their weapon'], ...Object.entries(OUTFITS).map(([k, o]) => [k, o.name] as [string, string])], f.fit || '', v => go(() => { f.fit = v; })), colour('Clothes', f.col, c => go(() => { f.col = c; }), ['#2a2630', '#8f2436', '#23456e', '#2f5d3a', '#5b3a7a', '#8a5a2b', '#e8e4dc', '#d9443b']));
  b.append(text('Name over their health bar', f.name, 24, v => { f.name = v; }, 'None', () => { if (!isNew) changed(); }));
  if (!isNew) b.append(el('p', '', 'The red ring is where they roam. The yellow ring is how far they see. "Never" lasts until everyone has left the area.'));
}
/** What they say, when, and whether they talk at all. */
function talkPanel(b: HTMLElement, d: AreaNpc): void {
  b.append(el('h4', '', 'Talking'), buttons(([['', 'My lines'], ['chat', 'Generic talk'], ['none', 'Doesn\'t talk']] as [Talk, string][]).map(([k, t]) => ({ t, on: (d.talk || '') === k, fn: () => now1(() => { if (k) d.talk = k; else delete d.talk; }) }))));
  if (d.talk === 'none') { b.append(el('p', '', 'They keep quiet. Players can still trade with them or be given their item.')); return; }
  if (d.talk === 'chat') b.append(el('p', '', 'Something different each time, to suit their clothes, their kind and what they do. For example: "' + smallTalk({ ...d, app: npcApp(d) })[0] + '"')); else b.append(lines('What they say (one line per page)', d.say, v => { d.say = v; }, 'Hello there!', () => changed()));
  b.append(toggle('Say it only once', !!d.once, v => now1(() => { if (v) d.once = true; else delete d.once; }))); if (!d.once && !d.gift) return;
  b.append(lines('Afterwards they say', d.after || [], v => { if (v.length) d.after = v; else delete d.after; }, d.once ? 'Nothing' : 'Generic talk', () => changed()), el('p', '', (d.gift ? 'Once a player has their item' : 'Once a player has heard them') + ', they say this instead. Left empty, ' + (d.once ? 'they have nothing more to say.' : 'they make small talk.')));
}
function npcPanel(b: HTMLElement, d: AreaNpc): void {
  const a = d.app = npcApp(d), R = raceOf(a.race), human = R.k === 'human', step = (label: string, names: string[], k: string) => { if (names.length > 1) b.append(stepper(label, names, Math.max(0, a[k] | 0), i => now1(() => { a[k] = i; }))); };
  const by = (label: string, ids: string[], names: string[], k: string) => b.append(stepper(label, names, Math.max(0, ids.indexOf(a[k])), i => now1(() => { a[k] = ids[i]; }))), cap = (t: string) => t[0].toUpperCase() + t.slice(1);
  b.append(text('Name', d.name, 20, v => { d.name = v || 'Islander'; }, '', () => changed())); talkPanel(b, d);
  jobPanel(b, d); worksIn(KEEP, b, d);
  b.append(choose('What they do', [['stand', 'Stand still'], ['walk', 'Walk about'], ['sit', 'Sit (on a seat if one is close)'], ['wave', 'Wave'], ['dance', 'Dance'], ...ACTS.map(a => [a.k, a.n] as [string, string])], d.act, v => now1(() => { d.act = v as AreaNpc['act']; }))); if (d.act === 'walk') movePanel(b, d, 'rad', true, now1); else b.append(facing(d)); if (jobOf(d.act)?.tip) b.append(el('p', '', jobOf(d.act)!.tip!));
  b.append(choose('In their hand', HOLDS, d.hold || '', v => now1(() => { if (v) d.hold = v; else delete d.hold; }))); if (d.act === 'walk') b.append(toggle('Goes into deep water', !!d.wet, v => now1(() => { if (v) d.wet = true; else delete d.wet; })), el('p', '', d.wet ? 'They\'ll swim if they wander into it.' : 'They keep out of the water, unless you draw their path through it.'));
  if (d.act !== 'sit') highPanel(b, d, f => { f(); syncArea(); syncDial(); }, () => commit(), now1);
  b.append(toggle('Can be hurt', !d.safe, v => now1(() => { if (v) delete d.safe; else d.safe = true; }))); if (!d.safe) b.append(slider('Health', 10, 1000, 5, d.hp || FOLK_HP, v => { d.hp = v; }, () => changed())); b.append(el('p', '', d.safe ? 'Players can\'t harm them.' : 'Hurt, they run away. Beaten, they\'re gone until the player comes back from another place.'));
  giftPick(b, 'Gives each player', d.gift, v => { d.gift = v; }); if (d.gift) b.append(el('p', '', 'Handed over once, after their last line. Then they say what\'s in "Afterwards they say".'));
  b.append(el('h4', '', 'Looks'), button('Roll a random look', () => now1(() => { d.app = randomApp(); }), 'sky'), stepper('Kind', RACES.map(r => r.n), RACES.indexOf(R), i => now1(() => { d.app = randomApp(Math.random, RACES[i].k); for (const k of ['topC', 'botC', 'shoeC', ...Object.keys(WEAR)]) if (a[k]) d.app[k] = a[k]; })));
  if (human) { by('Hair', HAIRS, HAIRS.map(cap), 'hair'); b.append(colour('Hair colour', a.hairC, c => now1(() => { a.hairC = c; }), HAIRC), colourOnly('Skin', a.skin, SKIN, c => now1(() => { a.skin = c; }))); } else { step(R.k === 'chicken' ? 'Comb' : 'Ears', R.ears, 'ears'); step('Pattern', R.patterns.map(p => p.n), 'pattern'); step('Colours', R.pals.map((_, i) => 'Palette ' + (i + 1)), 'pal'); }
  step('Eyes', EYES, 'eyes'); step('Mouth', R.mouths, 'mouth');
  b.append(el('h4', '', 'Clothes'), choose('Whole outfit', [['', 'Pick one to put it all on…'], ...Object.entries(OUTFITS).map(([k, o]) => [k, o.name] as [string, string])], '', v => { if (v) now1(() => { Object.assign(a, wearOutfit(a, v)); }); })); for (const [slot, label] of [['shirt', 'Top'], ['pants', 'Bottoms'], ['shoes', 'Shoes'], ['hat', 'Hat']]) { const ids = Object.keys(WEAR[slot]); by(label, ids, ids.map(i => WEAR[slot][i]), slot); }
  b.append(stepper('Outfit colours', [...OUTFIT_PALS.map((_, i) => 'Set ' + (i + 1)), 'My own'], outfitPalOf(a) < 0 ? OUTFIT_PALS.length : outfitPalOf(a), i => now1(() => { if (OUTFIT_PALS[i]) wearPal(a, i); else a.topC = '#ffffff'; })), colour('Top colour', a.topC, c => now1(() => { a.topC = c; })), colour('Bottoms colour', a.botC, c => now1(() => { a.botC = c; })), colour('Shoe colour', a.shoeC, c => now1(() => { a.shoeC = c; })));
  b.append(slider('Body size', .5, 3, .05, d.size, v => { d.size = v; }, () => changed(), x1));
}
/** Swatches with no "any colour" box, for things that only come in a few. */
function colourOnly(label: string, v: string, list: string[], fn: (c: string) => void): HTMLElement { const r = colour(label, v, fn, list); r.querySelector('input')?.remove(); return r; }
function doorPanel(b: HTMLElement, d: AreaDoor): void {
  b.append(choose('Leads to', [['', 'Nowhere yet'], ...wayList()], d.to, v => now1(() => { d.to = v; if (v && v !== 'home') { const r = rows.find(q => q.id === v); if (r) d.name = r.name; } })), text('Name above it', d.name, 28, v => { d.name = v; }, 'None', () => changed()));
  b.append(pickB<AreaDoor['look']>([['arch', 'Archway'], ['cave', 'Cave'], ['none', 'Invisible']], d.look, k => { d.look = k; changed(); }), facing(d)); if (d.look !== 'none') b.append(colour('Colour of the fog', d.col, c => now1(() => { d.col = c; }), ['#dfe6ff', '#ffffff', '#8f6bff', '#6fd3ff', '#7fe08a', '#ffc93c', '#ff8a8a', '#4a4452'])); lockPanel(b, d); b.append(el('p', '', 'Players walk into it to go through.'));
}
function chestPanel(b: HTMLElement, d: AreaChest): void { b.append(slider('Coins inside', 0, 500, 5, d.coins, v => { d.coins = v; }, () => changed())); giftPick(b, 'Item inside', d.item, v => { d.item = v; }); b.append(facing(d)); }
function zonePanel(b: HTMLElement, d: AreaZone): void { b.append(pickB<AreaZone['k']>([['title', 'Show a title'], ['heal', 'Heal players'], ['peace', 'No weapons']], d.k, k => { d.k = k; d.rad = k === 'peace' && d.rad < 8 ? 12 : Math.min(d.rad, zoneMax(k)); changed(); side(); })); if (d.k === 'peace') b.append(el('p', '', 'Weapons are put away here, enemies stay out, and nobody can be hurt. Good for a village or a shop.')); if (d.k === 'title') b.append(text('Title', d.text, 60, v => { d.text = v; }, 'Whispering Woods', () => changed())); b.append(slider('How wide', 1, zoneMax(d.k), .5, d.rad, v => { d.rad = v; syncMarks(); }, () => changed(), m1)); }
/** What turns up at a spot, in words. */
const findKind = (k: string): string => findOf(k)?.n || FIND_THEMES.find(([t]) => t === k)?.[1] || 'Anything';
/** For someone who'd rather not place each one: a spot every so often, wherever there's open ground. */
function scatterPanel(): HTMLElement {
  const w = el('div'), d = doc(), room = max().finds - d.finds.length;
  w.append(choose('What turns up', [['', 'Anything'], ...FIND_THEMES.map(([k, n]) => [k, n + ' things'] as [string, string])], S.lay.k.startsWith('t:') ? '' : S.lay.k, v => { S.lay.k = v; }), button('Scatter them all over', () => {
    const e = reach(d.n) - 4, gap = Math.max(20, d.n / 11), all: [number, number][] = []; for (let x = -e; x < e; x += gap) for (let z = -e; z < e; z += gap) all.push([x, z]); all.sort(() => Math.random() - .5); let n = 0;
    for (const [x0, z0] of all) { if (n >= Math.min(room, 40)) break; for (let t = 0; t < 6; t++) { const x = Math.round(x0 + Math.random() * gap), z = Math.round(z0 + Math.random() * gap); if (Math.abs(x) > e || Math.abs(z) > e || !openGround(x, z) || d.finds.some(q => Math.hypot(q.x - x, q.z - z) < gap * .7)) continue; d.finds.push({ i: newId(), x, z, rad: 8, n: 1 + (Math.random() < .5 ? 1 : 0), k: S.lay.k.startsWith('t:') ? '' : S.lay.k, back: 20 }); n++; break; } }
    if (n) changed(); side(); toast(n ? n + ' spots added. Undo takes them away again.' : room > 0 ? 'There\'s no open ground left for more' : 'There\'s no room for more');
  }), el('p', '', d.finds.length + ' of ' + max().finds + ' spots, with ' + d.finds.reduce((n, q) => n + q.n, 0) + ' treasures.')); return w;
}
function findPanel(b: HTMLElement, d: FindSpot): void {
  const keep = () => { S.lay = { rad: d.rad, n: d.n, k: d.k, back: d.back }; };
  b.append(choose('What turns up', [['', 'Anything'], ...FIND_THEMES.map(([k, n]) => [k, n + ' things'] as [string, string]), ...FINDS.map(f => ['t:' + f.k, 'Only: ' + f.n + ' (' + f.p + ')'] as [string, string])], d.k, v => now1(() => { d.k = v; keep(); })),
    slider('How many', 1, MAX_AT, 1, d.n, v => { d.n = v; syncMarks(); }, () => { keep(); changed(); }), slider('Spread out over', 0, 40, 1, d.rad, v => { d.rad = v; syncMarks(); }, () => { keep(); changed(); }, m1),
    choose('Another turns up after', [['5', '5 minutes'], ['10', '10 minutes'], ['20', '20 minutes'], ['60', '1 hour'], ['240', '4 hours'], ['1440', 'A day']], String(d.back), v => now1(() => { d.back = +v; keep(); })),
    el('p', '', 'All ' + d.n + ' are worth about ' + Math.round(worth(d.k) * d.n) + ' coins. What turns up suits the ground: seashells on beaches, acorns under trees. Each player finds their own, so friends don\'t have to race. Merchants buy them unless you tell one not to.'));
}
/** Making the area bigger. */
function sizePanel(b: HTMLElement): void {
  const d = doc(); b.append(el('h4', '', 'Size'), buttons(SIZES.map(s => ({ t: s.name, on: s.n === d.n, cls: s.n < d.n ? 'off' : '', fn: () => { if (s.n > d.n) void bigger(s.n); else if (s.n < d.n) toast('An area can grow but not shrink, so nothing gets cut off. Undo takes back a change of size.'); } }))), el('p', '', `${d.n} by ${d.n} metres. ${sizeOf(d.n).n === SIZES[SIZES.length - 1].n ? 'That\'s the biggest there is.' : 'Pick a bigger size to add room around the edge. Everything stays where you put it.'}`));
}
async function bigger(n: number): Promise<void> {
  const s = sizeOf(n), c = await ask(`Make it ${s.name.toLowerCase()}?`, `It becomes ${n} by ${n} metres, with new space on every side. What should the new space be?`, [{ t: 'Flat grass', cls: 'go' }, ...(doc().sea ? [{ t: 'Open sea', cls: 'sky' }] : []), { t: 'Cancel' }]);
  if (c !== 0 && !(c === 1 && doc().sea)) return; const d = enlarge(packed(), n, c === 0); S.sel = null; trial = null; build(d); commit(); C.dist = Math.max(C.dist, 70); screen(); S.settings = true; side(); toast(`${d.name} is now ${n} by ${n} metres`);
}
function areaPanel(b: HTMLElement): void {
  const d = doc(), clock = (v: number) => v < 0 ? 'Real time' : ((Math.floor(v / 60) + 11) % 12 + 1) + ':' + String(v % 60).padStart(2, '0') + (v < 720 ? ' am' : ' pm');
  b.append(text('Name', d.name, 28, v => { d.name = v || 'New area'; }, '', () => { commit(); topBar(); }), text('One line about it', d.blurb, 90, v => { d.blurb = v; }, 'A quiet wood with something hiding in it', commit)); sizePanel(b); edgePanel(b); allShops(KEEP, b);
  b.append(toggle('On players\' Explore list', d.listed, v => { d.listed = v; commit(); }), slider('Opens at level', 0, MAX_WORLD_LV, 1, worldLv(d), v => { d.lv = v; }, commit, v => v ? String(v) : 'Open to everyone'), toggle('Stop the clock', d.time >= 0, v => { d.time = v ? 720 : -1; commit(); side(); })); if (d.time >= 0) b.append(slider('Time of day', 0, 1430, 10, d.time, v => { d.time = v; }, commit, clock));
  b.append(choose('Weather', [['', 'Whatever it really is'], ['sunny', 'Sunny'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['storm', 'Storm'], ['fog', 'Fog']], d.sky, v => { d.sky = v as AreaDoc['sky']; commit(); }), toggle('Always daylight while I build', S.lit, v => { S.lit = AREA.lit = v; }), toggle('Water glows at night', !!d.glow, v => { if (v) d.glow = true; else delete d.glow; commit(); if (v && S.lit) toast('Turn off "Always daylight while I build" and set a night time to see it'); }), counts());
  if (S.pub) { b.append(el('h4', '', 'Earlier versions'), el('p', '', 'Every time you publish, that version is kept (the last 10).'), button('Show them', async () => { try { const v: number[] = await api('versions', { id: S.id }), c = await ask('Bring back a version', 'It opens as your draft. Players keep what\'s live until you publish.', [...v.slice(0, 10).map(t => ({ t: new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) })), { t: 'Cancel' }]); if (c >= 0 && c < Math.min(10, v.length)) { const r = await api('restore', { id: S.id, at: v[c] }); edit(S.id, S.rev, r.doc, S.pub); S.dirty = true; dirtyAt = performance.now(); topBar(); } } catch (e: any) { toast('Could not load them: ' + e.message); } })); }
}
addEventListener('beforeunload', e => { if (open && S.id && S.dirty) { keepLocal(); e.preventDefault(); } });
/** For tests: look at the editor from outside. */
if (location.search.includes('debug')) (window as any).thMaker = { S, C, doc, packed, changed, test, edit, build, commit, select, setTool, startDoc, enlarge, bigger, propCols, catalogue, OUTFITS, AREA, live, foes, folk, topAt, scene, cam, game, stroll, isSwim, surface, openShop, myMerc, tryOut, placeTry, members, side };
