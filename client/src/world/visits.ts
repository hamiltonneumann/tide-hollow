// What you see of a visiting event (core/visits.ts) on your island: the traveling merchant behind a stall, the fishing contest with
// its host and its score, and the meteor shower, whose stars come down for you to pick up. Everyone works it out for
// themselves, and everyone has their own stars. Your friends' catches are heard about the way their fish are (entities/fishing.ts).
import * as THREE from 'three';
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { $, esc } from '../core/util';
import { store } from '../save/store';
import { NET } from '../net/room';
import { AREA, type LiveNpc } from '../area/state';
import { npcApp } from '../area/build';
import { newWork } from '../area/jobs';
import { catalogue, propMesh } from '../area/props';
import { openShop } from '../area/shop';
import { addFind, clear, layAway, layDown } from '../area/finds';
import { sfx } from '../audio/sound';
import { cam, scene } from '../render/scene';
import { alsoLit, dropLight } from '../render/droplight';
import { dice } from '../core/finds';
import { fishIcon, FISH_BY, poleOf, RARE, type Fish, type Rarity } from '../core/fish';
import { bumped, cartOf, KEEPS, keepOne, landsAt, LASTS, POINTS, PRIZES, prizeFor, ranked, rivalFish, RIVALS, STARS, STAY, total, visitAt, worthIt, type Visit, type VisitKind } from '../core/visits';
import { animChar, buildChar } from '../entities/character';
import { dropChar, slimChar } from '../entities/slim';
import { joinIn } from '../entities/joinin';
import { OUTFITS } from '../entities/appearance';
import { addPart, puff, toast, V } from '../entities/critters';
import { gainCoins } from '../entities/combat';
import { turnTo, wNow } from '../entities/thomas';
import { nth } from '../core/races';
import { folkOf } from '../town/villagers';
import { myId } from '../town/roles';
import { bagOf, freeSlot, takeItem } from '../ui/inventory';
import { sayOver } from '../ui/chat';
import { headPic } from '../ui/customizer';
import { openModal } from '../ui/modals';
import { groundY, shapeF } from './terrain';
import { sky, TOD } from './sky';

