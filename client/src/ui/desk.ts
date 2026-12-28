// The town hall desk (hamilton 2026-12-27): no window. Whoever works there fills the left of the screen (Thomas,
// until somebody has the job), and what you can do is beside them. The menu's own pages are in world/permits.ts.
import { game } from '../core/state';
import { esc } from '../core/util';
import type { Ask } from '../core/unlocks';
import { ICON } from './icons';
import { PICS } from './cards';
import { words } from './room';
import { closeUp } from '../camera/talkcam';
import { keeperHere } from '../town/village';
import { HALLR } from '../world/terrain';

const $ = (id: string): HTMLElement => document.getElementById(id)!;
/** Something you can take from the desk. held: it's in your pockets. */
export interface Thing { k: string; pic: string; name: string; about: string; held?: boolean; /** still locked: everything it asks for */ lock?: Ask[] }

const open = (): boolean => !$('mTown').classList.contains('hide');
const atDesk = (): boolean => !!game.me && !!game.indoor && game.RM === HALLR && !game.hall;
const clerk = () => atDesk() ? keeperHere() : null;
/** Whose name is on the pill, or what the page is called when nobody is there. */
export const deskName = (title: string): string => { const n = clerk(); return n ? n.d.name + ', town clerk' : title; };
/** all: everything the page can say, so the list under it stays put. */
export const deskSays = (text: string, all: string[] = []): void => { $('twSay').innerHTML = words(text, all); };
/** The menu comes up: its buttons get their pictures, which aren't all there yet when the page loads. */
export function deskOpen(): void { for (const i of $('twMain').querySelectorAll<HTMLElement>('[data-ic]')) i.innerHTML = PICS[i.dataset.ic!] || ICON[i.dataset.ic!]; }
/** Every frame: the camera stays with them while the menu is up. */
export function deskTick(): void { const n = open() && clerk(); if (n) closeUp(n, { menu: open }); }

/** In place of a locked building's picture. */
const LOCK = '<svg viewBox="0 0 32 32" stroke-linejoin="round" stroke-linecap="round"><g fill="none"><path d="M10 15v-4.5a6 6 0 0 1 12 0V15" stroke="#8b8590" stroke-width="6.4"/><path d="M10 15v-4.5a6 6 0 0 1 12 0V15" stroke="#cfcad3" stroke-width="2.6"/></g><rect x="4.5" y="13.5" width="23" height="16" rx="5" fill="#cfcad3" stroke="#8b8590" stroke-width="2.2"/><circle cx="16" cy="20.4" r="2.3" fill="#8b8590"/><path d="M16 21v3.6" stroke="#8b8590" stroke-width="2.4"/></svg>';
const shut = (t: Thing): boolean => !!t.lock && !t.held;
/** A page of things to take: tap one to hear about it, then take it. */
export function deskThings(page: string, things: Thing[]): void {
  const box = $(page), grid = box.querySelector<HTMLElement>('.dgrid')!, q = things.find(t => t.k === box.dataset.at) || things[0]; if (!q) return;
  box.dataset.at = q.k; const y = grid.scrollTop;
  grid.innerHTML = things.map(t => `<button class="dtile${t === q ? ' on' : ''}${shut(t) ? ' shut' : ''}" type="button" data-pick="${esc(t.k)}" aria-pressed="${t === q}"><i${shut(t) ? ' role="img" aria-label="Locked"' : ''}>${shut(t) ? LOCK : t.pic}</i><b>${esc(t.name).replace('lestone', 'le&shy;stone')}</b>${t.held ? '<u aria-hidden="true">✓</u>' : ''}</button>`).join(''); grid.scrollTop = y;
  box.querySelector('.dact')!.innerHTML = q.held ? `<button class="btn sun" type="button" data-back="${esc(q.k)}">Put it back</button>` : `<button class="btn leaf" type="button" data-take="${esc(q.k)}" ${shut(q) ? 'disabled' : ''}>${shut(q) ? 'Locked' : 'Take it'}</button>`;
  // a page with locked things keeps a line for what they ask for
  box.querySelector('.dneeds')?.remove(); const locked = things.filter(shut), asks = (t: Thing) => t.lock!.map(a => `<li class="${a.ok ? 'ok' : ''}">${a.ok ? '✓ ' : ''}${esc(a.t)}</li>`).join('');
  if (locked.length) box.querySelector('.dfoot')!.insertAdjacentHTML('beforebegin', `<div class="dneeds room">${locked.map(t => `<ul class="gh" aria-hidden="true">${asks(t)}</ul>`).join('')}${shut(q) ? `<ul class="dneed">${asks(q)}</ul>` : ''}</div>`);
  const about = (t: Thing) => t.name + '. ' + (t.held ? 'It\'s in your pockets.' : t.about); if (!box.classList.contains('hide')) deskSays(about(q), things.map(about));
}
