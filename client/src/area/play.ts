// Being in an area: its people walk about and talk, doors lead on, chests open once, and healing springs heal.
import { XP_CHEST } from '../core/xp';
import { tally } from '../save/life';
import * as THREE from 'three';
import { game } from '../core/state';
import { $, hash } from '../core/util';
import { animChar } from '../entities/character';
import { earnXP, inFight, healMe, hpFull, spawnCoins, gainCoins, dropAt } from '../entities/combat';
import { resolve } from '../entities/player';
import { toast, puff, V } from '../entities/critters';
import { wNow } from '../entities/thomas';
import { gibberish, sfx } from '../audio/sound';
import { landY, groundY, isSwim } from '../world/terrain';
import { cam, scene } from '../render/scene';
import { gW, gH } from '../core/screen';
import { restNow, resting } from '../core/rest';
import { bigTalk, namePill } from '../ui/chat';
import { bagOpen, equip, freeSlot, renderBag, spawnDrop, takeItem } from '../ui/inventory';
import { INAME } from '../ui/icons';
import { enterShop, isShop, shopName, shopTick } from './indoors';
import { AREA, PEACE, elsewhere, inPeace, waterAt, type Live, type LiveNpc } from './state';
import type { AreaChest, AreaDoor, AreaObj, AreaZone } from './doc';
import { RACING, SAL, SAL_ID } from '../core/races';
import { askRace } from './race';
import { doing, live, npcs, openLid, showLock, lockTick } from './build';
import { boatNear, getIn, riding } from './boats';
import { fishName, fishOf } from '../core/fish';
import { addFish, fishing } from '../entities/fishing';
import { fireNear, fireTop, openCampfire } from '../entities/campfire';
import { findName, findOf } from '../core/finds';
import { addFind, findsTick } from './finds';
import { paintedTick } from './painted';
import { wears } from '../core/wear';
import { goThrough } from './explore';
import { OUTFITS, WEAR } from '../entities/appearance';
import { hasGot, setGot, addKey, keyNamed, keysHeld, isOpen, tryLock } from './keyring';
import { keyId, lockShort, loot, rolls, type Lock, type Loot } from '../core/locks';
import { hazeTick } from './ways';
import { delveTick } from './delving';
import { delving, haulItem } from './hauling';
import { hiddenByHill } from './sight';
import { drawTogether, batchTick } from './batch';
import { view } from '../camera/view';
import { isFading } from '../camera/seethrough';
import { openShop } from './shop';
import { isHired } from './merc';
import { befriend, canBefriend, cardOn, closeCard, movedIn, nextLine, sayMore } from '../town/villagers';
import { legs, along } from './jobs';
import { folkTick, folkSync, isGone, isScared, feet } from './folk';
import { footing } from './perch';
import { speech, talks } from './talk';
import { workTick, workSync, workYaw } from './working';
import { joinIn, joining } from '../entities/joinin';
import { jobOf } from '../entities/tools';
import { keyMoment } from '../entities/keyget';
import { unlockOutfit, unlockWear } from '../entities/thomas';
import { closeUp } from '../camera/talkcam';

/** Not here: off with whoever hired them, or living on your island now. */
const away = (id: string) => isHired(id) || movedIn(id);
const near = (x: number, z: number) => Math.hypot(x - game.me!.pos.x, z - game.me!.pos.z);