const DEBUG = location.search.includes('debug');
const isle = (): string => game.island?.code || '', tzo = (): number => (NET.on && NET.tzo != null ? NET.tzo : -new Date().getTimezoneOffset()) + TOD.shift * 60;
const any = (a: string[]): string => a[Math.floor(Math.random() * a.length)];
/** Started by hand (thVisit in the console, with ?debug in the address). */
let forced: Visit | null = null;
let now: Visit | null = null, said = '', at = '';
const clockTo = (ms: number): string => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- whoever comes ---------- */
const HOSTS = {
  merchant: { id: 'rover', name: 'Marlo', app: { race: 'mouse', ...OUTFITS.ronin.wear, ...OUTFITS.ronin.cols }, prop: 'stall', c: '#8a4fe0', hello: ['Wares from five worlds! Have a look.', 'I never stay long, so look while you can!', 'You won\'t see these prices anywhere else!'] },
  contest: { id: 'pike', name: 'Old Pike', app: { race: 'bear', ...OUTFITS.fisher.wear, ...OUTFITS.fisher.cols }, prop: 'fishflag', c: '#ff7a3c', hello: [] as string[] },
};
interface Stand { kind: 'merchant' | 'contest'; n: LiveNpc; prop: THREE.Object3D; cols: any[]; face: number }
let stand: Stand | null = null;
/** A free spot for them: a few steps from the shore, or near it for the contest. The same for everybody. */
function spotFor(v: Visit): { x: number; z: number } | null {
  const r = dice('spot' + isle() + v.id); r(); const far = v.kind === 'contest' ? 29 : 22, free = (x: number, z: number) => [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [0, 2.800]].every(([a, b]) => clear(x + a, z + b));
  const base = game.dock ? Math.atan2(game.dock.z, game.dock.x) : r() * 6.28; // by the dock if there's room, where people arrive
  for (let i = 0; i < 60; i++) { const a = base + (r() - .5) * Math.min(6.28, .7 + i * .12), d = (far - r() * (4 + i * .2)) * shapeF(a), x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z)) return { x, z }; }
  return null;
}
function arrive(v: Visit): void {
  if (v.kind === 'meteors') return; const p = spotFor(v), H = HOSTS[v.kind]; if (!p) return;
  const yaw = Math.atan2(-p.x, -p.z), s = Math.sin(yaw), c0 = Math.cos(yaw), put = (x: number, z: number) => ({ x: p.x + x * c0 + z * s, z: p.z - x * s + z * c0 });
  const prop = propMesh({ i: 'visit', k: H.prop, x: 0, z: 0, c: H.c } as any) || new THREE.Group(), cols: any[] = []; prop.position.set(p.x, groundY(p.x, p.z), p.z); prop.rotation.y = yaw; scene.add(prop);
  for (const [x, z, r] of catalogue()[H.prop]?.cols || []) cols.push({ ...put(x, z), r });
  const w = put(v.kind === 'merchant' ? 0 : 1, v.kind === 'merchant' ? -.95 : 0), d: any = { i: H.id, x: w.x, z: w.z, r: yaw, name: H.name, app: H.app, say: [], act: 'stand', rad: 0, gift: '', size: 1 }; d.app = npcApp(d);
  if (v.kind === 'merchant') d.work = { ...newWork('shop'), wares: cartOf(isle(), v.id) };
  const c = slimChar(buildChar(d.app, H.name)), pos = new THREE.Vector3(w.x, groundY(w.x, w.z), w.z); c.g.position.copy(pos); c.g.rotation.y = yaw; scene.add(c.g); const col = { x: w.x, z: w.z, r: .32, cat: true }; cols.push(col); game.colliders.push(...cols);
  stand = { kind: v.kind, prop, cols, face: yaw, n: { id: H.id, sig: '', kind: 'npc', g: c.g, x: w.x, z: w.z, r: 9, d, c, pos, yaw, sit: null, talk: 0, col, pose: () => {}, seat: () => {}, gone: () => dropChar(c) } as unknown as LiveNpc };
}
function leave(wave = false): void {
  if (!stand) return; const s = stand; stand = null; if (wave) puff(s.n.pos.x, s.n.pos.z, '#fff4dc', 18); s.n.gone(); scene.remove(s.prop); for (const c of s.cols) { const i = game.colliders.indexOf(c); if (i >= 0) game.colliders.splice(i, 1); }
}
const gap = (): number => stand && game.me ? Math.hypot(stand.n.pos.x - game.me.pos.x, stand.n.pos.z - game.me.pos.z) : 99;
/** Whoever is visiting, for tapping on them (entities/npctap.ts). */
export const visitor = (): LiveNpc | null => stand?.n || null;
/** Close enough to talk to. */
export const visitorNear = (): LiveNpc | null => stand && !game.indoor && !game.hp && !game.placing && !game.me!.sit && gap() < 2.9 ? stand.n : null;
export const visitorLabel = (): string => stand?.kind === 'merchant' ? 'trade with ' + stand.n.d.name : 'talk to ' + stand?.n.d.name;
const voice = (n: LiveNpc) => ({ id: n.id, name: n.d.name, app: n.d.app, c: n.c, pos: n.pos });
export function meetVisitor(): void {
  const s = stand, me = game.me; if (!s || !me) return; me.yaw = Math.atan2(s.n.pos.x - me.pos.x, s.n.pos.z - me.pos.z); if (s.kind === 'merchant') { sayOver(voice(s.n), any(HOSTS.merchant.hello), 100); openShop(s.n); return; }
  const E = entry(); if (!E) return;
  if (!bagOf().some(k => poleOf(k)) && !E.pole) { if (freeSlot() < 0) { sayOver(voice(s.n), 'I have a pole for you, but your pockets are full!', 100); return; } E.pole = true; save(); takeItem('pole'); sayOver(voice(s.n), 'No pole? Take this one! Now go and catch something.', 100); return; }
  sayOver(voice(s.n), E.pts ? `You have ${E.pts} points. You're ${nth(place())} so far!` : `Your best ${KEEPS} fish count, and the rarer they are, the more points! Keep the good ones and let the rest go.`, 100);
}

