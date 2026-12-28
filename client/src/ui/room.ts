// Menus that hold still (hamilton 2026-12-28): when words change, the box around them doesn't. Anything whose words change keeps
// room for the longest it can say, so nothing beside it is pushed around. Styles are under "menus that hold still" in index.html.
import { esc } from '../core/util';

/** Everything else a spot can say. Goes inside a .room next to what it says now: it takes up the space, but isn't seen, read out or found. */
export const roomFor = (all: Iterable<string>): string => [...new Set(all)].map(t => `<i class="gh" aria-hidden="true" data-t="${esc(t)}"></i>`).join('');
/** Words that keep room for all the others. For buttons, titles and lines of text. */
export const words = (now: string, all: Iterable<string>): string => `<span class="room"><span>${esc(now)}</span>${roomFor(all)}</span>`;
