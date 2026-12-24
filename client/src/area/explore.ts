// Getting to areas and back: the list of published areas (Sailor Sam sails to them, world/voyage.ts), the compass home,
// doors between areas, and the world maker's own button
// (which only shows for an account the server knows as a maker).
import { Color } from 'three';
import { game } from '../core/state';
import { $, esc } from '../core/util';
import { NET } from '../net/room';
import { DB } from '../save/db';
import { openModal, closeModals } from '../ui/modals';
import { toast } from '../entities/critters';
import { renderHUD } from '../net/party';
import { hideLoad, showLoad } from '../ui/loading';
import { AREA } from './state';
import { tidyDoc } from './doc';
import { arrive, bigTitle } from './play';

export interface AreaRow { id: string; name: string; blurb: string }
let areas: AreaRow[] = [], maker = false;
const post = async (path: string, body: object = {}) => NET.api(path, { token: NET.token, ...body });

/** Puts an area under your feet: the caller builds the scene right after (loadIsland). */
export function setArea(id: string, doc: unknown, test = false): void { AREA.on = true; AREA.id = id; AREA.doc = tidyDoc(doc); AREA.rev++; AREA.test = test; }

let going = false, trip = 0;
/** Where you're off to, for the loading screen. */
let bound = '';
const fade = (on: boolean) => { const hazy = on && $('#fadeBlk').classList.contains('haze'); $('#fadeBlk').classList.toggle('on', hazy); if (on && !hazy) showLoad(bound); else hideLoad(); };
/** The screen fades through the door's haze, or to the loading screen for anything else. */
function hazeOf(col: string): void { const f = $('#fadeBlk'); f.classList.toggle('haze', !!col); if (col) f.style.setProperty('--hz', '#' + new Color(col).lerp(new Color('#ffffff'), .55).getHexString()); }
/** The trip is over, one way or another. */
export function arrived(): void { going = false; fade(false); if (AREA.on) arrive(); refreshButton(); }
/** Off to an area ('' = home). Everyone from your island who goes there meets up in the same one. */
export function travel(id: string, haze = ''): void {
  if (going || !game.island) return;
  if (AREA.test) { if (id === '' && AREA.leave) AREA.leave(); else toast('Doors work once the area is published'); return; }
  if (!NET.on || !NET.code) { toast('Areas need the online game'); return; }
  bound = id ? 'Sailing to ' + (areas.find(a => a.id === id)?.name || 'somewhere new') + '…' : 'Sailing home to ' + game.island.name + '…';
  if (game.hall) { toast('You can go once the town meeting is over'); return; }
  const n = ++trip; /* so the give-up timer of an earlier trip can't end this one */ going = true; closeModals(); hazeOf(haze); fade(true); NET.statT = 0; NET.stats();
  setTimeout(() => { if (going && n === trip) NET.connect(NET.code, game.island ? game.island.name : '', id); }, haze ? 620 : 300);
  setTimeout(() => { if (going && n === trip) arrived(); }, 15000);
}
export function goThrough(to: string, haze = ''): void {
  if (to === 'home') travel('', haze); else if (to) travel(to, haze); else toast('This way isn\'t open yet');
}

/* ---------- the compass, only in an area: the way home ---------- */
const COMPASS = '<svg viewBox="0 0 32 32" fill="none" stroke="#3a2342" stroke-width="2.6" stroke-linejoin="round"><circle cx="16" cy="16" r="12" fill="#fff"/><path d="M21.5 10.5 18 18l-7.5 3.5L14 14z" fill="#ff6b5b"/></svg>';
export function refreshButton(): void { const b = document.getElementById('bExplore'); if (b) b.classList.toggle('hide', !AREA.on); }
export const places = (): AreaRow[] => areas;
export async function loadPlaces(): Promise<void> { if (!NET.on) return; try { areas = await NET.api('/api/areas'); } catch { /* keep the last list */ } refreshButton(); }
function render(): void {
  $('#exList').innerHTML = `<button class="arow home" data-area=""><b>${AREA.test ? 'Back to the world maker' : 'Sail back to ' + esc(game.island ? game.island.name : 'your island')}</b><small>${AREA.test ? 'Stop testing' : 'You keep everything you\'ve found'}</small></button>`;
}
async function checkMaker(): Promise<void> {
  maker = false; if (NET.on && NET.token) try { maker = !!(await post('/api/maker/me')).maker; } catch { /* not a maker */ }
  $('#bMaker').classList.toggle('hide', !maker);
}
/** Opening the title screen: is this account a maker? */
export function titleShown(): void { fade(false); going = false; void checkMaker(); void loadPlaces(); }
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
  const b = document.createElement('button'); b.className = 'round hide'; b.id = 'bExplore'; b.title = 'Sail home'; b.setAttribute('aria-label', 'Sail home'); b.innerHTML = COMPASS; $('#side').prepend(b);
  b.onclick = () => { render(); openModal('mExplore'); };
  $('#exList').addEventListener('click', e => { const r = (e.target as Element).closest<HTMLElement>('[data-area]'); if (r) { closeModals(); travel(r.dataset.area!); } });
  $('#bMaker').onclick = () => { void openMaker(); };
  if (/[?&]maker\b/.test(location.search)) void checkMaker().then(() => maker ? openMaker() : makerPage());
}
/** The welcome when you step into an area. */
export function greet(): void { if (AREA.doc) bigTitle(AREA.doc.name, AREA.doc.blurb); renderHUD(); const i = DB.islands()[NET.code]; if (i) i.last = Date.now(); }