/* ---------- the fishing contest ---------- */
const save = (): void => store.set('th_player', game.P);
let friends: Record<string, string[]> = {};
/** Your part in the contest that's on. */
function entry() { const v = now; if (v?.kind !== 'contest') return null; const id = isle() + v.id; if (game.P.contest?.id !== id) { game.P.contest = { id, pts: 0, to: v.to, fish: [] }; friends = {}; } return game.P.contest!; }
/** Your part in this island's contest until the prizes are out. A fish you landed in time still counts while you make up your mind. */
const mine = () => { const E = game.P.contest; return E && !E.paid && E.id.startsWith(isle() + 'v') ? E : null; };
/** You've landed a fish while a contest is on: what to ask about it. Null if there's nothing to ask. */
export function contestAsk(f: Fish): { say: string; keep: string; letGo: string; better: boolean } | null {
  if (AREA.on || f.junk) return null; const E = entry(); if (!E) return null; const l = E.fish ||= [], i = bumped(l), n = POINTS[f.rar], out = i < 0 ? null : FISH_BY[l[i]], pt = (n: number) => `${n} point${n === 1 ? '' : 's'}`;
  return { say: out ? `${pt(n)}. You have ${KEEPS} fish: keep it, and your ${out.n.toLowerCase()} (${POINTS[out.rar]}) goes` : `${pt(n)}. You have ${l.length} of ${KEEPS} fish`, keep: 'Keep', letGo: 'Release', better: worthIt(l, f.k) };
}
/** You keep it. Gives back the one that was let go for it, or ''. */
export function contestKeep(f: Fish): string { const E = mine(); if (!E) return ''; const { list, out } = keepOne(E.fish || [], f.k); E.fish = list; E.pts = total(list); save(); return out; }
/** A friend kept one. */
export function contestPal(who: string, f: Fish): void { if (!AREA.on && !f.junk && mine()) friends[who] = keepOne(friends[who] || [], f.k).list; }
interface Angler { name: string; pts: number; fish: string[]; app: any; me?: boolean }
const GUESTS: { name: string; app: any }[] = [{ name: 'Minnow', app: { race: 'frog' } }, { name: 'Coral', app: { race: 'cat' } }, { name: 'Finn', app: { race: 'dog' } }];
/** Everyone in it, in order: you, your friends, and three who live here, or came along for it. */
function board(id: string, ms: number): Angler[] {
  const folk = Object.values(folkOf()).sort((a, b) => a.id < b.id ? -1 : 1).slice(0, RIVALS), pals = game.party.filter(q => !q.you && q.id !== myId()).map(q => ({ name: q.name || 'A friend', fish: friends[q.id] || [], app: (q as any).app }));
  const all: Omit<Angler, 'pts'>[] = [{ name: 'You', fish: game.P.contest?.fish || [], app: game.P.app, me: true }, ...pals, ...GUESTS.map((g, i) => ({ name: folk[i]?.name || g.name, app: folk[i]?.app || g.app, fish: rivalFish(isle(), id, i, ms) }))];
  return ranked<Angler>(all.map(q => ({ ...q, pts: total(q.fish) })));
}
const place = (): number => now ? board(now.id, wNow() - now.from).findIndex(q => q.me) + 1 : 0;
const face = (app: any, mood = 'n'): string => { try { return headPic(app || {}, mood); } catch { return ''; } };
/* the scoreboard: open it from the bar at the bottom while the contest is on, and it comes up by itself with the prizes */
let board$: HTMLElement | null = null, shown = '';
const isOpen = (): boolean => !!board$ && !board$.classList.contains('hide');
const rows = (all: Angler[], over: boolean): string => all.map((q, i) => `<div class="${q.me ? 'me' : ''}" style="--c:#8fd3ff"><u>${i + 1}</u><img src="${face(q.app, over && !i ? 'happy' : 'n')}" alt=""><b>${esc(q.name)}</b><div class="ctFish">${Array.from({ length: KEEPS }, (_, n) => q.fish[n] ? `<i style="--r:${RARE[FISH_BY[q.fish[n]].rar].col}" title="${FISH_BY[q.fish[n]].n}">${fishIcon('f:' + q.fish[n])}</i>` : '<i class="no"></i>').join('')}</div><span>${q.pts}</span></div>`).join('');
function drawBoard(title: string, all: Angler[], foot: string, over: boolean): void {
  if (!board$) { board$ = document.createElement('div'); board$.id = 'mContest'; board$.className = 'modal hide'; $('#app').append(board$); }
  board$.innerHTML = `<div class="card"><button class="x" data-close aria-label="Close">×</button><h2>${title}</h2><div class="rcList">${rows(all, over)}</div>${foot}</div>`;
}
const clock = (): string => now ? clockTo(now.to - wNow()) : '0:00';
function openScores(): void { if (now?.kind !== 'contest' || game.paused) return; shown = ''; scoreTick(true); openModal('mContest'); }
/** Keeps it up to date while it's open. */
function scoreTick(first = false): void {
  if (!first && !isOpen() || now?.kind !== 'contest') return; const all = board(now.id, wNow() - now.from), sig = all.map(q => q.name + q.fish).join('|');
  if (sig !== shown) { shown = sig; const top = PRIZES.slice(0, 3).map((c, i) => `${nth(i + 1)} ${c}`).join(', '); drawBoard('Fishing contest<em id="ctLeft"></em>', all, `<p class="rcSub ctKey">${(Object.keys(POINTS) as Rarity[]).map(r => `<span><i style="--r:${RARE[r].col}"></i>${RARE[r].n} ${POINTS[r]}</span>`).join('')}</p><p class="rcSub">Best ${KEEPS} fish count. Coins: ${top}</p>`, false); }
  const e = document.getElementById('ctLeft')!, t = clock(); if (e.textContent !== t) e.textContent = t;
}
/** It's over: who won, and your prize. Put off until you have your hands free, unless you're looking at the scores already. */
function settle(): void {
  const E = game.P.contest; if (!E || E.paid || !E.id.startsWith(isle() + 'v') || wNow() < E.to) return; if (!E.pts && !isOpen()) { E.paid = true; save(); return; } if (!isOpen() && game.paused || game.indoor || game.me?.c.show || document.documentElement.classList.contains('vilopen')) return;
  const all = board(E.id.slice(isle().length), LASTS.contest), at = all.findIndex(q => q.me) + 1, won = prizeFor(at, E.pts); E.paid = true; save(); if (won) gainCoins(won); const pearl = won > 0 && at === 1 && addFind('t:pearl');
  drawBoard(at === 1 && won ? 'You won the contest!' : won ? 'You came ' + nth(at) : 'The contest is over', all, `<p class="rcSub"><b>${won ? `+${won} coins` : 'Keep a fish next time to win a prize'}</b>${pearl ? ' and a pearl' : ''}</p><div class="row2"><button class="btn leaf" data-close>Done</button></div>`, true);
  openModal('mContest'); if (won) sfx(at === 1 ? 'yaybig' : 'yay', 1.4);
}

