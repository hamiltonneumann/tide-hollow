// Buying a boat at the stand on a fishing dock (world/boatstand.ts; hamilton 2026-12-29): the window with the boats, and tying the new one up at one of the
// island's fishing docks. What there is, the levels and the prices are core/boatshop.ts.
import { game } from '../core/state';
import { BOAT_WARES, boatWare, moored, ownsBoat } from '../core/boatshop';
import { shownLv } from '../save/profile';
import { gainCoins } from '../entities/combat';
import { puff, toast } from '../entities/critters';
import { myId, srv } from '../town/roles';
import { isIslander } from '../world/townhall';
import { OBJ_COL, OBJ_MAX, OBJS, moorSpot } from '../world/objects';
import { sfx } from '../audio/sound';
import { store } from '../save/store';
import { cardMenu, openCards, says } from './cards';
import { cheer } from './cheer';
import { COIN, ICON, PADLOCK } from './icons';

const lv = (): number => shownLv(game.P.level), coins = (): number => game.P.coins || 0;
const mine = (k: string): boolean => ownsBoat(game.civic.own, game.civic.objs, myId(), k), out = (k: string): boolean => moored(game.civic.objs, myId(), k);
const colOf = (k: string): string => game.P.objC?.[k] || OBJS[k].c, COLS = () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 11].map(i => OBJ_COL[i]); // asked for when it's needed: objects.ts loads after this
/** Can you get a boat here? Only on an island of your own. */
export const boatsForSale = (): boolean => isIslander();
export function openBoatyard(): void { openCards(draw()); }
function draw(): HTMLElement {
  const box = cardMenu('mBoats', 'Boats for sale', ICON.o_motorboat, BOAT_WARES.map((b, i) => ({ k: b.k, pic: ICON['o_' + b.k] + (lv() < b.lv && !mine(b.k) ? PADLOCK : ''), name: OBJS[b.k].name, c: ['#ff9d8a', '#8fb0ff', '#5fd6c4'][i] })), foot, '');
  for (const b of BOAT_WARES) { const c = box.querySelector<HTMLElement>(`[data-card="${b.k}"]`)!, t = document.createElement('small'); if (mine(b.k)) t.textContent = out(b.k) ? 'In the water' : 'Yours'; else if (lv() < b.lv) { t.textContent = 'Level ' + b.lv; c.classList.add('shut'); } else { t.innerHTML = COIN; t.append(b.p.toLocaleString()); } c.append(t); }
  const purse = document.createElement('div'); purse.className = 'shc'; purse.innerHTML = COIN; purse.append(coins().toLocaleString()); box.querySelector('.card')!.append(purse); return box;
}
function foot(k: string): Node[] {
  const w = boatWare(k)!, name = OBJS[k].name, own = mine(k), here = out(k), shut = !own && lv() < w.lv, lack = own ? 0 : w.p - coins();
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sun'; b.disabled = here || shut || lack > 0;
  if (own) b.textContent = here ? 'It\'s yours' : 'Bring it here'; else if (shut) b.textContent = 'Level ' + w.lv; else { b.innerHTML = `<span>Buy</span><span class="shp">${COIN}${w.p.toLocaleString()}</span>`; } b.setAttribute('aria-label', own ? here ? name + ', in the water' : 'Bring the ' + name.toLowerCase() + ' here' : shut ? name + ', unlocks at level ' + w.lv : 'Buy the ' + name.toLowerCase() + ' for ' + w.p + ' coins');
  b.onclick = () => get(k);
  const text = here ? 'It\'s tied up on your island. To move it, dig it up, and the boat stand ties it up again for free' : own ? 'The boat stand is keeping it for you, and ties it up at a fishing dock for free' : shut ? `Unlocks at level ${w.lv}. You're level ${lv()}` : w.about + (lack > 0 ? `. You need ${lack.toLocaleString()} more coins` : '');
  const out_: Node[] = [says(name, text)]; if (!here && !shut) out_.push(paints(k)); return [...out_, b];
}
/** Its colour, picked before it's tied up. */
function paints(k: string): HTMLElement {
  const d = document.createElement('div'); d.className = 'paints';
  for (const c of COLS()) { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.classList.toggle('on', c === colOf(k)); b.setAttribute('aria-label', 'Color ' + c); b.onclick = () => { (game.P.objC ||= {})[k] = c; store.set('th_player', game.P); sfx('tap', .6, 1.2); for (const q of d.children) q.classList.toggle('on', q === b); }; d.append(b); } return d;
}
function get(k: string): void {
  const w = boatWare(k)!, own = mine(k); if (out(k) || (!own && (lv() < w.lv || coins() < w.p))) return;
  if ((game.civic.objs || []).length >= OBJ_MAX) { toast('The island has all the decorations it can hold'); return; }
  const at = moorSpot(k); if (!at) { toast('There\'s no room at your fishing docks. Build another one first'); return; }
  const was = coins(); if (!own) { gainCoins(-w.p); sfx('buy'); } srv({ t: 'obj', op: 'add', k, x: at.x, z: at.z, rot: at.rot, c: colOf(k), ...(own ? {} : { buy: 1 }) });
  sfx('yaybig', 1, 1, .15); puff(at.x, at.z, '#d9f3ff', 14); const box = draw(); cheer(box, { word: own ? 'It\'s here' : 'Purchased', pic: ICON['o_' + k], name: OBJS[k].name, note: 'Tied up at the fishing dock', rank: BOAT_WARES.indexOf(w) + 1, was, now: coins() });
}
/** The island's boats changed while the window is up. */
export function boatyardTick(): void { const b = document.getElementById('mBoats'); if (!b || b.classList.contains('hide')) { seen = ''; return; } const s = JSON.stringify([game.civic.own?.[myId()], (game.civic.objs || []).filter(o => boatWare(o.k)).length, coins()]); if (seen && s !== seen && !b.querySelector('.got')) draw(); if (!b.querySelector('.got')) seen = s; }
let seen = '';
