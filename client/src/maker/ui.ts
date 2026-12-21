// Small building blocks for the world maker's panels: sliders, switches, steppers, swatches, and a question box.
import { $ } from '../core/util';
import { portraitOf } from './thumbs';
import { catalogue, propCols } from '../area/props';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
export function button(text: string, fn: () => void, cls = ''): HTMLButtonElement { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
export function buttons(list: { t: string; on?: boolean; cls?: string; fn: () => void }[]): HTMLElement { const d = el('div', 'mkb'); for (const q of list) d.append(button(q.t, q.fn, (q.cls || '') + (q.on ? ' on' : ''))); return d; }
/** live runs while it moves, done once when it's let go. */
export function slider(label: string, min: number, max: number, step: number, value: number, live: (v: number) => void, done: () => void = () => {}, show: (v: number) => string = v => String(v)): HTMLElement {
  const r = el('label', 'mkr'), s = el('span', '', label), o = el('output', '', show(value)), i = el('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(step); i.value = String(value);
  i.oninput = () => { o.textContent = show(+i.value); live(+i.value); }; i.onchange = () => done(); s.append(o); r.append(s, i); return r;
}
export function toggle(label: string, on: boolean, fn: (v: boolean) => void): HTMLElement { const r = el('label', 'mkt', label), i = el('input'); i.type = 'checkbox'; i.checked = on; i.onchange = () => fn(i.checked); r.append(i); return r; }
export function choose(label: string, list: [string, string][], value: string, fn: (v: string) => void): HTMLElement {
  const r = el('label', 'mkr'), s = el('select'); for (const [v, t] of list) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = value; s.onchange = () => fn(s.value); r.append(el('span', '', label), s); return r;
}
export function text(label: string, value: string, max: number, fn: (v: string) => void, hint = '', done: () => void = () => {}): HTMLElement { const r = el('label', 'mkr'), i = el('input'); i.type = 'text'; i.maxLength = max; i.value = value; i.placeholder = hint; i.oninput = () => fn(i.value); i.onchange = () => done(); r.append(el('span', '', label), i); return r; }
export function number(label: string, value: number, min: number, max: number, fn: (v: number) => void): HTMLElement { const r = el('label', 'mkr'), i = el('input'); i.type = 'number'; i.min = String(min); i.max = String(max); i.value = String(value); i.onchange = () => { const v = Math.max(min, Math.min(max, +i.value || 0)); i.value = String(v); fn(v); }; r.append(el('span', '', label), i); return r; }
export function lines(label: string, value: string[], fn: (v: string[]) => void, hint: string, done: () => void): HTMLElement { const r = el('label', 'mkr'), i = el('textarea'); i.value = value.join('\n'); i.placeholder = hint; i.oninput = () => fn(i.value.split('\n').map(t => t.trim()).filter(Boolean)); i.onchange = () => done(); r.append(el('span', '', label), i); return r; }
export function stepper(label: string, names: string[], i: number, fn: (i: number) => void): HTMLElement { const r = el('div', 'mkr'), s = el('div', 'mkstep'), n = names.length; s.append(button('‹', () => fn((i + n - 1) % n)), el('b', '', names[i] ?? '?'), button('›', () => fn((i + 1) % n))); r.append(el('span', '', label), s); return r; }
export function colour(label: string, value: string, fn: (v: string) => void, list = propCols()): HTMLElement {
  const r = el('div', 'mkr'), d = el('div', 'mks'), pick = el('input'); pick.type = 'color'; pick.value = value; pick.setAttribute('aria-label', label + ': any colour'); pick.onchange = () => fn(pick.value);
  for (const c of list) { const b = button('', () => fn(c), c === value ? 'on' : ''); b.style.background = c; b.setAttribute('aria-label', c); d.append(b); }
  d.append(pick); r.append(el('span', '', label), d); return r;
}
/** The pictures to pick a thing from. */
export function palette(keys: string[], chosen: string, fn: (k: string) => void): HTMLElement {
  const d = el('div', 'mkp'); for (const k of keys) { const b = button('', () => fn(k), k === chosen ? 'on' : ''), im = el('img'); im.alt = ''; portraitOf(k, u => { im.src = u; }); b.append(im, el('span', '', catalogue()[k].n)); d.append(b); } return d;
}
/** A question with buttons. Gives back which was pressed, or -1. */
export function ask(title: string, body: string, options: { t: string; cls?: string }[]): Promise<number> {
  return new Promise(res => {
    const w = el('div'), c = el('div', 'mkc'), a = el('div', 'ac'); w.id = 'mkAsk'; const h = el('h3', '', title); h.style.margin = '0'; c.append(h, el('p', '', body), a);
    options.forEach((o, i) => a.append(button(o.t, () => { w.remove(); res(i); }, o.cls || ''))); w.append(c); w.onclick = e => { if (e.target === w) { w.remove(); res(-1); } }; $('#mk').append(w); (a.lastChild as HTMLElement).focus();
  });
}
