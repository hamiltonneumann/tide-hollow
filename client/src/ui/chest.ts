// The chest in your house, and its window: what's in it on the left, what you're carrying on the right, and a tap moves a thing
// across. The rules are core/chest.ts. Only your own chest opens; in anybody else's house it's furniture.
import * as THREE from 'three';
import { game } from '../core/state';
import { esc } from '../core/util';
import { CHEST, chestCount, chestFree, pour, takeFrom, tidyChest, type Chest, type Stored } from '../core/chest';
import { wears } from '../core/wear';
import { rankOf, rarityOf, upOut } from '../core/rarity';
import { FRUIT } from '../entities/fruit';
import { myId } from '../town/roles';
import { decorRoom, seatNear } from '../world/rooms';
import { INV_ALL, isItem, save } from '../save/profile';
import { doorSound, tapSound } from '../audio/sound';
import { bagFace, bagOf, equip, freeSlot, isCivic, isPack, nthOf, pullWear, renderBag, renderEq, slotOpen, takeItem, wearLine } from './inventory';
import { closeMap } from './islandmap';
import { closeModals, openModal } from './modals';
import { ICON, INAME, runeBadge } from './icons';
import { clash, isRune, runeOut, RUNES } from '../core/runes';
import { ARROWS, arrowsIn, pile } from '../core/arrows';
/** How many arrows are in a place of the chest. */
const quiver = (s: Stored | null | undefined): number => s ? arrowsIn([s.k], s.u, s.n) : 0;

const PIC = '<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 15c0-6 3-9 7-9h10c4 0 7 3 7 9z" fill="#c98046"/><path d="M4 15h24v12H4z" fill="#b5713c"/><path d="M9 6.500V27M23 6.500V27" stroke="#ffc93c" stroke-width="3"/><path d="M13 13h6v6h-6z" fill="#ffc93c"/></svg>';
const chest = (): Chest => { const c = game.P.chest; return c && c.length >= CHEST ? c : game.P.chest = tidyChest(c, isItem); };
/** The chest in the room you're in, if it's yours and you're next to it. */
export function chestNear(): boolean {
  const me = game.me, h = game.indoor?.h, r = decorRoom(); if (!me || !h || !r || h !== game.houses[myId()]) return false;
  const c = r.children.find(o => o.userData.furn === 'chest'); if (!c) return false;
  const d = Math.hypot(r.position.x + c.position.x - me.pos.x, r.position.z + c.position.z - me.pos.z), s = seatNear(); return d < 1.6 && !(s && Math.hypot(s.x - me.pos.x, s.z - me.pos.z) < d); // whichever is closer: the bed is right beside it
}

/** The lid swings up while the window is open. The game stands still behind it, so this runs by itself. */
let swing = 0;
function lid(open: boolean): void {
  const l = decorRoom()?.getObjectByName('lid') as THREE.Object3D | undefined; if (!l) return; const id = ++swing, from = l.rotation.x, to = open ? -1.7 : 0, t0 = performance.now();
  const tick = () => { if (id !== swing) return; const k = Math.min(1, (performance.now() - t0) / 260); l.rotation.x = from + (to - from) * (1 - (1 - k) * (1 - k)); if (k < 1) requestAnimationFrame(tick); }; tick();
}