/* ---------- handing things over ---------- */
const isFood = (k: string): boolean => k === 'fruit' || !!fishOf(k);
/** at: where it comes from, for what flies into your hands. */
function give(k: string, at?: { x: number; y: number; z: number }): void {
  const [kind, a, b] = k.split(':'); // o:samurai is a whole outfit, w:hat:kasa one piece: straight into the wardrobe
  if (kind === 'o' || kind === 'w') { if (AREA.test) toast('Players get: ' + (kind === 'o' ? OUTFITS[a]?.name : WEAR[a]?.[b])); else if (kind === 'o') unlockOutfit(a); else unlockWear(a, b); return; }
  if (keyId(k)) { const q = keyNamed(k)!; addKey(k); keyMoment(q.n, q.c, at); sfx('blip3', .8); return; }
  if (delving() && !findOf(k)) { if (INAME[k] && !isFood(k) && haulItem({ k })) toast(INAME[k] + ' sent to the chest outside'); return; }
  if (fishOf(k)) { toast(AREA.test || addFish(k) ? 'You got: ' + fishName(k) + '!' : 'Your food basket is full'); return; }
  if (findOf(k)) { toast(addFind(k) ? 'You got: ' + findName(k) + '!' : 'You can\'t carry any more of those'); return; }
  if (!INAME[k]) return;
  if (freeSlot() < 0 || !takeItem(k)) { spawnDrop(k); toast('Your bag is full, so the ' + INAME[k].toLowerCase() + ' is at your feet'); }
  else toast('You got: ' + INAME[k] + '!');
}
/** What a beaten enemy leaves, as set in the maker. Items land on the ground for anyone; fish and clothes go to whoever
    beat it. A key goes to every player close by who hasn't one, so nobody in a group is left outside. */
loot.fn = (l: Loot[], at, mine) => {
  if (!AREA.on || !game.me) return;
  for (const q of rolls(l)) {
    if (delving() && isFood(q.k)) continue; // nothing to eat down there but what you brought
    if (keyId(q.k)) { if (near(at.x, at.z) < 40 && !keysHeld(keyId(q.k))) give(q.k, { x: at.x, y: at.y + .8, z: at.z }); }
    else if (mine) { if (INAME[q.k] && !fishOf(q.k)) dropAt(q.k, at); else give(q.k); }
  }
};

/* ---------- talking ---------- */
let chat: { n: LiveNpc; page: number; t: number; say: string[] } | null = null;
/** Has this player already heard them out? Only kept for people who say their lines once. */
const heard = (n: LiveNpc) => !!n.d.once && hasGot('s' + n.id);
const has = (n: LiveNpc) => talks(n.d, hasGot(n.id), heard(n));
const isSal = (n: LiveNpc) => n.id === SAL_ID;
/** Is there any point in going up to them? */
const meets = (n: LiveNpc) => has(n) || !!n.d.work || canBefriend(n) || (!!n.d.gift && !hasGot(n.id));
function say(n: LiveNpc, page: number, all: string[]): void {
  closeCard(); chat = { n, page, t: 0, say: all }; bigTalk(n.c, endChat); const b = $('#bubble'), t = all[page] || '...';
  b.innerHTML = ''; b.classList.add('named'); b.append(namePill(n.d.name, n.c.shirt), t); b.classList.toggle('more', page < all.length - 1 || !!n.d.work); b.classList.remove('hide');
  gibberish(t, n.pos.x, n.pos.z);
}
export function endChat(): void { if (chat) { chat = null; $('#bubble').classList.add('hide'); } }
export function talkTo(n: LiveNpc): void {
  if (canBefriend(n)) return talkFriend(n);
  if (resting(n.c)) return;
  const trade = () => { if (n.d.work) openShop(n); };
  if (!chat || chat.n !== n) { const all = speech(n.d, hasGot(n.id), heard(n)); if (all.length) return say(n, 0, all); present(n); return trade(); }
  if (chat.page < chat.say.length - 1) return say(n, chat.page + 1, chat.say);
  endChat(); if (!n.d.work) restNow(n.c); if (n.d.once && !heard(n)) setGot('s' + n.id); present(n); trade();
}
/** Someone you can be friends with says what they have to say on their card, so the hearts and Give item are up from the first word to the last. */
let told: { n: LiveNpc; page: number; say: string[] } | null = null;
function talkFriend(n: LiveNpc): void {
  endChat(); const on = cardOn(n.c) && told?.n === n; if (on && told!.page >= told!.say.length - 1) return nextLine(); if (!cardOn(n.c) && resting(n.c)) return;
  if (on) told!.page++; else told = { n, page: 0, say: speech(n.d, hasGot(n.id), heard(n)) };
  const t = told!, line = (t.say[t.page] || '').replace(/_/g, ' '); // _ would light words up
  if (on) sayMore(line || '...'); else befriend(n, line);
  if (t.page >= t.say.length - 1) { if (n.d.once && !heard(n)) setGot('s' + n.id); present(n); }
}
function present(n: LiveNpc): void { if (n.d.gift && !hasGot(n.id)) { setGot(n.id); give(n.d.gift, { x: n.pos.x, y: n.pos.y + 1, z: n.pos.z }); sfx('tap', 1, 1.5); } }

