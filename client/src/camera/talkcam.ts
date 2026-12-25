// Talking (hamilton 2026-12-25): whoever is talking (Sam, villagers, merchants, people in areas), the camera
// tips the picture so their speech bubble sits fully below the HUD's top row, never under it.
// Thomas has his own talk shot (and the HUD fades for him), so he is left out here.
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { $ } from '../core/util';
import { stage } from '../render/stage';

/** Who is talking right now: the top of their head, and when a talk tick last said so (ms). */
const talker = { x: 0, y: 0, z: 0, t: 0 };
/** How far the picture is shifted down for the bubble, in pixels (eased). */
let up = 0;
const P = { x: 0, y: 0, z: 0 } as any;

/** A talk tick calls this with the speaker's head (before projecting it), every frame the bubble shows. */
export function talkAt<T extends { x: number; y: number; z: number }>(v: T): T {
  talker.x = v.x; talker.y = v.y; talker.z = v.z; talker.t = performance.now(); return v;
}

/** The bottom of the HUD's top row (the passport card and the buttons on the right), in game pixels. */
export function hudBand(): number {
  if (document.documentElement.classList.contains('talking')) return game.SAFE_T; /* Thomas: the HUD has stepped aside */
  let y = game.SAFE_T;
  for (const sel of ['#hud', '#side']) {
    const el = document.querySelector<HTMLElement>(sel); if (!el || !el.getClientRects().length) continue; /* (fixed elements have no offsetParent) */
    for (const k of Array.from(el.children) as HTMLElement[]) {
      if (!k.getClientRects().length || getComputedStyle(k).opacity === '0' || getComputedStyle(k).visibility === 'hidden') continue;
      const r = k.getBoundingClientRect(), pr = el.getBoundingClientRect();
      const b = el.offsetTop + (game.ROT ? pr.right - r.left : r.bottom - pr.top);
      if (b < gH() / 3) y = Math.max(y, b);
    }
  }
  return y;
}

/** The highest a bubble's bottom edge may sit, so the whole bubble stays below the HUD. */
export function bubbleMin(b: HTMLElement): number { return hudBand() + 12 + b.offsetHeight; }

/** After the camera is placed: shift the picture down just enough that the talker's bubble clears the HUD. */
export function applyTalkUp(dt: number): void {
  const cam = stage.cam, b = $('#bubble');
  const live = game.mode === 'play' && performance.now() - talker.t < 250 && !b.classList.contains('hide') && !(game.thomas && game.thomas.talk > 0);
  let want = 0;
  if (live) {
    if (cam.view && cam.view.enabled) cam.clearViewOffset();
    P.x = talker.x; P.y = talker.y; P.z = talker.z;
    const v = cam.position.clone().set(P.x, P.y, P.z).project(cam), hy = (-v.y * .5 + .5) * gH();
    const need = hudBand() + 12 + b.offsetHeight + 6 - hy; /* the bubble's bottom sits 6 px over the head */
    want = Math.max(0, Math.min(need, gH() * .62 - hy)); /* never push the speaker into the bottom of the screen */
  }
  up += (want - up) * Math.min(1, dt * 5);
  if (up < .5 && !live) { if (up > 0 && cam.view && cam.view.enabled) cam.clearViewOffset(); up = 0; return; }
  cam.setViewOffset(gW(), gH(), 0, -up, gW(), gH());
}
