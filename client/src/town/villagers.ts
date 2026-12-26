// Villagers (hamilton 2026-12-24): making friends with an area's people, asking them to move to your island, and island life
// once they have. The rules and what they say are in core/villagers.ts; the island's list is game.civic.folk, kept by the
// room server, and their houses sit with Thomas's in game.civic.npc.
import { tally } from '../save/life';
import * as THREE from 'three';
import { game } from '../core/state';
import { $, clamp, hash } from '../core/util';
import { gW, gH } from '../core/screen';
import { store } from '../save/store';
import { cam, scene } from '../render/scene';
import { NET } from '../net/room';
import { AREA, type LiveNpc } from '../area/state';
import { hasGot } from '../area/keyring';
import { npcApp } from '../area/build';
import { smallTalk } from '../area/talk';
import { buildChar, animChar } from '../entities/character';
import { dropChar, slimChar } from '../entities/slim';
import { catAt, catPath, catStep, planned, turnTo, unlockOutfit, wNow } from '../entities/thomas';
import { OUTFITS } from '../entities/appearance';
import { baseY } from '../entities/player';
import { gainCoins } from '../entities/combat';
import { addFish, fishCount, takeFish } from '../entities/fishing';
import { puff, toast, V } from '../entities/critters';
import { gibberish, sfx, tapSound } from '../audio/sound';
import { isSwim } from '../world/terrain';
import { saveLocalCivic } from '../world/permits';
import { isIslander } from '../world/townhall';
import { fishIcon, fishName, fishOf, poleOf } from '../core/fish';
import { atHome, COINS, dayOf, folkId, FOLK_MAX, shopKey, JOB_NAME, tradeOf, WORK_LINES, HEARTS, HEARTS_PAL, person, persOf, pickWant, saysYes, yesOdds, type Villager, type Want } from '../core/villagers';
import { findIcon, findName, findOf } from '../core/finds';
import { conditions, wears } from '../core/wear';
import { addFind, findCount, takeFind } from '../area/finds';
import type { Kit } from '../core/types';
import { COIN, ICON, INAME } from '../ui/icons';
import { bagOf, equip, freeSlot, grantItem, pullWear, renderBag, spawnDrops, takeItem, toggleBag } from '../ui/inventory';
import { namePill, sayOver } from '../ui/chat';
import { openDelBox } from '../flow/flow';
import { isAdminMe, myId, renderNpcHomes, srv } from './roles';
import { joy, present as fly, type Body } from './present';
import { roomPlace, villageTick } from './village';
import { decorRoom } from '../world/rooms';
import { isHired } from '../area/merc';
import { talkAt, bubbleMin } from '../camera/talkcam';

const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const any = (a: string[]): string => a[Math.floor(Math.random() * a.length)];
const near = (p: { x: number; z: number }) => Math.hypot(p.x - game.me!.pos.x, p.z - game.me!.pos.z);

/* ---------- what you remember about people, kept with this island's things ---------- */
/** Someone you're getting to know out in the world: hearts, what they've asked for, and whether they've turned you down since the last present. */
type Pal = NonNullable<NonNullable<Kit['pals']>[string]>;
type Guest = NonNullable<Kit['guests']>[number];
const P = () => game.P;
const save = () => store.set('th_player', game.P);
const pals = (): Record<string, Pal> => P().pals ||= {};
/** People who said yes and are on their way to your island. */
const guests = (): Guest[] => P().guests ||= [];
export const folkOf = (): Record<string, Villager> => (game.civic && game.civic.folk) || {};
const homeless = (): Villager[] => Object.values(folkOf()).filter(v => !(game.civic.npc || {})[v.id]);
/** Someone who has just said yes celebrates for a moment before they're off (performance.now()). */
const party: Record<string, number> = {}, PARTY = 3400;
const coming = (id: string): boolean => (P().folkIds || []).includes(id) || (P().guests || []).some(g => g.id === id);
/** Has this person from an area moved to your island, or are they on the way there? */
export const movedIn = (npc: string): boolean => { if (!AREA.on || AREA.test || !AREA.id) return false; const id = folkId(AREA.id, npc); return coming(id) && !(party[id] > performance.now()); };

