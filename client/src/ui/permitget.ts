// The moment you check out a permit (hamilton 2026-12-29: "I need it to feel more impressive and makes sure you know"): a big sheet
// drops onto the desk with your name on it, a rubber stamp slams down on it, and it flies into your bag. Nothing to read: as you step
// outside it comes out in your hand by itself, with its list open. Handing one back is the same trip the other way, and short.
import { game } from '../core/state';
import { $ } from '../core/util';
import { BUILDING, isPermit, PAPERS } from '../core/papers';
import { sfx } from '../audio/sound';
import { AREA } from '../area/state';
import { ICON } from './icons';
import { closeModals } from './modals';
import { equip, renderBagIcon } from './inventory';
import { setHeld } from '../entities/character';

/** Milliseconds from the tap: the sheet has landed, the stamp comes down, it hits, and the sheet leaves for your bag. */
const T = { land: 420, lift: 560, hit: 900, off: 2300, fly: 520 };
const BITS = ['#ff5d6c', '#ffc93c', '#5fd35a', '#4d9bff', '#b98aff', '#fff'];
/** A rubber stamp seen from the front: a round knob, a neck and a wide foot. */
const STAMP = '<svg viewBox="0 0 120 130"><g stroke="#3a2342" stroke-width="6" stroke-linejoin="round"><path d="M50 46h20l6 40H44z" fill="#c98d5a"/><circle cx="60" cy="30" r="25" fill="#e0a56c"/><rect x="14" y="84" width="92" height="24" rx="9" fill="#a8743f"/><rect x="20" y="106" width="80" height="14" rx="5" fill="#e8404f"/></g><path d="M46 24a16 16 0 0 1 12-10" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/></svg>';
const TICK = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="7"/><circle cx="50" cy="50" r="35" fill="none" stroke="currentColor" stroke-width="3"/><path d="M31 52l13 13 26-29" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const mk = (cls: string, html = ''): HTMLElement => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };
const go = (e: Element, k: Keyframe[], duration: number, delay = 0, easing = 'linear'): Animation => e.animate(k, { duration, delay, easing, fill: 'both' });
/** The middle of something, by layout and not by the screen: a phone held upright shows the game turned sideways. */
function mid(e: HTMLElement): { x: number; y: number } { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let q: HTMLElement | null = e; q && q.id !== 'app'; q = q.offsetParent as HTMLElement | null) { x += q.offsetLeft - q.scrollLeft; y += q.offsetTop - q.scrollTop; } return { x, y }; }

function sheet(k: string): HTMLElement {
  const s = mk('pgSheet ' + (k === BUILDING ? 'ground' : 'homes'), `<b></b><i>${ICON[k === BUILDING ? 'tree' : 'house']}</i><u></u><s></s><s></s><em>${TICK}</em>`);
  s.querySelector('b')!.textContent = PAPERS[k]; s.querySelector('u')!.textContent = game.P.username || ''; return s;
}

/** Still in the hall, you're already holding it, hard hat and all: only for show until you're outside, where it can be used. */
const wear = (k: string | null): void => { worn = null; if (game.me && game.indoor && !game.P.eq) { setHeld(game.me.c, k); worn = k; } renderBagIcon(); };
/** The one you're carrying around in there, for the picture on your bag. */
export const permitWorn = (): string | null => game.indoor ? worn : null;
let up: HTMLElement | null = null, due: string | null = null, worn: string | null = null;
/** Is one on its way into your bag? */
export const permitShowing = (): boolean => !!up;

