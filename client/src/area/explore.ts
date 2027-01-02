// Getting to areas and back: the list of published areas (Sailor Sam sails to them, world/voyage.ts), the way home in the settings,
// doors between areas, and the world maker's own button
// (which only shows for an account the server knows as a maker).
import { tally } from '../save/life';
import { Color } from 'three';
import { game } from '../core/state';
import { $ } from '../core/util';
import { worldOpen } from '../core/worldlocks';
import { shownLv } from '../save/profile';
import { NET } from '../net/room';
import { store } from '../save/store';
import { DB } from '../save/db';
import { openModal, closeModals } from '../ui/modals';
import { toast } from '../entities/critters';
import { renderHUD } from '../net/party';
import { hideLoad, showLoad } from '../ui/loading';
import { AREA } from './state';
import { DELVE, isDelve } from '../core/delve';
import { delving } from './hauling';
import { floorOf } from './delve';
import { tidyDoc, unpackHeights, type AreaDoc } from './doc';
import { dockObj, landing } from './landing';
import { backAshore, sailOff } from '../world/ship';
import { filming } from '../world/film';
import { riding } from './boats';
import { arrive, bigTitle } from './play';
import { leaveIsland, packUp } from '../flow/titletown';

export interface AreaRow { id: string; name: string; blurb: string; /** the level it opens at */ lv?: number; /** the ready-made world it came from, for its icon */ k?: string }
let areas: AreaRow[] = [], maker = false;
const post = async (path: string, body: object = {}) => NET.api(path, { token: NET.token, ...body });

/** Puts an area under your feet: the caller builds the scene right after (loadIsland). */
export function setArea(id: string, doc: unknown, test = false): void { AREA.on = true; AREA.id = id; AREA.doc = isDelve(id) ? floorOf(id).doc : tidyDoc(doc); AREA.rev++; AREA.test = test; AREA.land = null; if (id || test) readyDock(AREA.doc); }
/** The ship needs a dock: one that's already there, or one put there for it. */
function readyDock(d: AreaDoc): void {
  const h = new Float32Array((d.n + 1) ** 2); unpackHeights(d.h, h); const l = AREA.land = landing(d, h); if (!l) return;
  d.objs = d.objs.filter(o => !l.away.includes(o.i)); if (!l.own) d.objs.push(dockObj(l));
}

/** voyage: this trip is out to an area on the ship. AREA.bySea can't say so on arrival: the ship sailing in has used it by then. */
let going = false, trip = 0, voyage = false;
export const underWay = (): boolean => going;
/** Where you're off to, for the loading screen. */
let bound = '', way = '';
const nameOf = (id: string): string => isDelve(id) ? DELVE.name : areas.find(a => a.id === id)?.name || 'somewhere new';
let hazy = ''; // the colour of the door you're going through, if it has one
const fade = (on: boolean) => { if (on) showLoad(hazy ? way : bound, hazy); else hideLoad(); };
/** The loading screen takes the door's haze, or has the palms for anything else. */
function hazeOf(col: string): void { hazy = col ? '#' + new Color(col).lerp(new Color('#ffffff'), .55).getHexString() : ''; }
/** The trip is over, one way or another. */
export function arrived(): void { if (going && AREA.on && voyage) tally('trips'); going = false; fade(false); if (!AREA.on) return; if (!AREA.test && AREA.id && !isDelve(AREA.id) && !(game.P.worlds || []).includes(AREA.id)) { game.P.worlds = [...(game.P.worlds || []), AREA.id]; store.set('th_player', game.P); } arrive(); }
/** It never got there: back to where you were. */
function stranded(): void { going = false; fade(false); AREA.bySea = AREA.fromCave = false; if (filming()) backAshore(); }
/** Off to an area ('' = home). Everyone from your island who goes there meets up in the same one. sea: aboard the ship. */
export function travel(id: string, haze = '', sea = false): void {
  if (going || !game.island) return;
  if (AREA.test) { if (id === '' && AREA.leave) AREA.leave(); else toast('Doors work once the area is published'); return; }
  if (!NET.on || !NET.code) { toast('Areas need the online game'); return; }
  if (NET.away) { toast('You can sail again once you\'re back online'); return; }
  const up = delving() && !id, down = isDelve(id) && !delving(); AREA.fromCave = up;
  bound = id ? 'Sailing to ' + nameOf(id) + '…' : 'Sailing home to ' + game.island.name + '…';
  way = 'On the way to ' + (id ? isDelve(id) ? 'the next floor' : nameOf(id) : game.island.name) + '…'; // on foot, through a coloured door
  if (up) way = 'Back up to ' + game.island.name + '…'; if (down) way = 'Down into the dark…'; if (up || down) bound = way;
  if (game.hall) { toast('You can go once the town meeting is over'); return; }
  const n = ++trip; /* so the give-up timer of an earlier trip can't end this one */ going = true; voyage = sea && !!id; AREA.bySea = sea || !id && !up; /* you come home on the ship, unless you come up out of the cave */ closeModals(); hazeOf(haze); fade(true); NET.statT = 0; NET.stats();
  setTimeout(() => { if (going && n === trip) NET.connect(NET.code, game.island ? game.island.name : '', id); }, haze ? 620 : 300);
  setTimeout(() => { if (going && n === trip) stranded(); }, 15000);
}
/** On to another island, aboard the ship: a friend's, or your own from theirs. */
export function travelIsle(code: string, name: string): void {
  if (going || !game.island || !NET.on || NET.away) return; const n = ++trip; going = true; voyage = false; bound = way = 'Sailing to ' + name + '…'; AREA.bySea = true;
  closeModals(); hazeOf(''); fade(true); NET.statT = 0; NET.stats(); packUp(); game.hostId = null; // from here on a lost connection isn't one to this island
  setTimeout(() => { if (going && n === trip) NET.connect(code, name); }, 300);
  setTimeout(() => { if (going && n === trip) { leaveIsland(); toast('That took too long. Try again from the Islands menu.'); } }, 30000);
}
/** Home from an area: you see the ship sail off with you aboard first, unless there's no ship here (or you're indoors or in a boat). */
export function sailHome(): void {
  if (going || filming()) return; if (AREA.test || !AREA.land || !NET.on || !NET.code || NET.away || game.indoor || riding()) { travel(''); return; }
  closeModals(); sailOff(() => { travel(''); if (!going) backAshore(); });
}
export function goThrough(to: string, haze = ''): void {
  const a = areas.find(q => q.id === to); if (a && !AREA.test && !worldOpen(a, shownLv(game.P.level))) { toast(`${a.name} unlocks at level ${a.lv}`); return; }
  if (to === 'home') travel('', haze); else if (to) travel(to, haze); else toast('This way isn\'t open yet');
}

