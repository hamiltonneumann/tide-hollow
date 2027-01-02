// Villagers (hamilton 2026-12-24): making friends with an area's people, asking them to move to your island, and island life
// once they have. The rules and what they say are in core/villagers.ts; the island's list is game.civic.folk, kept by the
// room server, and their houses sit with Thomas's in game.civic.npc.
import { XP_VILLAGER } from '../core/xp';
import { tally } from '../save/life';
import * as THREE from 'three';
import { game } from '../core/state';
import { $, clamp, hash } from '../core/util';
import { store } from '../save/store';
import { cam, scene } from '../render/scene';
import { NET } from '../net/room';
import { AREA, type LiveNpc } from '../area/state';
import { npcApp } from '../area/build';
import { smallTalk } from '../area/talk';
import { buildChar, animChar } from '../entities/character';
import { dropChar, slimChar } from '../entities/slim';
import { catAt, catPath, catStep, planned, turnTo, unlockOutfit, wNow } from '../entities/thomas';
import { OUTFITS } from '../entities/appearance';
import { baseY } from '../entities/player';
import { earnXP, gainCoins } from '../entities/combat';
import { BUILDS } from '../entities/character';
import { addFish, takeFish } from '../entities/fishing';
import { puff, toast } from '../entities/critters';
import { gibberish, sfx, tapSound } from '../audio/sound';
import { groundY, isSwim } from '../world/terrain';
import { saveLocalCivic } from '../world/permits';
import { isPermit } from '../core/papers';
import { isIslander } from '../world/townhall';
import { fishIcon, fishName, fishOf } from '../core/fish';
import { known, outSince, skillBox, skillOf, TELL_RARE, TELL_TRADE, type Skill, atHome, dayOf, folkId, FOLK_MAX, shopKey, JOB_NAME, tradeOf, POST_AT, type Post, WORK_LINES, HEARTS, HEARTS_PAL, likes, NO_GIFT, HAD_ALL, giftsFor, noteGift, person, persOf, saysYes, tasteOf, TASTES, pleaOf, pledToday, type Item, type Villager } from '../core/villagers';
import { findIcon, findName, findOf } from '../core/finds';
import { caveHint } from '../world/cave';
import { conditions, wears } from '../core/wear';
import { ARROWS, bundlesIn } from '../core/arrows';
import { rankOf, rarityOf, upsOf } from '../core/rarity';
import { addFind, findCount, findsHeld, takeFind } from '../area/finds';
import type { Kit } from '../core/types';
import { ICON, INAME } from '../ui/icons';
import { bagOf, equip, freeSlot, loseBundle, pullWear, renderBag, spawnDrops, takeItem, toggleBag } from '../ui/inventory';
import { restNow, resting } from '../core/rest';
import { bigTalk, hlWords, namePill, sayOver } from '../ui/chat';
import { openVilPass } from '../ui/vilpass';
import { myId, renderNpcHomes, srv } from './roles';
import { joy, present as fly, type Body } from './present';
import { layoutHall } from './meeting';
import { roomPlace, villageTick } from './village';
import { decorRoom, roomClamp } from '../world/rooms';
import { isHired } from '../area/merc';
import { closeUp } from '../camera/talkcam';
import { joinIn, joining, leaveOff } from '../entities/joinin';
import { heard, type Near } from '../core/joinin';
import { isOut, withWhom } from './tagalong';
import { favorFor, passOn } from './favors';
import { shopping, spar, spin, work } from './errands';
import { chat, dateOf, pairUp, partWays } from './chums';
import { ashoreTick, comeAshore, landed, landing } from './ashore';
import { packTick, sweepPacks } from './packing';
import { answerRow, answers, putAnswers } from '../ui/answers';
import { filming } from '../world/film';
import { homeBySea, moored } from '../world/ship';

const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const any = (a: string[]): string => a[Math.floor(Math.random() * a.length)];
const near = (p: { x: number; z: number }) => Math.hypot(p.x - game.me!.pos.x, p.z - game.me!.pos.z);

/* ---------- what you remember about people, kept with this island's things ---------- */
/** Someone you're getting to know out in the world: hearts, their last present, and whether they've turned you down since the last present. */
type Pal = NonNullable<NonNullable<Kit['pals']>[string]>;
type Guest = NonNullable<Kit['guests']>[number];
const P = () => game.P;
const save = () => store.set('th_player', game.P);
const pals = (): Record<string, Pal> => P().pals ||= {};
/** People who said yes and are on their way to your island. */
const guests = (): Guest[] => P().guests ||= [];
export const folkOf = (): Record<string, Villager> => (game.civic && game.civic.folk) || {};
export const homeless = (): Villager[] => Object.values(folkOf()).filter(v => !(game.civic.npc || {})[v.id]);
/** Someone who has just said yes celebrates for a moment before they're off (performance.now()). */
const party: Record<string, number> = {}, PARTY = 3400;
const coming = (id: string): boolean => (P().folkIds || []).includes(id) || (P().guests || []).some(g => g.id === id);
/** Has this person from an area moved to your island, or are they on the way there? */
export const movedIn = (npc: string): boolean => { if (!AREA.on || AREA.test || !AREA.id) return false; const id = folkId(AREA.id, npc); return coming(id) && !(party[id] > performance.now()); };

/* ---------- things to give ---------- */
/** Copies in your pockets and backpack that aren't broken: nobody wants a snapped sword. */
const sound = (k: string): number[] => { const n = bagOf().filter(q => q === k).length; return wears(k) ? conditions(game.P.wear, k, n).flatMap((c, i) => c > 0 ? [i] : []) : Array.from({ length: n }, (_, i) => i); };
export const have = (k: string): number => fishOf(k) ? game.P.fish?.[k] || 0 : findOf(k) ? findCount(k) : k === 'fruit' ? (bagOf().includes('fruit') ? game.P.fruit || 0 : 0) : k === ARROWS ? bundlesIn(bagOf(), game.P.bundles) : sound(k).length;
const pic = (k: string): string => fishOf(k) ? fishIcon(k) : findOf(k) ? findIcon(k) : ICON[k] || '';
const nameOf = (k: string): string => fishOf(k) ? fishName(k) : findOf(k) ? findName(k) : INAME[k] || k;
/** Everything you could hand over, each kind once: what works in your pockets and backpack, your catch, and your treasures. */
const givable = (): string[] => [...new Set([...bagOf().filter((k): k is string => !!k && !isPermit(k) && !BUILDS.includes(k)), ...Object.keys(game.P.fish || {}), ...findsHeld()])].filter(k => have(k) > 0);
/** How worn the last weapon you gave was, and its upgrades, in case it comes back. */
let gave: { used: number; up: number; rn?: string } = { used: 0, up: 0 };
/** One leaves your backpack, or your pockets if that's where the only one is. */
function dropOne(k: string): void {
  const P = game.P as any, i = bagOf().lastIndexOf(k), n = P.inv.length; if (i < n) P.inv[i] = null; else P.packInv[i - n] = null;
  if (P.eq === k && !P.inv.includes(k)) equip(null);
}
export function take(w: Item): boolean {
  if (have(w.k) < w.n) return false;
  for (let i = 0; i < w.n; i++) {
    if (fishOf(w.k)) takeFish(w.k); else if (findOf(w.k)) takeFind(w.k);
    else if (w.k === 'fruit') { game.P.fruit = (game.P.fruit || 1) - 1; if (!game.P.fruit) dropOne('fruit'); }
    else if (w.k === ARROWS) gave = { used: loseBundle(), up: 0 };
    else { // the most worn one that still works, and like selling one, your last takes its upgrades along
      const P = game.P as any; gave = { used: pullWear(w.k, sound(w.k)[0]), up: 0 }; dropOne(w.k);
      if (!bagOf().includes(w.k) && P.rune?.[w.k]) { gave.rn = P.rune[w.k]; P.rune = { ...P.rune }; delete P.rune[w.k]; }
      if (!bagOf().includes(w.k) && P.up?.[w.k]) { gave.up = P.up[w.k]; P.up = { ...P.up }; delete P.up[w.k]; }
    }
  }
  save(); renderBag(); return true;
}
/** Someone else gave it first: your things come back. */
function giveBack(w: Item): void {
  const P = game.P as any;
  for (let i = 0; i < w.n; i++) {
    if (fishOf(w.k)) addFish(w.k); else if (findOf(w.k)) addFind(w.k);
    else if (w.k === 'fruit' && bagOf().includes('fruit')) P.fruit = (P.fruit || 0) + 1;
    else if (freeSlot() < 0) spawnDrops([w.k]);
    else if (w.k === 'fruit') { P.fruit = 1; takeItem('fruit'); }
    else { takeItem(w.k, gave.used, 0, gave.rn); if (gave.up) P.up = { ...P.up, [w.k]: gave.up }; }
  }
  save(); renderBag();
}

