// Sailor Sam talking, the way everyone else in the game does (hamilton 2026-12-24): a bubble over his head with his name on
// it, his own babble, and the action button (or a tap on him) to hear the next line.
import { game } from '../core/state';
import { $, clamp } from '../core/util';
import { gW, gH } from '../core/screen';
import { cam } from '../render/scene';
import { bigTalk, namePill } from '../ui/chat';
import { V } from '../entities/critters';
import { gibberish, sfx } from '../audio/sound';
import { sam, samDist } from './ship';
import { talkAt, bubbleMin } from '../camera/talkcam';

/** One thing he says. btn: what the action button says, if not "next". run: happens as he says it. */
export interface Page { text: string; btn?: string; run?: () => void }
let pages: Page[] = [], then: () => void = () => {}, since = 0, mapOver = false;
export const talking = (): boolean => pages.length > 0;
/** What the action button does now. */
export const turnLabel = (): string => pages[0]?.btn || (pages.length > 1 ? 'next' : 'ok');

/** Sam says these one after another; next comes after the last. */
export function samSay(p: Page[], next: () => void = () => {}): void { pages = [...p]; then = next; show(); }
function show(): void {
  const b = $('#bubble'), p = pages[0]; since = performance.now(); p.run?.(); if (!sam || pages[0] !== p) return;
  bigTalk(sam.c); b.innerHTML = ''; b.classList.add('named'); b.append(namePill(sam.name, sam.c.shirt), p.text); b.classList.toggle('more', pages.length > 1 || !!p.btn); b.classList.remove('hide'); gibberish(p.text, sam.pos.x, sam.pos.z);
}
/** The next line, but not on a stray press left over from fighting. */
export function turnPage(): void {
  if (!pages.length || performance.now() - since < 500) return; sfx('tap', .8); pages.shift(); if (pages.length) { show(); return; }
  $('#bubble').classList.add('hide'); const go = then; then = () => {}; go();
}
/** He stops talking, and nothing comes of it. */
export function hush(): void { if (pages.length) { pages = []; $('#bubble').classList.add('hide'); } }
export function samTalkTick(): void {
  if (!pages.length) return; if (!sam || !game.me || game.mode !== 'play' || samDist() > 5) { hush(); return; }
  const b = $('#bubble'); if (mapOver !== !!game.mapOpen) { mapOver = !!game.mapOpen; b.classList.toggle('hide', mapOver); } if (mapOver) return;
  talkAt(V.set(sam.pos.x, sam.pos.y + 1.95, sam.pos.z)).project(cam); const w = b.offsetWidth, hx = (V.x * .5 + .5) * gW(), cx = clamp(hx, w / 2 + 14, gW() - w / 2 - 14);
  b.style.left = cx + 'px'; b.style.top = Math.max(bubbleMin(b), (-V.y * .5 + .5) * gH() - 6) + 'px'; b.style.setProperty('--tx', clamp(hx - (cx - w / 2), 26, w - 26) + 'px');
}
