/* The loading screen (hamilton 2026-12-24): the character creator's drifting palms, Sailor Sam's ship as a silhouette and a line
   of text. It's in index.html, so it's there before the game itself has downloaded. */
import { $ } from '../core/util';

let n = 0, mine = -1;
const L = $('#load');
/** Covers the screen until hideLoad. Calling it again only changes the text. haze: a coloured door's own colour instead of the palms. */
export function showLoad(text: string, haze = ''): void { n++; $('#loadTxt').textContent = text; L.classList.remove('door'); L.classList.toggle('haze', !!haze); if (haze) L.style.setProperty('--hz', haze); L.classList.add('on'); }
const ready: (() => void)[] = [];
/** Something to get done while the screen is still covered, just before it lifts. */
export const beforeLift = (fn: () => void): void => { ready.push(fn); };
/** Lifts it once the new place has been drawn: the first picture of an island takes a moment longer than the ones after it. */
export function hideLoad(): void {
  const was = ++n; requestAnimationFrame(() => requestAnimationFrame(() => { if (was !== n) return; for (const f of ready) try { f(); } catch (e) { console.warn('loading', e); } L.classList.remove('on'); setTimeout(() => { if (was === n) L.classList.remove('haze', 'door'); }, 650); }));
}

/** The same screen, for the moment it takes to go through a door. If it's up already for something longer, it's left alone. */
export function cover(on: boolean, text = ''): void {
  if (!on) { if (mine === n) hideLoad(); mine = -1; return; }
  if (covered()) return; showLoad(text); L.classList.add('door'); mine = n;
}
export const covered = (): boolean => L.classList.contains('on');
/** How long the cover stays up: long enough to read. */
export const READ_MS = 950;

/* While the palms cover the screen, the page behind it is their green too, or an iPhone shows the sky's blue in the status bar and
   in a strip at the bottom. Watching the classes catches every way they come and go. */
const H = document.documentElement, SCREENS = [L, $('#custom')];
function edges(): void {
  const [load, custom] = SCREENS.map(e => e.classList), on = H.classList.contains('portrait') || (load.contains('on') && !load.contains('haze')) || !custom.contains('hide');
  if (on === H.classList.contains('palms')) return; H.classList.toggle('palms', on);
  const m = document.querySelector<HTMLMetaElement>('meta[name=theme-color]'); if (m) m.content = on ? '#adc9a4' : H.style.backgroundColor || '#8fe3ff';
}
const watch = new MutationObserver(edges); for (const e of [H, ...SCREENS]) watch.observe(e, { attributes: true, attributeFilter: ['class'] });