/* ---------- the friendship card ----------
   Their words sit beside them in the close-up (camera/talkcam.ts), with your hearts in a pill, and what you can do about it sits where the bag
   opens, in a box the bag's size: give them something, or ask them home. Giving turns the box into a row of what they'd
   take from you now, to swipe through (hamilton 2027-01-02: not your whole bag). */
const heart = (on: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 16 2.500 12.500 3 8.500c.8-4.500 6.500-5.500 9-1.500 2.500-4 8.200-3 9 1.500.5 4-2 7.500-9 12.500z" fill="${on ? '#ff5d6c' : '#fff'}" stroke="#3a2342" stroke-width="2.200" stroke-linejoin="round"/></svg>`;
const ART = (d: string) => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
const GIVE_ICON = ART('<path d="M6 15h20v12H6z" fill="#fff"/><path d="M4 10h24v5H4z" fill="#ffc93c"/><path d="M16 10v17M16 10c-7 0-8-6-4.500-6S16 10 16 10s1-6 4.500-6S23 10 16 10z"/>');
const INVITE_ICON = ART('<path d="M7 15h18v12H7z" fill="#fff"/><path d="M4 16 16 5l12 11z" fill="#ff7a6b"/><path d="M13.500 27v-7h5v7"/>'), FOLLOW_ICON = ART('<ellipse cx="11" cy="20" rx="4" ry="6" fill="#fff"/><ellipse cx="21" cy="11" rx="4" ry="6" fill="#fff"/><path d="M8 28.500h6M18 19.500h6"/>'), HEART_ICON = ART('<path d="M16 27C7 21 4 16 5 11c1-5 8-6 11-1 3-5 10-4 11 1 1 5-2 10-11 16z" fill="#ff5d6c"/>'), FAVOR_ICON = ART('<path d="M5 5h22v17H15l-6 6v-6H5z" fill="#fff"/><path d="M16 9v6M16 18.500v.1" stroke-width="3.200"/>'), BACK_ICON = ART('<path d="M20 6 10 16l10 10" stroke-width="4"/>');
/** pop: the heart just won, which makes an entrance. */
export const hearts = (h: number, pop = false): HTMLElement => { const e = el('div', 'vhearts'); e.innerHTML = Array.from({ length: HEARTS }, (_, i) => heart(i < h)).join(''); if (pop) e.children[h - 1]?.classList.add('new'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', h + ' of ' + HEARTS + ' hearts'); return e; };
/** face: which way they look, if they're sitting down. */
interface Speaker { id: string; name: string; c: any; pos: THREE.Vector3; face?: number }
interface Card {
  who: Speaker; h: number; /** what they're good at, and how much of it you've been told */ sk: Skill; top?: number; line: string; note?: string; /** they've just had a present */ pop?: boolean;
  /** hands it over once it's something they like; missing when they can't have any more */
  give?: (k: string) => void;
  /** ask them along, or to stop */ follow?: { text: string; go: () => void };
  /** they're packed to go: talk them out of it */ stay?: { text: string; off: boolean; go: () => void };
  /** a small favor they'd like (town/favors.ts) */ favor?: { text: string; go: () => void };
  /** something else to say, when you press again */ next: () => string;
  invite?: () => void; /** why asking is no use just now */ far?: string;
}
let pane: HTMLElement | null = null, open: { card: Card; /** in the bubble; gone once somebody else talks */ said: HTMLElement; /** how far along the talk is: 0 their first words, 1 something they'd like to say, 2 goodbye */ step: number } | null = null;
/** Puts their words up. */
function bubble(who: { name: string; c: any; pos: THREE.Vector3 }, t: string, more: boolean, box = ''): HTMLElement {
  const b = $('#bubble'); b.innerHTML = ''; b.classList.remove('pick'); b.classList.add('named'); b.classList.toggle('more', more); const top = el('div', 'vname'); top.append(namePill(who.name, who.c.shirt)); top.insertAdjacentHTML('beforeend', box); b.append(top, hlWords(t)); b.classList.remove('hide'); gibberish(t.replace(/_/g, ''), who.pos.x, who.pos.z); return b;
}
/** Something they like, in their own way of putting it. */
const hint = (id: string, lines: string[] = person(persOf(id)).ask): string => any(lines).replace(/(^|[.?!] )?\{want\}/, (_, start?: string) => { const w = any(TASTES[tasteOf(id)].hint); return start === undefined ? w : start + w.replace(/[a-z]/, c => c.toUpperCase()); });
function card(c: Card): void {
  if (!pane) { pane = el('div', 'vpane hide'); pane.id = 'vilPane'; document.getElementById('bag')!.after(pane); }
  if (document.documentElement.classList.contains('bagopen')) toggleBag(false);
  if (game.thomas && game.thomas.talk > 0) { game.thomas.talk = 0; game.thomas.pages = null; }
  const step = cardOn(c.who.c) ? 1 : 0; bigTalk(c.who.c); open = { card: c, said: hearts(c.h, c.pop), step }; speak(c.line, true); choices();
  document.documentElement.classList.add('vilopen');
}
function speak(line: string, more = false): void { const o = open!, c = o.card; bubble(c.who, line, more, skillBox(c.sk, c)).append(o.said); }
/** What they tell you when a new heart lets you in on something, or '' if it doesn't. */
function secret(s: Skill, was: { h: number; top?: number }, is: { h: number; top?: number }): string {
  const a = known(s, was), b = known(s, is), job = any(TELL_TRADE).replace('{job}', JOB_NAME[s.t].toLowerCase()), rare = b.rare && !a.rare ? TELL_RARE[s.r] : '';
  return b.trade && !a.trade ? job + (rare && ' ' + rare) : rare;
}
export const mySkill = (v: Villager): Skill => v.sk || skillOf(v.id, game.island!.code);
/** A word over the box, which keeps its height. */
const tip = (t: string): HTMLElement => el('p', 'vtip', t);
const button = (id: string, cls: string, icon: string, text: string, go: () => void): HTMLButtonElement => { const b = el('button', cls, text); b.type = 'button'; b.id = id; b.insertAdjacentHTML('afterbegin', icon); b.onclick = go; return b; };
/** Is it their card that's up? */
export const cardOn = (c: any): boolean => open?.card.who.c === c;
/** Another line from whoever's card is up. The hearts and buttons stay where they are (hamilton 2026-12-28: nothing comes and goes in a talk). */
export function sayMore(line: string): void { if (open) speak(line, true); }
/** You pressed again: one more thing they have to say, then a goodbye, and then the talk is over. */
export function nextLine(): void {
  if (!open || $('#bubble').classList.contains('pick')) return; if (open.step >= 2) return closeCard();
  if (open.step++) speak(any(person(persOf(open.card.who.id)).bye)); else speak(open.card.next(), true);
}
/** Give item is always there, always in the corner: dimmed while they can't have any more. */
function choices(): void {
  const c = open!.card, row = el('div', 'vrow');
  if (c.stay) { const b = button('vStay', 'btn sun', HEART_ICON, c.stay.text, c.stay.go); b.disabled = c.stay.off; row.append(b); }
  if (c.follow) row.append(button('vFollow', 'btn leaf', FOLLOW_ICON, c.follow.text, c.follow.go));
  if (c.invite) { const b = button('vInvite', 'btn sun', INVITE_ICON, c.far || 'Invite', c.invite); b.disabled = !!c.far; row.append(b); }
  if (c.favor) row.append(button('vFavor', 'btn sun', FAVOR_ICON, c.favor.text, c.favor.go));
  { const b = button('vGive', 'btn pink', GIVE_ICON, 'Give item', () => { tapSound(); picking(); }); b.disabled = !c.give; row.append(b); }
  pane!.replaceChildren(row, ...(c.note ? [tip(c.note)] : [])); pane!.classList.remove('hide');
}
/** What they'd take from you now, in one row. Tapping something picks it and says what it is; only the Give button hands it over. */
function picking(): void {
  open!.step = 1; // a goodbye is still to come, even if they'd said one
  const row = el('div', 'vrow'), list = el('div', 'vlist'), own = givable(), who = open!.card.who, all = giftsFor(who.id, own, pals()[who.id], dayOf(Date.now())), given = !all.length && own.some(k => likes(who.id, k)), back = button('vBack', 'vback', BACK_ICON, '', () => { tapSound(); choices(); speak(open!.card.next(), true); }), give = button('vHand', 'btn pink', '', 'Give', () => offer(sel)), name = tip(all.length ? '' : given ? who.name + ' has had one of each today' : 'Nothing ' + who.name + ' would like yet'); let sel = '';
  back.setAttribute('aria-label', 'Back'); give.disabled = !all.length;
  const over = () => { const b = list.querySelector<HTMLElement>('.on'); if (b) name.style.left = clamp(list.offsetLeft + b.offsetLeft - list.scrollLeft + b.offsetWidth / 2, list.offsetLeft, list.offsetLeft + list.offsetWidth) + 'px'; };
  const pick = (k: string) => {
    sel = k; const r = wears(k) ? rankOf(upsOf(game.P.up, k)) : 0; name.textContent = (r ? rarityOf(r).n + ' ' : '') + nameOf(k); give.setAttribute('aria-label', 'Give ' + name.textContent);
    for (const b of list.querySelectorAll<HTMLElement>('.slot')) { const on = b.dataset.give === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); if (on) list.scrollTo({ left: b.offsetLeft - (list.offsetWidth - b.offsetWidth) / 2, behavior: 'smooth' }); } over();
  };
  for (const k of all) {
    const n = have(k), b = el('button', 'slot full'); b.type = 'button'; b.dataset.give = k; b.innerHTML = pic(k) + (n > 1 ? `<i class="cnt">${n}</i>` : ''); b.title = nameOf(k); b.setAttribute('aria-label', nameOf(k) + (n > 1 ? ', ' + n : ''));
    if (wears(k)) b.dataset.r = String(rankOf(upsOf(game.P.up, k))); b.onclick = () => { tapSound(); pick(k); }; list.append(b);
  }
  if (all.length) name.classList.add('at'); list.onscroll = over; list.addEventListener('wheel', e => { list.scrollLeft += e.deltaY || e.deltaX; e.preventDefault(); }, { passive: false }); // a mouse can't swipe
  row.append(back, list, give); pane!.replaceChildren(row, name); pane!.classList.remove('hide'); if (all.length) pick(all[0]); speak(all.length ? 'For me? What have you got?' : given ? any(HAD_ALL) : hint(who.id, NO_GIFT));
}
function offer(k: string): void { const c = open!.card; if (!c.give || !k) return; tapSound(); c.give(k); }
export function closeCard(): void {
  if (!open) return; const mine = open.said.isConnected; restNow(open.card.who.c); open = null; pane!.classList.add('hide'); document.documentElement.classList.remove('vilopen'); if (mine) $('#bubble').classList.add('hide');
}
/** Nothing to press while a present is on its way over. */
const busy = (): void => pane!.querySelectorAll('button').forEach(b => { b.disabled = true; });
/** It goes away by itself when you walk off, open your bag, or somebody else starts talking. */
function cardTick(): void {
  if (!open) return; const w = open.card.who;
  if (game.mode !== 'play' || !game.me || game.paused || game.hall || game.hp || !w.c.g.parent || near(w.pos) > 4.5 || document.documentElement.classList.contains('bagopen') || !open.said.isConnected || $('#bubble').classList.contains('hide')) return closeCard();
  closeUp(w, { end: closeCard, face: w.face });
}

/* ---------- out in the world ---------- */
/** Can you make friends with them? Anyone who isn't there for business, and isn't meant to be silent. */
export const canBefriend = (n: LiveNpc): boolean => AREA.on && !AREA.test && !!AREA.id && !n.d.work && n.d.talk !== 'none' && !coming(folkId(AREA.id, n.id));
export function befriend(n: LiveNpc, line = '', pop = false): void {
  const id = folkId(AREA.id, n.id), who = person(persOf(id)), today = dayOf(Date.now()), p = pals()[id] ||= { h: 0 }, sk = skillOf(id, game.P.kitCode || ''); save();
  const full = (P().folkIds || []).length + guests().length >= FOLK_MAX, next = () => p.h < HEARTS ? hint(id) : any(who.thanks), again = (l: string, pop = false) => befriend(n, l, pop), me: Speaker = { id, name: n.d.name, c: n.c, pos: n.pos, face: n.sit ? n.yaw : undefined };
  card({
    pop, who: me, h: p.h, sk, top: p.top, line: line || next(), next,
    give: p.h >= HEARTS ? undefined : k => { const area = AREA.id; if (!take({ k, n: 1 })) return; const was = { h: p.h, top: p.top }; p.h = Math.min(HEARTS, p.h + 1); p.top = Math.max(p.top || 0, p.h); const thanks = secret(sk, was, p) || any(who.thanks); p.no = false; noteGift(p, k, today); save(); busy();
      fly({ to: n, from: game.me, pic: pic(k), n: 1, best: p.h >= HEARTS, land: () => { if (AREA.on && AREA.id === area && open?.card.who.c === n.c) again(thanks, true); else sayOver({ ...me, app: n.d.app }, thanks, 80, true); } }); },
    note: full ? `${FOLK_MAX} villagers live on your island. Ask one to leave at a town meeting first.` : '',
    far: full ? 'Island full' : p.no ? 'Not yet' : '',
    invite: () => {
      if (!saysYes(p.h, Math.random)) { p.no = true; save(); sfx('tap', .8, .7); return again(p.h < HEARTS_PAL ? who.early : any(who.maybe)); }
      party[id] = performance.now() + PARTY; const area = AREA.id; guests().push({ id, name: n.d.name, app: npcApp(n.d), s: n.d.size, h: p.h }); save(); closeCard(); joy(n, true, n.d.name + ' said yes!'); gibberish(who.yes, n.pos.x, n.pos.z);
      sayOver({ ...me, app: n.d.app }, who.yes, 140); setTimeout(() => { if (AREA.on && AREA.id === area) { puff(n.pos.x, n.pos.z, '#fff4dc', 18); sfx('swish', .6, 1.2); } toast(n.d.name + ' will be on your island when you get home'); }, PARTY);
    },
  });
}

/* ---------- on your island ---------- */
interface Walker { id: string; v: Villager; look: string; c: any; name: string; app: any; pos: THREE.Vector3; yaw: number; path: any; plan: number; by?: number; lagT: number; col: any; quiet: number; /** in their house, out of sight unless you're in there too */ in: boolean; /** how long they've been trying to get to the door */ way: number; /** on the move behind you */ going?: boolean; /** in their seat at a town meeting */ met?: boolean; /** kept from their walk by a dance or by following you: they walk back to it instead of popping there */ late?: boolean; /** seconds they're behind on it after a short stop: they pick it up where they left it */ off?: number; /** out in a boat */ sea?: boolean }
const live = new Map<string, Walker>();
let isle: any = null, planT = 0, asked: Record<string, number> = {}, toldFull = false;
const lookOf = (v: Villager) => v.name + v.s + JSON.stringify(v.app);
function gone(w: Walker): void { landed(w.id); withWhom.delete(w.id); if (guest?.w === w) guest = null; if (cardOn(w.c)) closeCard(); dropChar(w.c); const i = game.colliders.indexOf(w.col); if (i >= 0) game.colliders.splice(i, 1); live.delete(w.id); }
/** Brings the people walking about in step with the island's list. */
export function syncVillagers(): void {
  if (!game.island || AREA.on) return; if (isle !== game.island) { for (const w of [...live.values()]) gone(w); isle = game.island; asked = {}; toldFull = false; }
  const folk = folkOf();
  for (const w of [...live.values()]) { const v = folk[w.id]; if (!v || lookOf(v) !== w.look) gone(w); else w.v = v; }
  for (const v of Object.values(folk)) if (!live.has(v.id)) {
    const c = slimChar(buildChar(v.app, v.name)); c.g.scale.setScalar(v.s); const w: Walker = { id: v.id, v, look: lookOf(v), c, name: v.name, app: v.app, pos: new THREE.Vector3(), yaw: 0, path: null, plan: -1, lagT: 0, col: { x: 0, z: 0, r: .34 * v.s, cat: true }, quiet: 20 + hash(v.id) % 40, in: false, way: 0 };
    c.g.visible = false; scene.add(c.g); live.set(v.id, w); if (told[v.id]) withWhom.set(v.id, told[v.id]);
  }
  if (game.island.title) return;
  const p = P(), ids = Object.keys(folk), arrived = guests().filter(g => ids.includes(g.id));
  for (const id of p.folkIds || []) if (!ids.includes(id) && p.pals?.[id]) p.pals[id] = { ...p.pals[id], h: 1, no: false }; // they went back to where you met: still friends, but you'd have to win them over again
  for (const v of Object.values(folk)) { const q = p.pals?.[v.id]; if (q) q.top = Math.max(q.top || 0, v.top || 0, v.h); } // what they've told you at home stays known out there
  p.folkIds = ids; tally('friends', arrived.length); if (arrived.length) earnXP(XP_VILLAGER * arrived.length); if (arrived.length) p.guests = guests().filter(g => !ids.includes(g.id)); if (ids.length < FOLK_MAX) toldFull = false; save();
}
/** Those who said yes move in once you're home, one at a time: while you sail in, so they're on the ship with you, or at once if you come back another way. */
function bringHome(): void {
  const g = (P().guests || [])[0]; if (!g || toldFull || game.mode !== 'play' && !(filming() && homeBySea()) || game.island!.title || game.P.kitCode !== game.island!.code || !isIslander()) return;
  const t = performance.now(); if (t - (asked[g.id] || -1e9) < 15e3) return; asked[g.id] = t; srv({ t: 'folk', op: 'join', v: g });
}
export function onFolk(m: any): void {
  if (AREA.on || !game.island) return;
  if (m.t === 'folk_no') {
    if (m.why === 'late') { closeCard(); giveBack({ k: String(m.k), n: Math.min(99, m.n | 0) }); { const q = P().pals?.[String(m.id)]; if (q?.had) { q.had = q.had.filter(k => k !== m.k); save(); } } toast('Someone else brought it first, so you got yours back'); }
    if (m.why === 'full') { const g = guests().find(q => q.id === m.id); toldFull = true; if (g) toast(`There's no room for ${g.name} yet. Ask a villager to leave at the town hall.`); }
    return;
  }
  const v: Villager | null = m.id ? (m.folk || {})[m.id] : null, was = m.id ? folkOf()[m.id] : null;
  if (m.folk) { game.civic.folk = m.folk; syncVillagers(); renderNpcHomes(false); if (game.hall?.phase === 'meet') layoutHall(); } // a seat for whoever just moved in
  const w = m.id ? live.get(m.id) : null;
  if (m.op === 'in' && v) { const say = () => toast(v.name + ' moved to the island! Pick a spot for their house at the town hall'); if (!w || !(homeBySea() || m.by !== myId() && moored()) || !comeAshore(w, () => { w.late = true; w.lagT = 0; if (live.get(w.id) === w) say(); })) say(); }
  if (m.op === 'job' && v) toast(v.job ? `${v.name} is the island's ${JOB_NAME[v.job].toLowerCase()} now! ` + (!tradeOf(v.job) ? `Find them at the ${POST_AT[v.job as Post].n}` : (game.civic.npc || {})[shopKey(v.id)] || (game.civic.npc || {})[shopKey(v.job)] ? 'Their shop is open' : 'Their shop is ready to build: it\'s on the construction permit') : v.name + ' has no job now');
  if (m.op === 'gave' && w) {
    const mine = m.by === myId(), back = was?.go && v && !v.go ? pleaOf(v.pers).yes : '', from = mine ? game.me : (game.bots.find(b => b.id === m.by) as Body | undefined) || null, told = v && was ? secret(mySkill(v), was, v) : '', l = back || told || any(person(w.v.pers).thanks), k = String(m.k);
    fly({ to: w, from: w.c.g.visible ? from : null, pic: pic(k), n: 1, best: w.v.h >= HEARTS, land: () => { if (cardOn(w.c)) homeCard(w, l, true); else sayOver(w, l, 80, true); } });
  }
  if (m.op === 'favor' && w && v && was) { const l = was.go && !v.go ? pleaOf(v.pers).yes : secret(mySkill(v), was, v); if (cardOn(w.c)) homeCard(w, l || open!.card.line, v.h > was.h); else if (l) sayOver(w, l, 110, true); } // a heart can let you in on something
  if (m.op === 'stay' && v) { toast(v.name + ' changed their mind and is staying!'); if (w) { const l = pleaOf(v.pers).yes; if (cardOn(w.c)) homeCard(w, l, true); else sayOver(w, l, 140, true); joy(w, true, 'Staying!'); } }
  else if (was?.go && v && !v.go) toast(v.name + ' changed their mind and is staying!'); // over a present or a favor
  if (m.op === 'nostay' && w && v) { const l = pleaOf(v.pers).no; if (cardOn(w.c)) homeCard(w, l); else sayOver(w, l, 110); }
  if (m.op === 'out') toast(m.why === 'asked' ? m.name + ' packed up and left the island' : m.name + ' felt forgotten and sailed away');
  if (m.op === 'gift' && w) present(w);
  if (!NET.on && m.folk) saveLocalCivic();
}
/** The rare present: an outfit you don't have yet, or a good weapon. */
function present(w: Walker): void {
  const own = (k: string) => Object.entries(OUTFITS[k].wear).every(([s, id]) => (game.P.ward[s] || []).includes(id)), fits = ['samurai', 'ronin', 'knight', 'cowboy', 'captain', 'royal'].filter(k => !own(k)), arms = ['katana', 'greatsword', 'dual', 'bow', 'masterpole'].filter(k => !bagOf().includes(k));
  const all = [...fits.map(k => 'o:' + k), ...arms], k = any(all); if (cardOn(w.c)) sayMore(person(w.v.pers).gift); else sayOver(w, person(w.v.pers).gift, 140); puff(w.pos.x, w.pos.z, '#ffc93c', 26); sfx('blip3', 1);
  if (!k) { gainCoins(200); toast(w.name + ' gave you 200 coins!'); return; }
  if (k.startsWith('o:')) { toast(w.name + ' gave you something rare: ' + OUTFITS[k.slice(2)].name + '!'); unlockOutfit(k.slice(2)); return; }
  toast(w.name + ' gave you something rare: ' + INAME[k] + '!'); if (freeSlot() < 0 || !takeItem(k)) spawnDrops([k]);
}

/* ---------- talking at home ---------- */
export interface VilTarget { vil: Walker; nohit: true }
export function villagerNear(): Walker | null {
  if (!game.me || AREA.on || game.hall || game.hp) return null; let best: Walker | null = null, bd = 2.2;
  for (const w of live.values()) { const d = near(w.pos) + (isOut(w.id) ? .6 : 0); if (w.c.g.visible && !w.sea && !resting(w.c) && d < bd) { bd = d; best = w; } } return best;
}
/** Everyone walking about, for tapping on them (entities/npctap.ts). */
export const villagersHere = (): Iterable<Walker> => live.values();
function lineOf(w: Walker): string {
  const p = person(w.v.pers); if (w.v.go) return pleaOf(w.v.pers).why; if (w.v.h <= 1) return any(p.low); if (!(game.civic.npc || {})[w.id] && Math.random() < .5) return p.roof;
  if (w.v.job && !w.in && Math.random() < .3) return WORK_LINES[w.v.job].out;
  const cave = Math.random() < .25 && caveHint(); if (cave) return cave;
  if (Math.random() < .25) return hint(w.id);
  return Math.random() < .7 ? any(p.home) : any(smallTalk({ app: w.app, act: 'walk' }));
}
/** Their card comes up with a word from them on it. Pressing again takes the talk along (nextLine). */
export function talkVillager(w: Walker): void {
  if (cardOn(w.c)) return nextLine(); if (resting(w.c)) return;
  game.me!.yaw = Math.atan2(w.pos.x - game.me!.pos.x, w.pos.z - game.me!.pos.z); if (!passOn(w)) homeCard(w, lineOf(w)); srv({ t: 'folk', op: 'chat', id: w.id });
}
/** Their card with a word about a favor on it. */
export const favorCard = (w: Walker, line: string): void => homeCard(w, line);
function homeCard(w: Walker, line = '', pop = false): void {
  const v = w.v, favor = favorFor(w), built = !!(game.civic.npc || {})[w.id], next = () => v.go ? any(person(v.pers).low) : hint(w.id);
  card({
    who: { id: w.id, name: w.name, c: w.c, pos: w.pos, face: seated(w) }, h: v.h, sk: mySkill(v), top: v.top, pop, line: line || next(), next,
    give: k => { if (!take({ k, n: 1 })) return; noteGift(pals()[w.id] ||= { h: 0 }, k, dayOf(Date.now())); save(); busy(); srv({ t: 'folk', op: 'give', id: w.id, k, n: 1 }); },
    follow: v.go ? undefined : { text: isOut(w.id) && withWhom.get(w.id) === myId() ? 'Stop following' : 'Follow me', go: () => { tapSound(); closeCard(); const stay = withWhom.get(w.id) === myId(), t = w.name + (stay ? ', you can stay here' : ', follow me!'); sayOver(game.me, t); NET.send({ t: 'chat', text: t }); if (stay) stayPut(w); else comeAlong(w, myId()); share([w.id], !stay); } },
    stay: v.go ? { text: pledToday(v, myId(), dayOf(Date.now())) ? 'Ask again tomorrow' : 'Ask to stay', off: pledToday(v, myId(), dayOf(Date.now())), go: () => { tapSound(); plead(w); } } : undefined,
    favor, note: v.go ? (v.go > 1 ? `Leaves in ${v.go} days` : 'Leaves tomorrow') + '. A present they love would change their mind too.' : favor?.note || (built ? '' : w.name + ' needs a house. Get one at the town hall.'),
  });
}
/** What could you say to keep them? One answer fits what's wrong; the order is another every day. */
function plead(w: Walker): void {
  const q = pleaOf(w.v.pers), day = dayOf(Date.now()), a = answers('vilStay'), colors = ['sun', 'leaf', 'pink'], back = () => { tapSound(); choices(); speak(open!.card.next(), true); };
  a.list.innerHTML = [0, 1, 2].sort((x, y) => hash(w.id + day + '/' + x) - hash(w.id + day + '/' + y)).map((n, i) => answerRow({ icon: HEART_ICON, title: q.say[n], color: colors[i], attrs: `data-say="${n}"` })).join('');
  a.none.setAttribute('aria-label', 'Back'); a.none.onclick = back; speak(''); const b = $('#bubble'), words = el('div'); words.append(hlWords(q.why)); open!.said.before(words); pane!.classList.add('hide'); putAnswers(b, a);
  a.list.onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-say]'); if (!b) return; tapSound(); choices(); busy(); speak('...'); srv({ t: 'folk', op: 'stay', id: w.id, say: +b.dataset.say! }); };
}

/* ---------- "follow me" (hamilton 2026-12-28) ---------- */
const EARSHOT = 7, COMING = ['Lead the way!', 'Right behind you!', 'Ooh, where are we going?', 'I could use a walk!'], STAYING = ['Okay! That was fun.', 'See you around!', 'Back to my day, then!'];
function comeAlong(w: Walker, who: string): void {
  if (guest?.w === w) { guest = null; w.c.emote = null; w.by = undefined; } if (cardOn(w.c)) closeCard();
  withWhom.set(w.id, who); w.in = false; w.way = 0; w.late = true; const i = game.colliders.indexOf(w.col); if (i >= 0) game.colliders.splice(i, 1); sayOver(w, any(COMING));
}
function stayPut(w: Walker, quiet = false): void {
  if (!withWhom.delete(w.id)) return; w.late = true; if (!quiet) sayOver(w, any(STAYING));
  if (w.pos.x > 900) { const h = game.indoor?.h as any, r = h?.rot || 0; w.by = undefined; if (h) w.pos.set(h.x + Math.sin(r) * 3.6, 0, h.z + Math.cos(r) * 3.6); else if (w.path) { const s = catAt(w.path, now0()); w.pos.set(s.x, 0, s.z); } } // out through the door
}
const share = (ids: string[], on: boolean): void => { if (NET.on && !NET.away) NET.send({ t: 'along', ids, on }); };
/** Back online: the room forgot who was with you when the line dropped. */
export const tellAlong = (): void => { const ids = [...withWhom].filter(([, p]) => p === myId()).map(([v]) => v); if (ids.length) share(ids, true); };
/** What the room last said, for villagers who aren't on their feet yet when you arrive. */
let told: Record<string, string> = {};
/** Who's out with whom, from the room: the same for everyone. */
export function onAlong(m: Record<string, string>): void {
  told = m; for (const w of live.values()) { const id = m[w.id]; if (id && withWhom.get(w.id) !== id) comeAlong(w, id); else if (!id && withWhom.has(w.id)) stayPut(w); }
}
/** Something said in the chat, by you or a friend: does it ask a villager along, or to stay? False leaves it for Thomas.
 *  Only the game of whoever said it acts on it (act), and the room tells the others, so nobody sees a different villager go. */
export function askFolk(q: any, text: string, act = true): boolean {
  if (AREA.on || !q?.pos || game.mode !== 'play' || game.hall?.phase === 'meet') return false; const id = q === game.me ? myId() : q.id, by = (p: { x: number; z: number }) => Math.hypot(p.x - q.pos.x, p.z - q.pos.z), th = game.thomas;
  const near: Near[] = [...live.values()].filter(w => !isHired(w.id) && !w.v.go && !w.sea && (w.c.g.visible || withWhom.get(w.id) === id) && by(w.pos) < EARSHOT).map(w => ({ id: w.id, name: w.name, d: by(w.pos), mine: withWhom.get(w.id) === id }));
  if (th && by(th.pos) < EARSHOT) near.push({ id: 'thomas', name: 'Thomas', d: by(th.pos), mine: false });
  const h = heard(text, near); if (!h) return false; const ws = h.ids.map(i => live.get(i)).filter((w): w is Walker => !!w);
  if (act && ws.length) share(ws.map(w => w.id), h.go === 'come'); if (act) for (const w of ws) if (h.go === 'come') comeAlong(w, id); else stayPut(w);
  return ws.length > 0 && !h.ids.includes('thomas');
}
/** Walks behind whoever they're with, into buildings too. True while they are. */
function tagAlong(w: Walker, dt: number): boolean {
  const id = withWhom.get(w.id); if (!id) return false; const q: any = id === myId() ? game.me : game.bots.find(b => b.id === id);
  if (!q || isHired(w.id)) { stayPut(w, true); return false; }
  if (game.mode !== 'play') return true;
  if (q !== game.me && !q.c.g.visible) { w.c.g.visible = false; w.pos.x = q.pos.x; w.pos.z = q.pos.z; w.by = undefined; return true; } // in another room than you
  const room = q.pos.x > 900, n = [...withWhom].filter(([, p]) => p === id).findIndex(([v]) => v === w.id), sea = !room && isSwim(q.pos.x, q.pos.z); let dx = q.pos.x - w.pos.x, dz = q.pos.z - w.pos.z, d = Math.hypot(dx, dz), moving = false, spd = .5;
  if (d > 17 && !sea) { const yaw = q === game.me ? game.me!.yaw : q.c.g.rotation.y, a = yaw + Math.PI + (n % 3 - 1) * .7; let x = q.pos.x + Math.sin(a) * 1.4, z = q.pos.z + Math.cos(a) * 1.4; if (room && game.indoor) [x, z] = roomClamp(x, z); w.pos.set(x, 0, z); w.by = undefined; w.yaw = yaw; if (!room) puff(x, z, '#fff4dc', 8); dx = q.pos.x - x; dz = q.pos.z - z; d = Math.hypot(dx, dz); }
  const talking = cardOn(w.c), fan = d < 6 ? joinIn(w.id, w.c, w.pos) : leaveOff(w.c), gap = 1.7 + n * .55; // one behind the other
  if (fan || talking) { const o = talking ? game.me! : fan!; w.yaw = turnTo(w.yaw, Math.atan2(o.pos.x - w.pos.x, o.pos.z - w.pos.z), dt * 7); w.going = false; }
  else {
    if (d > gap + (w.going ? 0 : .5)) { const sp = d > gap + 1.5 ? 8 : Math.max(2, (d - gap) * 5); w.going = moving = true; spd = sp > 4 ? 1.2 : .6; const st = Math.min(d - gap, sp * dt); if (room) { w.pos.x += dx / d * st; w.pos.z += dz / d * st; if (game.indoor) [w.pos.x, w.pos.z] = roomClamp(w.pos.x, w.pos.z); aside(w); } else if (!sea || !isSwim(w.pos.x + dx / d, w.pos.z + dz / d)) catStep(w as any, w.pos.x + dx, w.pos.z + dz, sp, dt); else moving = false; } // they won't follow you into the sea
    else w.going = false;
    w.yaw = turnTo(w.yaw, Math.atan2(dx, dz), dt * (moving ? 10 : 6));
  }
  w.c.swim = !room && isSwim(w.pos.x, w.pos.z); w.c.swimMove = moving; w.pos.y = baseY(w, dt); w.col.x = w.pos.x; w.col.z = w.pos.z;
  w.c.g.visible = true; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; animChar(w.c, dt, moving, spd); return true;
}
/** Round the furniture. */
function aside(w: Walker): void { for (const c of game.colliders) { if (c === w.col) continue; const x = w.pos.x - c.x, z = w.pos.z - c.z, d = Math.hypot(x, z), m = .36 + (c.r || 0); if (d < m && d > 1e-4) { w.pos.x = c.x + x / d * m; w.pos.z = c.z + z / d * m; } } }

/* ---------- in their house ---------- */
/** Whoever you've found at home, and where they are in the room. */
let guest: { w: Walker; h: any; x: number; z: number; yaw: number; seat: any } | null = null, seenIn: any = null;
/** The way they face in their chair, if they're in one. */
const seated = (w: Walker): number | undefined => guest?.w === w && guest.seat ? w.yaw : undefined;
/** The chair they're in, so you don't sit on them. */
/** Is anybody in this house with you: its villager, or Thomas? */
export const homeSomeone = (): boolean => !!guest || [...live.values()].some(w => isOut(w.id) && w.c.g.visible) || !!game.thomas?.in && game.indoor?.h?.npc === 'thomas';
export const homeSeat = (): any => guest?.seat || null;
const now0 = () => wNow() / 1000;
const doorOf = (id: string) => { const h = (game.civic.npc || {})[id]; return h ? { x: h.x + Math.sin(h.rot || 0) * 2.5, z: h.z + Math.cos(h.rot || 0) * 2.5, yaw: h.rot || 0 } : null; };
/** You've gone into a house, or come out: is its villager there? They stay as long as you do. */
function findGuest(now: number): void {
  const h = game.indoor?.h || null; if (h === seenIn) return; seenIn = h;
  if (guest) { const w = guest.w, d = doorOf(w.id); guest = null; if (cardOn(w.c)) closeCard(); w.c.emote = null; w.by = undefined; if (d) w.pos.set(d.x, 0, d.z); w.c.g.visible = false; }
  const w = h?.npc && !h.shop ? live.get(h.npc) : null, room = decorRoom(); if (!w || !room || w.v.go || isHired(w.id) || !atHome(w.id, now)) return;
  const p = roomPlace(room, hash(w.id + Math.floor(now / 600))); guest = { w, h, ...p }; w.in = true; w.way = 0; w.pos.set(p.x, 0, p.z); w.yaw = p.yaw; w.by = undefined;
}
/** True while they're in their house (or on the way in), or away with whoever hired them. */
function indoors(w: Walker, now: number, dt: number, me: any): boolean {
  const off = () => { const i = game.colliders.indexOf(w.col); if (i >= 0) game.colliders.splice(i, 1); };
  if (guest?.w === w && me) {
    const talking = cardOn(w.c), d = near(w.pos); if (guest.seat) w.c.emote = w.c.emote?.k === 'sit' ? w.c.emote : { k: 'sit', t: 0, seat: guest.seat.y }; else w.yaw = turnTo(w.yaw, talking || d < 3 ? Math.atan2(me.pos.x - w.pos.x, me.pos.z - w.pos.z) : guest.yaw, dt * 6);
    w.c.swim = false; w.pos.y = baseY(w, dt); w.col.x = w.pos.x; w.col.z = w.pos.z; if (!guest.seat && !game.colliders.includes(w.col)) game.colliders.push(w.col); w.c.g.visible = true; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; joinIn(w.id, w.c, w.pos, !!guest.seat); animChar(w.c, dt, false, 0); return true;
  }
  if (isHired(w.id)) { off(); w.c.g.visible = false; return true; }
  const door = doorOf(w.id), home = !!door && atHome(w.id, now);
  if (!home) { if (w.in) { w.in = false; w.by = undefined; if (door) { w.pos.set(door.x, 0, door.z); w.yaw = door.yaw; } } w.way = 0; return false; }
  if (w.in) { off(); w.c.g.visible = false; return true; }
  if (cardOn(w.c)) return false; // not in the middle of a chat
  const gap = Math.hypot(door!.x - w.pos.x, door!.z - w.pos.z); w.way += dt;
  if (!w.c.g.visible || gap < .7 || w.way > 25) { w.in = true; off(); w.c.g.visible = false; return true; }
  if (!game.colliders.includes(w.col)) game.colliders.push(w.col); catStep(w as any, door!.x, door!.z, 1.9, dt); w.yaw = turnTo(w.yaw, Math.atan2(door!.x - w.pos.x, door!.z - w.pos.z), dt * 8);
  w.c.swim = isSwim(w.pos.x, w.pos.z); w.c.swimMove = true; w.pos.y = baseY(w, dt); w.col.x = w.pos.x; w.col.z = w.pos.z; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; animChar(w.c, dt, true, .6); return true;
}

/* ---------- at a town meeting ---------- */
export const villagerChar = (id: string): any => live.get(id)?.c;
/** True while they're in their seat (town/meeting.ts hands those out), wherever they were before: walking, at home or at work. */
function atMeeting(w: Walker, dt: number): boolean {
  const a = game.hall?.phase === 'meet' && game.hall.at?.[w.id];
  if (!a) {
    if (w.met) { w.met = false; w.c.emote = null; w.by = undefined; if (w.pos.x > 900) { w.c.g.visible = false; if (w.path) { const s = catAt(w.path, now0()); w.pos.set(s.x, 0, s.z); w.yaw = s.yaw; } } } // from the hall straight back to their day
    return false;
  }
  const i = game.colliders.indexOf(w.col); if (i >= 0) game.colliders.splice(i, 1);
  w.met = true; w.in = false; w.way = 0; w.pos.set(a.x, groundY(a.x, a.z), a.z); w.yaw = a.yaw; w.c.swim = false;
  if (a.stand) w.c.emote = null; else { if (w.c.emote?.k !== 'sit') w.c.emote = { k: 'sit', t: 0 }; w.c.emote.seat = a.seat && a.seat / w.v.s; }
  w.c.g.visible = true; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; joinIn(w.id, w.c, w.pos, true); animChar(w.c, dt, false, .5); return true;
}

/* ---------- each frame ---------- */
/** Their walk is from before they were last at home. */
const stale = (w: Walker, now: number): boolean => !!w.path && !!(game.civic.npc || {})[w.id] && !w.in && w.path.from !== outSince(w.id, now);
const LOOK = new THREE.Vector3();
/** In front of the camera, give or take: with a village of them, those behind you walk on without moving their arms and legs. (d < 9: their shadow may still show.) */
const inView = (p: THREE.Vector3): boolean => { cam.getWorldDirection(LOOK); const x = p.x - cam.position.x, z = p.z - cam.position.z, far = Math.hypot(x, z), l = Math.hypot(LOOK.x, LOOK.z); return far < 60 && (l < .3 || (x * LOOK.x + z * LOOK.z) / l > far * .35 - 3); };
export function villagersTick(dt: number): void {
  cardTick();
  sweepPacks(AREA.on || !game.island ? null : folkOf());
  if (AREA.on || !game.island) { if (live.size) { for (const w of [...live.values()]) gone(w); isle = null; } return; }
  if (isle !== game.island) syncVillagers();
  if (!NET.on && game.mode === 'play' && !game.island.title && game.civic.folkDay !== dayOf(Date.now())) srv({ t: 'folk', op: 'day' });
  bringHome(); villageTick(dt); findGuest(now0()); const me = game.mode === 'play' ? game.me : null, now = wNow() / 1000;
  if ((planT -= dt) <= 0) for (const w of live.values()) if (!w.path || w.plan !== planned() || stale(w, now)) { // one at a time: working out a walk takes a moment
    const s = hash(w.id + game.island.seed), first = !w.path; w.path = catPath(s, w.id); w.plan = planned(); planT = .25;
    if (first && !landing(w.id)) { const a = catAt(w.path, now); w.pos.set(a.x, 0, a.z); w.yaw = a.yaw; w.by = undefined; } break;
  }
  if (open && game.P.eq === 'camera') closeCard();
  { const th = game.thomas; pairUp([...[...live.values()].filter(w => w.path).map(w => ({ id: w.id, name: w.name, path: w.path, off: !!w.v.go || isHired(w.id) || isOut(w.id) || landing(w.id) })), ...(th && !th.fol ? [{ id: 'thomas', name: 'Thomas', path: th.path, off: !!th.in || th.talk > 0 }] : [])], now); }
  for (const w of live.values()) {
    if (w.v.go && !isHired(w.id) && game.hall?.phase !== 'meet') { // packed, and waiting at the dock
      if (withWhom.has(w.id)) stayPut(w, true); if (guest?.w === w) { guest = null; w.c.emote = null; } if (landing(w.id)) landed(w.id);
      if (packTick(w, folkOf(), dt, cardOn(w.c))) { w.met = w.in = w.sea = false; w.way = w.off = 0; w.late = true; if (!game.colliders.includes(w.col)) game.colliders.push(w.col); partWays(w.c); continue; }
    }
    if (game.hall?.phase === 'meet' || withWhom.has(w.id)) landed(w.id); else if (landing(w.id)) { const i = game.colliders.indexOf(w.col); if (i >= 0) game.colliders.splice(i, 1); if (ashoreTick(w, dt, cardOn(w.c))) continue; }
    if (atMeeting(w, dt) || !w.path || tagAlong(w, dt)) { w.sea = false; w.off = 0; partWays(w.c); continue; }
    const s = catAt(w.path, now - (w.off || 0)), away = me && !game.indoor ? near(w.pos) : 99, there = Math.hypot(s.x - w.pos.x, s.z - w.pos.z) < .7;
    if ((w.sea || there && !cardOn(w.c) && !isHired(w.id) && !(doorOf(w.id) && atHome(w.id, now))) && spin(w, s, dt, away)) { w.sea = true; w.in = false; w.col.x = w.pos.x; w.col.z = w.pos.z; continue; }
    if (w.sea) { w.sea = false; w.pos.x = s.x; w.pos.z = s.z; w.by = undefined; w.c.g.visible = true; } // ashore again
    if (!joining(w.c) && indoors(w, now, dt, me)) { w.off = 0; partWays(w.c); continue; } if (stale(w, now)) w.lagT = 0; if (!game.colliders.includes(w.col)) game.colliders.push(w.col);
    const d = away, talking = cardOn(w.c), wait = stale(w, now); let moving = false, spd = .5, held = true, out = false, date: ReturnType<typeof dateOf> = null; const fan = joinIn(w.id, w.c, w.pos);
    if (fan && !talking) { w.yaw = turnTo(w.yaw, Math.atan2(fan.pos.x - w.pos.x, fan.pos.z - w.pos.z), dt * 7); w.lagT = 0; w.late = true; }
    else if (!talking && !wait && s.act && there) { held = false; const e = s.act; if (e.k === 'shop') out = shopping(w, s, d); else if (e.k === 'spar') spar(w, e, s, dt, d); else if (e.k !== 'boat' || s.t < s.rest - 9) work(w, e.k === 'garden' ? e.k : 'fish', e.face, dt, d); } // gardening, at a scarecrow, fishing (or waiting for a boat that's taken), or in a shop
    else if (!talking && !wait && (date = dateOf(w.id, now, w.pos))) { // somebody to stop and have a laugh with
      const dx = date.x - w.pos.x, dz = date.z - w.pos.z; if (Math.hypot(dx, dz) > .3 && !w.c.emote) { catStep(w as any, date.x, date.z, 2.4, dt); w.yaw = turnTo(w.yaw, Math.atan2(dx, dz), dt * 8); moving = true; spd = .6; } else { w.yaw = turnTo(w.yaw, date.yaw, dt * 7); chat(w, date, now, d); }
    }
    else if (wait && !talking && d >= 1.9) { /* just out of the door: their next walk is being worked out */ }
    else if (talking || d < 1.9) { w.yaw = turnTo(w.yaw, Math.atan2(me!.pos.x - w.pos.x, me!.pos.z - w.pos.z), dt * 7); w.lagT = 0; }
    else {
      held = false; const dx = s.x - w.pos.x, dz = s.z - w.pos.z, gap = Math.hypot(dx, dz); w.lagT = gap > 1.5 ? w.lagT + dt : 0; if (gap < 1.5) w.late = false;
      if (w.late && d < 20 ? w.lagT > 25 : gap > 14 || w.lagT > 8) { w.pos.x = s.x; w.pos.z = s.z; w.lagT = 0; w.by = undefined; } // stuck behind something, or after a long chat: back on the walk everyone else sees
      else if (gap > .01) { catStep(w as any, s.x, s.z, gap > 1.5 ? 3.2 : Math.max(1.7, gap * 4), dt); spd = gap > 1.5 ? .9 : .5; }
      moving = gap > .08 || s.moving; if (gap > .15) w.yaw = turnTo(w.yaw, Math.atan2(dx, dz), dt * 8); else if (s.moving) w.yaw = turnTo(w.yaw, s.yaw, dt * 8);
    }
    if (!date) partWays(w.c); w.off = held ? (w.off || 0) + dt : Math.max(0, (w.off || 0) - dt * .7); if (w.off > 60) { w.off = 0; w.late = true; }
    // now and then they call out as you pass
    if (me && !out && !talking && d < 6 && !open && (w.quiet -= dt) <= 0) { w.quiet = 60 + Math.random() * 60; sayOver(w, any(person(w.v.pers).home), 100); }
    w.c.swim = isSwim(w.pos.x, w.pos.z); w.c.swimMove = moving; w.pos.y = baseY(w, dt); w.col.x = out ? 2e3 : w.pos.x; w.col.z = w.pos.z;
    w.c.g.visible = !out; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; if (d < 9 || inView(w.pos)) animChar(w.c, dt, moving, spd);
  }
}

/* ---------- the town hall ---------- */
/** Whose house the permit in your pockets is for. */
export const houseFor = (): string => { const h = homeless(); return (h.find(v => v.id === P().vilFor) || h[0])?.id || ''; };
/** One slim line each (hamilton 2026-12-29): name, skill, attitude and hearts. A tap opens their passport. Their houses are with the permits, and asking someone to leave is for town meetings (Kick in town/meeting.ts). */
export function renderVillagers(): void {
  const list = $('#twVilItems'), all = Object.values(folkOf()); list.replaceChildren(); $('#twVilN').textContent = `${all.length} of ${FOLK_MAX} live here${all.length ? '' : '. Invite people you meet while exploring'}`;
  for (const v of all) {
    const r = el('button', 'vilrow'), sk = el('span', 'vsk'); r.type = 'button'; r.dataset.vil = v.id; r.onclick = () => { tapSound(); openVilPass(v); };
    sk.innerHTML = skillBox(mySkill(v), v) || '<span class="skill" role="img" aria-label="Skill still a secret">?</span>'; r.append(el('b', '', v.name), sk, el('small', '', person(v.pers).n), hearts(v.h)); list.append(r);
  }
}
