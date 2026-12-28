// The moment a deal is done in a store (hamilton 2026-12-28): the amount shows under your purse, a tick pops up over the thing,
// and for what you bought a card with it pops up in the middle of the screen, with a glow in the color of its rarity and a shimmer running across. A tap
// anywhere puts the card away. The looks are .chr and .got in index.html; the timing is all here, in milliseconds.
import { RARITY } from '../core/rarity';
import { sfx } from '../audio/sound';

const T = { tick: 120, card: 480, pop: 560, shine: 1060, end: 2700 };
const TICK = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#5fcf52" stroke="#3a2342" stroke-width="2.2"/><path d="M7.500 12.500l3 3 6-6.500" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export interface Deal { /** "Purchased", on the card. Without it there's only the tick. */ word?: string; pic: string; name: string; /** a line under the name */ note?: string; /** how rare it is, 0 to 3: the glow */ rank?: number; /** your coins before and after */ was: number; now: number }

type Way = 'spring' | 'drop' | 'grow';
/** How the card comes in. dx, dy: from the middle of the screen to the tile it's about. */
const WAYS: Record<Way, (dx: number, dy: number) => Keyframe[]> = {
  spring: () => [{ transform: 'scale(0) rotate(-10deg)', easing: 'ease-out' }, { transform: 'scale(1.16) rotate(4deg)', offset: .42, easing: 'ease-in-out' }, { transform: 'scale(.94) rotate(-2deg)', offset: .64, easing: 'ease-in-out' }, { transform: 'scale(1.03) rotate(.5deg)', offset: .83, easing: 'ease-in-out' }, { transform: 'none' }],
  drop: () => [{ transform: 'translateY(-340px) rotate(-7deg)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translateY(0) scale(1.1,.88)', offset: .42, easing: 'ease-out' }, { transform: 'translateY(-26px) scale(.97,1.04)', offset: .62, easing: 'ease-in' }, { transform: 'translateY(0) scale(1.04,.96)', offset: .82, easing: 'ease-out' }, { transform: 'none' }],
  grow: (dx, dy) => [{ transform: `translate(${dx}px,${dy}px) scale(.3)`, easing: 'cubic-bezier(.3,0,.3,1)' }, { transform: `translate(${dx * .35}px,${dy * .35 - 34}px) scale(.8) rotate(9deg)`, offset: .42, easing: 'ease-out' }, { transform: 'scale(1.09) rotate(-2deg)', offset: .74, easing: 'ease-in-out' }, { transform: 'none' }],
};
/** box: the store's window, already drawn again. */
export function cheer(box: HTMLElement, d: Deal, way: Way = 'spring'): void {
  const card = box.querySelector<HTMLElement>('.card'), purse = card?.querySelector<HTMLElement>('.shc'); if (!card || !purse) return;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, mk = (cls: string, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const say = (tag: string, t: string) => { const e = document.createElement(tag); e.textContent = t; return e; };
  const go = (e: Element, k: Keyframe[], duration: number, delay = 0, easing = 'linear') => e.animate(k, { duration: calm ? 1 : duration, delay, easing, fill: 'both' });
  const at = (e: HTMLElement) => { let x = 0, y = 0; for (let q: HTMLElement | null = e; q && q !== card; q = q.offsetParent as HTMLElement | null) { x += q.offsetLeft; y += q.offsetTop; } return { x, y, w: e.offsetWidth, h: e.offsetHeight }; }; // by layout, not by the screen: a phone held upright shows the game turned sideways
  const back = 'cubic-bezier(.3,1.6,.5,1)', big = card.querySelector<HTMLElement>('.shbig'), btn = big?.querySelector<HTMLElement>('.btn'), b = big ? at(big) : { x: card.clientWidth / 2 - 106, y: 90, w: 212, h: 170 }, h = btn ? at(btn).y - b.y - 6 : b.h;

  // over the big tile: what the deal was about, with a tick on it
  const show = mk('chr'), pic = mk('', d.pic, 'i'), tick = mk('chrOk', TICK), last = d.word ? T.end - 200 : 1100; pic.append(tick); show.append(pic, say('b', d.name)); show.setAttribute('role', 'status');
  Object.assign(show.style, { left: b.x + 3 + 'px', top: b.y + 3 + 'px', width: b.w - 6 + 'px', height: h + 'px' }); card.append(show);
  go(tick, [{ transform: 'scale(0) rotate(-45deg)' }, { transform: 'none' }], 340, T.tick, back); if (!calm) pic.animate([{ transform: 'none' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 300, delay: T.tick });
  go(show, [{ opacity: 1 }, { opacity: 0 }], 200, last); setTimeout(() => show.remove(), last + 220);

  // what it cost or brought in, under your purse, which counts to its new amount
  const dif = d.now - d.was, num = purse.lastChild!;
  if (dif) { const amt = mk('chrAmt' + (dif > 0 ? ' up' : '')); amt.textContent = (dif > 0 ? '+' : '-') + Math.abs(dif).toLocaleString(); card.append(amt); amt.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none', offset: .15 }, { opacity: 1, transform: 'none', offset: .75 }, { opacity: 0, transform: 'translateY(12px)' }], { duration: 1300, fill: 'both' }); setTimeout(() => amt.remove(), 1320); }
  if (dif && !calm) { const t0 = performance.now(), count = () => { if (!purse.isConnected) return; const u = Math.min(1, (performance.now() - t0) / 500); num.textContent = Math.round(d.was + dif * u).toLocaleString(); if (u < 1) requestAnimationFrame(count); }; count(); }
  if (!d.word) return;

  // the card: up it pops, and a shimmer
  const veil = mk('got'), lift = mk('gotIn'), front = mk('gotFace'), shine = mk('gotShine'), glow = mk('gotGlow'), rare = d.rank || 0, away = () => { if (veil.dataset.off) return; veil.dataset.off = '1'; go(lift, [{ transform: 'none' }, { transform: 'translateY(30px) scale(.7)' }], 200, 0, 'ease-in'); veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); show.remove(); setTimeout(() => veil.remove(), 200); };
  front.append(mk('gotPic', d.pic, 'i'), say('b', d.name)); if (d.note) front.append(say('small', d.note)); front.append(say('strong', d.word), shine); veil.dataset.r = String(rare); glow.style.setProperty('--g', RARITY[rare].c); lift.append(glow, front); veil.append(lift); box.append(veil);
  veil.onclick = e => { e.stopPropagation(); away(); }; setTimeout(away, T.end);
  go(veil, [{ opacity: 0, visibility: 'hidden' }, { opacity: 0, visibility: 'visible', offset: .01 }, { opacity: 1, visibility: 'visible' }], 140, T.card);
  if (calm) { shine.remove(); return; }
  const mid = { x: box.clientWidth / 2 - card.offsetLeft, y: box.clientHeight / 2 - card.offsetTop }; go(lift, WAYS[way](b.x + b.w / 2 - mid.x, b.y + 48 - mid.y), T.pop, T.card);
  go(glow, [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: rare ? 'scale(1.06)' : 'none', offset: .6 }, { opacity: rare ? .85 : .7, transform: 'none' }], 480, T.card + T.pop * .45, 'ease-out');
  if (rare) glow.animate([{ opacity: .85, transform: 'none' }, { opacity: 1, transform: 'scale(1.035)' }, { opacity: .85, transform: 'none' }], { duration: 900, delay: T.card + T.pop * .45 + 480, iterations: 2, easing: 'ease-in-out' });
  go(shine, [{ transform: 'translateX(-190%) skewX(-18deg)' }, { transform: 'translateX(290%) skewX(-18deg)' }], 700, T.shine, 'ease-in-out');
  sfx('pop', .3, 1.3, T.card / 1000); sfx('yay', .35, 1.25, (T.card + T.pop * .4) / 1000);
}
