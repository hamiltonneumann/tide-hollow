// Getting to areas and back: the Explore button and its list, doors between areas, and the world maker's own button
// (which only shows for an account the server knows as a maker).
import { Color } from 'three';
import { game } from '../core/state';
import { $, esc } from '../core/util';
import { NET } from '../net/room';
import { DB } from '../save/db';
import { openModal, closeModals } from '../ui/modals';
import { toast } from '../entities/critters';
import { renderHUD } from '../net/party';
import { AREA } from './state';
import { tidyDoc } from './doc';
import { arrive, bigTitle } from './play';

export interface AreaRow { id: string; name: string; blurb: string }
let areas: AreaRow[] = [], maker = false;
const post = async (path: string, body: object = {}) => NET.api(path, { token: NET.token, ...body });

/** Puts an area under your feet: the caller builds the scene right after (loadIsland). */
export function setArea(id: string, doc: unknown, test = false): void { AREA.on = true; AREA.id = id; AREA.doc = tidyDoc(doc); AREA.rev++; AREA.test = test; }

let going = false, trip = 0;
const fade = (on: boolean) => $('#fadeBlk').classList.toggle('on', on);
/** The screen fades through the door's haze, or through the usual dark for anything else. */
function hazeOf(col: string): void { const f = $('#fadeBlk'); f.classList.toggle('haze', !!col); if (col) f.style.setProperty('--hz', '#' + new Color(col).lerp(new Color('#ffffff'), .55).getHexString()); }
/** The trip is over, one way or another. */
export function arrived(): void { going = false; fade(false); if (AREA.on) arrive(); refreshButton(); }
/** Off to an area ('' = home). Everyone from your island who goes there meets up in the same one. */
export function travel(id: string, haze = ''): void {
  if (going || !game.island) return;
  if (AREA.test) { if (id === '' && AREA.leave) AREA.leave(); else toast('Doors work once the area is published'); return; }
  if (!NET.on || !NET.code) { toast('Areas need the online game'); return; }
  if (game.hall) { toast('You can go once the town meeting is over'); return; }
  const n = ++trip; /* so the give-up timer of an earlier trip can't end this one */ going = true; closeModals(); hazeOf(haze); fade(true); NET.statT = 0; NET.stats();
  setTimeout(() => { if (going && n === trip) NET.connect(NET.code, game.island ? game.island.name : '', id); }, haze ? 620 : 300);
  setTimeout(() => { if (going && n === trip) arrived(); }, 15000);
}
export function goThrough(to: string, haze = ''): void {
  if (to === 'home') travel('', haze); else if (to) travel(to, haze); else toast('This way isn\'t open yet');
}

/* ---------- the button and the list ---------- */
const COMPASS = '<svg viewBox="0 0 32 32" fill="none" stroke="#3a2342" stroke-width="2.6" stroke-linejoin="round"><circle cx="16" cy="16" r="12" fill="#fff"/><path d="M21.5 10.5 18 18l-7.5 3.5L14 14z" fill="#ff6b5b"/></svg>';
export function refreshButton(): void { const b = document.getElementById('bExplore'); if (b) b.classList.toggle('hide', !(areas.length || AREA.on)); }
async function loadList(): Promise<void> { if (!NET.on) return; try { areas = await NET.api('/api/areas'); } catch { /* keep the last list */ } refreshButton(); }
function render(): void {
  const rows = areas.filter(a => a.id !== AREA.id).map(a => `<button class="arow" data-area="${esc(a.id)}"><b>${esc(a.name)}</b><small>${esc(a.blurb)}</small></button>`).join('');
  $('#exList').innerHTML = (AREA.on ? `<button class="arow home" data-area=""><b>${AREA.test ? 'Back to the world maker' : 'Back to ' + esc(game.island ? game.island.name : 'your island')}</b><small>${AREA.test ? 'Stop testing' : 'Return home'}</small></button>` : '') + (AREA.test ? '' : rows) || '<p class="muted">Nowhere to explore yet.</p>';
}
async function checkMaker(): Promise<void> {
  maker = false; if (NET.on && NET.token) try { maker = !!(await post('/api/maker/me')).maker; } catch { /* not a maker */ }
  $('#bMaker').classList.toggle('hide', !maker);
}
/** Opening the title screen: is this account a maker? */
export function titleShown(): void { fade(false); going = false; void checkMaker(); void loadList(); }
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
  const b = document.createElement('button'); b.className = 'round hide'; b.id = 'bExplore'; b.title = 'Explore'; b.setAttribute('aria-label', 'Explore'); b.innerHTML = COMPASS; $('#side').prepend(b);
  b.onclick = () => { render(); openModal('mExplore'); void loadList().then(render); };
  $('#exList').addEventListener('click', e => { const r = (e.target as Element).closest<HTMLElement>('[data-area]'); if (r) { closeModals(); travel(r.dataset.area!); } });
  $('#bMaker').onclick = () => { void openMaker(); };
  if (/[?&]maker\b/.test(location.search)) void checkMaker().then(() => maker ? openMaker() : makerPage());
}
/** The welcome when you step into an area. */
export function greet(): void { if (AREA.doc) bigTitle(AREA.doc.name, AREA.doc.blurb); renderHUD(); const i = DB.islands()[NET.code]; if (i) i.last = Date.now(); }
