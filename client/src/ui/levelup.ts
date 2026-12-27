// The moment you level up: big words, rays behind you, what you got, and a button straight to your traits. It never gets in
// the way of a fight: nothing but the button can be tapped, and the button waits until no enemy is after you.
import { game } from '../core/state';
import { $ } from '../core/util';
import { shownLv } from '../save/profile';
import { sfx } from '../audio/sound';
import { inFight } from '../entities/combat';
import { openTraits, spFree } from './traits';
import { openRewards } from './rewards';
import type { Reward } from '../core/rewards';

const LASTS = 4200;
let el: HTMLElement | null = null, timer = 0, watch = 0, got = 0, won: Reward[] = [];
function close(): void { clearTimeout(timer); clearInterval(watch); el?.remove(); el = null; got = 0; won = []; }
/** n: how many levels at once. healed: your health was topped up. rewards: what these levels gave you for the first time. */
export function levelUpShow(n: number, healed: boolean, rewards: Reward[]): void {
  const more = got + n, all = [...won, ...rewards], was = !!el; close(); got = more; won = all; // a second one while the first is still up: the points add up
  const L = shownLv(game.P.level), last = won[won.length - 1];
  el = document.createElement('div'); el.id = 'lvUp'; el.setAttribute('role', 'status'); if (was) el.classList.add('again');
  el.innerHTML = `<i class="rays" aria-hidden="true"></i><h2>Level ${L}</h2><p class="lvGot"><span>+${got} skill point${got === 1 ? '' : 's'}</span>${healed ? '<span>Health refilled</span>' : ''}${won.map(r => `<span class="rw">${r.n} unlocked!</span>`).join('')}</p><button class="btn sun hide" type="button">Spend it now</button>`;
  const b = el.querySelector('button')!; if (last) b.textContent = 'See your reward'; else if (got > 1) b.textContent = 'Spend them now';
  b.addEventListener('click', () => { close(); if (last) openRewards(last.k); else openTraits(); });
  $('#app').append(el); sfx('yaybig', 1);
  const look = () => { if (game.mode !== 'play') { close(); return; } b.classList.toggle('hide', inFight() || !last && spFree() < 1); };
  look(); watch = window.setInterval(look, 250); timer = window.setTimeout(() => { if (!el) return; el.classList.add('out'); timer = window.setTimeout(close, 350); }, LASTS);
}
