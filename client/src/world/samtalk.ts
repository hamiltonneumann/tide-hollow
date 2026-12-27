// Sailor Sam talking, the way everyone else in the game does (hamilton 2026-12-24): his words up beside his face with his
// name on them, his own babble, and the action button (or a tap on him) to hear the next line.
import { game } from '../core/state';
import { $ } from '../core/util';
import { bigTalk, namePill } from '../ui/chat';
import { gibberish, sfx } from '../audio/sound';
import { sam, samDist } from './ship';
import { closeUp } from '../camera/talkcam';

/** Answers to pick from under his words, and one beside his name for picking none of them. */
export interface Answers { list: HTMLElement; none: HTMLElement }
/** One thing he says. btn: what the action button says, if not "next". run: happens as he says it. pick: he waits for one of these. */
export interface Page { text: string; btn?: string; run?: () => void; pick?: Answers }
let pages: Page[] = [], then: () => void = () => {}, since = 0, mapOver = false, stuck = false;
export const talking = (): boolean => pages.length > 0;
/** What the action button does now. */
export const turnLabel = (): string => pages[0]?.btn || (pages.length > 1 ? 'next' : 'ok');

/** Sam says these one after another; next comes after the last. hold: you can't walk off in the middle. */
export function samSay(p: Page[], next: () => void = () => {}, hold = false): void { pages = [...p]; then = next; stuck = hold; show(); }
function show(): void {
  const b = $('#bubble'), p = pages[0]; since = performance.now(); p.run?.(); if (!sam || pages[0] !== p) return;
  bigTalk(sam.c); b.innerHTML = ''; b.classList.add('named'); b.append(namePill(sam.name, sam.c.shirt), p.text); b.classList.toggle('more', pages.length > 1 || !!p.btn);
  b.classList.toggle('pick', !!p.pick); if (p.pick) b.append(p.pick.none, p.pick.list); b.classList.remove('hide'); gibberish(p.text, sam.pos.x, sam.pos.z);
}
/** The next line, but not on a stray press left over from fighting. */
export function turnPage(): void {
  if (!pages.length || pages[0].pick || performance.now() - since < 500) return; sfx('tap', .8); pages.shift(); if (pages.length) { show(); return; }
  $('#bubble').classList.add('hide'); const go = then; then = () => {}; go();
}
/** Did the answers only just come up? Then a tap was meant for the line before. */
export const tooSoon = (): boolean => performance.now() - since < 350;
/** He stops talking, and nothing comes of it. */
export function hush(): void { if (pages.length) { pages = []; $('#bubble').classList.add('hide'); } }
export function samTalkTick(): void {
  if (!pages.length) return; if (!sam || !game.me || game.mode !== 'play' || samDist() > 5) { hush(); return; }
  const b = $('#bubble'); if (mapOver !== !!game.mapOpen) { mapOver = !!game.mapOpen; b.classList.toggle('hide', mapOver); } if (mapOver) return;
  closeUp(sam, { end: stuck ? undefined : hush });
}
