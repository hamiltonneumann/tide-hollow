// Doing villagers a favor (2027-01-02): a ! over whoever would like one, the Favor button on their card, and what you get for it. Who
// asks for what is in core/favors.ts. What you've taken on and done today is yours alone (P.favors); the heart goes to the
// room server as a 'favor' of the 'folk' messages (core/villagers.ts).
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { $ } from '../core/util';
import { store } from '../save/store';
import { lifeOf } from '../save/life';
import { AREA } from '../area/state';
import { cam } from '../render/scene';
import { V, toast } from '../entities/critters';
import { wNow } from '../entities/thomas';
import { gainCoins } from '../entities/combat';
import { sfx } from '../audio/sound';
import { askers, ASKS, countOf, DONE, favorOf, WANTS, type Favor } from '../core/favors';
import { fishPrice } from '../core/fish';
import { findPrice, findsOf } from '../core/finds';
import { dayOf, HEARTS, type Villager } from '../core/villagers';
import { srv } from './roles';
import { joy } from './present';
import { sayOver } from '../ui/chat';
import { cardOn, favorCard, folkOf, have, take, villagersHere } from './villagers';

type Walker = ReturnType<typeof villagersHere> extends Iterable<infer W> ? W : never;
const any = (a: string[]): string => a[Math.floor(Math.random() * a.length)];
const today = (): number => dayOf(wNow()), isle = (): string => game.island?.code || '';
/** Today's favors: n is the total there was when you took it on, done once it's paid. Another day, and it starts from nothing. */
const book = (): Record<string, { n: number; done?: boolean }> => { const P = game.P, d = today(); if (P.favors?.d !== d) P.favors = { d, got: {} }; return P.favors!.got; };
const mark = (id: string) => book()[isle() + '/' + id];
const save = (): void => store.set('th_player', game.P);
const tallied = (f: Favor): number => f.kind === 'catch' ? lifeOf().fish || 0 : f.kind === 'finds' ? lifeOf().finds || 0 : 0;

/** What this villager would like from you now, or null. Somebody you've already promised still does when new people have moved in. */
function open(id: string): Favor | null {
  const ids = Object.keys(folkOf()), m = mark(id); if (!ids.includes(id) || folkOf()[id].go || m?.done || !m && !askers(ids, isle(), today()).includes(id)) return null; return favorOf(id, ids, isle(), today());
}
/** What you have of what they want, the least valuable first. */
const fits = (f: Favor): string[] => ['fruit', ...Object.keys(game.P.fish || {}), ...findsOf(game.P.finds)].filter(k => WANTS[f.what!].has(k) && have(k) > 0).sort((a, b) => (fishPrice(a) || findPrice(a)) - (fishPrice(b) || findPrice(b)));
function progress(id: string, f: Favor): number {
  const m = mark(id); return Math.min(f.n, f.kind === 'bring' ? fits(f).reduce((s, k) => s + have(k), 0) : f.kind === 'catch' || f.kind === 'finds' ? m ? Math.max(0, tallied(f) - m.n) : 0 : 0);
}
const fill = (t: string, f: Favor, from = ''): string => t.replace('{n}', countOf(f)).replace('{to}', folkOf()[f.to!]?.name || 'the others').replace('{from}', from);
/** Does the heart still come with it? Once a day for each villager, whoever does it first, and only while there's room for one. */
const heart = (v: Villager): boolean => v.fav !== today() && v.h < HEARTS;
const pay = (v: Villager, f: Favor): string => f.coins + ' coins' + (heart(v) ? ' and a heart' : '');
function todo(v: Villager, f: Favor): string {
  const n = progress(v.id, f), who = folkOf()[f.to!]?.name; const what = f.kind === 'bring' ? `Bring ${countOf(f)} (${n} of ${f.n})` : f.kind === 'catch' ? `Catch ${f.n} fish (${n} of ${f.n})` : f.kind === 'finds' ? `Find ${f.n} treasures (${n} of ${f.n})` : f.kind === 'word' ? `Talk to ${who}` : `Dance beside ${v.name}`;
  return `${what} for ${pay(v, f)}`;
}
/** The favor part of a villager's card: the button, what it does, and the line over the buttons once you've taken it on. */
export function favorFor(w: Walker): { text: string; go: () => void; note: string } | undefined {
  const f = open(w.id); if (!f) return undefined; const taken = !!mark(w.id), ready = taken && (f.kind === 'bring' || f.kind === 'catch' || f.kind === 'finds') && progress(w.id, f) >= f.n;
  return { text: ready ? f.kind === 'bring' ? 'Hand over' : 'All done!' : 'Favor', note: taken ? todo(w.v, f) : '', go: () => {
    sfx('tap', .6, 1.3); if (ready) { finish(w, f); return; }
    if (!taken) { book()[isle() + '/' + w.id] = { n: tallied(f) }; save(); } favorCard(w, fill(any(ASKS[f.kind]), f));
  } };
}
/** Done: the things change hands, you're paid, and they're a heart happier. by: the villager you were sent to. */
function finish(w: Walker, f: Favor, by: Walker = w): void {
  if (f.kind === 'bring') { if (progress(w.id, f) < f.n) return; for (let i = 0; i < f.n; i++) { const k = fits(f)[0]; if (!k || !take({ k, n: 1 })) return; } }
  const line = fill(any(DONE[f.kind]), f, w.name), more = heart(w.v); book()[isle() + '/' + w.id] = { n: 0, done: true }; save(); gainCoins(f.coins); sfx('blip5', 1);
  joy(by, true, '+' + f.coins + ' coins'); toast(more ? `A favor for ${w.name}: ${f.coins} coins and a heart` : `A favor for ${w.name}: ${f.coins} coins`);
  srv({ t: 'folk', op: 'favor', id: w.id }); if (cardOn(by.c)) favorCard(by, line); else sayOver(by, line, 110);
}
/** Talking to somebody you were sent to. True when that was it: their card is up with what they say to it. */
export function passOn(w: Walker): boolean {
  for (const q of villagersHere()) { const f = q !== w && mark(q.id) ? open(q.id) : null; if (f?.kind !== 'word' || f.to !== w.id) continue; favorCard(w, '...'); finish(q, f, w); return true; } return false;
}