/* ---------- the places Sam knows, and the way home ---------- */
export const places = (): AreaRow[] => areas;
export async function loadPlaces(): Promise<void> { if (!NET.on) return; try { areas = ((await NET.api('/api/areas')) as AreaRow[]).sort((a, b) => (a.lv || 0) - (b.lv || 0)); } catch { /* keep the last list */ } }
/** The settings are opening: in an area they have the way home. */
function homeRow(): void { const b = $('#setHome'); b.classList.toggle('hide', !AREA.on); b.textContent = AREA.test ? 'Back to the maker' : delving() ? 'Leave the dungeon' : 'Sail home'; }
async function checkMaker(): Promise<void> {
  maker = false; if (NET.on && NET.token) try { maker = !!(await post('/api/maker/me')).maker; } catch { /* not a maker */ }
  $('#bMaker').classList.toggle('hide', !maker); $('#cMaker').classList.toggle('hide', !maker);
}
/** Opening the title screen: is this account a maker? */
export function titleShown(): void { fade(false); going = false; AREA.bySea = AREA.fromCave = false; void checkMaker(); void loadPlaces(); }
/** The maker is its own download: nobody else's phone ever loads it. */
async function openMaker(): Promise<void> {
  const b = $<HTMLButtonElement>('#bMaker'); b.disabled = true;
  try { (await import('../maker/maker')).openMaker(); } catch (e) { console.warn(e); toast('The world maker could not load. Try again.'); } finally { b.disabled = false; }
}
/** ?maker in the address: opens straight into it, or shows which account needs switching on. */
function makerPage(): void {
  $('#mkId').textContent = NET.pid || 'Sign in first'; openModal('mMaker');
  $('#mkCopy').onclick = async () => { try { await navigator.clipboard.writeText(NET.pid || ''); toast('Copied'); } catch { toast('Copy was blocked. Press and hold the ID instead.'); } };
}
export function exploreInit(): void {
  $('#bSettings').addEventListener('click', homeRow);
  $('#setHome').onclick = () => { closeModals(); sailHome(); };
  $('#bMaker').onclick = () => { void openMaker(); };
  if (/[?&]maker\b/.test(location.search)) void checkMaker().then(() => maker ? openMaker() : makerPage());
}
/** The welcome when you step into an area. */
export function greet(): void { if (AREA.doc) bigTitle(AREA.doc.name, AREA.doc.blurb); renderHUD(); const i = DB.islands()[NET.code]; if (i) i.last = Date.now(); }
