// Wild animals and the one that's yours (hamilton 2026-12-25). The rules are in core/wild.ts and the looks in animals.ts; this
// is where they live, how they take to you, winning one over, and having it follow you. Which animals live where comes from the
// place and the day, so friends see the same ones, but each player makes friends in their own game: nobody races for one, and
// nothing is sent. A companion travels with the player's look (app.pet), the way hired help does, so everyone sees it.
import { isDelve } from '../core/delve';
import { XP_PET } from '../core/xp';
import * as THREE from 'three';
import { game } from '../core/state';
import { clamp, mulberry } from '../core/util';
import { store } from '../save/store';
import { scene } from '../render/scene';
import { NET } from '../net/room';
import { groundY, isSwim } from '../world/terrain';
import { polar } from '../world/grid';
import { roomClamp } from '../world/rooms';
import { AREA, areaEdge, inPeace, waterAt } from '../area/state';
import { clear } from '../area/finds';
import { flee } from '../area/flee';
import { petAboard, riding } from '../area/boats';
import { have, take } from '../town/villagers';
import { dayOf } from '../core/villagers';
import { fishOf, fishPrice } from '../core/fish';
import { closeModals, openModal } from '../ui/modals';
import { openPetPass } from '../ui/petpass';
import { tidyPetBag } from '../ui/inventory';
import { groundKind, rr, sfx, sfxVol } from '../audio/sound';
import { addPart, puff, toast } from './critters';
import { earnXP, hpFull, moveBy } from './combat';
import { animAnimal, dropAnimal, makeAnimal, type Animal } from './animals';
import { bulge, dress, wears } from './petgear';
import { carrying, fetchLook, fetchTick, fetchWorld, type Runner } from './fetch';
import { delight, drop, lifeLook, lifeTick, pose, slumber, stir, type Owner } from './petlife';
import { inTalk } from '../camera/talkcam';
import { downFor, faintClock, freshPet, heartsTick, petFight, revive } from './petfight';
import { BOARD, bagOn, does, EAT, fed, freeStall, GLAD, herd, JOB_NAME, mealAt, petName, rareName, SAVE, scareAt, SHY, speciesOf, tidyMet, tidyPet, tidyStalls, trade, TRUST, wildHere, type Food, type Kind, type Met, type Pet, type Species, type Stalls, type Wild } from '../core/wild';

const P = () => game.P as any, save = () => store.set('th_player', game.P);
export const myPet = (): Pet | null => P().pet || null;
const today = (): number => dayOf(Date.now());
const met = (): Met => (P().met = tidyMet(P().met, today()));
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
export const call = (s: Species, x: number, z: number, up = 1) => { const v = sfxVol(x, z); sfx('critter', v, s.v * up * rr(.05)); };
export const love = (x: number, y: number, z: number, n = 9) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = .3 + Math.random() * .5; addPart(x + Math.cos(a) * r * .5, y + .3, z + Math.sin(a) * r * .5, Math.cos(a) * r, 1 + Math.random(), Math.sin(a) * r, .8 + Math.random() * .4, i % 3 ? '#ff8fc7' : '#ff5d6c', .9, true); } };

/* ---------- strangers ---------- */
interface One { w: Wild; s: Species; a: Animal | null; x0: number; z0: number; pos: THREE.Vector3; yaw: number; st: 'idle' | 'walk' | 'run' | 'come' | 'eat'; t: number; to: number; tx: number; tz: number; h: number; hearts: THREE.Sprite | null; shown: number; /** its hearts before the bite it's having, which are the ones you see until it's done */ h0: number; quiet: number }
let ones: One[] = [], where = '';
/** Can it stand here? Shore animals like the water, the others stay out of it. */
const dry = (x: number, z: number): boolean => !isSwim(x, z);
const free = (s: Species) => (_x0: number, _z0: number, x: number, z: number): boolean => clear(x, z) || (!!s.swims && isSwim(x, z));
const near = (x: number, z: number): number => Math.hypot(x - game.me!.pos.x, z - game.me!.pos.z);

function home(w: Wild, s: Species, half: number, taken: One[]): { x: number; z: number } | null {
  const r = mulberry(w.seed), foes = AREA.on && AREA.doc ? AREA.doc.foes : [];
  for (let i = 0; i < 90; i++) {
    let x = (r() * 2 - 1) * half * .88, z = (r() * 2 - 1) * half * .88; if (!AREA.on) [x, z] = polar(s.on === 'shore' ? 28 + r() * 7 : 5 + r() * 24, r() * 6.283);
    if (!clear(x, z) || taken.some(o => Math.hypot(o.x0 - x, o.z0 - z) < 9) || foes.some(f => Math.hypot(f.x - x, f.z - z) < 14)) continue;
    if (i < 60) { // the right kind of ground, unless this place has hardly any of it
      const k = groundKind(x, z); if (s.on === 'grass' ? k !== 'grass' : k !== 'sand' && !(AREA.on && [[4, 0], [-4, 0], [0, 4], [0, -4]].some(([a, b]) => isSwim(x + a, z + b)))) continue;
      if (AREA.on && inPeace(x, z) && i < 30) continue; // out of town, mostly
    }
    return { x, z };
  }
  return null;
}
function settle(): void {
  for (const o of ones) away(o); ones = []; if (!where) return;
  const half = AREA.on ? areaEdge() : 40, m = met();
  for (const w of wildHere(where.split('|')[0], today(), herd(half))) { const s = speciesOf(w.k)!, h = home(w, s, half, ones); if (h && !m.gone.includes(w.id)) ones.push({ w, s, a: null, x0: h.x, z0: h.z, pos: new THREE.Vector3(h.x, 0, h.z), yaw: (w.seed % 628) / 100, st: 'idle', t: 1 + (w.seed % 40) / 10, to: 0, tx: h.x, tz: h.z, h: m.h[w.id] || 0, h0: 0, hearts: null, shown: -1, quiet: 3 }); }
}
function away(o: One): void { if (o.a) dropAnimal(o.a); if (o.hearts) scene.remove(o.hearts); o.a = null; o.hearts = null; o.shown = -1; }

