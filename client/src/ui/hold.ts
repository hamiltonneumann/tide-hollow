// Buttons you hold down to confirm, so a stray tap can't spend anything (.trHold in index.html draws the fill).
export const HOLD_MS = 800;
const STILL = 4;
/** Runs fn once b has been held for HOLD_MS. Letting go, sliding off or starting to scroll calls it off, and a mere tap runs tapped. */
export function onHold(b: HTMLButtonElement, fn: () => void, tapped: () => void): void {
  let timer = 0, t0 = 0, x0 = 0, y0 = 0, by: number | string | null = null;
  const stop = () => { clearTimeout(timer); by = null; b.classList.remove('held'); };
  const done = () => { stop(); if (b.isConnected && b.getClientRects().length) fn(); };
  const start = (who: number | string, at: number) => { stop(); by = who; t0 = at; b.classList.add('held'); timer = window.setTimeout(() => settle(at, STILL), HOLD_MS); };
  /** The time is up. A finger that's scrolling can be a few slow frames ahead of what the page has heard of, so it has to stay put for a few more: too short to notice, unless the game is stuttering. */
  const settle = (at: number, n: number) => { if (by === null || t0 !== at) return; if (n) requestAnimationFrame(() => settle(at, n - 1)); else done(); };
  /** Let go: a slow frame can hold the timer up, so what counts is how long it was held. */
  const lift = (at: number) => { const held = at - t0; if (held >= HOLD_MS) { done(); return; } stop(); if (held < 300) tapped(); };
  b.classList.add('trHold'); b.style.setProperty('--holdms', HOLD_MS + 'ms');
  b.addEventListener('pointerdown', e => { if (by === null && !b.disabled && !e.button) { x0 = e.clientX; y0 = e.clientY; start(e.pointerId, e.timeStamp); b.setPointerCapture(e.pointerId); } });
  b.addEventListener('pointerup', e => { if (by === e.pointerId) lift(e.timeStamp); });
  for (const ev of ['pointercancel', 'lostpointercapture'] as const) b.addEventListener(ev, e => { if (by === e.pointerId) stop(); });
  b.addEventListener('pointermove', e => { if (by !== e.pointerId) return; if (e.pointerType === 'touch' && Math.hypot(e.clientX - x0, e.clientY - y0) > 9) { stop(); return; } const r = b.getBoundingClientRect(), m = 12; if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) stop(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat && by === null && !b.disabled) start(e.key, e.timeStamp); });
  b.addEventListener('keyup', e => { if (by === e.key) lift(e.timeStamp); }); b.addEventListener('blur', () => { if (typeof by === 'string') stop(); });
}
