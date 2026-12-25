// Short cutscenes: the game holds still for you, the camera goes where the scene wants it, and a tap or a key skips to
// the end. A scene runs on the real clock, so it takes as long on a slow phone as on a fast one.
import { game } from '../core/state';
import { view } from '../camera/view';
import { hideGameUI } from '../flow/flow';
import { Even } from './slip';

let now: { cam: (c: any, t: number) => void; end: () => void; most: number; t: number; at: number; over: boolean; even: Even } | null = null;
export const filming = (): boolean => !!now;
/** Starts a scene. cam puts the camera in place, t seconds in; end runs after `most` seconds, on a skip, or at cut(). The
 *  last picture stays up until the game moves on to playing (or to another scene). */
export function roll(cam: (c: any, t: number) => void, most: number, end: () => void): void {
  hideGameUI(); game.mode = 'film'; now = { cam, end, most, t: 0, at: performance.now(), over: false, even: new Even() }; view.film = c => now?.cam(c, now.t); view.lock = null;
  document.documentElement.classList.add('film');
}
/** The scene is over. */
export function cut(): void { if (now && !now.over) { now.over = true; now.end(); } }
/** Seconds since the last frame of the scene (0 when there's none), evened out so nothing in it stutters. A long hitch, like a new place
 *  loading as it opens, doesn't use the scene up, and it keeps real time on a slow device, so it never drags. */
export function filmTick(): number {
  if (!now) return 0; if (game.mode !== 'film') { now = null; view.film = view.shade = null; document.documentElement.classList.remove('film'); return 0; }
  const n = performance.now(), dt = now.even.step(Math.min(1, (n - now.at) / 1000)); now.at = n; now.t += dt; if (now.t > now.most) cut(); return dt;
}
function skip(): void { if (now && now.t > .8) cut(); }
addEventListener('pointerdown', skip); addEventListener('keydown', e => { if (!e.repeat) skip(); });