/* ---------- over their heads ---------- */
const tags: HTMLElement[] = []; let told = '', wait = 0, danced = 0;
function tag(i: number): HTMLElement { let e = tags[i]; if (!e) { e = tags[i] = document.createElement('div'); e.className = 'atag favor hide'; e.textContent = '!'; $('#samTag').after(e); } return e; }
export function favorsTick(dt: number): void {
  const on = game.mode === 'play' && !AREA.on && !!game.me && !!game.island && !game.island.title && !game.hall && !game.hp && !game.placing; let n = 0;
  if (on) {
    const me = game.me!, all = [...villagersHere()], news = isle() + today();
    if (told !== news && !game.paused && (wait += dt) > 6) { told = news; wait = 0; const l = all.filter(w => open(w.id) && !mark(w.id)).map(w => w.name); if (l.length) toast(`${l.length < 2 ? l[0] : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]} would like a small favor today. Look for the !`); }
    const sent = new Set(all.map(w => mark(w.id) ? open(w.id) : null).map(f => f?.kind === 'word' ? f.to : ''));
    for (const w of all) {
      const f = open(w.id), d = Math.hypot(w.pos.x - me.pos.x, w.pos.z - me.pos.z);
      if (f?.kind === 'dance' && mark(w.id) && d < 4 && w.c.g.visible) { if (me.c.emote?.k === 'dance') { if ((danced += dt) > 1.6) { danced = 0; finish(w, f); } } else danced = 0; }
      const here = d < 26 && w.c.g.visible && !cardOn(w.c) && !game.paused && !game.mapOpen && game.P.eq !== 'camera', ready = f && mark(w.id) && f.kind !== 'word' && f.kind !== 'dance' && progress(w.id, f) >= f.n;
      if (!here || !(f && (!mark(w.id) || ready) || sent.has(w.id))) continue; V.set(w.pos.x, w.pos.y + 1.95 * w.v.s, w.pos.z).project(cam); if (V.z > 1 || V.y > .8) continue;
      const e = tag(n++); e.style.left = (V.x * .5 + .5) * gW() + 'px'; e.style.top = (-V.y * .5 + .5) * gH() + 'px'; e.classList.toggle('go', !!ready || sent.has(w.id)); e.classList.remove('hide');
    }
  }
  for (; n < tags.length; n++) tags[n].classList.add('hide');
}
if (location.search.includes('debug')) (window as any).thFavors = { all: () => Object.keys(folkOf()).map(id => ({ id, f: open(id), m: mark(id) })) };