/** You've just checked one out. It's in your pockets already; this is only the show. */
export function permitGot(k: string): void {
  up?.remove(); due = k;
  const veil = up = mk('pget'), s = sheet(k), mark = s.querySelector('em')!, stamp = mk('pgStamp', STAMP), late: ReturnType<typeof setTimeout>[] = []; veil.setAttribute('role', 'status'); veil.setAttribute('aria-label', PAPERS[k] + ': it\'s yours');
  s.append(stamp); veil.append(s); $('#app').append(veil);
  go(veil, [{ opacity: 0 }, { opacity: 1 }], 160);
  go(s, [{ transform: 'translateY(-130%) rotate(-16deg)', easing: 'cubic-bezier(.4,0,.9,.6)' }, { transform: 'translateY(0) rotate(-3deg) scale(1.04,.95)', offset: .75, easing: 'ease-out' }, { transform: 'rotate(-3deg)' }], T.land);
  go(stamp, [{ transform: 'translate(70px,-300px) rotate(24deg)', easing: 'ease-out' }, { transform: 'translate(0,-120px) rotate(8deg) scale(1.15)', offset: .55, easing: 'cubic-bezier(.7,0,1,.5)' }, { transform: 'none' }], T.hit - T.lift, T.lift);
  go(mark, [{ opacity: 0 }, { opacity: 1 }], 1, T.hit);
  // it hits: the sheet jumps, ink rings out, paper bits fly
  const hit = (): void => {
    go(s, [{ transform: 'rotate(-3deg) scale(.9)' }, { transform: 'rotate(1deg) scale(1.07) translateY(-6px)', offset: .3 }, { transform: 'rotate(-4deg) scale(.98) translateX(5px)', offset: .55 }, { transform: 'rotate(-2deg) scale(1.01)', offset: .78 }, { transform: 'rotate(-3deg)' }], 420);
    go(stamp, [{ transform: 'none' }, { transform: 'none', offset: .3, easing: 'ease-in' }, { transform: 'translate(120px,-330px) rotate(30deg)' }], 520);
    go(mark, [{ transform: 'rotate(-14deg) scale(1)' }, { transform: 'rotate(-14deg) scale(1)', offset: .35 }, { transform: 'rotate(-14deg) scale(1.28)', offset: .6 }, { transform: 'rotate(-14deg)' }], 640);
    const ring = mk('pgRing'); s.append(ring); go(ring, [{ opacity: .9, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(2.6)' }], 480, 0, 'ease-out');
    for (let i = 0; i < 30; i++) { const b = mk('pgBit'), a = i / 30 * 6.283 + Math.random() * .3, r = 130 + Math.random() * 170, x = Math.cos(a) * r, y = Math.sin(a) * r * .75; b.style.background = BITS[i % BITS.length]; veil.append(b); go(b, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.1,.7,.4,1)' }, { transform: `translate(${x}px,${y}px) rotate(${400 * (i % 2 ? 1 : -1)}deg)`, opacity: 1, offset: .5, easing: 'ease-in' }, { transform: `translate(${x * 1.15}px,${y + 170}px) rotate(${800 * (i % 2 ? 1 : -1)}deg)`, opacity: 0 }], 1300 + Math.random() * 400); }
  };
  sfx('swish', .6, .9); sfx('stamp', 1, 1, T.hit / 1000); sfx('yaybig', .6, 1, T.hit / 1000 + .12);
  // off to your bag, with the desk put away so you see it go in
  const leave = (): void => {
    if (veil.dataset.off) return; veil.dataset.off = '1'; late.forEach(clearTimeout); stamp.remove(); go(mark, [{ opacity: 1, transform: 'rotate(-14deg)' }, { opacity: 1, transform: 'rotate(-14deg)' }], 1); if (!$('#mTown').classList.contains('hide')) closeModals();
    const bag = $('#bBag'), a = mid(s), b = mid(bag); veil.classList.add('off'); sfx('swish', .7, 1.3);
    go(s, [{ transform: 'rotate(-3deg)', easing: 'ease-out' }, { transform: 'translateY(-22px) rotate(-8deg) scale(1.06)', offset: .25, easing: 'cubic-bezier(.6,0,.9,.6)' }, { transform: `translate(${b.x - a.x}px,${b.y - a.y}px) rotate(20deg) scale(.1)` }], T.fly);
    setTimeout(() => { veil.remove(); if (up === veil) up = null; if (due === k) wear(k); sfx('pop', .8, 1.1); bag.classList.remove('gulp'); void bag.offsetWidth; bag.classList.add('gulp'); setTimeout(() => bag.classList.remove('gulp'), 700); }, T.fly);
  };
  late.push(setTimeout(hit, T.hit), setTimeout(leave, T.off)); veil.onclick = e => { e.stopPropagation(); leave(); };
}

/** And handed back: out of your bag, onto its place on the desk. */
export function permitBack(k: string, to: HTMLElement): void {
  if (due === k) { due = null; wear(null); } const s = sheet(k), a = mid($('#bBag')), b = mid(to); s.classList.add('loose'); s.style.left = a.x + 'px'; s.style.top = a.y + 'px'; $('#app').append(s); sfx('swish', .6, 1.1);
  go(s, [{ transform: 'scale(.1)', easing: 'ease-out' }, { transform: `translate(${(b.x - a.x) * .5}px,${(b.y - a.y) * .5 - 60}px) rotate(-8deg) scale(.55)`, offset: .45, easing: 'ease-in' }, { transform: `translate(${b.x - a.x}px,${b.y - a.y}px) scale(.12)` }], 520);
  setTimeout(() => { s.remove(); sfx('p_path', .8); to.animate([{ transform: 'none' }, { transform: 'scale(1.3)' }, { transform: 'none' }], 260); }, 520);
}

/** Every frame: the first time you're outside with a new permit, it's in your hand. */
export function permitGetTick(): void {
  if (worn && !game.indoor) { worn = null; renderBagIcon(); } if (!due) return; if (!game.P.inv.includes(due) || AREA.on || isPermit(game.P.eq)) { due = null; return; }
  if (!game.me || game.mode !== 'play' || game.indoor || game.hall || game.paused || up) return; const k = due; due = null; equip(k);
}
