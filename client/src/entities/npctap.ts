/* Tap an islander to talk (hamilton 2026-12-17): when you're close by, tapping or clicking Thomas himself starts the chat,
   whatever you're holding and whichever side of the screen he's on. Tapping him from far away does what a tap always did. */
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { cam } from '../render/scene';
import { V } from './critters';
import { talkThomas } from './thomas';
import { onFigure } from '../core/util';

/** How close (in metres) you need to be for a tap on an islander to start a chat (the "talk to" prompt shows at 2.4). */
export const NPC_TAP_RANGE = 3.6;

/** The islander under game point g (from gp()) who is close enough to chat to, if any. */
export function npcAt(g: { x: number; y: number }): { talk: () => void } | null {
  const th = game.thomas, me = game.me;
  if (!th || !me || game.mode !== 'play' || game.paused || game.indoor || game.hall || game.mapOpen) return null;
  if (!th.c.g.visible || th.flee > 0) return null;
  if (Math.hypot(th.pos.x - me.pos.x, th.pos.z - me.pos.z) > NPC_TAP_RANGE) return null;
  const top = (th.c.h || .9) * 1.15, w = gW(), hh = gH();
  V.set(th.pos.x, th.c.g.position.y, th.pos.z).project(cam);
  if (V.z > 1) return null; /* behind the camera */
  const fx = (V.x * .5 + .5) * w, fy = (-V.y * .5 + .5) * hh;
  V.set(th.pos.x, th.c.g.position.y + top, th.pos.z).project(cam);
  const hx = (V.x * .5 + .5) * w, hy = (-V.y * .5 + .5) * hh;
  return onFigure(g.x, g.y, fx, fy, hx, hy) ? { talk: talkThomas } : null;
}