const heartMats: THREE.SpriteMaterial[] = [];
/** The row of hearts over its head: how far you've got. */
function heartMat(n: number): THREE.SpriteMaterial {
  if (heartMats[n]) return heartMats[n]; const cv = document.createElement('canvas'); cv.width = 192; cv.height = 64; const c = cv.getContext('2d')!; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#3a2342';
  for (let i = 0; i < TRUST; i++) { c.save(); c.translate(8 + i * 60, 4); c.scale(2.3, 2.3); c.lineWidth = 2.4; c.fillStyle = i < n ? '#ff5d6c' : '#ffffff'; const p = new Path2D('M12 21C5 16 2.500 12.500 3 8.500c.8-4.500 6.500-5.500 9-1.500 2.500-4 8.200-3 9 1.500.5 4-2 7.500-9 12.500z'); c.fill(p); c.stroke(p); c.restore(); }
  return heartMats[n] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false });
}
function showHearts(o: One, on: boolean): void {
  const meal = o.st === 'eat' ? mealAt(o.t) : 'done', n = meal === 'catch' || meal === 'chew' ? o.h0 : o.h, pop = meal === 'glad' ? 1 + Math.sin((1 - o.t / GLAD) * Math.PI) * .4 : 1; // the new ones fill in, and swell for a moment
  if (!on) { if (o.hearts) o.hearts.visible = false; return; }
  if (!o.hearts) { o.hearts = new THREE.Sprite(heartMat(n)); o.hearts.renderOrder = 5; scene.add(o.hearts); o.shown = n; }
  if (o.shown !== n) { o.hearts.material = heartMat(n); o.shown = n; } o.hearts.visible = true; o.hearts.scale.set(.75 * pop, .25 * pop, 1); o.hearts.position.set(o.pos.x, o.pos.y + o.s.h + .42 + Math.sin(game.T * 2.4) * .025, o.pos.z);
}

/* ---------- food ---------- */
/** What you'd give this one: its favourite if you have it, or the other. Of your fish, the cheapest raw one goes. */
function treat(s: Species): { f: Food; k: string } | null {
  const fish = Object.keys(P().fish || {}).filter(k => k.startsWith('f:') && !fishOf(k)?.f.junk && P().fish[k] > 0).sort((a, b) => fishPrice(a) - fishPrice(b))[0];
  for (const f of s.fav === 'fish' ? ['fish', 'fruit'] as const : ['fruit', 'fish'] as const) { if (f === 'fish' && fish) return { f, k: fish }; if (f === 'fruit' && have('fruit') > 0) return { f, k: 'fruit' }; }
  return null;
}
interface Toss { m: THREE.Mesh; o: { pos: THREE.Vector3; yaw: number; a: Animal | null }; t: number; x: number; y: number; z: number }
const tosses: Toss[] = []; const BIT = new THREE.SphereGeometry(.09, 10, 8);