/* ---------- the meteor shower ---------- */
const MANY = 9, FALL = 1.5;
interface Streak { t: number; len: number; a: THREE.Vector3; d: THREE.Vector3; /** in the world, not far off in the sky */ near?: boolean }
const streaks: Streak[] = [], P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), W = new THREE.Vector3();
let trails: THREE.Mesh | null = null, nextS = 0;
function makeTrails(): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MANY * 9), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MANY * 9), 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.userData.noFelt = true; scene.add(m); return m;
}
/** Streaks across the sky in front of you, and each star on its way down. A long thin triangle with a bright end. */
function drawTrails(dt: number): void {
  if (!streaks.length) { if (trails) trails.visible = false; return; } trails ||= makeTrails(); trails.visible = !game.indoor;
  const p = trails.geometry.attributes.position as THREE.BufferAttribute, c = trails.geometry.attributes.color as THREE.BufferAttribute; for (let i = streaks.length - 1; i >= 0; i--) { streaks[i].t += dt; if (streaks[i].t > streaks[i].len) streaks.splice(i, 1); }
  for (let i = 0; i < MANY; i++) {
    const s = streaks[i]; if (!s) { for (let j = 0; j < 3; j++) p.setXYZ(i * 3 + j, 0, -999, 0); continue; }
    const u = s.t / s.len, tail = Math.max(0, u - .28), glow = s.near ? 1 : Math.sin(Math.PI * Math.min(1, u)); P0.copy(s.a).addScaledVector(s.d, u); P1.copy(s.a).addScaledVector(s.d, tail); if (!s.near) { P0.add(sky.position); P1.add(sky.position); }
    W.copy(s.d).cross(P1.clone().sub(cam.position)).normalize().multiplyScalar(s.near ? .14 : .2); p.setXYZ(i * 3, P0.x + W.x, P0.y + W.y, P0.z + W.z); p.setXYZ(i * 3 + 1, P0.x - W.x, P0.y - W.y, P0.z - W.z); p.setXYZ(i * 3 + 2, P1.x, P1.y, P1.z);
    c.setXYZ(i * 3, glow, glow * .96, glow * .8); c.setXYZ(i * 3 + 1, glow, glow * .96, glow * .8); c.setXYZ(i * 3 + 2, 0, 0, 0);
  }
  p.needsUpdate = c.needsUpdate = true;
}
interface Star { id: string; x: number; z: number; at: number; /** seen on its way down */ fell?: boolean }
let stars: Star[] = [], starsOf = '', starsEnd = 0;
function plan(v: Visit): void {
  clearStars(); starsOf = v.id; starsEnd = v.to + STAY; const r = dice('stars' + isle() + v.id); r();
  for (let n = 0; n < STARS; n++) for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = (5 + r() * 22) * shapeF(a), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!clear(x, z) || stars.some(q => Math.hypot(q.x - x, q.z - z) < 4)) continue; stars.push({ id: isle() + '/home/' + v.id + v.from + '#' + n, x, z, at: v.from + landsAt(n) }); break; }
}
function clearStars(): void { for (const s of stars) layAway(s.id); stars = []; starsOf = ''; }
function meteorTick(dt: number): void {
  const t = wNow(); if (now?.kind === 'meteors') {
    if (starsOf !== now.id) plan(now); // the ones that go by, high up and ahead of you
    if ((nextS -= dt) <= 0 && streaks.length < MANY - 2) { nextS = .5 + Math.random() * 1.6; cam.getWorldDirection(W); const a = Math.atan2(W.z, W.x) + (Math.random() - .5) * 1.9, e = .28 + Math.random() * .5, s = Math.random() < .5 ? -1 : 1, k = 28 + Math.random() * 30; streaks.push({ t: 0, len: .7 + Math.random() * .6, a: new THREE.Vector3(Math.cos(a) * Math.cos(e) * 118, Math.sin(e) * 118, Math.sin(a) * Math.cos(e) * 118), d: new THREE.Vector3(-Math.sin(a) * s * k, -k * .55, Math.cos(a) * s * k) }); }
  } else if (starsOf && t > starsEnd) clearStars();
  for (const s of stars) {
    if (!s.fell && t >= s.at - FALL * 1000) { s.fell = true; if (t < s.at) { const y = groundY(s.x, s.z); streaks.push({ t: 0, len: FALL, near: true, a: new THREE.Vector3(s.x + 16, y + 34, s.z - 14), d: new THREE.Vector3(-16, -34, 14) }); sfx('fwup', .6, 1.5); } }
    if (t < s.at) continue; if (t - s.at < 300 && !game.indoor) { puff(s.x, s.z, '#ffe27a', 5); sfx('blip4', .35); }
    layDown(s.id, 't:star', s.x, s.z); if (lit(s) && Math.random() < dt * 5) addPart(s.x + (Math.random() - .5) * .4, groundY(s.x, s.z) + .2, s.z + (Math.random() - .5) * .4, 0, 1.1 + Math.random(), 0, 1.3, '#ffe27a', 1, true);
  }
  drawTrails(dt);
}
/** A tall golden light over each one, or nobody would find them in the dark. */
alsoLit.push(() => { const t = wNow(); if (!game.indoor) for (const s of stars) if (t > s.at && lit(s)) dropLight(s.x, groundY(s.x, s.z) + .35, s.z, 3, (t - s.at) / 1000); });
/** Still lying there. */
const lit = (s: Star): boolean => !(((game.P as any).picked || {})[s.id] > Date.now());

