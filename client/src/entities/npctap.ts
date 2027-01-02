/* Tap an islander to talk (hamilton 2026-12-17): when you're close by, tapping or clicking Thomas himself starts the chat,
   whatever you're holding and whichever side of the screen he's on. Tapping him from far away does what a tap always did. */
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { cam } from '../render/scene';
import { V } from './critters';
import { talkThomas } from './thomas';
import { brawling } from './combat';
import { onFigure } from '../core/util';
import { AREA, elsewhere } from '../area/state';
import { npcs } from '../area/build';
import { resting } from '../core/rest';
import { homeSomeone, talkVillager, villagersHere } from '../town/villagers';
import { keeperHere, serve } from '../town/village';
import { talkTo } from '../area/play';
import { sam } from '../world/ship';
import { tapSam } from '../world/voyage';
import { tappable } from './wild';
import { fireAt, openCampfire } from './campfire';
import { penned } from '../ui/shelter';
import { inShelter } from '../world/shelter';
import { meetVisitor, visitor } from '../world/visits';

/** How close (in metres) you need to be for a tap on an islander to start a chat (the "talk to" prompt shows at 2.4). */
export const NPC_TAP_RANGE = 3.6;

/** Is game point g on this islander, and are they close enough to chat to? */
function on(g: { x: number; y: number }, c: any, x: number, z: number): boolean {
  const me = game.me!; if (!c.g.visible || !c.g.parent || Math.hypot(x - me.pos.x, z - me.pos.z) > NPC_TAP_RANGE) return false;
  const top = (c.h || .9) * 1.15, w = gW(), hh = gH();
  V.set(x, c.g.position.y, z).project(cam);
  if (V.z > 1) return false; /* behind the camera */
  const fx = (V.x * .5 + .5) * w, fy = (-V.y * .5 + .5) * hh;
  V.set(x, c.g.position.y + top, z).project(cam);
  return onFigure(g.x, g.y, fx, fy, (V.x * .5 + .5) * w, (-V.y * .5 + .5) * hh);
}
/** Your companion or a wild animal under your finger, after anyone who can talk. */
function onFours(g: { x: number; y: number }): { talk: () => void } | null { if (game.P.eq !== 'camera') for (const q of [...penned(), ...tappable()]) if (on(g, q.c, q.x, q.z)) return { talk: q.talk }; return null; }
/** The islander under game point g (from gp()) who is close enough to chat to, if any: Thomas, or someone living in an area. */
export function npcAt(g: { x: number; y: number }): { talk: () => void } | null {
  const th = game.thomas; if (!game.me || game.mode !== 'play' || game.paused || (game.indoor && !AREA.shop && !keeperHere() && !homeSomeone() && !inShelter()) || game.hall || game.mapOpen) return null;
  if (sam && on(g, sam.c, sam.pos.x, sam.pos.z)) { const talk = tapSam(); if (talk) return { talk }; }
  if (AREA.on && brawling()) return null; // a tap in a fight is a swing
  if (AREA.on) { const n = npcs.find(q => !elsewhere(q.d) && on(g, q.c, q.pos.x, q.pos.z)); if (n) return { talk: () => talkTo(n) }; return onFours(g) || (fireAt(g) ? { talk: openCampfire } : null); }
  { const n = keeperHere(); if (n && on(g, n.c, n.pos.x, n.pos.z)) return { talk: serve }; }
  { const n = visitor(); if (n && !game.indoor && on(g, n.c, n.pos.x, n.pos.z)) return { talk: meetVisitor }; }
  if (game.P.eq !== 'camera') for (const w of villagersHere()) if (on(g, w.c, w.pos.x, w.pos.z)) return { talk: () => talkVillager(w) };
  return th && !(th.flee > 0) && !resting(th.c) && on(g, th.c, th.pos.x, th.pos.z) ? { talk: talkThomas } : onFours(g);
}
