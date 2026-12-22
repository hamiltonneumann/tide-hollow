// Being in an area: its people walk about and talk, doors lead on, chests open once, and healing springs heal.
import * as THREE from 'three';
import { game } from '../core/state';
import { $, hash, clamp } from '../core/util';
import { animChar } from '../entities/character';
import { healMe, hpFull, spawnCoins, gainCoins, dropAt } from '../entities/combat';
import { resolve } from '../entities/player';
import { toast, puff, V } from '../entities/critters';
import { wNow } from '../entities/thomas';
import { gibberish, sfx } from '../audio/sound';
import { landY, isSwim } from '../world/terrain';
import { cam, scene } from '../render/scene';
import { gW, gH } from '../core/screen';
import { namePill } from '../ui/chat';
import { addDrop, freeSlot, takeItem } from '../ui/inventory';
import { INAME } from '../ui/icons';
import { AREA, type Live, type LiveNpc } from './state';
import type { AreaChest, AreaDoor, AreaObj } from './doc';
import { live, npcs, openLid, showLock, lockTick } from './build';
import { boatNear, getIn, riding } from './boats';
import { fishName, fishOf } from '../core/fish';
import { addFish, fireDist, openBasket, rawFish } from '../entities/fishing';
import { goThrough } from './explore';
import { OUTFITS, WEAR } from '../entities/appearance';
import { hasGot, setGot, addKey, keyNamed, keysHeld, isOpen, tryLock } from './keyring';
import { keyId, lockShort, loot, rolls, type Lock, type Loot } from '../core/locks';
import { hazeTick } from './ways';
import { hiddenByHill } from './sight';
import { drawTogether, batchTick } from './batch';
import { view } from '../camera/view';
import { openShop } from './shop';
import { isHired } from './merc';
import { legs, along } from './jobs';
import { folkTick, folkSync, isGone, isScared, feet } from './folk';
import { footing } from './perch';
import { unlockOutfit, unlockWear } from '../entities/thomas';

const near = (x: number, z: number) => Math.hypot(x - game.me!.pos.x, z - game.me!.pos.z);

/* ---------- handing things over ---------- */
function give(k: string): void {
  const [kind, a, b] = k.split(':'); // o:samurai is a whole outfit, w:hat:kasa one piece: straight into the wardrobe
  if (kind === 'o' || kind === 'w') { if (AREA.test) toast('Players get: ' + (kind === 'o' ? OUTFITS[a]?.name : WEAR[a]?.[b])); else if (kind === 'o') unlockOutfit(a); else unlockWear(a, b); return; }
  if (keyId(k)) { addKey(k); toast('You got a key: ' + keyNamed(k)!.n); sfx('blip3', .8); return; }
  if (fishOf(k)) { toast(AREA.test || addFish(k) ? 'You got: ' + fishName(k) + '!' : 'Your fish basket is full'); return; }
  if (!INAME[k]) return;
  if (freeSlot() < 0 || !takeItem(k)) { addDrop({ id: 'd_' + Date.now().toString(36) + 'g', k, x: game.me!.pos.x, z: game.me!.pos.z + 1, by: 'area' }); toast('Your bag is full, so the ' + INAME[k].toLowerCase() + ' is at your feet'); }
  else toast('You got: ' + INAME[k] + '!');
}
/** What a beaten enemy leaves, as set in the maker. Items land on the ground for anyone; fish and clothes go to whoever
    beat it. A key goes to every player close by who hasn't one, so nobody in a group is left outside. */
loot.fn = (l: Loot[], at, mine) => {
  if (!AREA.on || !game.me) return;
  for (const q of rolls(l)) {
    if (keyId(q.k)) { if (near(at.x, at.z) < 40 && !keysHeld(keyId(q.k))) give(q.k); }
    else if (mine) { if (INAME[q.k] && !fishOf(q.k)) dropAt(q.k, at); else give(q.k); }
  }
};

