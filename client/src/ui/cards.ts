// Menus as big colour cards (hamilton 2026-12-27): treasures, fish, keys, mail, photos, friends and settings, in the look of the
// traits window. Styles are under "colour cards" in index.html.
import { ICON } from './icons';
import { CHAT_ART } from '../core/emoteart';
import { closeModals, openModal } from './modals';
import { words } from './room';

/** One card: what it stands for, its picture, its name and how many there are. */
export interface Card { k: string; pic: string; name: string; n?: number; c: string }
const HUES = ['#ff9fd2', '#ffad5a', '#5fd6c4', '#c39bff', '#ffd45e', '#7fdc77', '#8fb0ff', '#ff8a8f', '#dcc7a6', '#6cc3ff'];
export const hue = (i: number): string => HUES[i % HUES.length];
const el = (t: string, cls = '', html = ''): HTMLElement => { const e = document.createElement(t); if (cls) e.className = cls; e.innerHTML = html; return e; };
const svg = (d: string): string => `<svg viewBox="0 0 32 32" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
export const PICS: Record<string, string> = {
  mail: svg('<rect x="4" y="8" width="24" height="17" rx="3" fill="#fffaf0"/><path d="M5 10l11 9 11-9"/><circle cx="25" cy="8" r="4" fill="#ff5b6b"/>'),
  photos: ICON.camera,
  chat: CHAT_ART,
  friends: svg('<path d="M16 27C6 20 4 15 4 11.500 4 5 12 3.500 16 9.500 20 3.500 28 5 28 11.500 28 15 26 20 16 27z" fill="#ff7a90"/><path d="M9 11q.5-2 2.500-2.500" stroke="#fff"/>'),
  settings: svg('<path d="M13.600 3.500h4.800l.8 3.600 2.400 1.400 3.500-1.200 2.400 4.200-2.700 2.500v2.800l2.700 2.500-2.400 4.200-3.500-1.200-2.400 1.400-.8 3.600h-4.800l-.8-3.600-2.400-1.400-3.500 1.200-2.400-4.200 2.700-2.500v-2.800L4.500 11.500l2.400-4.200 3.500 1.200 2.400-1.400z" fill="#ffc93c"/><circle cx="16" cy="15.500" r="4.200" fill="#fff7e8"/>'),
  sound: svg('<path d="M5 12.500h5L17 6v20l-7-6.500H5z" fill="#ffc93c"/><path d="M21 12q3 4 0 8M25 9q5.500 7 0 14"/>'),
  lockon: svg('<ellipse cx="16" cy="24" rx="12" ry="4.500" fill="none" stroke="#ff3b3b" stroke-width="3"/><path d="M16 4c5 0 8 3.500 8 8.500V22c-2.500 1.500-5 2-8 2s-5.500-.5-8-2v-9.500C8 7.500 11 4 16 4z" fill="#7a5fc0"/><path d="M12 12.500l3 1.500M20 12.500l-3 1.500"/>'),
  fps: svg('<path d="M4 24a12.500 12.500 0 1 1 24 0z" fill="#fffaf0"/><path d="M16 22l6-8.500M8 19.500l2 .7M11 12.500l1.300 1.700M16 10v2"/><circle cx="16" cy="22" r="2.200" fill="#ff5b6b"/>'),
  notes: svg('<path d="M7 5h18a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H15l-6 5.500V22H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill="#fffaf0"/><path d="M10 11h12M10 16h7"/>'),
  bag: ICON.backpack,
  folk: svg('<circle cx="12" cy="11" r="5" fill="#ffd9b0"/><path d="M3.500 27c0-7 4-10 8.500-10s8.500 3 8.500 10z" fill="#5fcf52"/><circle cx="22.500" cy="13" r="4" fill="#d9925f"/><path d="M20 19c5-1.500 9 2 9 8h-8.500" fill="#ff7ac6"/>'),
  aim: svg('<circle cx="16" cy="16" r="11" fill="#ff7a80"/><circle cx="16" cy="16" r="6.500" fill="#fffaf0"/><circle cx="16" cy="16" r="2" fill="#ff5b6b"/><path d="M16 2.500v5M16 24.500v5M2.500 16h5M24.500 16h5"/>'),
};
/** What a menu shows when there's nothing in it. */
export const nothing = (pic: string, text: string): string => `<div class="cnone"><i class="cic">${pic}</i><p>${text}</p></div>`;

/** A menu of cards: tap one, and along the bottom is what it is and what you can do with it. */
export function cardMenu(id: string, title: string, pic: string, cards: Card[], foot: (k: string) => (Node | string)[], empty: string): HTMLElement {
  let box = document.getElementById(id);
  if (!box) { const b = box = el('div', 'modal hide'); b.id = id; document.getElementById('mShare')!.after(b); b.onclick = e => { if (e.target === b) closeModals(); }; }
  const y = box.querySelector('.cgrid2')?.scrollTop || 0, c = el('div', 'card cards'), h = el('h2', '', `<i class="cic">${pic}</i>`), x = el('button', 'x', '×'), grid = el('div', 'cgrid2'), bar = el('div', 'cfoot');
  h.append(title); x.setAttribute('aria-label', 'Close'); x.setAttribute('data-close', ''); c.append(x, h); box.replaceChildren(c);
  if (!cards.length) { c.insertAdjacentHTML('beforeend', nothing(pic, empty)); return box; }
  const me = box, show = (k: string) => { me.dataset.pick = k; for (const b of grid.children) { const on = (b as HTMLElement).dataset.card === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } bar.replaceChildren(...foot(k)); };
  for (const q of cards) {
    const b = el('button', 'ccard', `<i class="cic">${q.pic}</i>`), n = el('b'); n.textContent = q.name; b.append(n); (b as HTMLButtonElement).type = 'button'; b.dataset.card = q.k; b.style.setProperty('--c', q.c);
    if (q.n) { const u = el('u'); u.textContent = '×' + q.n; b.append(u); } b.onclick = () => show(q.k); grid.append(b);
  }
  grid.classList.toggle('few', cards.length < 5); c.append(grid, bar); show(cards.some(q => q.k === me.dataset.pick) ? me.dataset.pick! : cards[0].k); grid.scrollTop = y; return box;
}
/** The words at the left of the bottom bar. all: what the menu's other cards say there, so it keeps one height. */
export function says(name: string, about: string, all: string[] = []): HTMLElement { const d = el('div', 'csay'), b = el('b'), s = el('small', '', words(about, all)); b.textContent = name; d.append(b, s); return d; }
export const openCards = (box: HTMLElement): void => openModal(box.id);
/** The menus written out in index.html get their pictures here. */
for (const e of document.querySelectorAll<HTMLElement>('[data-pic]')) e.innerHTML = PICS[e.dataset.pic!];
