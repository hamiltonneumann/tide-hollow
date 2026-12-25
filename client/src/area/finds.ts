// Finding things (hamilton 2026-12-24): the little treasures lying about an area, the pouch you keep them in, and taking
// one out again. Everyone sees the same treasures in the same places and can each pick up their own, so nobody has to
// race a friend for them and nothing has to be sent.
import { tally } from '../save/life';
import * as THREE from 'three';
import { game } from '../core/state';
import { store } from '../save/store';
import { islandG } from '../world/island';
import { view } from '../camera/view';
import { groundY, isSwim } from '../world/terrain';
import { walkable } from '../world/grid';
import { toast } from '../entities/critters';
import { resolve } from '../entities/player';
import { gainCoins, popText } from '../entities/combat';
import { sfx } from '../audio/sound';
import { renderBag } from '../ui/inventory';
import { closeModals, openModal } from '../ui/modals';
import { FINDS, POUCH, dice, findIcon, findName, findOf, findPrice, pickFind, tidyPicked, type FindSpot } from '../core/finds';
import { AREA, NO_WATER, waterAt } from './state';

/* ---------- the pouch: trying an area out has one of its own, so a test never touches your real things ---------- */
let testPouch: Record<string, number> = {}, testPicked: Record<string, number> = {};
const pouch = (): Record<string, number> => AREA.test ? testPouch : (game.P.finds ||= {});
const picked = (): Record<string, number> => AREA.test ? testPicked : ((game.P as any).picked ||= {});
const save = () => { if (!AREA.test) store.set('th_player', game.P); };
/** Starting a fresh test: an empty pouch, and everything back where it lay. */
export function resetFinds(): void { testPouch = {}; testPicked = {}; tidy(); }
/** How many you have, of one kind ('t:shell') or of everything. */
export const findCount = (code?: string): number => code ? pouch()[code] || 0 : Object.values(pouch()).reduce((s, n) => s + n, 0);
export function addFind(code: string): boolean { const p = pouch(); if (!findOf(code) || (p[code] || 0) >= POUCH) return false; p[code] = (p[code] || 0) + 1; save(); renderBag(); return true; }
export function takeFind(code: string): boolean { const p = pouch(); if (!p[code]) return false; if (--p[code] <= 0) delete p[code]; save(); renderBag(); return true; }