/* ---------- talking ---------- */
let chat: { n: LiveNpc; page: number; t: number } | null = null;
function say(n: LiveNpc, page: number): void {
  chat = { n, page, t: 0 }; const b = $('#bubble'), t = n.d.say[page] || '...';
  b.innerHTML = ''; b.classList.add('named'); b.append(namePill(n.d.name, n.c.shirt), t); b.classList.toggle('more', page < n.d.say.length - 1 || !!n.d.work); b.classList.remove('hide');
  gibberish(t, n.pos.x, n.pos.z);
}
export function endChat(): void { if (chat) { chat = null; $('#bubble').classList.add('hide'); } }
export function talkTo(n: LiveNpc): void {
  const trade = () => { if (n.d.work) openShop(n); };
  if (!chat || chat.n !== n) { if (!n.d.say.length && n.d.work) { present(n); return trade(); } return say(n, 0); }
  if (chat.page < n.d.say.length - 1) return say(n, chat.page + 1);
  endChat(); present(n); trade();
}
function present(n: LiveNpc): void { if (n.d.gift && !hasGot(n.id)) { setGot(n.id); give(n.d.gift); sfx('tap', 1, 1.5); } }

/* ---------- the action button ---------- */
export interface AreaTarget { area: true; nohit: true; label: string; npc?: LiveNpc; door?: AreaDoor; chest?: Live; /** a building with a door, or a locked gate */ way?: AreaObj; act?: () => void }
export function areaTarget(): AreaTarget | null {
  const me = game.me; if (!me || me.sit || riding() || game.indoor || game.hp) return null;
  let best: AreaTarget | null = null, bd = 99;
  const offer = (d: number, max: number, t: () => AreaTarget) => { if (d < max && d < bd) { bd = d; best = t(); } };
  for (const n of npcs) if (!isGone(n.id) && !isScared(n.id) && !isHired(n.id) && Math.abs(n.pos.y - me.pos.y) < 3) offer(near(n.pos.x, n.pos.z), 1.6 + n.d.size * .9, () => ({ area: true, nohit: true, label: 'talk to ' + n.d.name, npc: n }));
  for (const L of live.values()) {
    if (L.kind === 'npc' && isHired(L.id)) continue;
    if (L.kind === 'chest' && !hasGot(L.id)) offer(near(L.x, L.z), 2, () => ({ area: true, nohit: true, label: 'open chest', chest: L }));
    else if (L.kind === 'door') { const d = AREA.doc!.doors.find(q => q.i === L.id); if (d) offer(near(L.x, L.z), 1.9, () => ({ area: true, nohit: true, label: isOpen(d) ? 'go through' : 'unlock', door: d })); }
    else if (L.way) { const o = L.way.o; if (L.way.gate ? !isOpen(o) : true) offer(near(L.way.x, L.way.z), L.way.gate ? 2.4 : 1.7, () => ({ area: true, nohit: true, label: isOpen(o) ? 'go in' : 'unlock', way: o })); }
  }
  const boat = boatNear(); if (boat) offer(boat.d, 1.5, () => ({ area: true, nohit: true, label: boat.b.who.length ? 'hop in' : 'drive the boat', act: () => getIn(boat.b) }));
  if (rawFish()) offer(fireDist(), 2.2, () => ({ area: true, nohit: true, label: 'cook fish', act: openBasket }));
  return best;
}
/** Through a door, or into a building; or, for a gate, just opening it. The lock comes first. */
function enter(o: AreaDoor | AreaObj, pressed: boolean): void {
  const shut = !isOpen(o); if (!tryLock(o, pressed)) return;
  const L = live.get(o.i); if (shut && L) showLock(L, false, true);
  if ('look' in o) goThrough(o.to, o.col); else if (o.to) goThrough(o.to);
}
export function areaAct(t: AreaTarget): void {
  if (t.act) t.act(); else if (t.npc) talkTo(t.npc); else if (t.door) enter(t.door, true); else if (t.way) enter(t.way, true);
  else if (t.chest) {
    const d = AREA.doc!.chests.find(c => c.i === t.chest!.id) as AreaChest | undefined; if (!d) return;
    setGot(d.i); const y = landY(d.x, d.z); lids.set(d.i, 0); puff(d.x, d.z, '#ffc93c', 16); sfx('whack', .6, 1.6);
    if (d.coins) { const n = Math.min(12, d.coins); spawnCoins(d.x, y + .8, d.z, n); if (d.coins > n) { gainCoins(d.coins - n); toast('+' + d.coins + ' coins!'); } }
    if (d.item) give(d.item);
  }
}
/** Lids on their way up: how far open each is, 0 to 1. */
const lids = new Map<string, number>();

