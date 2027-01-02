// What you can build, on a list beside you while a permit is in your hand (hamilton 2026-12-29): tap one, place it, and carry on with
// the next without going back to the town hall. The things on it come from world/permits.ts.
import { game } from '../core/state';
import { esc, $ } from '../core/util';
import type { Ask } from '../core/unlocks';
import { BUILDING, isPermit, PAPERS } from '../core/papers';
import { COIN, ICON, PADLOCK } from './icons';
import { costOf, keyOf, short, shortSays } from '../town/costs';
import { buildThings, consThings, permitHint } from '../world/permits';
import { cancelHousePlace, renderRot, startHousePlace } from '../world/houses';
import { OBJ_MAX, OBJ_OF } from '../world/objects';
import { myMember, srv } from '../town/roles';
import { shopKey } from '../core/villagers';
import { closed } from '../town/unlocks';
import { toast } from '../entities/critters';
import { tapSound } from '../audio/sound';
import { store } from '../save/store';

/** Something you can build. lock: still locked, and everything it asks for. */
export interface Thing { k: string; pic: string; name: string; about: string; lock?: Ask[] }

game.pick = null; game.list = false;
/** The permit in your hand, if you're out where it can be used. */
export const permitOut = (): string | null => isPermit(game.P.eq) && !!game.me && game.mode === 'play' && !game.indoor && !game.hall ? game.P.eq! : null;
const things = (): Thing[] => game.P.eq === BUILDING ? buildThings() : consThings();
const find = (k: string | null): Thing | undefined => k ? things().find(t => t.k === k && !t.lock && !short(keyOf(t.k))) : undefined;
let about = '', shown = '', next = 0;

/** The permit has just been taken out, or put away. */
export function permitHeld(): void { game.pick = null; if (permitOut()) openList(); else { game.list = false; sync(); } }
export function openList(): void { if (!permitOut()) return; cancelHousePlace(); game.list = true; about = ''; shown = ''; sync(); $('#bbGrid').scrollTop = 0; }
/** Is it tapped straight onto the ground? Everything on the building permit is, and digging up, which both permits have (hamilton 2026-12-29). */
const byHand = (k: string): boolean => game.P.eq === BUILDING || k === 'shovel';
/** Puts the list away and goes back to what you were placing, if there was something. */
export function closeList(): void { game.list = false; const t = find(game.pick); if (!t) game.pick = null; else if (!byHand(t.k) && !game.hp) begin(t.k); sync(); renderRot(); }
/** What the placing code calls something on the construction list. */
const kindOf = (k: string): string => k.startsWith('shop:') ? 'vilshop' : k.startsWith('vil:') ? 'vilhome' : k;
function begin(k: string, quiet = false): void {
  if (k.startsWith('shop:')) { if (closed(shopKey(k.slice(5)))) return; game.P.shopFor = k.slice(5); }
  if (k.startsWith('vil:')) game.P.vilFor = k.slice(4);
  if (k === 'house' && !myMember().ready) srv({ t: 'house_take' });
  store.set('th_player', game.P); startHousePlace(kindOf(k), quiet);
}
function choose(k: string): void {
  const t = things().find(q => q.k === k); if (!t) return;
  if (t.lock) { about = k; shown = ''; sync(); return; }
  if (short(keyOf(k))) { about = k; shown = ''; sync(); return; }
  if (OBJ_OF(k) && (game.civic.objs || []).length >= OBJ_MAX) { toast('This island has all the decorations it can hold'); return; }
  cancelHousePlace(); game.pick = k; game.list = false; tapSound();
  if (byHand(k)) permitHint(k); else begin(k);
  $('#cbList').dataset.k = ''; sync(); renderRot();
}
/** Something from the construction list was just built. Decorations you can have more of stay in hand; after anything else the list comes back. */
export function builtOne(kind: string, was: { tx: number; tz: number; rot: number }): void {
  if (!permitOut()) return; const more = OBJ_OF(kind) && kind !== 'o_statue' && kind !== 'o_cave' && (game.civic.objs || []).length < OBJ_MAX - 1 && !short(keyOf(kind));
  if (!more) { game.pick = null; openList(); return; }
  begin(kind, true); if (game.hp) Object.assign(game.hp, was);
}

/** What it costs, under its name. Digging up has no price at all. */
const price = (t: Thing): string => { if (t.k === 'shovel') return '<em></em>'; const n = costOf(keyOf(t.k)); return n ? `<em>${COIN}${n.toLocaleString()}</em>` : '<em>Free</em>'; };
function sync(): void {
  const k = permitOut(), box = $('#buildBox'), btn = $('#bBuild'), on = !!k && game.list && !game.paused, root = document.documentElement.classList;
  root.toggle('permit', !!k); root.toggle('listing', on); box.classList.toggle('hide', !on); btn.classList.toggle('hide', !k || on || game.paused); if (!k) return;
  if (!on) { const t = game.pick ? things().find(q => q.k === game.pick) : null, pic = t ? t.pic : ICON[k]; if (btn.dataset.k !== k + game.pick) { btn.dataset.k = k + game.pick; btn.innerHTML = pic; } return; }
  const list = things(), q = list.find(t => t.k === about), html = list.map(t => `<button class="dtile${t.k === (about || game.pick) ? ' on' : ''}${t.lock ? ' shut' : short(keyOf(t.k)) ? ' shut dear' : ''}" type="button" data-build="${esc(t.k)}"><i${t.lock ? ' role="img" aria-label="Locked"' : ''}>${t.lock ? PADLOCK : t.pic}</i><b>${esc(t.name).replace('lestone', 'le&shy;stone')}</b>${price(t)}</button>`).join('');
  const asks = (t: Thing): string => `<b>${esc(t.name)}</b> needs ` + t.lock!.map(a => `<span class="${a.ok ? 'ok' : ''}">${a.ok ? '✓ ' : ''}${esc(a.t)}</span>`).join(' ');
  // room for the longest it can say, so the list under it holds still (see ui/room.ts; these have little pills in them)
  const lacks = (t: Thing): string => `<b>${esc(t.name)}</b>: ${shortSays(short(keyOf(t.k)))}`;
  const say = `<div class="now">${q?.lock ? asks(q) : q && short(keyOf(q.k)) ? lacks(q) : 'Pick what to build, then place it.'}</div>` + list.filter(t => t.lock || short(keyOf(t.k))).map(t => `<div aria-hidden="true">${t.lock ? asks(t) : lacks(t)}</div>`).join('');
  if (shown === html + say) return; shown = html + say; $('#bbTitle').textContent = PAPERS[k]; $('#bbPic').innerHTML = ICON[k]; $('#bbSay').innerHTML = say; $('#bbGrid').innerHTML = html;
}
/** Every frame: keeps up with what's in your hand, and a few times a second with what the island has. */
export function buildListTick(): void {
  if (!permitOut()) { if (game.list || game.pick || document.documentElement.classList.contains('permit')) { game.list = false; game.pick = null; sync(); } return; }
  if (game.hp && game.P.eq === BUILDING) cancelHousePlace();
  if (performance.now() > next || game.list === $('#buildBox').classList.contains('hide')) { next = performance.now() + 300; sync(); }
}
$('#buildBox').addEventListener('click', e => { const t = e.target as Element; if (t.closest('#bbX')) { tapSound(); closeList(); return; } const b = t.closest<HTMLElement>('[data-build]'); if (b) choose(b.dataset.build!); });
$('#bBuild').onclick = () => { tapSound(); openList(); };
