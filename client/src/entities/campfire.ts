// Cooking at a campfire (hamilton 2026-12-29): walk up to any fire out in the worlds, or a campfire you built at home, and press action. Grill the fish in your
// basket, or make a meal from fish, fruit and what you grew (core/meals.ts). What you make goes in the basket, and you can eat it there too.
import { game } from '../core/state';
import { AREA } from '../area/state';
import type { AreaObj } from '../area/doc';
import { groundY } from '../world/terrain';
import { sfx } from '../audio/sound';
import { bagOf, equip, renderBag } from '../ui/inventory';
import { store } from '../save/store';
import { cardMenu, hue, openCards, says, type Card } from '../ui/cards';
import { closeModals } from '../ui/modals';
import { puff, toast, V } from './critters';
import { inFight } from './combat';
import { cam } from '../render/scene';
import { gW, gH } from '../core/screen';
import { onFigure } from '../core/util';
import { addFish, eatBtn, fishCount, fishing, foodSays, takeFish } from './fishing';
import { BASKET, FISH, fishIcon, fishName, fishOf } from '../core/fish';
import { MEALS, mealOf, parts, plan } from '../core/meals';

/** Things with a fire you can cook on. */
export const FIRES = ['campfire', 'pirateflame', 'brazier', 'cookpot'];
interface Fire { k: string; x: number; z: number; d: number; s: number }
/** The fires here, looked up once: a world holds thousands of things. */
let of: unknown = null, had = -1, fires: AreaObj[] = [];
function firesOf(all: AreaObj[]): AreaObj[] { if (all !== of || all.length !== had) { of = all; had = all.length; fires = all.filter(o => FIRES.includes(o.k)); } return fires; }
/** The nearest fire, and how far off it is. */
export function fireNear(): Fire | null {
  const m = game.me; let best: Fire | null = null; if (!m || game.indoor || AREA.on && !AREA.doc) return null;
  for (const o of AREA.on ? firesOf(AREA.doc!.objs) : game.objList.filter(e => e.d.k === 'campfire').map(e => e.d as AreaObj)) { const d = Math.hypot(o.x - m.pos.x, o.z - m.pos.z) - .3 * (o.s || 1); if ((!best || d < best.d) && d < 4.2 && Math.abs(groundY(o.x, o.z) - m.pos.y) < 2.5) best = { k: o.k, x: o.x, z: o.z, d, s: o.s || 1 }; }
  return best;
}
/** The action button beside a campfire on your own island; out in the worlds it's areaTarget's (area/play.ts). */
export function fireTarget(): { area: true; nohit: true; label: string; act: () => void } | null { const f = AREA.on || game.hp || game.placing || fishing() ? null : fireNear(); return f && f.d < 2.2 ? { area: true, nohit: true, label: 'cook', act: openCampfire } : null; }
/** Just over its flames. */
export const fireTop = (f: Fire): number => groundY(f.x, f.z) + (f.k === 'brazier' ? 2.2 : f.k === 'pirateflame' ? 2.3 : 1.6) * f.s;
/** Is game point g on a fire you're standing by? For tapping the fire itself (npctap.ts). */
export function fireAt(g: { x: number; y: number }): boolean {
  const f = game.P.eq === 'camera' || fishing() || inFight() ? null : fireNear(); if (!f || f.d > 3) return false;
  const at = (y: number): [number, number] => { V.set(f.x, y, f.z).project(cam); return [(V.x * .5 + .5) * gW(), (-V.y * .5 + .5) * gH()]; }, y = groundY(f.x, f.z), a = at(y); if (V.z > 1) return false;
  return onFigure(g.x, g.y, ...a, ...at(y + 1.2 * f.s));
}
const FLAME = '<svg viewBox="0 0 32 32" fill="#ffb877" stroke="#dd7f2e" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 28.500 27 23M5 23l22 5.500" stroke="#a5713f" stroke-width="4"/><path d="M16 3c1 5 8 8 8 14.500a8 8 0 0 1-16 .5c0-3.500 2-5 3-7.500 1 1 1.700 2 2 3.500C15 11 16.500 7.500 16 3z"/><path d="M16 15c.5 2.500 3 3.500 3 6a3 3 0 0 1-6 0c0-2.500 2.500-3.500 3-6z" fill="#fff" stroke="none"/></svg>';

const fruit = (): number => bagOf().includes('fruit') ? game.P.fruit || 0 : 0;
function takeFruit(n: number): void {
  const P = game.P; if (!n) return; P.fruit = Math.max(0, (P.fruit || 0) - n);
  if (!P.fruit) { for (const a of [P.inv, P.packInv]) { const i = a ? a.indexOf('fruit') : -1; if (i >= 0) { a![i] = null; break; } } if (P.eq === 'fruit') equip(null); }
  store.set('th_player', P); renderBag();
}

