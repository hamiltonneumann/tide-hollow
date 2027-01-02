// The window of the chest beside the cave: what you found in The Shifting Dungeon. A tap takes a thing out, as far as your bag has room, and
// nothing can go in. The rules are core/haul.ts.
import type * as THREE from 'three';
import { esc } from '../core/util';
import { haulCount } from '../core/haul';
import { findIcon, findName } from '../core/finds';
import { haul } from '../area/hauling';
import { addFind } from '../area/finds';
import { purse } from '../entities/combat';
import { save } from '../save/profile';
import { doorSound, tapSound } from '../audio/sound';
import { COIN } from './icons';
import { place, stored, takeOut } from './chest';
import { freeSlots, renderBag, renderEq } from './inventory';
import { closeModals, openModal } from './modals';

/** Takes one place of it. Gives back what to say, and whether anything moved. */
function take(at: string): { ok: boolean; say: string } {
  const h = haul();
  if (at === 'coins') { const n = h.coins; if (!n) return { ok: false, say: '' }; h.coins = 0; purse(n); return { ok: true, say: `${n.toLocaleString()} coin${n === 1 ? '' : 's'} in your purse` }; }
  if (h.finds[at]) { let n = 0; while (h.finds[at] > 0 && addFind(at)) { h.finds[at]--; n++; } if (!h.finds[at]) delete h.finds[at]; return { ok: n > 0, say: n ? findName(at) + ' in your pouch' : 'You can\'t carry any more of those' }; }
  const i = +at, was = JSON.stringify(h.items[i]); if (!h.items[i]) return { ok: false, say: '' };
  const c = h.items as (typeof h.items[number] | null)[], say = takeOut(i, c), ok = JSON.stringify(c[i]) !== was || c.length !== h.items.length; h.items = c.filter((s): s is typeof h.items[number] => !!s); return { ok, say };
}
function takeAll(): string {
  const h = haul(); if (!haulCount(h)) return 'There\'s nothing in it'; if (h.coins) take('coins'); for (const k of Object.keys(h.finds)) take(k);
  for (let i = h.items.length - 1; i >= 0; i--) take(String(i)); return haulCount(h) ? 'That\'s all you have room for' : 'You have it all';
}
function draw(box: HTMLElement, say: string): void {
  const h = haul(), n = haulCount(h), room = freeSlots();
  box.querySelector('#haN')!.textContent = room ? `${room} free place${room === 1 ? '' : 's'} in your bag` : 'Your bag is full'; box.querySelector('#haSay')!.textContent = say;
  const tiles = [...(h.coins ? [place('data-take="coins"', { k: 'coins', r: null, name: 'Coins', html: COIN + `<i class="cnt">${h.coins}</i>` })] : []),
    ...Object.entries(h.finds).map(([k, q]) => place(`data-take="${esc(k)}"`, { k, r: null, name: findName(k), html: findIcon(k) + `<i class="cnt">${q}</i>` })), ...h.items.map((s, i) => place(`data-take="${i}"`, stored(s)))];
  while (tiles.length < 16) tiles.push(place('', null)); box.querySelector('#haIn')!.innerHTML = tiles.join(''); box.querySelector<HTMLButtonElement>('#haAll')!.disabled = !n;
}
/** The cave whose chest is open. */
let from: THREE.Object3D | null = null;
const lid = (open: boolean): void => { const l = from?.getObjectByName('lid'); if (l) l.rotation.x = open ? -1.9 : 0; };
function make(): HTMLElement {
  const box = document.createElement('div'); box.id = 'mHaul'; box.className = 'modal hide';
  box.innerHTML = '<div class="card cards"><button type="button" class="x" data-close aria-label="Close">×</button><h2>Dungeon chest<small id="haN"></small></h2><div id="haIn" class="chgrid"></div><p id="haSay" role="status"></p><button type="button" id="haAll" class="btn sun">Take all</button></div>';
  document.getElementById('mShare')!.after(box); box.addEventListener('click', e => {
    if (e.target === box) { closeModals(); return; } const t = e.target as Element, b = t.closest<HTMLElement>('[data-take]'), all = t.closest('#haAll'); if (!b && !all) return;
    const said = all ? takeAll() : take(b!.dataset.take!).say; save('haul', true); renderBag(); renderEq(); tapSound(); draw(box, said);
  });
  new MutationObserver(() => { if (box.classList.contains('hide')) lid(false); }).observe(box, { attributes: true, attributeFilter: ['class'] }); return box; // however it's closed, the lid comes down
}
export function openHaul(g: THREE.Object3D): void { const box = document.getElementById('mHaul') || make(); from = g; draw(box, haulCount(haul()) ? 'Tap something to take it' : 'What you find in the dungeon waits for you here'); openModal('mHaul'); lid(true); doorSound(); }
