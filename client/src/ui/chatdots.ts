// Three dots over a friend who's in the middle of a chat with somebody: Thomas, Sam, a villager, a shopkeeper, anyone in an
// area (hamilton 2027-01-02). Your own game tells the others when a talk starts and ends, and again every few seconds while
// it lasts, so whoever joins halfway sees it too and nobody is left with dots if the end gets lost.
import * as THREE from 'three';
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { $ } from '../core/util';
import { stage } from '../render/stage';
import { inTalk } from '../camera/talkcam';
import { NET } from '../net/room';
import { says } from './chat';

/** How often a chat is mentioned again, and how long the dots stay without hearing of it. */
const AGAIN_MS = 4000;
export const CHAT_MS = 9000;
const V = new THREE.Vector3(), tags: HTMLElement[] = [];
let on = false, at = 0;

export function chatDotsTick(): void {
  const t = performance.now(), now = inTalk();
  if (now !== on || (now && t - at > AGAIN_MS)) { on = now; at = t; NET.fx(17, now ? 1 : 0); }
  let n = 0;
  if (game.mode === 'play' && !game.mapOpen && !game.paused && !game.hall && game.P.eq !== 'camera') for (const b of game.bots) {
    if (!((b.chatting || 0) > t) || !b.c.g.visible || !b.c.g.parent || says.some(s => s.who === b)) continue; // what they say out loud goes over their head instead
    const p = b.c.g.position; V.set(p.x, p.y + 2.15 * (b.c.h || 1), p.z); if (V.distanceTo(stage.cam.position) > 40) continue; V.project(stage.cam); if (V.z > 1) continue;
    let e = tags[n]; if (!e) { e = document.createElement('div'); e.textContent = '…'; $('#says').appendChild(e); tags.push(e); } n++;
    e.className = 'atag dots'; e.style.left = (V.x * .5 + .5) * gW() + 'px'; e.style.top = (-V.y * .5 + .5) * gH() + 'px';
  }
  for (let i = n; i < tags.length; i++) tags[i].className = 'atag hide';
}
