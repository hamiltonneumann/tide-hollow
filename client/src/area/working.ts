// People at work (hamilton 2026-12-21): a line in the water for someone fishing, sparks and a clang from an anvil, chips
// from a chopping block. Only for people close enough to notice.
import * as THREE from 'three';
import { game } from '../core/state';
import { hash } from '../core/util';
import { setHeld } from '../entities/character';
import { spark, puff } from '../entities/critters';
import { folkLine, lineOut, waterFrom } from '../entities/fishing';
import { setBlade, swordToHand } from '../entities/sword';
import { SPECIAL_BLADES } from '../entities/appearance';
import { holdOf, jobOf, landed, tiltTool } from '../entities/tools';
import { sfx, sfxVol, rr } from '../audio/sound';
import type { Live, LiveNpc } from './state';

/** Puts in someone's hand what they should be holding. */
export function handThem(c: any, d: LiveNpc['d']): void {
  const k = holdOf(d); if (!k) return;
  if (k === 'sword' || SPECIAL_BLADES.includes(k)) { setBlade(c, k === 'sword' ? '' : k); c.swD = true; swordToHand(c); return; }
  setHeld(c, k); if (k === 'shovel' && c.hat) { const h = c.hat; h.parent?.remove(h); c.hat = null; for (const o of c.hatHid || []) o.visible = true; c.hatHid = null; } // no hard hat: they have clothes of their own
  tiltTool(c, k, d.act);
}
/** Which way they face at their work: the nearest anvil, pot or chopping block, or wherever they were turned. */
export function workYaw(n: LiveNpc, live: Iterable<Live>): number {
  const at = jobOf(n.d.act)?.at; if (!at) return n.d.r; let best = 2.6, yaw = n.d.r;
  for (const L of live) if (L.kind === 'obj' && at.includes(L.k || '')) { const d = Math.hypot(L.x - n.x, L.z - n.z); if (d < best && d > .1) { best = d; yaw = Math.atan2(L.x - n.x, L.z - n.z); } }
  return yaw;
}
const V = new THREE.Vector3(), out = new Map<string, LiveNpc>();
const stop = (n: LiveNpc) => { if (out.delete(n.id)) lineOut('npc:' + n.id); };
/** Each frame for someone busy: near is how far off you are, or 99. */
export function workTick(n: LiveNpc, dt: number, busy: boolean, near: number): void {
  const j = jobOf(n.d.act), e = n.c.emote; if (!j || !busy || !e || near > 40) { stop(n); return; }
  if (j.k === 'fish') {
    // out for a while, in for a moment, and never two people quite together
    const t = e.t + hash(n.id) % 17, up = t % 19 > 1.6, w = up && !out.has(n.id) && n.c.held?.userData.poleTip ? waterFrom(n.pos, n.yaw) : null;
    if (w) { out.set(n.id, n); folkLine('npc:' + n.id, () => n.c, w); } else if (!up) stop(n);
    return;
  }
  if (!landed(j, e.t - dt, e.t) || near > 20) return; const v = sfxVol(n.pos.x, n.pos.z);
  V.set(n.pos.x + Math.sin(n.yaw) * .75, n.pos.y + (j.k === 'dig' ? .1 : .85), n.pos.z + Math.cos(n.yaw) * .75);
  if (j.k === 'smith') { for (let i = 0; i < 5; i++) spark(V); if (v > 0) { sfx('tap', v * .8, 1.9 * rr(.03)); sfx('whack', v * .25, 1.9); } }
  else { puff(V.x, V.z, j.k === 'dig' ? '#a87c50' : '#e2bd86', 4); if (v > 0) sfx(j.k === 'dig' ? 'p_shovel' : 'whack', v * .45, j.k === 'dig' ? 1 : 1.25 * rr(.05)); }
}
/** Lines belonging to people who have left come in. */
export function workSync(here: LiveNpc[]): void { for (const n of [...out.values()]) if (!here.includes(n) || game.mode !== 'play') stop(n); }