/* ---------- each frame ---------- */
const WALK = 1.15;
/** Where someone who wanders is right now. It comes from the shared clock, so everyone sees them in the same place. */
export function stroll(d: { i: string; x: number; z: number; rad: number }, t: number): { x: number; z: number; yaw: number; moving: boolean } {
  const T = d.rad * 2 / WALK + 5, off = hash(d.i) % 1000 / 1000 * T, n = Math.floor((t + off) / T), u = t + off - n * T;
  const spot = (k: number) => { const a = hash(d.i + ':' + k) % 6283 / 1000, r = d.rad * Math.sqrt(hash(k + '.' + d.i) % 1000 / 1000), x = d.x + Math.cos(a) * r, z = d.z + Math.sin(a) * r; return isSwim(x, z) || Math.abs(landY(x, z) - landY(d.x, d.z)) > r * .8 + .3 ? { x: d.x, z: d.z } : { x, z }; };
  const a = spot(n), b = spot(n + 1), L = Math.hypot(b.x - a.x, b.z - a.z), k = L < .01 ? 1 : Math.min(1, u * WALK / L);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z), moving: k < 1 };
}
const turn = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);
/** Where someone who walks about ought to be just now. */
const walkSpot = (d: LiveNpc['d']) => d.mv === 'path' && d.path?.length ? along(legs(d), WALK, wNow() / 1000) : stroll(d.mv === 'auto' ? { ...d, rad: 4 } : d, wNow() / 1000);
function npcTick(n: LiveNpc, dt: number): void {
  n.c.g.visible = !isHired(n.id) && !isGone(n.id); if (!n.c.g.visible) return; // off with the player who hired them
  const me = game.mode === 'play' ? game.me : null, d = n.d, dist = me ? near(n.pos.x, n.pos.z) : 99, talking = !!chat && chat.n === n;
  const far = Math.hypot(n.pos.x - cam.position.x, n.pos.z - cam.position.z) > 55; if (far === !!n.c.g.parent) { if (far) scene.remove(n.c.g); else scene.add(n.c.g); }
  if (folkTick(n, dt, () => d.act === 'walk' ? walkSpot(d) : { x: n.sit ? n.sit.x : d.x, z: n.sit ? n.sit.z : d.z })) { if (talking) endChat(); return; }
  let moving = false;
  if (d.act === 'walk' && !talking) {
    const s = walkSpot(d), [x, z] = n.up ? [s.x, s.z] : resolve(s.x, s.z, .35), gap = Math.hypot(x - n.pos.x, z - n.pos.z);
    // after a chat they catch up at a brisk walk; from far off they're simply there
    const k = gap > 8 || far ? 1 : Math.min(1, WALK * (s.moving && gap < .3 ? 1.6 : 2) * dt / (gap || 1));
    const nx = n.pos.x + (x - n.pos.x) * k, nz = n.pos.z + (z - n.pos.z) * k; moving = gap > .02 && (!n.up || footing(n.up, nx, nz)); /* up on a roof, they stop at the edge */ if (moving) { n.pos.x = nx; n.pos.z = nz; } n.pos.y = landY(n.pos.x, n.pos.z); n.x = n.pos.x; n.z = n.pos.z;
    if (moving) n.yaw = turn(n.yaw, gap > .3 ? Math.atan2(x - n.pos.x, z - n.pos.z) : s.yaw, dt * 7);
  }
  if (far) return;
  if (d.y && !n.sit) { n.pos.y = feet(n, dt); if (isGone(n.id)) return; }
  if (!n.sit) { if (talking || (dist < 2.6 && !moving)) n.yaw = turn(n.yaw, Math.atan2(me!.pos.x - n.pos.x, me!.pos.z - n.pos.z), dt * 7); else if (d.act !== 'walk') n.yaw = turn(n.yaw, d.r, dt * 3); }
  n.c.g.position.copy(n.pos); n.c.g.rotation.y = n.yaw; animChar(n.c, dt, moving, moving ? .45 : 0);
}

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
  if (on) for (const L of live.values()) {
    if (L.kind === 'door') { const d = AREA.doc!.doors.find(q => q.i === L.id); if (d && d.name && near(d.x, d.z) < 11) put(d.name, d.x, L.g.position.y + (d.look === 'none' ? 1.6 : 3.7), d.z, ''); if (d && d.l && !isOpen(d) && near(d.x, d.z) < 9) put(need(d.l), d.x, L.g.position.y + 2.15, d.z, 'shut'); }
    else if (L.way && L.way.o.l && !isOpen(L.way.o) && near(L.way.x, L.way.z) < 8) put(need(L.way.o.l), L.way.x, L.g.position.y + (L.way.gate ? 2.1 : 1.75) * (L.way.o.s || 1), L.way.z, 'shut');
    else if (L.kind === 'npc') { const p = L as LiveNpc; if ((p.d.say.length || p.d.work) && !isHired(p.id) && !isGone(p.id) && !isScared(p.id) && !(chat && chat.n === p) && near(p.pos.x, p.pos.z) < 5) put('…', p.pos.x, p.pos.y + 2.15 * (p.c.h || 1) * p.d.size, p.pos.z, 'dots'); }
  }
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
    // a tree near you shakes, drops its fruit and turns see-through, so it stays itself
    if (show && L.batch && !(L.tree && (L.tree.fruitM || L.tree.shake > 0 || (me && Math.hypot(L.x - me.x, L.z - me.z) < 14)))) many.push(L);
  }
  const alone = drawTogether(many); for (const L of many) if (!alone.has(L)) L.g.visible = false;
}
export function areaTick(dt: number): void {
  if (!AREA.on || !AREA.doc) { if (wasOn) { wasOn = false; endChat(); labels(); folkSync(); } return; }
  wasOn = true; folkSync();
  for (const n of npcs) npcTick(n, dt);
  if ((cull -= dt) <= 0) { cull = .15; sort(); }
  batchTick();
  hazeTick(game.T);
  for (const L of live.values()) { if (L.tick && L.g.visible) L.tick(game.T); if (L.lock) lockTick(L, dt); }
  for (const [id, k] of lids) { const L = live.get(id), l = L && L.g.getObjectByName('lid'); if (!l || k >= 1) { lids.delete(id); continue; } const u = Math.min(1, k + dt * 3); l.rotation.x = -1.9 * (1 - (1 - u) * (1 - u)); lids.set(id, u); }
  labels();
  const me = game.me; if (game.mode !== 'play' || !me) { endChat(); return; }
  if (chat) {
    chat.t += dt; const n = chat.n; if (near(n.pos.x, n.pos.z) > 4.5 || chat.t > 25) { endChat(); } else {
      V.set(n.pos.x, n.pos.y + (n.d.act === 'sit' ? 1.5 : 1.95) * (n.c.h || 1) * n.d.size, n.pos.z).project(cam); const b = $('#bubble'), w = b.offsetWidth, hx = (V.x * .5 + .5) * gW(), cx = clamp(hx, w / 2 + 14, gW() - w / 2 - 14);
      b.style.left = cx + 'px'; b.style.top = Math.max(game.SAFE_T + 16 + b.offsetHeight, (-V.y * .5 + .5) * gH() - 6) + 'px'; b.style.setProperty('--tx', clamp(hx - (cx - w / 2), 26, w - 26) + 'px');
    }
  }
  if (game.paused) return;
  // walking right into a doorway takes you through, once you've been clear of every door since you arrived
  let clear = true; for (const d of AREA.doc.doors) { const q = near(d.x, d.z); if (q < 2) clear = false; if (armed && q < .8) { armed = false; enter(d, false); return; } } if (clear) armed = true;
  for (const z of AREA.doc.zones) {
    const inside = near(z.x, z.z) < z.rad;
    if (inside && !inZone.has(z.i)) { inZone.add(z.i); if (z.k === 'title' && z.text) bigTitle(z.text); } else if (!inside && near(z.x, z.z) > z.rad + 2) inZone.delete(z.i);
    if (inside && z.k === 'heal' && !hpFull() && (healT -= dt) <= 0) { healT = 1.2; healMe(10); puff(me.pos.x, me.pos.z, '#6dffa8', 8); }
  }
}
