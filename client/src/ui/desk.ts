// The town hall desk (hamilton 2026-12-27): no window. Whoever works there fills the left of the screen (Thomas,
// until somebody has the job), and what you can do is beside them. The menu's own pages are in world/permits.ts.
import { game } from '../core/state';
import { ICON } from './icons';
import { PICS } from './cards';
import { words } from './room';
import { closeUp } from '../camera/talkcam';
import { keeperHere } from '../town/village';
import { HALLR } from '../world/terrain';

const $ = (id: string): HTMLElement => document.getElementById(id)!;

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