/* ---------- the action button ---------- */
export interface AreaTarget { area: true; nohit: true; label: string; npc?: LiveNpc; door?: AreaDoor; chest?: Live; /** a building with a door, or a locked gate */ way?: AreaObj; act?: () => void }
export function areaTarget(): AreaTarget | null {
  const me = game.me; if (!me || me.sit || riding() || RACING.on || (game.indoor && !AREA.shop) || game.hp) return null;
  let best: AreaTarget | null = null, bd = 99;
  const offer = (d: number, max: number, t: () => AreaTarget) => { if (d < max && d < bd) { bd = d; best = t(); } };
  for (const n of npcs) if (!elsewhere(n.d) && meets(n) && !isGone(n.id) && !isScared(n.id) && !away(n.id) && !resting(n.c) && Math.abs(n.pos.y - me.pos.y) < 3) offer(near(n.pos.x, n.pos.z), 1.6 + n.d.size * .9, () => ({ area: true, nohit: true, label: (has(n) ? 'talk to ' : n.d.work ? 'trade with ' : 'greet ') + n.d.name, npc: n }));
  if (game.indoor) return best;
  for (const L of doing()) {
    if (L.kind === 'npc' && away(L.id)) continue;
    if (L.kind === 'chest' && !hasGot(L.id)) offer(near(L.x, L.z), 2, () => ({ area: true, nohit: true, label: 'open chest', chest: L }));
    else if (L.kind === 'door') { const d = AREA.doc!.doors.find(q => q.i === L.id); if (d) offer(near(L.x, L.z), 1.9, () => ({ area: true, nohit: true, label: isOpen(d) ? 'go through' : 'unlock', door: d })); }
    else if (L.way) { const o = L.way.o; if (L.way.gate ? !isOpen(o) : o.to || isShop(o)) offer(near(L.way.x, L.way.z), L.way.gate ? 2.4 : 1.7, () => ({ area: true, nohit: true, label: isOpen(o) ? (isShop(o) ? 'visit ' + shopName(o) : 'go in') : 'unlock', way: o })); }
  }
  const boat = boatNear(); if (boat) offer(boat.d, 1.5, () => ({ area: true, nohit: true, label: boat.b.who.length ? 'hop in' : 'drive the boat', act: () => getIn(boat.b) }));
  const sal = npcs.find(isSal); if (sal) offer(near(sal.pos.x, sal.pos.z), 2.8, () => ({ area: true, nohit: true, label: 'talk to ' + SAL, act: askRace }));
  // whoever or whatever else is just as near comes first: a cook stands right by their fire
  const fire = fishing() ? null : fireNear(); if (fire) offer(fire.d + 1, 3.2, () => ({ area: true, nohit: true, label: 'cook', act: openCampfire }));
  return best;
}
/** Through a door, or into a building; or, for a gate, just opening it. The lock comes first. */
function enter(o: AreaDoor | AreaObj, pressed: boolean): void {
  const shut = !isOpen(o); if (!tryLock(o, pressed)) return;
  const L = live.get(o.i); if (shut && L) showLock(L, false, true);
  if ('look' in o) goThrough(o.to, o.col); else if (isShop(o)) enterShop(o); else if (o.to) goThrough(o.to);
}
export function areaAct(t: AreaTarget): void {
  if (t.act) t.act(); else if (t.npc) talkTo(t.npc); else if (t.door) enter(t.door, true); else if (t.way) enter(t.way, true);
  else if (t.chest) {
    const d = AREA.doc!.chests.find(c => c.i === t.chest!.id) as AreaChest | undefined; if (!d) return;
    setGot(d.i); tally('chests'); earnXP(XP_CHEST); const y = landY(d.x, d.z); lids.set(d.i, 0); puff(d.x, d.z, '#ffc93c', 16); sfx('whack', .6, 1.6);
    if (d.coins) { const n = Math.min(12, d.coins); spawnCoins(d.x, y + .8, d.z, n); if (d.coins > n) { gainCoins(d.coins - n); toast('+' + d.coins + ' coins!'); } }
    if (d.item) give(d.item, { x: d.x, y: y + .6, z: d.z });
  }
}
/** Lids on their way up: how far open each is, 0 to 1. */
const lids = new Map<string, number>();