/** How long it's over the fire, in milliseconds. */
const SIZZLE = 1000;
let cooking = 0;
export function openCampfire(): void { clearTimeout(cooking); cooking = 0; openCards(draw()); }
/** Over the fire for a moment, and only then does anything leave your bag: closing the window calls it off. */
function cook(from: string, to: string, fn: () => boolean): void {
  if (cooking) return; const box = document.getElementById('mCook')!, at = fireNear(); sfx('sizzle', 1);
  box.querySelector(`[data-card="${from}"]`)?.classList.add('hot'); for (const b of box.querySelectorAll<HTMLButtonElement>('.cfoot .btn, .ccard')) b.disabled = true;
  cooking = window.setTimeout(() => {
    cooking = 0; if (box.classList.contains('hide')) return;
    if (!fireNear()) { closeModals(); return; }
    if (fn()) { box.dataset.pick = to; sfx('pop', .8, 1.3); if (at) puff(at.x, at.z, '#fff3d6', 10); toast('You made: ' + fishName(to) + '!'); }
    draw(); box.querySelector('.ccard.on')?.classList.add('done');
  }, SIZZLE);
}
function draw(): HTMLElement {
  const b = game.P.fish || {}, raw = FISH.filter(f => b['f:' + f.k] > 0), done = FISH.filter(f => b['c:' + f.k] > 0), can = (k: string) => !plan(mealOf(k)!, b, fruit(), FISH).short;
  const card = (k: string, c: string): Card => ({ k, pic: fishIcon(k), name: fishName(k), n: b[k], c });
  const meals = MEALS.map(m => 'm:' + m.k), cards = [...raw.map((f, i) => card('f:' + f.k, hue([9, 2, 6, 5][i % 4]))), ...done.map(f => card('c:' + f.k, '#ffad5a')), ...meals.map(k => card(k, '#ffd45e'))];
  const box = cardMenu('mCook', 'Campfire', FLAME, cards, foot, '');
  // a meal you can't make yet, and have none of, is greyed out; you can still see what it takes
  for (const k of meals) if (!b[k] && !can(k)) box.querySelector(`[data-card="${k}"]`)!.classList.add('lack');
  box.querySelector('h2')!.append(Object.assign(document.createElement('small'), { textContent: `${fishCount()} of ${BASKET} in your basket` })); return box;
}
const btn = (label: string, about: string, fn: () => void, off = false): HTMLElement => { const e = document.createElement('button'); e.className = 'btn sun'; e.type = 'button'; e.textContent = label; e.disabled = off; e.setAttribute('aria-label', label + ' ' + about); e.onclick = fn; return e; };
function foot(k: string): Node[] {
  const have = game.P.fish?.[k] || 0, m = mealOf(k), out: Node[] = [];
  if (m) {
    const p = plan(m, game.P.fish || {}, fruit(), FISH), using = [...Object.entries(p.use).map(([f, n]) => fishName(f).toLowerCase() + (n > 1 ? ' ×' + n : '')), m.fruit && 'fruit' + (m.fruit > 1 ? ' ×' + m.fruit : '')].filter(Boolean).join(', ');
    out.push(says(fishName(k), foodSays(k) + '. ' + (p.short ? `Takes ${parts(m)}. You need ${parts(p.short)} more` : 'Uses ' + using)));
    // two of nothing but fruit still need a place in the basket; fish leave one behind
    const full = !m.fish && !m.crops && fishCount() >= BASKET;
    out.push(btn(full ? 'Basket full' : 'Cook', m.n.toLowerCase(), () => cook(k, k, () => { const q = plan(m, game.P.fish || {}, fruit(), FISH); if (q.short) return false; for (const [f, n] of Object.entries(q.use)) for (let i = 0; i < n; i++) takeFish(f); takeFruit(m.fruit); return addFish(k); }), !!p.short || full));
  } else {
    const q = fishOf(k)!, to = 'c:' + q.f.k; out.push(says(fishName(k), q.cooked ? foodSays(k) : `Cooked: ${foodSays(to)}`));
    const grill = (n: number) => () => cook(k, to, () => { let did = 0; while (did < n && takeFish(k)) { addFish(to); did++; } return did > 0; });
    if (!q.cooked) { out.push(btn('Cook', q.f.n.toLowerCase(), grill(1))); if (have > 1) out.push(btn('Cook all ' + have, q.f.n.toLowerCase(), grill(have))); }
  }
  if (have && fishOf(k)!.cooked) out.push(eatBtn(k, draw)); return out;
}