/* ---------- lying about ---------- */
interface Lying { id: string; k: string; g: THREE.Sprite; x: number; y: number; z: number; back: number }
const lying = new Map<string, Lying>(), mats: Record<string, THREE.SpriteMaterial> = {};
/** A treasure's own picture with a white edge round it, standing up on the ground and always facing you. */
function matOf(k: string): THREE.SpriteMaterial {
  if (mats[k]) return mats[k]; const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const t = new THREE.CanvasTexture(cv), m = mats[k] = new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: .3, opacity: 0 }), art = findOf(k)!.art, img = new Image();
  img.onload = () => { cv.getContext('2d')!.drawImage(img, 0, 0, 128, 128); t.needsUpdate = true; m.opacity = 1; };
  img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-3 -3 38 38" stroke-linejoin="round" stroke-linecap="round"><g stroke="#fff" stroke-width="6.500">${art.replace(/stroke(-width)?="[^"]*"/g, '')}</g><g stroke="#3a2342" stroke-width="2.200">${art}</g></svg>`);
  return m;
}
/** Dry ground you can stand on, with nothing in the way. */
export function clear(x: number, z: number): boolean {
  if (!walkable(x, z) || isSwim(x, z)) return false; const y = groundY(x, z), w = waterAt(x, z); if (w !== NO_WATER && w > y - .02) return false;
  if (Math.max(Math.abs(groundY(x + .5, z) - y), Math.abs(groundY(x, z + .5) - y)) > .6) return false;
  const [a, b] = resolve(x, z, .5); return Math.hypot(a - x, b - z) < .01;
}
const idOf = (s: FindSpot, n: number) => (game.P.kitCode || '') + '/' + (AREA.id || 'test') + '/' + s.i + '#' + n;
function lay(s: FindSpot, n: number, id: string): void {
  // the clock is in the dice, so what lies here (and where) changes about as often as it comes back
  const r = dice(s.i + n + ':' + Math.floor(Date.now() / (s.back * 60e3))); r(); const k = 't:' + pickFind(s.k, r()).k;
  for (let t = 0; t < 14; t++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * s.rad, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (!clear(x, z) || Math.abs(groundY(x, z) - groundY(s.x, s.z)) > 3 || [...lying.values()].some(q => Math.hypot(q.x - x, q.z - z) < 1)) continue;
    const g = new THREE.Sprite(matOf(k)); g.scale.setScalar(.72); const y = groundY(x, z); g.position.set(x, y + .4, z); islandG.add(g); lying.set(id, { id, k, g, x, y, z, back: s.back }); return;
  }
}
function lift(q: Lying): void { islandG.remove(q.g); lying.delete(q.id); }
function tidy(): void { for (const q of [...lying.values()]) lift(q); }
let look = 0, where = '';
/** Sets out what's near you, and picks up what you walk over. */
export function findsTick(dt: number): void {
  const doc = AREA.on ? AREA.doc : null, me = game.me, here = doc ? AREA.id + ':' + AREA.rev + ':' + AREA.test : ''; if (here !== where) { where = here; look = 0; tidy(); if (!AREA.test) (game.P as any).picked = tidyPicked((game.P as any).picked); }
  if (!doc || !me || game.mode !== 'play') { if (lying.size) tidy(); return; }
  if ((look -= dt) <= 0) {
    look = .7; const now = Date.now(), gone = picked();
    for (const s of doc.finds) {
      const d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z) - s.rad;
      for (let n = 0; n < s.n; n++) { const id = idOf(s, n), q = lying.get(id); if (q) { if (d > 60) lift(q); } else if (d < 48 && !(gone[id] > now)) lay(s, n, id); }
    }
  }
  for (const q of [...lying.values()]) {
    const d = Math.hypot(q.x - me.pos.x, q.z - me.pos.z), beat = game.T * 2.2 + q.x; q.g.visible = d < 48 && !(view.low > .6 && d < 1.2);
    q.g.position.y = q.y + .42 + Math.sin(beat) * .05; q.g.scale.setScalar(.72 + Math.max(0, Math.sin(beat * 1.5) - .8) * .5);
    if (d < .95 && Math.abs(me.pos.y - q.y) < 1.2) take(q);
  }
}
let fullT = 0;
function take(q: Lying): void {
  if (!addFind(q.k)) { if (performance.now() - fullT > 6000) { fullT = performance.now(); toast('You can\'t carry any more of those. A merchant will buy them.'); } return; }
  tally('finds'); picked()[q.id] = Date.now() + q.back * 60e3; save(); popText(findName(q.k), q.x, q.y + 1.9, q.z, 'found'); sfx('blip' + (findPrice(q.k) >= 30 ? 5 : 2), .8); if (findPrice(q.k) >= 30) { sfx('pop', .8, 1.4, .1); toast('A rare find: ' + findName(q.k) + '!'); } lift(q);
}

/* ---------- looking at your treasures ---------- */
let box: HTMLElement | null = null;
const el = (t: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/** The treasures you have, in the order of the list. */
export const findsHeld = (): string[] => FINDS.map(f => 't:' + f.k).filter(k => findCount(k));
export function openFinds(): void {
  if (!box) { box = el('div', 'modal hide'); box.id = 'mFinds'; document.getElementById('mShare')!.after(box); box.onclick = e => { if (e.target === box) closeModals(); }; }
  const c = el('div', 'card'), x = el('button', 'x', '×'), list = el('div', 'shlist'); x.setAttribute('aria-label', 'Close'); x.setAttribute('data-close', '');
  for (const k of findsHeld()) { const r = el('div', 'shrow'), i = el('i'), t = el('div', 'sht'), n = findCount(k); i.innerHTML = findIcon(k); t.append(el('b', '', findName(k) + (n > 1 ? ' ×' + n : '')), el('small', '', 'Worth ' + findPrice(k) + ' coins' + (n > 1 ? ' each' : ''))); r.append(i, t); list.append(r); }
  if (!list.childNodes.length) list.append(el('p', '', 'No treasures yet.'));
  c.append(x, el('h2', '', 'Treasures'), el('p', 'fbn', 'Merchants buy these.'), list); box.replaceChildren(c); openModal('mFinds');
}
/** Sells every treasure at the going prices. */
export function sellFinds(price: (k: string) => number): number { let sum = 0; for (const k of findsHeld()) { sum += price(k) * findCount(k); delete pouch()[k]; } if (sum) gainCoins(sum); save(); renderBag(); return sum; }