/* ---------- each frame ---------- */
const WALK = 1.15;
const strolls = new Map<string, { key: string; pts: { x: number; z: number }[] }>();
/** No deep water on the straight line between two spots. */
function dry(x0: number, z0: number, x1: number, z1: number): boolean { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .5)); for (let i = 1; i <= n; i++) if (isSwim(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; }
/** Where someone who wanders is right now. It comes from the shared clock, so everyone sees them in the same place. */
export function stroll(d: { i: string; x: number; z: number; rad: number; y?: number; wet?: boolean }, t: number): { x: number; z: number; yaw: number; moving: boolean } {
  const T = d.rad * 2 / WALK + 5, off = hash(d.i) % 1000 / 1000 * T, n = Math.floor((t + off) / T), u = t + off - n * T;
  const free = d.wet || !!d.y || isSwim(d.x, d.z); // up on something, the edge stops them instead; put in the water, that's where they're meant to be
  const spot = (k: number) => { const a = hash(d.i + ':' + k) % 6283 / 1000, r = d.rad * Math.sqrt(hash(k + '.' + d.i) % 1000 / 1000), x = d.x + Math.cos(a) * r, z = d.z + Math.sin(a) * r; return (!free && !dry(d.x, d.z, x, z)) || Math.abs(landY(x, z) - landY(d.x, d.z)) > r * .8 + .3 ? { x: d.x, z: d.z } : { x, z }; };
  const key = [n, d.x, d.z, d.rad, free].join(); let leg = strolls.get(d.i);
  if (!leg || leg.key !== key) { const a = spot(n), b = spot(n + 1); if (strolls.size > 600) strolls.clear(); strolls.set(d.i, leg = { key, pts: free || dry(a.x, a.z, b.x, b.z) ? [a, b] : [a, { x: d.x, z: d.z }, b] }); } // water in between: round by way of home, which both spots can reach
  let go = u * WALK; const P = leg.pts;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z); if (go < L) { const k = go / L; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw, moving: true }; } go -= L; if (i === P.length - 1) return { ...b, yaw, moving: false }; }
  return { ...P[0], yaw: 0, moving: false };
}
const turn = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);
/** Where someone who walks about ought to be just now. */
const walkSpot = (d: LiveNpc['d']) => d.mv === 'path' && d.path?.length ? along(legs(d), WALK, wNow() / 1000) : stroll(d.mv === 'auto' ? { ...d, rad: 4 } : d, wNow() / 1000);
/** Who has stopped to join in with a player's emote: they stay put for it. */
const dancing = new Set<string>();
function npcTick(n: LiveNpc, dt: number): void {
  if (elsewhere(n.d)) { n.c.g.visible = false; return; }
  n.c.g.visible = !away(n.id) && !isGone(n.id); if (!n.c.g.visible) { workTick(n, dt, false, 99); return; } // off with the player who hired them
  const me = game.mode === 'play' ? game.me : null, d = n.d, dist = me ? near(n.pos.x, n.pos.z) : 99, talking = !!chat && chat.n === n || cardOn(n.c);
  const far = Math.hypot(n.pos.x - cam.position.x, n.pos.z - cam.position.z) > 55; if (far === !!n.c.g.parent) { if (far) scene.remove(n.c.g); else scene.add(n.c.g); }
  if (folkTick(n, dt, () => d.act === 'walk' ? walkSpot(d) : { x: n.sit ? n.sit.x : d.x, z: n.sit ? n.sit.z : d.z })) { if (talking) { endChat(); if (cardOn(n.c)) closeCard(); } workTick(n, dt, false, 99); return; }
  let moving = false;
  if (d.act === 'walk' && !talking && !dancing.has(n.id)) {
    const s = walkSpot(d), [x, z] = n.up ? [s.x, s.z] : resolve(s.x, s.z, .35), gap = Math.hypot(x - n.pos.x, z - n.pos.z);
    // after a chat they catch up at a brisk walk; from far off they're simply there
    const k = gap > 8 || far ? 1 : Math.min(1, WALK * (s.moving && gap < .3 ? 1.6 : 2) * dt / (gap || 1));
    const nx = n.pos.x + (x - n.pos.x) * k, nz = n.pos.z + (z - n.pos.z) * k; moving = gap > .02 && (!n.up || footing(n.up, nx, nz)); /* up on a roof, they stop at the edge */ if (moving) { n.pos.x = nx; n.pos.z = nz; } n.pos.y = groundY(n.pos.x, n.pos.z); n.x = n.pos.x; n.z = n.pos.z;
    if (moving) n.yaw = turn(n.yaw, gap > .3 ? Math.atan2(x - n.pos.x, z - n.pos.z) : s.yaw, dt * 7);
  }
  if (far) { workTick(n, dt, false, 99); return; }
  const fan = isScared(n.id) || d.talk === 'none' ? null : joinIn(n.id, n.c, n.pos, !!n.sit || !!d.in);
  if (fan) dancing.add(n.id); else dancing.delete(n.id);
  const job = jobOf(d.act), swim = !n.sit && !n.up && isSwim(n.pos.x, n.pos.z);
  if (job) { if (talking || (fan && !joining(n.c))) n.c.emote = null; else if (!n.c.emote && !n.c.act) n.pose(); if (n.face === undefined) n.face = d.in ? d.r : workYaw(n, live.values()); }
  else if (!fan && !n.c.emote && !n.c.act && !talking && (d.act === 'sit' || d.act === 'dance')) n.pose(); // back to what they were at
  if (d.in) n.pos.y = groundY(n.pos.x, n.pos.z) + (d.y || 0); else if (d.y && !n.sit) { n.pos.y = feet(n, dt); if (isGone(n.id)) return; }
  if (!n.sit) { if (fan) n.yaw = turn(n.yaw, Math.atan2(fan.pos.x - n.pos.x, fan.pos.z - n.pos.z), dt * 7); else if (talking || (dist < (isSal(n) ? 5 : 2.6) && !moving && !job && (has(n) || isSal(n)))) n.yaw = turn(n.yaw, Math.atan2(me!.pos.x - n.pos.x, me!.pos.z - n.pos.z), dt * 7); else if (d.act !== 'walk') n.yaw = turn(n.yaw, n.face ?? d.r, dt * 3); }
  n.c.swim = swim; n.c.swimMove = moving; if (swim) n.pos.y = waterAt(n.pos.x, n.pos.z) - (.85 * (n.c.h || 1) - .1) * d.size;
  n.c.g.position.copy(n.pos); n.c.g.rotation.y = n.yaw; animChar(n.c, dt, moving, moving ? .45 : 0); workTick(n, dt, !!job && !talking && !fan, dist);
}