/** The stranger you'd turn to if you pressed the action button now. One that's still eating counts, so that a press waits for it and does nothing else. */
export function wildNear(): One | null {
  if (!game.me || game.indoor || game.hall || game.hp || game.placing || riding()) return null; let best: One | null = null, bd = 2.3;
  for (const o of ones) if (o.a && o.st !== 'run') { const d = near(o.pos.x, o.pos.z); if (d < bd && Math.abs(o.pos.y - game.me.pos.y) < 1.6) { bd = d; best = o; } } return best;
}
/** The wild animal the fruit in your hand is for, if there's one about: you don't eat it in front of them. */
export function saveFor(): string | null {
  const me = game.me; if (!me || game.indoor || riding()) return null;
  const o = ones.find(o => o.a && (o.st === 'come' || near(o.pos.x, o.pos.z) < SAVE) && Math.abs(o.pos.y - me.pos.y) < 2); return o ? o.s.n.toLowerCase() : null;
}
/** Still busy with the last bite, or with the hearts it got for it. */
export const wildBusy = (o: One): boolean => o.st === 'eat';
export const wildLabel = (o: One): string => { if (wildBusy(o)) return `The ${o.s.n.toLowerCase()} is eating`; const q = treat(o.s); return q ? `give the ${o.s.n.toLowerCase()} ${q.f === 'fish' ? 'a fish' : 'some fruit'}` : `say hello to the ${o.s.n.toLowerCase()}`; };
export function meet(o: One): void {
  const me = game.me!, q = treat(o.s), n = o.s.n.toLowerCase(); if (!o.a || o.st === 'eat' || o.st === 'run') return;
  me.yaw = Math.atan2(o.pos.x - me.pos.x, o.pos.z - me.pos.z);
  if (!q || !take({ k: q.k, n: 1 })) { call(o.s, o.pos.x, o.pos.z); o.a.hop = .35; toast(`The ${n} sniffs your hands. It would love ${o.s.fav === 'fish' ? 'a fish, and fruit will do' : 'some fruit, and fish will do'}.`); return; }
  toss(o, q.f);
  o.st = 'eat'; o.t = EAT + GLAD; o.h0 = o.h; o.h = fed(o.h, o.s, q.f); met().h[o.w.id] = o.h; save();
}
/** A bite flies from your hand to just in front of it. */
function toss(o: Toss['o'], f: Food): void { const { x, y, z } = game.me!.pos, m = new THREE.Mesh(BIT, new THREE.MeshToonMaterial({ color: f === 'fish' ? '#8fb4d9' : '#ff5d5d' })); m.position.set(x, y + 1, z); scene.add(m); tosses.push({ m, o, t: 0, x, y: y + 1, z }); }
/* your own animal can have a fruit any time, just for fun (hamilton 2027-01-02) */
/** Could it have one now? Not while it's away fetching, aboard a boat or in a faint, and never with a wild animal about: the fruit is for that one. */
function peckish(): Pal | null {
  const q = pals.get(myKey()), me = game.me; if (!q || !me || game.hall || game.hp || game.placing || riding() || q.spot || downFor() || fetchLook().st || wildNear() || saveFor()) return null;
  return near(q.pos.x, q.pos.z) < 2.6 && Math.abs(q.pos.y - me.pos.y) < 1.8 ? q : null;
}
/** The action button feeds it while you hold a fruit, unless you're hurt: then you eat it yourself, and a tap on your animal feeds it. */
export const feedNear = (): boolean => game.P.eq === 'fruit' && have('fruit') > 0 && hpFull() && !!peckish();
export const feedLabel = (): string => { const n = myPet()?.n || 'it'; return petEats() ? n + ' is eating' : 'feed ' + n; };
export const petEats = (): boolean => (pals.get(myKey())?.meal || 0) > 0;
export function feedPet(): void {
  const q = peckish(), me = game.me!; if (!q || petEats() || !take({ k: 'fruit', n: 1 })) return;
  me.yaw = Math.atan2(q.pos.x - me.pos.x, q.pos.z - me.pos.z); stir(q, EAT + GLAD + 3); toss(q, 'fruit'); q.meal = EAT + GLAD; save();
}
/** It turns to you, chews, and is ever so pleased. */
function dine(q: Pal, dt: number): void {
  const me = game.me!, was = q.meal!; q.meal = was - dt; q.still = 0; q.on = false; q.yaw = turn(q.yaw, Math.atan2(me.pos.x - q.pos.x, me.pos.z - q.pos.z), dt * 6); const fav = q.s.fav === 'fruit';
  if (was > GLAD && q.meal <= GLAD) { love(q.pos.x, q.pos.y + q.s.h, q.pos.z, fav ? 12 : 7); call(q.s, q.pos.x, q.pos.z, 1.15); q.a.hop = fav ? 1 : .7; }
  pose(q, dt, 0, { eat: mealAt(q.meal) === 'chew', wag: 1 }, stand); if (q.meal <= 0 && fav) delight(q);
}
function tossTick(dt: number): void {
  for (let i = tosses.length - 1; i >= 0; i--) {
    const q = tosses[i], o = q.o, tx = o.pos.x + Math.sin(o.yaw) * .55, tz = o.pos.z + Math.cos(o.yaw) * .55; q.t += dt; const k = Math.min(1, q.t / .5);
    q.m.position.set(q.x + (tx - q.x) * k, q.y + (o.pos.y + .09 - q.y) * k + Math.sin(k * Math.PI) * .6, q.z + (tz - q.z) * k); if (q.t > .7) q.m.scale.setScalar(Math.max(.01, 1 - (q.t - .7) / 1)); if (q.t > .7 && q.t - dt <= .7) sfx('munch', sfxVol(o.pos.x, o.pos.z), 1.3);
    if (q.t > 1.7 || !o.a) { scene.remove(q.m); (q.m.material as THREE.Material).dispose(); tosses.splice(i, 1); }
  }
}