/* ---------- things to give ---------- */
/** Copies in your pockets and backpack that aren't broken: nobody wants a snapped sword. */
const sound = (k: string): number[] => { const n = bagOf().filter(q => q === k).length; return wears(k) ? conditions(game.P.wear, k, n).flatMap((c, i) => c > 0 ? [i] : []) : Array.from({ length: n }, (_, i) => i); };
export const have = (k: string): number => k === COINS ? game.P.coins || 0 : fishOf(k) ? game.P.fish?.[k] || 0 : findOf(k) ? findCount(k) : k === 'fruit' ? (bagOf().includes('fruit') ? game.P.fruit || 0 : 0) : sound(k).length;
const pic = (k: string): string => k === COINS ? COIN : fishOf(k) ? fishIcon(k) : findOf(k) ? findIcon(k) : ICON[k] || '';
const nameOf = (k: string): string => k === COINS ? 'Coins' : fishOf(k) ? fishName(k) : findOf(k) ? findName(k) : INAME[k] || k;
/** "2 pieces of fruit", "a trout", "3 seashells", "20 coins". */
export const wantText = (w: Want): string => { const n = nameOf(w.k).toLowerCase(); return w.k === COINS ? w.n + ' coins' : w.k === 'fruit' ? (w.n > 1 ? w.n + ' pieces of fruit' : 'a piece of fruit') : w.n > 1 ? w.n + ' ' + n + 's' : (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n; };
/** How worn the last weapon you gave was, and its upgrades, in case it comes back. */
let gave = { used: 0, up: 0 };
/** One leaves your backpack, or your pockets if that's where the only one is. */
function dropOne(k: string): void {
  const P = game.P as any, i = bagOf().lastIndexOf(k), n = P.inv.length; if (i < n) P.inv[i] = null; else P.packInv[i - n] = null;
  if (P.eq === k && !P.inv.includes(k)) equip(null);
}
export function take(w: Want): boolean {
  if (have(w.k) < w.n) return false;
  if (w.k === COINS) gainCoins(-w.n);
  else for (let i = 0; i < w.n; i++) {
    if (fishOf(w.k)) takeFish(w.k); else if (findOf(w.k)) takeFind(w.k);
    else if (w.k === 'fruit') { game.P.fruit = (game.P.fruit || 1) - 1; if (!game.P.fruit) dropOne('fruit'); }
    else { // the most worn one that still works, and like selling one, your last takes its upgrades along
      const P = game.P as any; gave = { used: pullWear(w.k, sound(w.k)[0]), up: 0 }; dropOne(w.k);
      if (!bagOf().includes(w.k) && P.up?.[w.k]) { gave.up = P.up[w.k]; P.up = { ...P.up }; delete P.up[w.k]; }
    }
  }
  save(); renderBag(); return true;
}
/** Someone else gave it first: your things come back. */
function giveBack(w: Want): void {
  const P = game.P as any;
  if (w.k === COINS) gainCoins(w.n);
  else for (let i = 0; i < w.n; i++) {
    if (fishOf(w.k)) addFish(w.k); else if (findOf(w.k)) addFind(w.k);
    else if (w.k === 'fruit' && bagOf().includes('fruit')) P.fruit = (P.fruit || 0) + 1;
    else if (freeSlot() < 0) spawnDrops([w.k]);
    else if (w.k === 'fruit') { P.fruit = 1; takeItem('fruit'); }
    else { takeItem(w.k, gave.used); if (gave.up) P.up = { ...P.up, [w.k]: gave.up }; }
  }
  save(); renderBag();
}

/* ---------- the friendship panel ----------
   Small, where the bag opens, so you still see who you're talking to (hamilton 2026-12-24). What they say goes over their head. */
const heart = (on: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 16 2.500 12.500 3 8.500c.8-4.500 6.500-5.500 9-1.500 2.500-4 8.200-3 9 1.500.5 4-2 7.500-9 12.500z" fill="${on ? '#ff5d6c' : '#fff'}" stroke="#3a2342" stroke-width="2.200" stroke-linejoin="round"/></svg>`;
/** pop: the heart just won, which makes an entrance. */
const hearts = (h: number, pop = false): HTMLElement => { const e = el('div', 'vhearts'); e.innerHTML = Array.from({ length: HEARTS }, (_, i) => heart(i < h)).join(''); if (pop) e.children[h - 1]?.classList.add('new'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', h + ' of ' + HEARTS + ' hearts'); return e; };
let pane: HTMLElement | null = null, open: { card: Card; who: Speaker } | null = null, mouth: Speaker | null = null;
interface Speaker { id: string; name: string; app: any; c: any; pos: THREE.Vector3 }
interface Card { who: Speaker; h: number; line: string; want: Want | null; give: () => void; note?: string; invite?: () => void; far?: string; /** they've just had a present */ pop?: boolean }
function card(c: Card): void {
  if (!pane) { pane = el('div', 'vpane hide'); pane.id = 'vilPane'; document.getElementById('bag')!.after(pane); }
  if (document.documentElement.classList.contains('bagopen')) toggleBag(false);
  const who = mouth && mouth.c === c.who.c ? mouth : c.who; mouth = who; open = { card: c, who }; // the same speaker as before, so a new line replaces the last one
  const top = el('div', 'vtop'), row = el('div', 'vrow');
  top.append(el('b', '', who.name), el('small', '', person(persOf(who.id)).n), hearts(c.h, c.pop));
  if (c.want) {
    const n = have(c.want.k), i = el('i'), t = el('span', 'vwant'), b = el('button', 'btn', 'Give'), w = wantText(c.want); i.innerHTML = pic(c.want.k); const l = el('span'); l.append(el('small', '', nameOf(c.want.k)), el('b', '', Math.min(n, c.want.n) + '/' + c.want.n)); t.append(i, l); t.title = w; t.setAttribute('aria-label', 'Would like ' + w + '. You have ' + n);
    b.type = 'button'; b.id = 'vGive'; b.disabled = n < c.want.n; b.onclick = c.give; row.append(t, b);
  }
  if (c.invite) { const b = el('button', 'btn sun', c.far || 'Invite'); if (!c.far) { const o = Math.round(yesOdds(c.h) * 100) + '%'; b.append(' ', el('small', c.pop ? 'up' : '', o)); b.setAttribute('aria-label', `Invite, ${o} chance of a yes`); } b.type = 'button'; b.id = 'vInvite'; b.disabled = !!c.far; b.onclick = c.invite; row.append(b); }
  pane.replaceChildren(top); if (row.childNodes.length) pane.append(row); if (c.note) pane.append(el('p', 'vnote', c.note));
  pane.classList.remove('hide'); document.documentElement.classList.add('vilopen'); sayOver(who, c.line, 140);
}
export function closeCard(): void { if (!open) return; open = null; pane!.classList.add('hide'); document.documentElement.classList.remove('vilopen'); }
/** Nothing to press while a present is on its way over. */
const busy = (): void => pane!.querySelectorAll('button').forEach(b => { b.disabled = true; });
const flown = (w: Want): number => w.k === COINS ? 5 : w.n;
/** It goes away by itself when you walk off, open your bag, or something bigger opens. */
function cardTick(): void { if (open && (game.mode !== 'play' || !game.me || game.paused || game.hall || game.hp || !open.who.c.g.parent || near(open.who.pos) > 4.5 || document.documentElement.classList.contains('bagopen'))) closeCard(); }

/* ---------- out in the world ---------- */
/** Can you make friends with them? Anyone who isn't there for business, has nothing left to hand over, and isn't meant to be silent. */
export const canBefriend = (n: LiveNpc): boolean => AREA.on && !AREA.test && !!AREA.id && !n.d.work && n.d.talk !== 'none' && (!n.d.gift || hasGot(n.id)) && !coming(folkId(AREA.id, n.id));
const fisher = (): boolean => fishCount() > 0 || bagOf().some(k => !!poleOf(k));
export function befriend(n: LiveNpc, line = '', pop = false): void {
  const id = folkId(AREA.id, n.id), who = person(persOf(id)), all = pals(), today = dayOf(Date.now()), p = all[id] ||= { h: 0, want: pickWant(Math.random, fisher()), day: today };
  if (p.day !== today) { if (have(p.want.k) < p.want.n) p.want = pickWant(Math.random, fisher(), p.want); p.day = today; } // a new day, a new wish, so nobody waits for ever on something you can't find
  save();
  const full = (P().folkIds || []).length + guests().length >= FOLK_MAX, again = (l: string, pop = false) => befriend(n, l, pop), me: Speaker = { id, name: n.d.name, app: n.d.app, c: n.c, pos: n.pos }, voice = () => mouth?.c === n.c ? mouth : me;
  card({
    pop,    who: me, h: p.h, want: p.h < HEARTS ? p.want : null, line: line || (p.h < HEARTS ? any(who.ask).replace('{want}', wantText(p.want)) : any(who.thanks)),
    give: () => { const w = p.want, area = AREA.id; if (!take(w)) return; p.h = Math.min(HEARTS, p.h + 1); p.no = false; p.want = pickWant(Math.random, fisher(), p.want); p.day = today; save(); busy();
      fly({ to: n, from: game.me, pic: pic(w.k), n: flown(w), best: p.h >= HEARTS, land: () => { if (AREA.on && AREA.id === area && open?.who.c === n.c) again(any(who.thanks), true); else sayOver(voice(), any(who.thanks)); } }); },
    note: full ? `${FOLK_MAX} villagers live on your island. Ask one to leave at the town hall first.` : p.no ? 'Give them a present, then ask again.' : '',
    far: full ? 'Island full' : p.no ? 'Not yet' : '',
    invite: () => {
      if (!saysYes(p.h, Math.random)) { p.no = true; save(); sfx('tap', .8, .7); return again(p.h < HEARTS_PAL ? who.early : any(who.maybe)); }
      party[id] = performance.now() + PARTY; const area = AREA.id; guests().push({ id, name: n.d.name, app: npcApp(n.d), s: n.d.size }); save(); closeCard(); joy(n, true, n.d.name + ' said yes!'); gibberish(who.yes, n.pos.x, n.pos.z);
      sayOver(voice(), who.yes, 140); setTimeout(() => { if (AREA.on && AREA.id === area) { puff(n.pos.x, n.pos.z, '#fff4dc', 18); sfx('swish', .6, 1.2); } toast(n.d.name + ' will be on your island when you get home'); }, PARTY);
    },
  });
}

/* ---------- on your island ---------- */
interface Walker { id: string; v: Villager; look: string; c: any; name: string; app: any; pos: THREE.Vector3; yaw: number; path: any; plan: number; by?: number; lagT: number; col: any; quiet: number; /** in their house, out of sight unless you're in there too */ in: boolean; /** how long they've been trying to get to the door */ way: number }
const live = new Map<string, Walker>();
let isle: any = null, chat: { w: Walker; t: number; line: string } | null = null, planT = 0, asked: Record<string, number> = {}, toldFull = false;
const lookOf = (v: Villager) => v.name + v.s + JSON.stringify(v.app);
function gone(w: Walker): void { if (guest?.w === w) guest = null; if (chat?.w === w) endTalk(); dropChar(w.c); const i = game.colliders.indexOf(w.col); if (i >= 0) game.colliders.splice(i, 1); live.delete(w.id); }
/** Brings the people walking about in step with the island's list. */
export function syncVillagers(): void {
  if (!game.island || AREA.on) return; if (isle !== game.island) { for (const w of [...live.values()]) gone(w); isle = game.island; asked = {}; toldFull = false; }
  const folk = folkOf();
  for (const w of [...live.values()]) { const v = folk[w.id]; if (!v || lookOf(v) !== w.look) gone(w); else w.v = v; }
  for (const v of Object.values(folk)) if (!live.has(v.id)) {
    const c = slimChar(buildChar(v.app, v.name)); c.g.scale.setScalar(v.s); const w: Walker = { id: v.id, v, look: lookOf(v), c, name: v.name, app: v.app, pos: new THREE.Vector3(), yaw: 0, path: null, plan: -1, lagT: 0, col: { x: 0, z: 0, r: .34 * v.s, cat: true }, quiet: 20 + hash(v.id) % 40, in: false, way: 0 };
    c.g.visible = false; scene.add(c.g); live.set(v.id, w);
  }
  if (game.island.title) return;
  const p = P(), ids = Object.keys(folk), arrived = guests().filter(g => ids.includes(g.id));
  for (const id of p.folkIds || []) if (!ids.includes(id) && p.pals?.[id]) p.pals[id] = { ...p.pals[id], h: 1, no: false }; // they went back to where you met: still friends, but you'd have to win them over again
  p.folkIds = ids; tally('friends', arrived.length); if (arrived.length) p.guests = guests().filter(g => !ids.includes(g.id)); if (ids.length < FOLK_MAX) toldFull = false; save();
}
/** Those who said yes move in once you're home, one at a time. */
function bringHome(): void {
  const g = (P().guests || [])[0]; if (!g || toldFull || game.mode !== 'play' || game.island!.title || game.P.kitCode !== game.island!.code || !isIslander()) return;
  const t = performance.now(); if (t - (asked[g.id] || -1e9) < 15e3) return; asked[g.id] = t; srv({ t: 'folk', op: 'join', v: g });
}
export function onFolk(m: any): void {
  if (AREA.on || !game.island) return;
  if (m.t === 'folk_no') {
    if (m.why === 'late') { closeCard(); giveBack({ k: String(m.k), n: Math.min(99, m.n | 0) }); toast('Someone else brought it first, so you got yours back'); }
    if (m.why === 'full') { const g = guests().find(q => q.id === m.id); toldFull = true; if (g) toast(`There's no room for ${g.name} yet. Ask a villager to leave at the town hall.`); }
    return;
  }
  const v: Villager | null = m.id ? (m.folk || {})[m.id] : null;
  if (m.folk) { game.civic.folk = m.folk; syncVillagers(); renderNpcHomes(false); }
  const w = m.id ? live.get(m.id) : null;
  if (m.op === 'in' && v) toast(v.name + ' moved to the island! Pick a spot for their house at the town hall');
  if (m.op === 'job' && v) toast(v.job ? `${v.name} is the island's ${JOB_NAME[v.job].toLowerCase()} now! ` + (!tradeOf(v.job) ? `Find them at the ${v.job === 'bank' ? 'bank' : 'town hall'}` : (game.civic.npc || {})[shopKey(v.id)] ? 'Their shop has been done up to match' : 'Their shop is ready to build: see New Constructions at the town hall') : v.name + ' has no job now');
  if (m.op === 'gave' && w) {
    const mine = m.by === myId(), from = mine ? game.me : (game.bots.find(b => b.id === m.by) as Body | undefined) || null, l = any(person(w.v.pers).thanks), g: Want = { k: String(m.k), n: Math.min(99, m.n | 0) };
    fly({ to: w, from: w.c.g.visible ? from : null, pic: pic(g.k), n: flown(g), best: w.v.h >= HEARTS, land: () => { if (mine && open?.who.c === w.c) homeCard(w, l, true); else if (chat?.w === w) say(w, l); else sayOver(w, l); } });
  }
  if (m.op === 'out') toast(m.why === 'asked' ? m.name + ' packed up and left the island' : m.name + ' felt forgotten and moved away');
  if (m.op === 'gift' && w) present(w);
  if (!NET.on && m.folk) saveLocalCivic();
}
/** The rare present: an outfit you don't have yet, or a good weapon. */
function present(w: Walker): void {
  const own = (k: string) => Object.entries(OUTFITS[k].wear).every(([s, id]) => (game.P.ward[s] || []).includes(id)), fits = ['samurai', 'ronin', 'knight', 'cowboy', 'captain', 'royal'].filter(k => !own(k)), arms = ['katana', 'greatsword', 'dual', 'bow', 'masterpole'].filter(k => !bagOf().includes(k));
  const all = [...fits.map(k => 'o:' + k), ...arms], k = any(all); say(w, person(w.v.pers).gift); puff(w.pos.x, w.pos.z, '#ffc93c', 26); sfx('blip3', 1);
  if (!k) { gainCoins(200); toast(w.name + ' gave you 200 coins!'); return; }
  if (k.startsWith('o:')) { toast(w.name + ' gave you something rare: ' + OUTFITS[k.slice(2)].name + '!'); unlockOutfit(k.slice(2)); return; }
  toast(w.name + ' gave you something rare: ' + INAME[k] + '!'); if (freeSlot() < 0 || !takeItem(k)) spawnDrops([k]);
}

/* ---------- talking at home ---------- */
export interface VilTarget { vil: Walker; nohit: true }
export function villagerNear(): Walker | null {
  if (!game.me || AREA.on || game.hall || game.hp || (game.indoor && !guest)) return null; let best: Walker | null = null, bd = 2.2;
  for (const w of live.values()) { const d = near(w.pos); if (w.c.g.visible && d < bd) { bd = d; best = w; } } return best;
}
/** Everyone walking about, for tapping on them (entities/npctap.ts). */
export const villagersHere = (): Iterable<Walker> => live.values();
function say(w: Walker, t: string): void {
  if (game.thomas && game.thomas.talk > 0) { game.thomas.talk = 0; game.thomas.pages = null; }
  chat = { w, t: 0, line: t }; const b = $('#bubble'); b.innerHTML = ''; b.classList.add('named', 'more'); b.append(namePill(w.name, w.c.shirt), t); b.classList.remove('hide'); gibberish(t, w.pos.x, w.pos.z);
}
export function endTalk(): void { if (!chat) return; chat = null; if (!(game.thomas && game.thomas.talk > 0)) $('#bubble').classList.add('hide'); }
function lineOf(w: Walker): string {
  const p = person(w.v.pers); if (w.v.h <= 1) return any(p.low); if (!(game.civic.npc || {})[w.id] && Math.random() < .5) return p.roof;
  if (w.v.job && !w.in && Math.random() < .3) return WORK_LINES[w.v.job].out;
  return Math.random() < .7 ? any(p.home) : any(smallTalk({ app: w.app, act: 'walk' }));
}
/** First a word, then, pressing again, the friendship card. */
export function talkVillager(w: Walker): void {
  game.me!.yaw = Math.atan2(w.pos.x - game.me!.pos.x, w.pos.z - game.me!.pos.z);
  if (chat?.w !== w) { say(w, lineOf(w)); srv({ t: 'folk', op: 'chat', id: w.id }); return; }
  endTalk(); homeCard(w);
}
function homeCard(w: Walker, line = '', pop = false): void {
  const v = w.v, p = person(v.pers), want = v.want, built = !!(game.civic.npc || {})[w.id];
  card({
    who: w, h: v.h, pop, want, line: line || (want ? any(p.ask).replace('{want}', wantText(want)) : 'You\'ve already made ' + w.name + '\'s day. Come back tomorrow!'),
    give: () => { if (!want || !take(want)) return; busy(); srv({ t: 'folk', op: 'give', id: w.id, k: want.k, n: want.n }); },
    note: [v.h <= 1 ? w.name + ' is thinking about leaving. A present would help.' : '', built ? '' : w.name + ' needs a house. Get one at the town hall.'].filter(Boolean).join(' '),
  });
}

/* ---------- in their house ---------- */
/** Whoever you've found at home, and where they are in the room. */
let guest: { w: Walker; h: any; x: number; z: number; yaw: number; seat: any } | null = null, seenIn: any = null;
/** The chair they're in, so you don't sit on them. */
/** Is anybody in this house with you: its villager, or Thomas? */
export const homeSomeone = (): boolean => !!guest || !!game.thomas?.in && game.indoor?.h?.npc === 'thomas';
export const homeSeat = (): any => guest?.seat || null;
const now0 = () => wNow() / 1000;
const doorOf = (id: string) => { const h = (game.civic.npc || {})[id]; return h ? { x: h.x + Math.sin(h.rot || 0) * 2.5, z: h.z + Math.cos(h.rot || 0) * 2.5, yaw: h.rot || 0 } : null; };
/** You've gone into a house, or come out: is its villager there? They stay as long as you do. */
function findGuest(now: number): void {
  const h = game.indoor?.h || null; if (h === seenIn) return; seenIn = h;
  if (guest) { const w = guest.w, d = doorOf(w.id); guest = null; if (chat?.w === w) endTalk(); w.c.emote = null; w.by = undefined; if (d) w.pos.set(d.x, 0, d.z); w.c.g.visible = false; }
  const w = h?.npc && !h.shop ? live.get(h.npc) : null, room = decorRoom(); if (!w || !room || isHired(w.id) || !atHome(w.id, now)) return;
  const p = roomPlace(room, hash(w.id + Math.floor(now / 600))); guest = { w, h, ...p }; w.in = true; w.way = 0; w.pos.set(p.x, 0, p.z); w.yaw = p.yaw; w.by = undefined;
}
/** True while they're in their house (or on the way in), or away with whoever hired them. */
function indoors(w: Walker, now: number, dt: number, me: any): boolean {
  const off = () => { const i = game.colliders.indexOf(w.col); if (i >= 0) game.colliders.splice(i, 1); };
  if (guest?.w === w && me) {
    const talking = chat?.w === w, d = near(w.pos); if (guest.seat) w.c.emote = w.c.emote?.k === 'sit' ? w.c.emote : { k: 'sit', t: 0, seat: guest.seat.y }; else w.yaw = turnTo(w.yaw, talking || d < 3 ? Math.atan2(me.pos.x - w.pos.x, me.pos.z - w.pos.z) : guest.yaw, dt * 6);
    w.c.swim = false; w.pos.y = baseY(w, dt); w.col.x = w.pos.x; w.col.z = w.pos.z; if (!guest.seat && !game.colliders.includes(w.col)) game.colliders.push(w.col); w.c.g.visible = true; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; animChar(w.c, dt, false, 0); return true;
  }
  if (isHired(w.id)) { off(); w.c.g.visible = false; return true; }
  const door = doorOf(w.id), home = !!door && atHome(w.id, now);
  if (!home) { if (w.in) { w.in = false; w.by = undefined; if (door) { w.pos.set(door.x, 0, door.z); w.yaw = door.yaw; } } w.way = 0; return false; }
  if (w.in) { off(); w.c.g.visible = false; return true; }
  if (chat?.w === w) return false; // not in the middle of a chat
  const gap = Math.hypot(door!.x - w.pos.x, door!.z - w.pos.z); w.way += dt;
  if (!w.c.g.visible || gap < .7 || w.way > 25) { w.in = true; off(); w.c.g.visible = false; return true; }
  if (!game.colliders.includes(w.col)) game.colliders.push(w.col); catStep(w as any, door!.x, door!.z, 1.9, dt); w.yaw = turnTo(w.yaw, Math.atan2(door!.x - w.pos.x, door!.z - w.pos.z), dt * 8);
  w.c.swim = isSwim(w.pos.x, w.pos.z); w.c.swimMove = true; w.pos.y = baseY(w, dt); w.col.x = w.pos.x; w.col.z = w.pos.z; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; animChar(w.c, dt, true, .6); return true;
}

/* ---------- each frame ---------- */
export function villagersTick(dt: number): void {
  cardTick();
  if (AREA.on || !game.island) { if (live.size) { for (const w of [...live.values()]) gone(w); isle = null; } return; }
  if (isle !== game.island) syncVillagers();
  if (!NET.on && game.mode === 'play' && !game.island.title && game.civic.folkDay !== dayOf(Date.now())) srv({ t: 'folk', op: 'day' });
  bringHome(); villageTick(dt); findGuest(now0()); const me = game.mode === 'play' ? game.me : null, now = wNow() / 1000;
  if ((planT -= dt) <= 0) for (const w of live.values()) if (!w.path || w.plan !== planned()) { // one at a time: working out a walk takes a moment
    const s = hash(w.id + game.island.seed), first = !w.path; w.path = catPath(s, w.id); w.plan = planned(); planT = .25;
    if (first) { const a = catAt(w.path, now); w.pos.set(a.x, 0, a.z); w.yaw = a.yaw; w.by = undefined; } break;
  }
  if (chat && (!me || near(chat.w.pos) > 4.5 || (chat.t += dt) > 14 || game.hall || (game.thomas && game.thomas.talk > 0) || game.P.eq === 'camera')) endTalk();
  for (const w of live.values()) {
    if (!w.path) continue; if (indoors(w, now, dt, me)) continue; if (!game.colliders.includes(w.col)) game.colliders.push(w.col);
    const s = catAt(w.path, now), d = me && !game.indoor ? near(w.pos) : 99, talking = chat?.w === w; let moving = false, spd = .5;
    if (talking || d < 1.9) { w.yaw = turnTo(w.yaw, Math.atan2(me!.pos.x - w.pos.x, me!.pos.z - w.pos.z), dt * 7); w.lagT = 0; }
    else {
      const dx = s.x - w.pos.x, dz = s.z - w.pos.z, gap = Math.hypot(dx, dz); w.lagT = gap > 1.5 ? w.lagT + dt : 0;
      if (gap > 14 || w.lagT > 8) { w.pos.x = s.x; w.pos.z = s.z; w.lagT = 0; w.by = undefined; } // stuck behind something, or after a long chat: back on the walk everyone else sees
      else if (gap > .01) { catStep(w as any, s.x, s.z, gap > 1.5 ? 3.2 : Math.max(1.7, gap * 4), dt); spd = gap > 1.5 ? .9 : .5; }
      moving = gap > .08 || s.moving; if (gap > .15) w.yaw = turnTo(w.yaw, Math.atan2(dx, dz), dt * 8); else if (s.moving) w.yaw = turnTo(w.yaw, s.yaw, dt * 8);
    }
    // now and then they call out as you pass
    if (me && !talking && d < 6 && !chat && (w.quiet -= dt) <= 0) { w.quiet = 60 + Math.random() * 60; sayOver(w, any(person(w.v.pers).home), 100); }
    w.c.swim = isSwim(w.pos.x, w.pos.z); w.c.swimMove = moving; w.pos.y = baseY(w, dt); w.col.x = w.pos.x; w.col.z = w.pos.z;
    w.c.g.visible = true; w.c.g.position.copy(w.pos); w.c.g.rotation.y = w.yaw; if (Math.hypot(w.pos.x - cam.position.x, w.pos.z - cam.position.z) < 60) animChar(w.c, dt, moving, spd);
  }
  if (chat) {
    const w = chat.w; talkAt(V.set(w.pos.x, w.pos.y + 1.95 * (w.c.h || 1) * w.v.s, w.pos.z)).project(cam); const b = $('#bubble'), n = b.offsetWidth, hx = (V.x * .5 + .5) * gW(), cx = clamp(hx, n / 2 + 14, gW() - n / 2 - 14);
    b.style.left = cx + 'px'; b.style.top = Math.max(bubbleMin(b), (-V.y * .5 + .5) * gH() - 6) + 'px'; b.style.setProperty('--tx', clamp(hx - (cx - n / 2), 26, n - 26) + 'px');
  }
}

/* ---------- the town hall ---------- */
/** Whose house the permit in your pockets is for. */
export const houseFor = (): string => { const h = homeless(); return (h.find(v => v.id === P().vilFor) || h[0])?.id || ''; };
export function renderVillagers(): void {
  const list = $('#twVilItems'), all = Object.values(folkOf()); list.replaceChildren(); $('#twVilN').textContent = `${all.length} of ${FOLK_MAX} villagers live here. Meet people while exploring, then invite them. Anyone might say yes, and every heart makes it likelier.`;
  for (const v of all) {
    const r = el('div', 'twitem'), b = el('b', '', v.name), acts = el('div', 'vacts'); b.append(hearts(v.h), el('small', 'twsub', (v.job ? JOB_NAME[v.job] + ', ' + person(v.pers).n.toLowerCase() : person(v.pers).n) + (v.want ? ', would like ' + wantText(v.want) : ', happy for today')));
    if (!(game.civic.npc || {})[v.id]) {
      const held = game.P.inv.includes('vilhome') && houseFor() === v.id, h = el('button', 'btn ' + (held ? 'ghost' : 'leaf'), held ? 'In your pockets' : 'Take house'); h.type = 'button'; h.dataset.vhouse = v.id;
      if (held) h.dataset.back = 'vilhome';
      else h.onclick = () => { P().vilFor = v.id; if (game.P.inv.includes('vilhome')) { save(); renderVillagers(); return; } const j = freeSlot(); if (j < 0) { toast('Your pockets are full'); return; } game.P.inv[j] = 'vilhome'; grantItem(null, j); renderVillagers(); };
      acts.append(h);
    }
    if (isAdminMe()) { const o = el('button', 'btn ghost', 'Ask to leave'); o.type = 'button'; o.dataset.vout = v.id; o.onclick = () => openDelBox({ title: 'Ask ' + v.name + ' to leave?', warn: 'They go back to where you met, and their house comes down. You can win them over again later.', go: 'Ask to leave', fn: () => { tapSound(); srv({ t: 'folk', op: 'leave', id: v.id }); return true; } }); acts.append(o); }
    r.append(b, acts); list.append(r);
  }
}
