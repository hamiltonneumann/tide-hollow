// The moment you level up (hamilton 2026-12-28: "Labels on both sides"): a gold badge with your new level pops up over your head in a burst of
// confetti. What you got is on its left, and everything the level opens is on its right. The button at the bottom goes straight to your traits or
// your reward. It never gets in the way of a fight: nothing but the button can be tapped, and the button waits until no enemy is after you.
import * as THREE from 'three';
import { game } from '../core/state';
import { $, esc } from '../core/util';
import { gW, gH } from '../core/screen';
import { shownLv } from '../save/profile';
import { cam } from '../render/scene';
import { sfx } from '../audio/sound';
import { inFight } from '../entities/combat';
import { openTraits, spFree } from './traits';
import { openRewards } from './rewards';
import { levelPlaces } from '../town/unlocks';
import { places } from '../area/explore';
import { worldsOpened } from '../core/worldlocks';
import { levelWares } from '../core/homewares';
import type { Reward } from '../core/rewards';

/** One thing a level opens, for the right side of the badge. */
export interface Unlock { n: string; /** what it still waits for besides the level */ wait?: string }
/** Everything going from one level to another opens besides the level rewards. Anything new that a level opens (worlds, things for your house) gets its line here, and shows up by itself. */
export const opensBetween = (from: number, to: number): Unlock[] => [...levelPlaces(from, to), ...worldsOpened(places(), from, to).map(w => ({ n: w.name })), ...levelWares(from, to)];
/** How long it stays, and how much longer for each label past the first two. The most labels on the right: the rest are counted. */
const LASTS = 4200, EACH = 600, MOST = 5, V = new THREE.Vector3();
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 16 2.5 12.5 3 8.5c.8-4.5 6.5-5.5 9-1.5 2.5-4 8.200-3 9 1.500.5 4-2 7.500-9 12.500z" fill="#ff4d5e" stroke="#3a2342" stroke-width="2.400"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.500 11V8a4.500 4.500 0 0 1 9 0v3" fill="none" stroke="#3a2342" stroke-width="2.800"/><rect x="4.500" y="10.500" width="15" height="10.500" rx="3" fill="#3a2342"/></svg>';
const COLS = ['#ff5d6c', '#ffd84a', '#5fd068', '#4d9bff', '#b06cff'];
const CONFETTI = Array.from({ length: 28 }, (_, i) => { const a = i * 2.4, r = 66 + i * 53 % 66; return `<i style="--x:${Math.round(Math.cos(a) * r * 1.25)}px;--y:${Math.round(Math.sin(a) * r * .7)}px;--r:${i * 40}deg;background:${COLS[i % COLS.length]}"></i>`; }).join('');

let el: HTMLElement | null = null, top: HTMLElement | null = null, side = 0, timer = 0, watch = 0, got = 0, well = false, won: Reward[] = [], open: Unlock[] = [];
function close(): void { clearTimeout(timer); clearInterval(watch); el?.remove(); el = top = null; got = 0; well = false; won = []; open = []; }
/** n: how many levels at once. healed: your health was topped up. rewards: what these levels gave you for the first time. more: everything else they open. */
export function levelUpShow(n: number, healed: boolean, rewards: Reward[], more: Unlock[] = []): void {
  const g = got + n, h = well || healed, w = [...won, ...rewards], o = [...open, ...more], was = !!el; close(); got = g; well = h; won = w; open = o; // a second one while the first is still up: they add up
  const last = won[won.length - 1], all: Unlock[] = [...won.map(r => ({ n: r.n })), ...open], shown = all.length > MOST ? all.slice(0, MOST - 1) : all, rest = all.length - shown.length;
  el = document.createElement('div'); el.id = 'lvUp'; el.setAttribute('role', 'status'); if (was) el.classList.add('again');
  el.innerHTML = `<div class="lvTop"><div class="lvBits" aria-hidden="true">${CONFETTI}</div><h2><span>Level up!</span> <b>${shownLv(game.P.level)}</b></h2>
<ul class="lvGot"><li class="p">+${got} point${got === 1 ? '' : 's'}</li>${well ? `<li class="h">${HEART}Refilled</li>` : ''}</ul>
<ul class="lvNew">${shown.map(u => u.wait ? `<li class="w">${LOCK}<span>${esc(u.n)}<small>Needs ${esc(u.wait)}</small></span></li>` : `<li>${esc(u.n)} unlocked</li>`).join('')}${rest ? `<li>+${rest} more</li>` : ''}</ul></div><button class="btn sun hide" type="button">Spend it now</button>`;
  const b = el.querySelector('button')!; if (last) b.textContent = 'See your reward'; else if (got > 1) b.textContent = 'Spend them now';
  b.addEventListener('click', () => { close(); if (last) openRewards(last.k); else openTraits(); });
  $('#app').append(el); top = el.querySelector('.lvTop'); side = 58 + Math.max(...[...el.querySelectorAll<HTMLElement>('ul')].map(u => u.offsetWidth)); levelUpTick(); sfx('yaybig', 1);
  const look = () => { if (game.mode !== 'play') { close(); return; } b.classList.toggle('hide', inFight() || !last && spFree() < 1); };
  look(); watch = window.setInterval(look, 250); timer = window.setTimeout(() => { if (!el) return; el.classList.add('out'); timer = window.setTimeout(close, 350); }, LASTS + EACH * Math.max(0, all.length - 1 + (well ? 1 : 0) - 1));
}
/** Keeps the badge over your head, and all of it on the screen. It's bigger on a big screen. */
export function levelUpTick(): void {
  if (!top || !game.me) return; game.me.c.head.getWorldPosition(V); V.y += .6; V.project(cam); const W = gW(), H = gH(), away = V.z > 1, k = Math.max(1, Math.min(1.5, H / 560));
  const x = away ? W / 2 : (V.x * .5 + .5) * W, y = away ? H * .35 : (-V.y * .5 + .5) * H, m = Math.min(side * k + 8, W / 2);
  top.style.transform = `translate(${Math.max(m, Math.min(W - m, x)).toFixed(1)}px,${Math.max(108 * k, Math.min(H - 120, y)).toFixed(1)}px) scale(${k.toFixed(2)})`;
}
