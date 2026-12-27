// Answers to pick from beside whoever is talking (hamilton 2026-12-27, "Beside the character"): the close-up on the left, their
// name and one line at the top right, and under it a stack of coloured buttons with a round icon. Only the stack scrolls.
import { esc } from '../core/util';

/** What goes in the talk's box: the stack, and the x that picks none of them. */
export interface Answers { list: HTMLElement; none: HTMLButtonElement }
export interface Answer { /** an svg */ icon: string; title: string; sub?: string; /** a button colour from index.html: alt, sun, leaf, pink; coral without */ color?: string; cls?: string; /** more attributes, already escaped */ attrs?: string }

export const answerRow = (a: Answer): string => `<button class="btn ans ${a.color || ''} ${a.cls || ''}" type="button" ${a.attrs || ''}><i>${a.icon}</i><span><b>${esc(a.title)}</b>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</span></button>`;
/** An empty stack and its x. id: the stack's; fill it with answerRow. */
export function answers(id: string): Answers {
  const list = document.createElement('div'), none = document.createElement('button'); list.id = id; list.className = 'answers'; none.type = 'button'; none.className = 'x noAns'; none.textContent = '×'; return { list, none };
}
/** Puts them in the talk's box, under the words that are in it already. Call bigTalk first: it clears the last ones. */
export function putAnswers(box: HTMLElement, a: Answers): void { box.classList.add('pick'); box.append(a.none, a.list); a.list.scrollTop = 0; }
