// The town hall desk (hamilton 2026-12-27): no window. Whoever works there fills the left of the screen, or you do while
// nobody has the job, and what you can do is beside them. The menu's own pages are in world/permits.ts.
import { game } from '../core/state';
import { esc } from '../core/util';
import { ICON } from './icons';
import { PICS } from './cards';
import { closeUp } from '../camera/talkcam';
import { animChar } from '../entities/character';
import { keeperHere } from '../town/village';
import { HALLR } from '../world/terrain';

const $ = (id: string): HTMLElement => document.getElementById(id)!;
/** Something you can take from the desk. held: it's in your pockets. done: it already stands. */
export interface Thing { k: string; pic: string; name: string; about: string; held?: boolean; done?: boolean }

const open = (): boolean => !$('mTown').classList.contains('hide');
const atDesk = (): boolean => !!game.me && !!game.indoor && game.RM === HALLR && !game.hall;
const clerk = () => atDesk() ? keeperHere() : null;
/** Whose name is on the pill, or what the page is called when nobody works here. */
export const deskName = (title: string): string => { const n = clerk(); return n ? n.d.name + ', town clerk' : title; };
export const deskSays = (text: string): void => { $('twSay').textContent = text; };
/** The first thing they say. */
export const deskHello = (): string => clerk() ? 'What can I do for you?' : 'What does the island need?';
/** The menu comes up. With nobody behind the desk the picture is of you, so you turn round to face the room. */
export function deskOpen(): void {
  for (const i of $('twMain').querySelectorAll<HTMLElement>('[data-ic]')) i.innerHTML = PICS[i.dataset.ic!] || ICON[i.dataset.ic!];
  if (atDesk() && !clerk()) { game.me!.yaw = 0; game.me!.c.g.rotation.y = 0; }
}
/** Every frame: the camera stays with them while the menu is up. */
export function deskTick(dt: number): void {
  if (!open() || !atDesk()) return; const n = clerk(), me = game.me!;
  if (!n) animChar(me.c, dt, false, 0); closeUp(n || me, { menu: open, face: n ? undefined : 0 });
}

/** A page of things to take: tap one to hear about it, then take it. */
export function deskThings(page: string, things: Thing[]): void {
  const box = $(page), grid = box.querySelector<HTMLElement>('.dgrid')!, q = things.find(t => t.k === box.dataset.at) || things[0]; if (!q) return;
  box.dataset.at = q.k; const y = grid.scrollTop;
  grid.innerHTML = things.map(t => `<button class="dtile${t === q ? ' on' : ''}" type="button" data-pick="${esc(t.k)}" aria-pressed="${t === q}"><i>${t.pic}</i><b>${esc(t.name).replace('lestone', 'le&shy;stone')}</b>${t.held || t.done ? '<u aria-hidden="true">✓</u>' : ''}</button>`).join(''); grid.scrollTop = y;
  box.querySelector('.dact')!.innerHTML = q.held ? `<button class="btn sun" type="button" data-back="${esc(q.k)}">Put it back</button>` : `<button class="btn leaf" type="button" data-take="${esc(q.k)}" ${q.done ? 'disabled' : ''}>${q.done ? 'Already built' : 'Take it'}</button>`;
  if (!box.classList.contains('hide')) deskSays(q.name + '. ' + (q.held ? 'It\'s in your pockets.' : q.about));
}
