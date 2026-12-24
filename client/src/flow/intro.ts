/* Arriving in a new world (hamilton 2026-12-24: waking up on the beach is back). Your eyes open on the sand, you get to your
   feet, and then you build your character. From there it's Thomas: backpack, camera and map, and the dock (entities/thomas.ts). */
import { game } from '../core/state';
import { $, clamp } from '../core/util';
import { cam } from '../render/scene';
import { wake } from '../world/island';
import { groundY } from '../world/terrain';
import { openCustom } from '../ui/customizer';
import { hideGameUI } from './flow';

/** Seconds: eyes fully open, start getting up, on your feet. */
const OPEN = 3.1, RISE = 5.4, END = 6.6;
let t = 0;

export function intro(): void {
  hideGameUI(); game.mode = 'intro'; t = 0; const me = game.me!;
  me.pos.set(wake.x, groundY(wake.x, wake.y), wake.y); me.yaw = Math.atan2(-wake.x, -wake.y); // facing inland
  me.c.g.position.copy(me.pos); me.c.g.rotation.set(-Math.PI / 2, me.yaw, 0, 'YXZ'); if (me.c.tag) me.c.tag.visible = false;
  setLids(0); for (const s of ['#lids', '#skip']) $(s).classList.remove('hide');
}
function setLids(o: number): void { $('#lids').style.background = o <= 0 ? '#2a1830' : `radial-gradient(ellipse ${70 + o * 90}% ${o * 130}% at 50% 50%,transparent 0 92%,#2a1830 100%)`; }

export function updateIntro(dt: number): void {
  const me = game.me; if (!me) return; t += dt;
  // two slow blinks, then wide open
  setLids(t < 1 ? 0 : t < 1.6 ? (t - 1) / .6 * .45 : t < 1.9 ? .45 - (t - 1.6) / .3 * .45 : t < 2.3 ? 0 : t < OPEN ? (t - 2.3) / .8 : 1);
  const say = $('#say'), talking = t > 3.2 && t < RISE; say.classList.toggle('hide', !talking); if (talking) say.textContent = t < 4.3 ? 'Mmm… waves?' : 'Where… am I?';
  const up = clamp(t - RISE, 0, 1), e = up * up * (3 - 2 * up), { x, y, z } = me.pos;
  me.c.g.rotation.set(-Math.PI / 2 * (1 - e), me.yaw, 0, 'YXZ'); me.c.g.position.set(x, y + .3 * (1 - e) + Math.sin(e * Math.PI) * .4, z);
  // looking down on you, your head (toward the sea) at the top of the screen
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw); cam.position.set(x + fx * .5, y + 4 + Math.min(t, RISE) * .15, z + fz * .5); cam.up.set(fx, 0, fz); cam.lookAt(x + fx * .9, y, z + fz * .9);
  if (t > END) finishIntro();
}
/** Puts the screen and the camera back to normal, however the wake-up ended. */
export function clearIntro(): void { cam.up.set(0, 1, 0); for (const s of ['#lids', '#skip', '#say']) $(s).classList.add('hide'); }
function finishIntro(): void { clearIntro(); const me = game.me!; me.c.g.rotation.set(0, me.yaw, 0); me.c.g.position.copy(me.pos); openCustom(true); }
$('#skip').onclick = () => { if (game.mode === 'intro') finishIntro(); };