/* ---------- your first weapon ---------- */
const inZone = new Set<string>(); let healT = 0, armed = false, wasOn = false, cull = 0;
/** Arriving: nothing goes off just because you landed on it. */
export function arrive(): void { armed = false; inZone.clear(); endChat(); lids.clear(); for (const L of live.values()) { if (L.kind === 'chest') openLid(L, hasGot(L.id)); if (L.lock) showLock(L, !hasGot('u' + L.id)); } }

const need = (l: Lock) => lockShort(l, AREA.doc?.keys || []);
const tags: HTMLElement[] = [];
/** Small floating labels: where a door goes, and three dots over someone with something to say. */
function labels(): void {
  let n = 0; const me = game.me, on = AREA.on && game.mode === 'play' && me && !game.mapOpen && !game.paused && game.P.eq !== 'camera';
  const put = (text: string, x: number, y: number, z: number, cls: string) => {
    V.set(x, y, z).project(cam); if (V.z > 1) return; let e = tags[n]; if (!e) { e = document.createElement('div'); $('#says').appendChild(e); tags.push(e); } n++;
    if (e.textContent !== text) e.textContent = text; e.className = 'atag ' + cls; e.style.left = (V.x * .5 + .5) * gW() + 'px'; e.style.top = (-V.y * .5 + .5) * gH() + 'px';
  };
  if (on) for (const L of doing()) {
    if (L.kind === 'door') { const d = AREA.doc!.doors.find(q => q.i === L.id); if (d && d.name && near(d.x, d.z) < 11) put(d.name, d.x, L.g.position.y + (d.look === 'none' ? 1.6 : 3.7), d.z, ''); if (d && d.l && !isOpen(d) && near(d.x, d.z) < 9) put(need(d.l), d.x, L.g.position.y + 2.15, d.z, 'shut'); }
    else if (L.way && L.way.o.l && !isOpen(L.way.o) && near(L.way.x, L.way.z) < 8) put(need(L.way.o.l), L.way.x, L.g.position.y + (L.way.gate ? 2.1 : 1.75) * (L.way.o.s || 1), L.way.z, 'shut');
    else if (L.kind === 'npc') { const p = L as LiveNpc; if (!elsewhere(p.d) && (isSal(p) ? !RACING.on : meets(p)) && !away(p.id) && !isGone(p.id) && !isScared(p.id) && !(chat && chat.n === p) && near(p.pos.x, p.pos.z) < 5) put('…', p.pos.x, p.pos.y + 2.15 * (p.c.h || 1) * p.d.size, p.pos.z, 'dots'); }
  }
  const fire = on && !fishing() && !inFight() ? fireNear() : null; if (fire && fire.d < 4) put('Cook', fire.x, fireTop(fire), fire.z, '');
  for (let i = n; i < tags.length; i++) tags[i].className = 'atag hide';
}
let bigT: ReturnType<typeof setTimeout> | 0 = 0;
/** A place name across the screen for a moment. */
export function bigTitle(text: string, sub = ''): void {
  let e = document.getElementById('areaT'); if (!e) { e = document.createElement('div'); e.id = 'areaT'; $('#app').appendChild(e); }
  e.innerHTML = ''; const h = document.createElement('b'), s = document.createElement('span'); h.textContent = text; s.textContent = sub; e.append(h, s); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
  if (bigT) clearTimeout(bigT); bigT = setTimeout(() => e!.classList.remove('on'), 3400);
}