/* ---------- each frame ---------- */
let bar: HTMLElement | null = null, drawn = '', tag: HTMLElement | null = null;
function hud(on: boolean): void {
  let sig = ''; if (on && now && now.kind !== 'merchant' && !game.hp && !game.placing && !game.mapOpen) { const left = clockTo(now.to - wNow()); sig = now.kind === 'contest' ? `Fishing contest|${left}|${game.P.contest?.pts ? `${game.P.contest.fish?.length || 0}/${KEEPS} fish, ${game.P.contest.pts} point${game.P.contest.pts === 1 ? '' : 's'}, ${nth(place())}` : 'No fish yet'}|Scores` : `Meteor shower|${left}|Pick up the stars that land`; }
  if (sig === drawn) return; drawn = sig; if (!bar) { bar = document.createElement('button'); (bar as HTMLButtonElement).type = 'button'; bar.id = 'visitBar'; bar.className = 'card hide'; bar.onclick = openScores; $('#sailBar').after(bar); } bar.classList.toggle('hide', !sig); bar.classList.toggle('tap', now?.kind === 'contest'); if (sig) bar.innerHTML = sig.split('|').map((t, i) => i === 1 ? `<i>${t}</i>` : i === 3 ? `<em>${t}</em>` : i ? `<span>${esc(t)}</span>` : `<b>${esc(t)}</b>`).join('');
}
/** Three dots over them as you come near, like anyone else worth talking to. */
function dots(on: boolean): void {
  const show = on && !!stand && gap() < 6 && !game.paused && !game.mapOpen && game.P.eq !== 'camera'; if (show) V.set(stand!.n.pos.x, stand!.n.pos.y + 2.05, stand!.n.pos.z).project(cam);
  if (!tag) { if (!show) return; tag = document.createElement('div'); tag.className = 'atag dots hide'; tag.textContent = '…'; $('#samTag').after(tag); } tag.classList.toggle('hide', !show || V.z > 1 || V.y > .8); if (show) { tag.style.left = (V.x * .5 + .5) * gW() + 'px'; tag.style.top = (-V.y * .5 + .5) * gH() + 'px'; }
}
const NEWS: Record<VisitKind, string> = { merchant: 'Marlo the traveling merchant has set up a stall on the island!', contest: `A fishing contest is on! Your best ${KEEPS} fish count. Old Pike by the shore has a pole if you need one`, meteors: 'A meteor shower! Look up, and pick up the stars that land' };
export function visitsTick(dt: number): void {
  const here = !AREA.on && !!game.island && !game.island.title && game.mode === 'play' && !!game.P.gotKit, key = here ? isle() : '';
  if (key !== at) { at = key; leave(); now = null; clearStars(); streaks.length = 0; forced = null; } if (!here) { hud(false); dots(false); drawTrails(dt); return; }
  const v = forced ? wNow() < forced.to ? forced : null : DEBUG ? null /* the browser tests don't want company */ : visitAt(isle(), wNow(), tzo());
  if (v?.id !== now?.id) { leave(true); if (now?.kind === 'merchant') toast('Marlo has packed up and moved on'); now = v; if (v) { arrive(v); entry(); } }
  if (now && said !== now.id + at && !game.hall) { said = now.id + at; toast(NEWS[now.kind]); sfx('blip3', 1); }
  const s = stand, me = game.me; if (s && me) { const d = gap(), fan = joinIn(s.n.id, s.n.c, s.n.pos, true); s.n.yaw = turnTo(s.n.yaw, fan || d < 6 ? Math.atan2(me.pos.x - s.n.pos.x, me.pos.z - s.n.pos.z) : s.face, dt * 5); s.n.c.g.rotation.y = s.n.yaw; if (d < 50) { animChar(s.n.c, dt, false, 0); catalogue()[HOSTS[s.kind].prop]?.tick?.(s.prop as any, game.T); } }
  meteorTick(dt); hud(!game.hall && !game.indoor); dots(!game.hall && !game.indoor); if (!game.hall) settle(); scoreTick();
}
if (DEBUG) (window as any).thVisit = { start: (kind: VisitKind, ms = LASTS[kind]) => { forced = { id: 'v' + Math.floor(wNow() / 1000), kind, from: wNow(), to: wNow() + ms }; }, get now() { return now; }, get stand() { return stand?.n.pos; }, get stars() { return stars; }, streaks, catchIt: (who: string, f: Fish) => who ? contestPal(who, f) : contestKeep(f) };