/* ---------- what they get up to ---------- */
function walkTo(o: One, x: number, z: number, v: number, dt: number): number {
  const dx = x - o.pos.x, dz = z - o.pos.z, d = Math.hypot(dx, dz); if (d < .08) return 0; const px = o.pos.x, pz = o.pos.z, st = Math.min(d, v * dt); o.yaw = turn(o.yaw, Math.atan2(dx, dz), dt * 8);
  moveBy(o.pos, dx / d * st, dz / d * st, .25); if (!o.s.swims && !dry(o.pos.x, o.pos.z) && dry(px, pz)) { o.pos.x = px; o.pos.z = pz; } return Math.hypot(o.pos.x - px, o.pos.z - pz) / Math.max(dt, 1e-4);
}
/** How fast each player is really going, from one frame to the next. */
const was = new Map<string, { x: number; z: number; v: number }>();
function people(dt: number): { id: string; x: number; z: number; v: number }[] {
  const all: { id: string; x: number; z: number; v: number }[] = [], one = (id: string, p: THREE.Vector3) => { const w = was.get(id), v = w ? Math.hypot(p.x - w.x, p.z - w.z) / Math.max(dt, 1e-3) : 0, s = w ? w.v + (Math.min(v, 12) - w.v) * Math.min(1, dt * 6) : 0; was.set(id, { x: p.x, z: p.z, v: s }); all.push({ id, x: p.x, z: p.z, v: s }); };
  one('', game.me!.pos); for (const b of game.bots as any[]) if (b.pos && !b.inside) one(b.id, b.pos); return all;
}
function live(o: One, dt: number, who: ReturnType<typeof people>): void {
  const me = game.me!, d = near(o.pos.x, o.pos.z), a = o.a!; let v = 0, look = 0; o.t -= dt; o.quiet -= dt;
  const scare = o.st === 'eat' ? null : who.find(q => q.v > SHY.fast && Math.hypot(q.x - o.pos.x, q.z - o.pos.z) < scareAt(q.id ? 0 : o.h));
  if (scare && o.st !== 'run') { o.st = 'run'; o.t = 1.6 + Math.random(); o.to = Math.atan2(o.pos.x - scare.x, o.pos.z - scare.z); call(o.s, o.pos.x, o.pos.z, 1.3); puff(o.pos.x, o.pos.z, '#fff4dc', 5); }
  const lure = !game.indoor && o.st !== 'run' && o.st !== 'eat' && d < SHY.smell && d > 1.5 && who[0].v < .6 && game.P.eq === 'fruit' && Math.abs(me.pos.y - o.pos.y) < 2;
  if (lure && o.st !== 'come') { o.st = 'come'; } else if (!lure && o.st === 'come') { o.st = 'idle'; o.t = 2.5; }
  if (o.st === 'run') {
    if (scare) o.to = Math.atan2(o.pos.x - scare.x, o.pos.z - scare.z); const w = flee(o.pos.x, o.pos.z, o.to, free(o.s), o.yaw);
    v = walkTo(o, o.pos.x + Math.sin(w) * 2, o.pos.z + Math.cos(w) * 2, Math.min(o.s.run, 7), dt); if (o.t <= 0) { o.st = 'idle'; o.t = 2 + Math.random() * 2; }
  } else if (o.st === 'eat') {
    o.yaw = turn(o.yaw, Math.atan2(me.pos.x - o.pos.x, me.pos.z - o.pos.z), dt * 6);
    if (o.t <= GLAD && o.t + dt > GLAD) { love(o.pos.x, o.pos.y + o.s.h, o.pos.z); call(o.s, o.pos.x, o.pos.z, 1.15); a.hop = .7; }
    if (o.t <= 0) { o.st = 'idle'; o.t = 3; if (o.h >= TRUST) { won(o); if (!o.a) return; } }
  } else if (o.st === 'come') { v = walkTo(o, me.pos.x, me.pos.z, 1.5, dt); }
  else if (d < SHY.notice && !game.indoor && (d < 3.2 || o.h > 0)) { o.yaw = turn(o.yaw, Math.atan2(me.pos.x - o.pos.x, me.pos.z - o.pos.z), dt * 3); o.st = 'idle'; o.t = Math.max(o.t, 1); } // stops to see what you'll do
  else if (o.st === 'walk') { v = walkTo(o, o.tx, o.tz, Math.min(1.1, o.s.run * .15), dt); if (o.t <= 0 || Math.hypot(o.tx - o.pos.x, o.tz - o.pos.z) < .2) { o.st = 'idle'; o.t = 2 + Math.random() * 5; } }
  else if (o.t <= 0) { // off to another spot near home
    for (let i = 0; i < 8; i++) { const g = Math.random() * 6.283, r = Math.random() * 6, x = o.x0 + Math.cos(g) * r, z = o.z0 + Math.sin(g) * r; if (clear(x, z)) { o.tx = x; o.tz = z; o.st = 'walk'; o.t = 9; break; } } if (o.st !== 'walk') o.t = 2;
  }
  if (d < SHY.notice && v < .2) look = clamp(Math.atan2(Math.sin(Math.atan2(me.pos.x - o.pos.x, me.pos.z - o.pos.z) - o.yaw), Math.cos(Math.atan2(me.pos.x - o.pos.x, me.pos.z - o.pos.z) - o.yaw)), -.9, .9);
  if (d < 9 && o.quiet <= 0) { o.quiet = 12 + Math.random() * 20; call(o.s, o.pos.x, o.pos.z); }
  const sw = isSwim(o.pos.x, o.pos.z); o.pos.y = sw ? waterY(o.pos.x, o.pos.z) - o.s.h * .42 : groundY(o.pos.x, o.pos.z);
  a.g.position.copy(o.pos); a.g.rotation.y = o.yaw; animAnimal(a, dt, game.T, v, { swim: sw, look, eat: o.st === 'eat' ? mealAt(o.t) === 'chew' : o.st === 'idle' && d > SHY.notice && Math.sin(game.T * .35 + o.w.seed) > .2, wag: o.h > 0 && d < 5 ? 1 : 0 });
  showHearts(o, d < 6.5 && !game.indoor && !inTalk() && (o.h > 0 || d < 4) && o.st !== 'run');
}
const waterY = (x: number, z: number) => AREA.on ? waterAt(x, z) : -.45;

