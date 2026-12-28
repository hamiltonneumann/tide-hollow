// The moment a deal is done in a store (hamilton 2026-12-28): coins hop from your purse to the thing, it pops up with a word in
// big letters and a burst of confetti, and your purse counts down to what's left. The styles are .chr in index.html.
import { COIN } from './icons';

const calm = (): boolean => matchMedia('(prefers-reduced-motion:reduce)').matches;
const COLS = ['#ffc93c', '#ff6b5b', '#4d9bff', '#5fcf52', '#ff8fc7'];
/** box: the store's window, already drawn again. word: "Yours!". note: where it went. was, now: your coins before and after. The buttons work all the while, so you can buy the next one right away. */
export function cheer(box: HTMLElement, word: string, pic: string, note: string, was: number, now: number): void {
  const card = box.querySelector<HTMLElement>('.card'), purse = card?.querySelector<HTMLElement>('.shc'); if (!card || !purse) return;
  const mk = (cls: string, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e; }, at = (e: HTMLElement) => { let x = 0, y = 0; for (let q: HTMLElement | null = e; q && q !== card; q = q.offsetParent as HTMLElement | null) { x += q.offsetLeft; y += q.offsetTop; } return { x, y, w: e.offsetWidth, h: e.offsetHeight }; }; // by layout, not by the screen: a phone held upright shows the game turned sideways
  const big = card.querySelector<HTMLElement>('.shbig'), p = at(purse), btn = big?.querySelector<HTMLElement>('.btn'), b = big ? at(big) : { x: card.clientWidth / 2 - 115, y: 90, w: 230, h: 180 }, show = mk('chr'), i = mk('', 'i'), w = mk('', 'b'), s = mk('', 'small'), gone: HTMLElement[] = [show];
  const h = btn ? at(btn).y - b.y - 4 : b.h; show.setAttribute('role', 'status'); i.innerHTML = pic; w.textContent = word; s.textContent = note; show.append(mk('bkrays', 'i'), i, w, s); Object.assign(show.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: h + 'px' }); card.append(show);
  const cx = b.x + b.w / 2, cy = b.y + h / 2, px = p.x + 14, py = p.y + p.h / 2, d = now - was, num = purse.lastChild!;
  if (d) { const a = mk('chrAmt' + (d > 0 ? ' up' : '')); a.textContent = (d > 0 ? '+' : '-') + Math.abs(d).toLocaleString(); card.append(a); gone.push(a); }
  if (!calm()) {
    const put = (e: HTMLElement, x: number, y: number, dx: number, dy: number, delay: number) => { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.setProperty('--dx', dx + 'px'); e.style.setProperty('--dy', dy + 'px'); e.style.animationDelay = delay + 's'; card.append(e); gone.push(e); };
    const n = d ? Math.min(6, 2 + Math.floor(Math.abs(d) / 20)) : 0; for (let q = 0; q < n; q++) { const c = mk('chrCoin'); c.innerHTML = COIN; if (d < 0) put(c, px, py, cx - px, cy - py, q * .05); else put(c, cx, cy, px - cx, py - cy, .15 + q * .06); }
    for (let q = 0; q < 16; q++) { const c = mk('chrBit'), a = q / 16 * Math.PI * 2 + Math.random() * .3, r = 90 + Math.random() * 70; c.style.background = COLS[q % COLS.length]; put(c, cx, cy, Math.cos(a) * r, Math.sin(a) * r * .8, .15); }
    if (d) { purse.classList.add('bump'); const t0 = performance.now(), tick = () => { if (!purse.isConnected) return; const u = Math.min(1, (performance.now() - t0) / 500); num.textContent = Math.round(was + d * u).toLocaleString(); if (u < 1) requestAnimationFrame(tick); }; tick(); }
  }
  setTimeout(() => gone.forEach(e => e.remove()), 1700);
}
