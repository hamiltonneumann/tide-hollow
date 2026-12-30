// What's wrong with you (or right), and for how much longer: a badge for each under your coins, with a ring that drains as it
// wears off, and your picture on the health card makes a face to match (hamilton 2026-12-27). It only reads the seconds left
// that the fights keep on ME, so whatever ends an effect there takes its badge away here.
import { game } from '../core/state';
import { $ } from '../core/util';
import { AREA } from '../area/state';
import { beforeLift } from './loading';
import { combat } from '../entities/combat';
import { headPic } from './customizer';

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#3a2342" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
type Key = 'wrap' | 'dizzy' | 'web' | 'sand' | 'honey' | 'oil' | 'wet' | 'feast';
interface Effect { k: Key; n: string; c: string; /** how you look, if it shows */ face: string; /** it lasts as long as you stand in it, so there's nothing to count down */ stay?: boolean; icon: string }
/** The worst first: that's the face you make. */
const EFFECTS: Effect[] = [
  { k: 'wrap', n: 'Wrapped up', c: '#c9b8ea', face: 'oops', icon: svg('<path d="M12 2.500c4.200 0 6.500 4.300 6.500 9.500s-2.300 9.500-6.500 9.500S5.500 17.200 5.500 12 7.800 2.500 12 2.500z" fill="#fff"/><path d="M6.300 8.500c4 1.800 7.700 1.200 11-1.200M5.700 13.500c4.400 1.800 8.700 1.200 12.700-1.300M7 18c3.700 1 7 .4 10.300-1.500"/>') },
  { k: 'dizzy', n: 'Dizzy', c: '#a9dc3f', face: 'dizzy', icon: svg('<path d="M12.200 12.300c.8-.9 2.300.1 1.900 1.500-.6 2-3.700 2.300-5 .3-1.700-2.700.4-6.200 3.700-6.300 4.200-.1 6.900 4.200 5.300 8-1.900 4.500-8.200 5.600-11.700 2.200C2.600 14.300 3.600 7.400 8.300 4.700" stroke-width="2.500"/>') },
  { k: 'web', n: 'Stuck in a web', c: '#dfe3ee', face: 'meh', stay: true, icon: svg('<path d="M12 2.500v19M3.800 7.200l16.400 9.600M20.200 7.200 3.800 16.800" stroke-width="1.700"/><path d="M12 7.300c1.300 1.200 2.600 1.900 4.100 2.300-.4 1.600-.4 3.200 0 4.800-1.500.4-2.800 1.100-4.100 2.300-1.300-1.200-2.600-1.900-4.100-2.300.4-1.600.4-3.200 0-4.800 1.500-.4 2.800-1.100 4.100-2.300z" stroke-width="1.700"/>') },
  { k: 'sand', n: 'In quicksand', c: '#e8c07a', face: 'meh', stay: true, icon: svg('<ellipse cx="12" cy="13" rx="9.500" ry="6" fill="#d9a45a"/><ellipse cx="12" cy="13.500" rx="5.500" ry="3.200" fill="#a8713a"/><ellipse cx="12" cy="14" rx="2" ry="1" fill="#5a3446"/>') },
  { k: 'honey', n: 'In sticky honey', c: '#ffc93c', face: 'meh', stay: true, icon: svg('<path d="M12 3 19.500 7.500v9L12 21l-7.500-4.500v-9z" fill="#ffc93c"/><path d="M12 8.500c1.800 2.200 2.700 3.600 2.700 4.900a2.700 2.700 0 0 1-5.400 0c0-1.300.9-2.700 2.700-4.900z" fill="#fff3c4" stroke-width="1.600"/>') },
  { k: 'oil', n: 'On slippery oil', c: '#8d80d6', face: 'meh', stay: true, icon: svg('<path d="M12 2.800c3.600 4.500 6 7.700 6 11.200a6 6 0 0 1-12 0c0-3.500 2.400-6.700 6-11.200z" fill="#6a5fa8"/><path d="M9 14.500a3 3 0 0 0 2.600 3" stroke="#8ff6ff"/>') },
  { k: 'wet', n: 'In the tide', c: '#4fb8ea', face: 'meh', stay: true, icon: svg('<path d="M12 2.800c3.600 4.500 6 7.700 6 11.200a6 6 0 0 1-12 0c0-3.500 2.400-6.700 6-11.200z" fill="#8fdcff"/><path d="M9 14.500a3 3 0 0 0 2.600 3" stroke="#fff"/>') },
  { k: 'feast', n: 'Full of energy', c: '#ffc93c', face: 'happy', icon: svg('<path d="M13.800 2.500 5.500 13.700h5.300L9.700 21.500 18.500 10h-5.600z" fill="#ffe27a"/>') },
];
const FACES = ['dizzy', 'oops', 'meh', 'sleep'];

interface Badge { b: HTMLElement; t: HTMLElement; /** the most seconds it had left, which is a full ring */ top: number; shown: string }
const badges = new Map<Key, Badge>();
let row: HTMLElement | null = null, warm = 0;
// the faces are drawn ahead of time, behind the loading screen of the first world you go to, so neither the walk nor the first blow of a fight stutters
beforeLift(() => { if (AREA.on && game.P.app) while (warm < FACES.length) headPic(game.P.app, FACES[warm++]); });

function badge(e: Effect, left: number): void {
  let q = badges.get(e.k);
  if (!q) { const b = document.createElement('div'); b.className = 'fxb'; b.dataset.fx = e.k; b.setAttribute('role', 'img'); b.style.setProperty('--c', e.c); b.innerHTML = `<i>${e.icon}</i><b></b>`; q = { b, t: b.querySelector('b')!, top: 0, shown: '' }; badges.set(e.k, q); row!.append(b); }
  q.top = Math.max(q.top, left); const p = e.stay ? 100 : Math.round(left / q.top * 100), s = e.stay ? 0 : Math.ceil(left), key = p + '|' + s; if (q.shown === key) return; q.shown = key;
  q.b.style.setProperty('--p', p + '%'); q.t.textContent = s ? String(s) : ''; q.b.setAttribute('aria-label', e.n + (s ? `, ${s} second${s === 1 ? '' : 's'} left` : ''));
}
/** Your picture on the health card. The card is drawn again now and then, with your usual face, so this looks at what's there. */
function makeFace(kind: string, c: string): void {
  const im = $<HTMLImageElement>('#hud .pb.me .av img'); if (!im || (im.dataset.face || 'n') === kind) return;
  im.dataset.face = kind; im.src = headPic(game.P.app, kind); const av = im.parentElement!; av.dataset.face = kind; av.style.background = c;
}
export function statusTick(): void {
  const ME = combat.ME, on = game.mode === 'play' && ME.ko <= 0, now = on ? EFFECTS.filter(e => ME[e.k] > 0) : [];
  if (now.length || badges.size) {
    if (!row) { row = document.createElement('div'); row.id = 'fxRow'; }
    const money = document.querySelector('#hud .mecol .money'); if (money && row.previousElementSibling !== money) money.after(row); // right under the coins: a helper's card and a fainted animal's move down to make room
    for (const [k, q] of badges) if (!now.some(e => e.k === k)) { q.b.remove(); badges.delete(k); }
    for (const e of now) badge(e, ME[e.k]); if (!now.length) row.remove();
  }
  const bad = now.find(e => e.k !== 'feast');
  if (bad) makeFace(bad.face, bad.c); else if (on && ME.stun > 0) makeFace('oops', '#ff9fb0'); else if (on && ME.tired) makeFace('sleep', '#c3cbe0'); else if (now.length) makeFace(now[0].face, now[0].c); else makeFace('n', '');
}