const SIZE = new THREE.Box3(), SEEN = new THREE.Frustum(), PV = new THREE.Matrix4(), BALL = new THREE.Sphere();
/** Decides what's drawn: nothing out of view, too far off to notice or behind a hill, and things that repeat are drawn together. */
function sort(): void {
  const making = game.mode === 'maker', back = making && view.focus ? cam.position.distanceTo(V.set(view.focus.x, view.focus.y, view.focus.z)) : 0;
  const small = making ? Math.max(90, back * 1.2) : 46, big = making ? 1e9 : 125, me = !making && game.me ? game.me.pos : null, many: Live[] = [];
  SEEN.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  for (const L of live.values()) if (L.kind !== 'npc') {
    if (L.top == null) { SIZE.setFromObject(L.g); L.top = SIZE.isEmpty() ? 2 : Math.max(1, SIZE.max.y - L.g.position.y); L.wide = SIZE.isEmpty() ? 1 : Math.max(SIZE.max.x - SIZE.min.x, SIZE.max.z - SIZE.min.z) / 2; }
    const d = Math.hypot(L.x - cam.position.x, L.z - cam.position.z), y = L.g.position.y;
    BALL.center.set(L.x, y + L.top / 2, L.z); BALL.radius = Math.max(L.top / 2, L.wide!) + 12; // 12 spare metres: long shadows, and quick turns
    const show = d < (L.r >= 2.2 ? big : small) && SEEN.intersectsSphere(BALL) && !(!making && hiddenByHill(L.x, y, L.z, L.top, L.wide!));
    L.g.visible = show;
    // a tree near you shakes and drops its fruit, and whatever is turning see-through does so alone, so they stay themselves
    if (show && L.batch && !isFading(L.g) && !(L.tree && (L.tree.fruitM || L.tree.shake > 0 || (me && Math.hypot(L.x - me.x, L.z - me.z) < 14)))) many.push(L);
  }
  const alone = drawTogether(many); for (const L of many) if (!alone.has(L)) L.g.visible = false;
}
/* ---------- no-weapon zones ---------- */
let calm = false, put = '';
/** Greys out the weapons in your bag (html.calm in index.html), or brings them back. */
function setCalm(on: boolean): void { if (calm === on) return; calm = on; document.documentElement.classList.toggle('calm', on); if (bagOpen) renderBag(); }
/** Stepping into one puts your weapon away, and stepping out gets the same one ready again. */
function calmTick(x: number, z: number): void {
  const here = inPeace(x, z); if (here !== calm) { setCalm(here); if (!here) { const k = put; put = ''; if (k && !game.P.eq && game.P.inv.includes(k)) equip(k); } }
  if (here && game.P.eq && wears(game.P.eq)) { put = game.P.eq; equip(null); }
}
export function areaTick(dt: number): void {
  paintedTick();
  if (!AREA.on || !AREA.doc) { if (wasOn) { wasOn = false; endChat(); labels(); folkSync(); workSync([]); PEACE.length = 0; setCalm(false); put = ''; } findsTick(dt); return; }
  wasOn = true; PEACE.length = 0; for (const z of AREA.doc.zones) if (z.k === 'peace') PEACE.push(z); if (RACING.on && game.me) PEACE.push({ x: game.me.pos.x, z: game.me.pos.z, rad: 60 } as AreaZone); /* nobody picks a fight during a race */ folkSync(); workSync(npcs);
  for (const n of npcs) npcTick(n, dt);
  if ((cull -= dt) <= 0) { cull = .15; sort(); }
  batchTick(); shopTick(); delveTick(dt);
  hazeTick(game.T);
  for (const L of doing()) { if (L.tick && L.g.visible) L.tick(game.T); if (L.lock) lockTick(L, dt); }
  for (const [id, k] of lids) { const L = live.get(id), l = L && L.g.getObjectByName('lid'); if (!l || k >= 1) { lids.delete(id); continue; } const u = Math.min(1, k + dt * 3); l.rotation.x = -1.9 * (1 - (1 - u) * (1 - u)); lids.set(id, u); }
  labels();
  const me = game.me; if (game.mode !== 'play' || !me) { endChat(); return; }
  if (chat) {
    chat.t += dt; const n = chat.n; if (near(n.pos.x, n.pos.z) > 4.5 || chat.t > 25) { endChat(); } else {
      closeUp(n, { end: endChat, face: n.sit ? n.yaw : undefined });
    }
  }
  if (!game.indoor) calmTick(me.pos.x, me.pos.z); findsTick(dt); // a shop is as peaceful, or not, as the street outside it
  if (game.paused || game.indoor) return;
  // walking right into a doorway takes you through, once you've been clear of every door since you arrived
  let clear = true; for (const d of AREA.doc.doors) { const q = near(d.x, d.z); if (q < 2) clear = false; if (armed && q < .8) { armed = false; enter(d, false); return; } } if (clear) armed = true;
  for (const z of AREA.doc.zones) {
    const inside = near(z.x, z.z) < z.rad;
    if (inside && !inZone.has(z.i)) { inZone.add(z.i); if (z.k === 'title' && z.text) bigTitle(z.text); } else if (!inside && near(z.x, z.z) > z.rad + 2) inZone.delete(z.i);
    if (inside && z.k === 'heal' && !hpFull() && (healT -= dt) <= 0) { healT = 1.2; healMe(10); puff(me.pos.x, me.pos.z, '#6dffa8', 8); }
  }
}
