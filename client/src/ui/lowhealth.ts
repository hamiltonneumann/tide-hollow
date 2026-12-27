// Nearly knocked out: the edges of the screen glow red and beat like a heart, stronger and faster the less health you have
// (hamilton 2026-12-27). It sits under the health card and the buttons, and quiets down once nobody is after you.
import { game } from '../core/state';
import { $ } from '../core/util';
import { lowHealth } from '../core/lowhealth';
import { inPeace } from '../area/state';
import { combat, inFight } from '../entities/combat';
import { HP_BASE } from '../net/party';

let danger = -1e9, hpWas = 0, shown = '', anim: Animation | null = null;

export function lowHealthTick(): void {
  const P = game.P, me = game.me, max = P.hpMax || HP_BASE, hp = P.hp ?? max, on = !!me && game.mode === 'play' && combat.ME.ko <= 0 && !game.hall;
  if (hp < hpWas || on && inFight() && !inPeace(me!.pos.x, me!.pos.z)) danger = game.T; hpWas = hp;
  const { k, beat } = on ? lowHealth(hp, max, game.T - danger) : { k: 0, beat: 0 }, key = k.toFixed(2) + '|' + beat.toFixed(2); if (key === shown) return; shown = key;
  const el = $('#lowHp'); el.style.opacity = k.toFixed(2); el.classList.toggle('on', k > 0);
  if (k > 0) { anim = el.firstElementChild!.getAnimations()[0] || null; anim?.updatePlaybackRate(beat); } // the same beat at another speed, so it never jumps
}
