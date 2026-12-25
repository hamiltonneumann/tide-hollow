/* The loading screen (hamilton 2026-12-24): the character creator's drifting palms, Sailor Sam's ship as a silhouette and a line
   of text. It's in index.html, so it's there before the game itself has downloaded. */
import { $ } from '../core/util';

let n = 0;
/** Covers the screen until hideLoad. Calling it again only changes the text. */
export function showLoad(text: string): void { n++; $('#loadTxt').textContent = text; $('#load').classList.add('on'); }
/** Lifts it once the new place has been drawn: the first picture of an island takes a moment longer than the ones after it. */
export function hideLoad(): void { const was = ++n; requestAnimationFrame(() => requestAnimationFrame(() => { if (was === n) $('#load').classList.remove('on'); })); }