/* ---------- moving things ---------- */
/** What's in slot i of your bag goes into the chest. Gives back what to say. */
function stow(i: number): string {
  const P = game.P, k = P.inv[i], c = chest(); if (!k) return ''; const name = INAME[k];
  if (isCivic(k)) return `The ${name.toLowerCase()} belongs outside, not in a chest`;
  if (k === 'fruit') {
    const at = c.findIndex(s => s?.k === 'fruit' && (s.n || 0) < FRUIT.max), j = at < 0 ? chestFree(c) : at; if (j < 0) return 'The chest is full';
    const { move, stay } = pour(P.fruit || 0, c[j]?.n || 0, FRUIT.max); c[j] = { k, n: (c[j]?.n || 0) + move }; P.fruit = stay; if (!stay) { P.inv[i] = null; if (P.eq === k) equip(null); } return 'Fruit put away';
  }
  if (isPack(k) && P.packInv?.some(Boolean)) return 'There are still things in that backpack. Wear it and take them out first';
  if (k === ARROWS) { // every pack at once, in with the ones already there
    const at = c.findIndex(s => s?.k === k), j = at < 0 ? chestFree(c) : at; if (j < 0) return 'The chest is full';
    const p = pile(quiver(c[j]) + arrowsIn([k], P.shot, P.bundles)); c[j] = { k, ...(p.bundles > 1 ? { n: p.bundles } : {}), ...(p.shot ? { u: p.shot } : {}) }; P.inv[i] = null; P.bundles = P.shot = 0; return 'Arrows put away';
  }
  const j = chestFree(c); if (j < 0) return 'The chest is full';
  const s: Stored = { k }; if (wears(k)) { const nth = nthOf(k, i), u = pullWear(k, nth), o = upOut(P.up, k, nth); P.up = o.up; if (u) s.u = u; if (o.lv) s.lv = o.lv; const e = runeOut(P.rune, k, nth); P.rune = e.m; if (e.r) s.rn = e.r; }
  if (isPack(k)) P.packInv = null; P.inv[i] = null; c[j] = s; if (P.eq === k) equip(null); if (k === 'map' && game.mapOpen) closeMap(); return name + ' put away';
}
/** What's in place j of the chest goes into your bag. c: another chest than your own (ui/haul.ts). */
export function takeOut(j: number, c: Chest = chest()): string {
  const P = game.P, s = c[j]; if (!s) return '';
  if (s.k === 'fruit' && P.inv.includes('fruit')) { const { move, stay } = pour(s.n || 0, P.fruit || 0, FRUIT.max); if (!move) return `You can only carry ${FRUIT.max} fruit`; P.fruit = (P.fruit || 0) + move; if (stay) c[j] = { k: 'fruit', n: stay }; else takeFrom(c, j); return 'Fruit in your bag'; }
  if (s.k === ARROWS) {
    const had = bagOf().includes(ARROWS), i = freeSlot(); if (!had && i < 0) return 'You have no room for it'; const p = pile(quiver(s) + arrowsIn(bagOf(), P.shot, P.bundles));
    if (!had) P.inv[i] = ARROWS; P.bundles = p.bundles; P.shot = p.shot; takeFrom(c, j); P.newI = (P.newI || []).filter(k => k !== ARROWS); return 'Arrows in your bag';
  }
  if (freeSlot() < 0) return 'You have no room for it'; // never straight onto your back, as from the ground: it's a tidy-up
  if (clash(P.rune, s.k, s.rn, bagOf().includes(s.k))) return `You already carry a ${INAME[s.k].toLowerCase()} with a rune`;
  if (s.k === 'fruit') P.fruit = s.n || 0; if (!takeItem(s.k, s.u, s.lv, s.rn)) return 'You have no room for it'; takeFrom(c, j); P.newI = (P.newI || []).filter(k => k !== s.k); /* you knew you had it */ return INAME[s.k] + ' in your bag';
}

/* ---------- the window ---------- */
export const place = (attr: string, face: { k: string; html: string; name: string; r: number | null } | null): string => face
  ? `<button type="button" class="slot full" ${attr}${face.r === null ? '' : ` data-r="${face.r}"`} aria-label="${esc(face.name)}" title="${esc(face.name)}">${face.html}</button>` : '<div class="slot" aria-hidden="true"></div>';
export function stored(s: Stored | null) {
  if (!s) return null; const r = wears(s.k) ? rankOf(s.lv || 0) : null;
  return { k: s.k, r, name: (r ? rarityOf(r).n + ' ' : '') + INAME[s.k] + (isRune(s.rn) ? ', ' + RUNES[s.rn].n.toLowerCase() + ' rune' : ''), html: ICON[s.k] + (isRune(s.rn) ? runeBadge(s.rn) : '') + (s.n || s.k === ARROWS ? `<i class="cnt">${s.k === ARROWS ? quiver(s) : s.n}</i>` : '') + (wears(s.k) ? wearLine(1 - (s.u || 0) / 100) : '') };
}
function draw(box: HTMLElement, say: string): void {
  const c = chest(), bag = Array.from({ length: INV_ALL }, (_, i) => i).filter(slotOpen);
  box.querySelector('#chN')!.textContent = `${chestCount(c)} of ${CHEST}`; box.querySelector('#chSay')!.textContent = say;
  box.querySelector('#chIn')!.innerHTML = c.map((s, j) => place(`data-out="${j}"`, stored(s))).join(''); const mine = box.querySelector<HTMLElement>('#chBag')!; mine.innerHTML = bag.map(i => place(`data-in="${i}"`, bagFace(i))).join('');
}
function make(): HTMLElement {
  const box = document.createElement('div'); box.id = 'mChest'; box.className = 'modal hide';
  box.innerHTML = `<div class="card cards"><button type="button" class="x" data-close aria-label="Close">×</button><h2><i class="cic">${PIC}</i>Your chest<small id="chN"></small></h2><div class="chcols"><section aria-label="In the chest"><h3>In the chest</h3><div id="chIn" class="chgrid"></div></section><section aria-label="Your bag"><h3>Your bag</h3><div id="chBag" class="chgrid"></div></section></div><p id="chSay" role="status"></p></div>`;
  document.getElementById('mShare')!.after(box); box.addEventListener('click', e => {
    if (e.target === box) { closeModals(); return; } const b = (e.target as Element).closest<HTMLElement>('[data-in],[data-out]'); if (!b) return;
    const said = b.dataset.in !== undefined ? stow(+b.dataset.in) : takeOut(+b.dataset.out!); save('chest', true); renderBag(); renderEq(); tapSound(); draw(box, said);
  });
  // however it's closed, the lid comes down
  new MutationObserver(() => { if (box.classList.contains('hide')) lid(false); }).observe(box, { attributes: true, attributeFilter: ['class'] }); return box;
}
export function openChest(): void { const box = document.getElementById('mChest') || make(); draw(box, 'Tap something to move it across'); openModal('mChest'); lid(true); doorSound(); }
