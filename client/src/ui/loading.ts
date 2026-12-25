/* The loading screen (hamilton 2026-12-24): the character creator's drifting palms, Sailor Sam's ship as a silhouette and a line
   of text. It's in index.html, so it's there before the game itself has downloaded. */
import { $ } from '../core/util';

let n = 0;
/** Covers the screen until hideLoad. Calling it again only changes the text. */
export function showLoad(text: string): void { n++; $('#loadTxt').textContent = text; $('#load').classList.add('on'); }
/** Lifts it once the new place has been drawn: the first picture of an island takes a moment longer than the ones after it. */
export function hideLoad(): void { const was = ++n; requestAnimationFrame(() => requestAnimationFrame(() => { if (was === n) $('#load').classList.remove('on'); })); }

/** The quick cover for going through a door (or its coloured haze), with a line of text. The text and the haze go once it has faded. */
export function cover(on: boolean, text = ''): void {
  const f = $('#fadeBlk'), t = $('#fadeTxt'); f.classList.toggle('on', on); if (on) t.textContent = text; else setTimeout(() => { if (!f.classList.contains('on')) { t.textContent = ''; f.classList.remove('haze'); } }, 650);
}
export const covered = (): boolean => $('#fadeBlk').classList.contains('on');
/** How long the cover stays up: long enough to read. */
export const READ_MS = 950;

/* While the palms cover the screen, the page behind it is their green too, or an iPhone shows the sky's blue in the status bar and
   in a strip at the bottom. Watching the classes catches every way they come and go. */
const H = document.documentElement, SCREENS = ['#load', '#custom', '#fadeBlk'].map(q => $(q));
function edges(): void {
  const [load, custom, door] = SCREENS.map(e => e.classList), on = H.classList.contains('portrait') || load.contains('on') || !custom.contains('hide') || (door.contains('on') && !door.contains('haze'));
  if (on === H.classList.contains('palms')) return; H.classList.toggle('palms', on);
  const m = document.querySelector<HTMLMetaElement>('meta[name=theme-color]'); if (m) m.content = on ? '#adc9a4' : H.style.backgroundColor || '#8fe3ff';
}
const watch = new MutationObserver(edges); for (const e of [H, ...SCREENS]) watch.observe(e, { attributes: true, attributeFilter: ['class'] });
