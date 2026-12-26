// Giving a present (hamilton 2026-12-26: "something fun", not a boring row of stars). It sails over from whoever gave it,
// lands with a pop, and the one who got it leaps for joy in a burst of hearts and confetti. Only for show: what a present does
// is settled in villagers.ts before any of this starts. Timed by the clock, not by frames, so a slow phone sees the same show.
import * as THREE from 'three';
import { $ } from '../core/util';
import { gW, gH } from '../core/screen';
import { cam } from '../render/scene';
import { addPart } from '../entities/critters';
import { sfx, sfxVol } from '../audio/sound';

export interface Body { c: any; pos: THREE.Vector3 }
interface Show { to: Body; from: THREE.Vector3; bits: HTMLElement[]; down: number; best: boolean; t0: number; land?: () => void }
interface Joy { who: Body; t0: number; hops: number; hop: number; dance: any; was: any; up: boolean }
const shows: Show[] = [], joys: Joy[] = [];
/** Seconds: one thing's flight, the wait before the next sets off, one leap, and the dance after. */
const FLY = .6, GAP = .13, LEAP = .66, DANCE = 1.6;
const CONFETTI = ['#ff5d6c', '#ffc93c', '#5fd35a', '#4d9bff', '#b98aff', '#ff8fc7'], GOLD = ['#ffc93c', '#ffe27a', '#fff4dc', '#ff8fc7'];
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 16 2.500 12.500 3 8.500c.8-4.500 6.500-5.500 9-1.500 2.500-4 8.200-3 9 1.500.5 4-2 7.500-9 12.500z" fill="#ff5d6c" stroke="#3a2342" stroke-width="2.200" stroke-linejoin="round"/></svg>';
const calm = (): boolean => matchMedia('(prefers-reduced-motion:reduce)').matches;
const secs = (): number => performance.now() / 1000, A = new THREE.Vector3(), B = new THREE.Vector3();
const bit = (cls: string, html: string): HTMLElement => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; d.setAttribute('aria-hidden', 'true'); $('#app').append(d); return d; };
const headOf = (b: Body, v: THREE.Vector3): THREE.Vector3 => b.c.head.getWorldPosition(v);
/** Puts something over a point in the world; hidden when that's behind you. */
function pin(d: HTMLElement, v: THREE.Vector3): void { v.project(cam); d.style.left = (v.x * .5 + .5) * gW() + 'px'; d.style.top = (-v.y * .5 + .5) * gH() + 'px'; d.style.display = v.z > 1 ? 'none' : ''; }

/** pic flies over, n of them (up to five), and land() runs as they arrive. best: that was their last empty heart. */
export function present(o: { to: Body; from: Body | null; pic: string; n: number; best: boolean; land?: () => void }): void {
  const from = new THREE.Vector3(); if (o.from) from.set(o.from.pos.x, o.from.pos.y + 1.1, o.from.pos.z);
  const n = o.from && !calm() ? Math.max(1, Math.min(5, o.n)) : 0;
  shows.push({ to: o.to, from, bits: Array.from({ length: n }, () => bit('gift', o.pic)), down: 0, best: o.best, t0: secs(), land: o.land }); if (n) sfx('swish', .5, 1.4);
}
/** Hearts and confetti over someone, a happy tune, and a leap. big: something to remember, like a yes or the last heart. */
export function joy(b: Body, big = false, words = ''): void {
  const p = headOf(b, A).clone(), vol = Math.max(.35, sfxVol(b.pos.x, b.pos.z)), cols = big ? GOLD : CONFETTI;
  for (let i = 0; i < (big ? 48 : 26); i++) { const a = Math.random() * 6.28, s = 1.2 + Math.random() * (big ? 3.4 : 2.4); addPart(p.x, p.y + .2, p.z, Math.cos(a) * s, 3 + Math.random() * 3.5, Math.sin(a) * s, .8 + Math.random() * .5, cols[i % cols.length], .7); }
  sfx('pop', vol * .7, 1.25); sfx(big ? 'yaybig' : 'yay', vol);
  if (words) { const w = bit('giftWords', ''); w.textContent = words; pin(w, B.copy(p).setY(p.y + .5)); setTimeout(() => w.remove(), 1700); }
  if (calm()) return;
  for (let i = 0, n = big ? 12 : 7; i < n; i++) {
    const h = bit('giftHeart', HEART), a = -Math.PI / 2 + ((i + .5) / n - .5) * 3.6, r = 55 + Math.random() * (big ? 75 : 45); pin(h, B.copy(p));
    h.style.setProperty('--dx', Math.cos(a) * r + 'px'); h.style.setProperty('--dy', Math.sin(a) * r - 25 + 'px'); h.style.animationDelay = i % 3 * .05 + 's'; setTimeout(() => h.remove(), 1300);
  }
  if (b.c.swim || b.c.act || joys.some(j => j.who.c === b.c)) return; const sat = b.c.emote?.k === 'sit';
  joys.push({ who: b, t0: secs(), hops: sat ? 0 : big ? 2 : 1, hop: -1, dance: null, was: b.c.emote, up: !sat });
}
/** After everyone has taken their places for the frame, since a leap lifts someone off theirs. */
export function presentTick(): void {
  const now = secs();
  for (let i = shows.length - 1; i >= 0; i--) {
    const s = shows[i], here = !!s.to.c.g.parent, t = now - s.t0;
    if (here) s.bits.forEach((d, j) => {
      if (j < s.down) return; const k = (t - j * GAP) / FLY; if (k <= 0) { d.style.display = 'none'; return; }
      if (k >= 1) { s.down = j + 1; d.remove(); const h = headOf(s.to, A); for (let q = 0; q < 5; q++) addPart(h.x, h.y - .3, h.z, (Math.random() - .5) * 2.5, 1.5 + Math.random() * 1.5, (Math.random() - .5) * 2.5, .4, '#fff4dc', .5); sfx('blip' + Math.min(5, j + 1), .8, 1.2); return; }
      const h = headOf(s.to, A); B.lerpVectors(s.from, h.setY(h.y - .3), k); B.y += Math.sin(k * Math.PI) * 1.3; pin(d, B);
      d.style.transform = `translate(-50%,-50%) rotate(${Math.round((j % 2 ? -1 : 1) * k * 360)}deg) scale(${(.6 + Math.sin(k * Math.PI) * .7).toFixed(2)})`;
    });
    if (here && s.down < s.bits.length) continue;
    shows.splice(i, 1); for (const d of s.bits) d.remove(); if (!here) continue;
    joy(s.to, s.best, s.best ? 'Best friends!' : ''); s.land?.();
  }
  for (let i = joys.length - 1; i >= 0; i--) {
    const j = joys[i], c = j.who.c, t = now - j.t0, n = Math.floor(t / LEAP), over = () => { if (c.air >= 0 && j.up) c.air = -1; if (j.dance && c.emote === j.dance) c.emote = j.was || null; joys.splice(i, 1); };
    if (!c.g.parent || c.swim) { over(); continue; }
    if (n < j.hops) { if (n !== j.hop) { j.hop = n; c.jst = n % 2 ? 'flip' : 'star'; } const k = t / LEAP - n; c.air = Math.max(.001, k * LEAP); c.g.position.y = j.who.pos.y + Math.sin(k * Math.PI) * .95; continue; }
    if (!j.up || t > j.hops * LEAP + DANCE) { over(); continue; }
    if (!j.dance) { c.air = -1; c.emote = j.dance = { k: 'dance', t: 0 }; } else if (c.emote !== j.dance) joys.splice(i, 1); // something else took over
  }
}