/* ---------- one of them is yours ---------- */
/** Tells the others who's with you now, or that nobody is. */
function show(): void { const p = myPet(), A = game.P.app as any; if (p) A.pet = { ...p }; else delete A.pet; if (game.me) NET.send({ t: 'look', app: game.P.app, name: game.P.username }); }
const setPet = (p: Pet | null) => { P().pet = p; save(); show(); };
let box: HTMLElement | null = null;
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/** The one window all of this uses: a title, a line, a name to fill in, and two buttons. */
function ask(title: string, text: string, name: string | null, no: [string, () => void] | null, yes: [string, (n: string) => void], rare?: Pet, /** a third way out, between the two */ or?: [string, () => void]): void {
  if (!box) { box = el('div', 'modal hide'); box.id = 'mPet'; document.getElementById('mShare')!.after(box); box.onclick = e => { if (e.target === box) closeModals(); }; }
  const c = el('div', 'card'), x = el('button', 'x', '×'), row = el('div', 'mercB'), a = el('button', 'btn ghost', no?.[0]), b = el('button', 'btn', yes[0]); x.setAttribute('aria-label', 'Close'); x.setAttribute('data-close', ''); a.type = b.type = x.type = 'button'; a.id = 'petNo'; b.id = 'petYes';
  let inp: HTMLInputElement | null = null; c.append(x, el('h2', '', title)); if (rare !== undefined) { const b = el('span', 'rareTag', rareName(rare.r) + ' ' + JOB_NAME[rare.j]); b.dataset.r = String(rare.r); c.append(b); } c.append(el('p', '', text));
  if (name !== null) { inp = el('input'); inp.type = 'text'; inp.id = 'petName'; inp.maxLength = 12; inp.value = name; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Its name'); inp.onkeydown = e => { if (e.key === 'Enter') b.click(); }; c.append(inp); }
  if (no) a.onclick = () => { closeModals(); no[1](); }; b.onclick = () => { closeModals(); yes[1](petName(inp?.value) || name || ''); }; if (no) row.append(a); if (or) { b.classList.add('leaf'); const o = el('button', 'btn', or[0]); o.type = 'button'; o.id = 'petOr'; o.onclick = () => { closeModals(); or[1](); }; row.append(o); } row.append(b); c.append(row); box.replaceChildren(c); openModal('mPet');
}
/** It trusts you all the way. With nobody at your side it comes along; otherwise you choose, because you only ever have one. */
function won(o: One): void {
  const n = o.s.n.toLowerCase(), had = myPet(); if (!had) { sfx('blip3', .9); return join(o, o.w.name); }
  const title = `The ${n} wants to come with you`, stay: [string, () => void] = [`Stay with ${had.n}`, () => { o.h = TRUST - 1; met().h[o.w.id] = o.h; save(); }], take = () => join(o, o.w.name);
  if (hasShelter() && !downFor() && freeStall(stalls()) >= 0) return ask(title, `You can only travel with one animal. ${had.n} can board at the animal shelter, where you can visit, or go back to the wild for good.`, null, stay, ['Board ' + had.n, () => { if (boardPet()) take(); }], undefined, ['Release ' + had.n, take]);
  ask(title, `You can only travel with one animal${hasShelter() && !downFor() ? ', and all ' + BOARD + ' stalls at the shelter are taken' : ''}. If you take the ${n}, ${had.n} goes back to the wild.`, null, stay, ['Take the ' + n, take]);
}
/** How many animals you've befriended. Before it was counted, at least the ones you still have. */
export const petsMade = (): number => Math.max(P().petsMade || 0, +!!P().pet + (P().boarded || []).filter(Boolean).length, +!!P().tamed);
/** Seconds until a new friend first goes off to find something, so you see what it does. */
const FIRST = 45;
/** Its name, once and for all. */
function christen(n: string): void { const p = myPet(); if (p) { const { nn: _, ...q } = p; setPet({ ...q, n: n || p.n }); } }
function join(o: One, name: string): void {
  const old = myPet(), made = petsMade(); if (old) partWays(); met().gone.push(o.w.id); ones = ones.filter(q => q !== o); const pet: Pet = { k: o.w.k, c: o.w.c, n: name, r: o.w.r, j: o.w.j, nn: true }; freshPet(); P().petGo = FIRST; P().tamed = true; P().petsMade = made + 1; setPet(pet); earnXP(XP_PET);
  if (o.a) { const id = myKey(); pals.set(id, { p: pet, key: keyOf(pet), a: o.a, s: o.s, pos: o.pos.clone(), yaw: o.yaw, still: 0, on: false, ox: 0, oz: 0, rest: 0, by: false }); o.a.hop = 1; o.a = null; } away(o);
  ask(`You made a friend!`, `This ${o.s.n.toLowerCase()} will follow you wherever you go. ${does(pet)} What will you call it? Its name is for good, so choose well.`, name, null, ['That\'s the one', n => christen(n)], pet);
}
/** The one that was yours trots off, and is gone in a puff. */
function partWays(): void { const q = pals.get(myKey()); if (!q) return; puff(q.pos.x, q.pos.z, '#fff4dc', 12); dropAnimal(q.a); pals.delete(myKey()); }
export function release(): void { const p = myPet(); if (!p) return; partWays(); freshPet(); setPet(null); toast(p.n + ' went back to the wild'); }

/* ---------- boarding at the animal shelter (hamilton 2026-12-27) ----------
   One at your side and up to four in the stalls. They're yours and nobody else's, on every island, like the one that follows you; an island
   needs a shelter for you to get at them. You can send one there from anywhere, but only fetch one by going in. */
/** Does the island you're living on have one? */
export const hasShelter = (): boolean => !!game.P.shelter && !AREA.test;
/** Who's boarded, stall by stall. */
export const stalls = (): Stalls => (P().boarded = Array.isArray(P().boarded) && P().boarded.length === BOARD ? P().boarded : tidyStalls(P().boarded));
/** The two trade places. False if it can't be done now. */
function change(i: number): boolean {
  const had = myPet(); if (!had && !stalls()[i]) return false; if (had && downFor()) { toast(had.n + ' has fainted. Give it a fruit first'); return false; }
  const r = trade(had, stalls(), i); partWays(); freshPet(); delete P().petGo; P().boarded = r.stalls; setPet(r.out); return true;
}
/** Yours goes to a stall: this one, or the first that's free. */
export function boardPet(i = freeStall(stalls())): boolean {
  const p = myPet(); if (!p || !hasShelter()) return false; if (i < 0 || stalls()[i]) { toast('Every stall at the shelter is taken'); return false; } if (!change(i)) return false; toast(p.n + ' is staying at the animal shelter'); return true;
}
/** The one in stall i comes along, from there, and whoever was with you takes its place. */
export function takeOut(i: number, from: { x: number; z: number }): boolean {
  const p = stalls()[i], had = myPet(); if (!p || !change(i)) return false; const a = makeAnimal(p.k, p.c), s = speciesOf(p.k)!; scene.add(a.g); a.hop = .7;
  pals.set(myKey(), { p, key: keyOf(p), a, s, pos: new THREE.Vector3(from.x, groundY(from.x, from.z), from.z), yaw: 0, still: 0, on: false, ox: game.me!.pos.x, oz: game.me!.pos.z, rest: 0, by: false }); love(from.x, groundY(from.x, from.z) + s.h, from.z); call(s, from.x, from.z, 1.15);
  toast(had ? `${p.n} is coming with you, and ${had.n} is staying here` : p.n + ' is coming with you'); return true;
}
/** Lets go of the one in stall i, for good. */
export function releaseBoarded(i: number): void { const p = stalls()[i]; if (!p) return; stalls()[i] = null; save(); toast(p.n + ' went back to the wild'); }

/** Nobody brought it a fruit in time. */
function lost(): void { const p = myPet(); if (!p) return; partWays(); freshPet(); setPet(null); toast(`${p.n} didn't wake up in time, and is gone for good.`); sfx('hurt', .6, .7); }

interface Pal { p: Pet; key: string; a: Animal; s: Species; pos: THREE.Vector3; yaw: number; /** how long you've stood still */ still: number; /** on the move */ on: boolean; /** where its friend was, and how long they've stood there */ ox: number; oz: number; rest: number; /** it has come round to their side since they stopped */ by: boolean; /** its spot in a boat, and the jump into it: how far along, and from where */ spot?: string; leap?: number; from?: THREE.Vector3; /** seconds left of the fruit it's having */ meal?: number }
const pals = new Map<string, Pal>(), myKey = () => 'me', keyOf = (p: Pet) => p.k + p.c;
type Aboard = ReturnType<typeof petAboard>;
function follow(q: Pal, o: THREE.Vector3, oyaw: number, aboard: Aboard, mine: boolean, who: Owner, dt: number): void {
  const a = q.a, px = q.pos.x, pz = q.pos.z, mv = Math.hypot(o.x - q.ox, o.z - q.oz) / Math.max(dt, 1e-4); q.ox = o.x; q.oz = o.z; q.rest = mv > .4 ? 0 : q.rest + dt; if (!q.rest) q.by = false;
  // at your heels while you walk; once you stop it comes round and sits beside you, where you can see it from the front and the back
  const beside = q.rest > .3, c = Math.cos(oyaw), n = Math.sin(oyaw), side = (px - o.x) * c - (pz - o.z) * n < 0 ? -1 : 1, back = beside ? -.1 : .8, out = (beside ? 1 : .85) * side, bx = o.x - n * back + c * out, bz = o.z - c * back - n * out;
  dress(a, q.p.j, bagOn(q.p) || '', q.p); if (mine) bulge(a, carrying(), dt);
  if (mine && !aboard && (petFight(q, dt, stand) || q.p.j === 'scout' && !q.meal && fetchTick(q, dt, stand))) { drop(q); q.meal = 0; q.on = false; q.rest = 0; q.by = false; return; }
  a.g.visible = aboard !== 'full'; if (aboard) { drop(q); q.meal = 0; sail(q, o, aboard, dt); return; } if (q.spot) { q.spot = undefined; a.g.rotation.set(0, q.yaw, 0, 'XYZ'); }
  if (q.meal! > 0) { dine(q, dt); return; } if (lifeTick(q, who, pals.values(), dt, stand)) { q.on = q.by = false; return; }
  const gap = Math.hypot(o.x - px, o.z - pz); let v = 0;
  if (gap > 13) { q.pos.set(bx, 0, bz); q.yaw = oyaw; moveBy(q.pos, 0, 0, .25); puff(q.pos.x, q.pos.z, '#fff4dc', 6); }
  else {
    const dx = bx - px, dz = bz - pz, d = Math.hypot(dx, dz);
    const far = q.on ? .2 : beside && !q.by ? .35 : 1.3; if (beside && !q.on && d <= far) q.by = true;
    if (d > far && (beside ? !q.by || gap > 3 : gap > (q.on ? .7 : 1.6))) { q.on = true; const s = clamp(d * 2.6, 1, q.s.run) * dt, k = Math.min(1, s / d); moveBy(q.pos, dx * k, dz * k, .25); q.yaw = turn(q.yaw, Math.atan2(dx, dz), dt * 10); if (beside && q.rest > 3) { q.by = true; q.on = false; } /* something's in the way: here will do */ } else q.on = false;
    v = Math.hypot(q.pos.x - px, q.pos.z - pz) / Math.max(dt, 1e-4);
  }
  if (mine && game.indoor) [q.pos.x, q.pos.z] = roomClamp(q.pos.x, q.pos.z);
  q.still = v > .3 ? 0 : q.still + dt; const look = q.on ? 0 : Math.atan2(o.x - q.pos.x, o.z - q.pos.z); if (!q.on && gap < 4) q.yaw = turn(q.yaw, look, dt * 2);
  stand(q, dt, v, { sit: q.still > 1.6, wag: q.still < 1.6 || a.hop > 0 ? .7 : .25 });
}
/** In a boat it has a spot of its own (hamilton 2026-12-30): it jumps in after you, sits there looking out over the water, and leans with the boat. */
function sail(q: Pal, o: THREE.Vector3, at: NonNullable<Aboard>, dt: number): void {
  q.on = q.by = false; q.rest = 0; q.still = 9; if (at === 'full') { q.pos.copy(o); q.spot = 'full'; return; } // no room: it's back beside you once you're out
  if (q.spot !== at.key) { q.leap = q.spot === 'full' || Math.hypot(at.x - q.pos.x, at.z - q.pos.z) > 8 ? 1 : 0; q.from = q.pos.clone(); q.spot = at.key; }
  const k = q.leap = Math.min(1, (q.leap ?? 1) + dt / .5), f = q.from!; q.pos.set(f.x + (at.x - f.x) * k, f.y + (at.y - f.y) * k + Math.sin(k * Math.PI) * .7, f.z + (at.z - f.z) * k);
  q.yaw = k < 1 ? turn(q.yaw, at.rot.y, dt * 9) : at.rot.y; const g = q.a.g; g.position.copy(q.pos); if (k < 1) g.rotation.set(0, q.yaw, 0, 'YXZ'); else g.rotation.copy(at.rot);
  animAnimal(q.a, dt, game.T, k < 1 ? 3 : 0, { sit: true, wag: .3, look: Math.sin(game.T * .45 + q.a.ph) * .55 });
}
/** Puts it on the ground, or in the water, where it is now, and moves its legs. */
function stand(q: Runner, dt: number, v: number, w: { sit?: boolean; eat?: boolean; wag?: number }): void {
  const sw = isSwim(q.pos.x, q.pos.z), y = sw ? waterY(q.pos.x, q.pos.z) - q.s.h * (q.s.swims ? .42 : .5) : groundY(q.pos.x, q.pos.z); q.pos.y = Math.abs(y - q.pos.y) > 3 ? y : q.pos.y + (y - q.pos.y) * Math.min(1, dt * 14);
  q.a.g.position.copy(q.pos); q.a.g.rotation.y = q.yaw; animAnimal(q.a, dt, game.T, v < 25 ? v : 0, { ...w, swim: sw }); slumber(q, dt);
}
/** You tapped your friend: a little fuss. */
let fussT = 0;
function fuss(q: Pal): void { if (game.T < fussT) return; fussT = game.T + .8; stir(q); q.a.hop = .7; q.still = 0; love(q.pos.x, q.pos.y + q.s.h * .8, q.pos.z, 7); call(q.s, q.pos.x, q.pos.z, 1.1); }
/** Everyone on four legs you could tap on (npctap.ts): where, how tall, and what a tap does. */
export function* tappable(): Iterable<{ c: { g: THREE.Object3D; h: number }; x: number; z: number; talk: () => void }> {
  const mine = pals.get(myKey()); if (mine) yield { c: { g: mine.a.g, h: mine.s.h }, x: mine.pos.x, z: mine.pos.z, talk: () => downFor() ? revive() : petEats() ? undefined : game.P.eq === 'fruit' && peckish() ? feedPet() : fuss(mine) };
  if (!game.indoor) for (const o of ones) if (o.a && o.st !== 'run' && o.st !== 'eat') yield { c: { g: o.a.g, h: o.s.h }, x: o.pos.x, z: o.pos.z, talk: () => meet(o) };
}

/* ---------- the paw in your passport, and the warning when it has fainted ---------- */
export const PAW = '<svg viewBox="2 2.500 28 28" aria-hidden="true" fill="currentColor"><path d="M16 14.800c3.500 0 5.200 2.400 6.800 4.600 1.300 1.800 2.900 3.100 2.900 5.500 0 2.700-2 4.400-4.400 4.400-2 0-3.300-1-5.300-1s-3.300 1-5.300 1c-2.400 0-4.400-1.700-4.400-4.400 0-2.400 1.600-3.700 2.900-5.500 1.600-2.200 3.300-4.600 6.800-4.600z"/><ellipse cx="5.700" cy="14.400" rx="3" ry="4" transform="rotate(-24 5.700 14.400)"/><ellipse cx="11.800" cy="7.900" rx="3.200" ry="4.500" transform="rotate(-8 11.800 7.900)"/><ellipse cx="20.200" cy="7.900" rx="3.200" ry="4.500" transform="rotate(8 20.200 7.900)"/><ellipse cx="26.300" cy="14.400" rx="3" ry="4" transform="rotate(24 26.300 14.400)"/></svg>';
/** The paw on the corner of your picture in the passport (hamilton 2026-12-26), with a dot in the colour of its rarity. A tap opens its card. */
export function petPaw(you: boolean): void {
  const b = document.getElementById('pPaw')!, p = you ? P().pet = tidyPet(P().pet) : null; b.classList.toggle('hide', !p); if (!p) return;
  const gem = el('i'); gem.dataset.r = String(p.r); b.innerHTML = PAW; b.append(gem); b.setAttribute('aria-label', `${p.n}, your ${rareName(p.r).toLowerCase()} ${speciesOf(p.k)!.n.toLowerCase()}${downFor() ? '. It has fainted' : ''}. Tap to see more`);
}
{ const b = document.getElementById('pPaw')!; b.onclick = () => petCard(); b.addEventListener('pointerdown', e => e.stopPropagation()); } // or the picture takes the finger to spin you round
let chip: HTMLButtonElement | null = null, shown = 0;
/** While it lies there, how long you have left shows under your coins, where you can't miss it. */
function chipTick(): void {
  const p: Pet | null = game.mode === 'play' ? P().pet = tidyPet(P().pet) : null, left = p ? Math.ceil(downFor()) : 0; if (!p || !left) { chip?.remove(); shown = 0; return; }
  if (!chip) { chip = el('button'); chip.type = 'button'; chip.id = 'petChip'; chip.onclick = petCard; }
  const at = document.querySelector('#hud .mecol'); if (at && chip.parentNode !== at) at.append(chip); if (shown === left) return; shown = left;
  chip.innerHTML = PAW; chip.append(el('b', '', p.n), el('small', '', Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'))); chip.setAttribute('aria-label', p.n + ' has fainted. Tap to see more');
}
function petCard(): void {
  const p = myPet(); if (!p) return; const n = speciesOf(p.k)!.n.toLowerCase();
  if (downFor()) return ask(p.n + ' has fainted', `Give it a fruit in the next ${Math.ceil(downFor())} seconds and it wakes up. After that it's gone for good. Trees have fruit: shake one, then stand beside ${p.n}.`, null, null, ['OK', () => {}], p);
  if (p.nn) ask('Your ' + n, `${does(p)} What will you call it? Its name is for good, so choose well.`, p.n, null, ['That\'s the one', n => { christen(n); petCard(); }], p); // the window was closed before it had its name
  else openPetPass(p, release, hasShelter() ? () => boardPet() : null);
}

/* ---------- each frame ---------- */
export function wildTick(dt: number): void {
  chipTick(); const me = game.me; if (game.mode === 'play' && game.island && !game.island.title) tidyPetBag();
  if (game.mode !== 'play' || !me || !game.island) { fetchWorld('', dt); if (ones.length || where) { for (const o of ones) away(o); ones = []; where = ''; } for (const q of pals.values()) dropAnimal(q.a); pals.clear(); was.clear(); for (const q of tosses) scene.remove(q.m); tosses.length = 0; return; }
  const place = (AREA.on ? AREA.test || isDelve(AREA.id) /* no place for a fawn */ ? '' : 'a:' + AREA.id : 'i:' + game.island.code), key = place && place + '|' + today() + '|' + AREA.rev; if (key !== where) { where = key; settle(); }
  fetchWorld(place, dt); tossTick(dt); heartsTick(dt); const who = people(dt);
  for (const o of ones) { const d = near(o.pos.x, o.pos.z); if (d > 46 || (game.indoor && d > 20)) { if (o.a) away(o); continue; } if (!o.a) { o.a = makeAnimal(o.w.k, o.w.c); scene.add(o.a.g); } live(o, dt, who); }
  const here = new Set<string>(), one = (id: string, p: Pet | null, o: THREE.Vector3, yaw: number, aboard: Aboard, c: any, sit: any, treat = false) => {
    if (!p) return; here.add(id); let q = pals.get(id); if (q && q.key !== keyOf(p)) { dropAnimal(q.a); pals.delete(id); q = undefined; }
    if (q) q.p = p; else { const a = makeAnimal(p.k, p.c); scene.add(a.g); q = { p, key: keyOf(p), a, s: speciesOf(p.k)!, pos: new THREE.Vector3(o.x, -99, o.z), yaw, still: 0, on: false, ox: 0, oz: 0, rest: 0, by: false }; q.pos.set(o.x - Math.sin(yaw) * 1.1, o.y, o.z - Math.cos(yaw) * 1.1); pals.set(id, q); } follow(q, o, yaw, aboard, id === myKey(), { pos: o, yaw, em: c.emote?.k || '', lie: !!sit?.lie, swim: !!c.swim, treat }, dt);
  };
  if (faintClock(dt)) lost(); const p = myPet(); if (p && !(game.P.app as any).pet) show(); if (!game.hall) one(myKey(), p, me.pos, me.yaw, petAboard(''), me.c, me.sit, game.P.eq === 'fruit');
  for (const b of game.bots as any[]) if (b.net && b.pos && b.app?.pet && b.c.g.visible && !b.far && !game.hall) one(b.id, tidyPet(b.app.pet), b.pos, b.c.g.rotation.y, b.inside ? null : petAboard(b.id), b.c, b.sit);
  for (const [id, q] of pals) if (!here.has(id)) { dropAnimal(q.a); pals.delete(id); }
}
/** For the tests: who's about, and who's with whom. */
export const wildLook = () => ({ ...fetchLook(), here: ones.map(o => ({ id: o.w.id, k: o.w.k as Kind, x: o.pos.x, z: o.pos.z, st: o.st, h: o.h, on: wears(o.a) })), pals: [...pals].map(([id, q]) => ({ id, k: q.p.k, on: wears(q.a), x: q.pos.x, z: q.pos.z, sat: q.a.sit > .5, y: q.pos.y, spot: q.spot, life: lifeLook(q), meal: q.meal || 0, seen: q.a.g.visible })) });
