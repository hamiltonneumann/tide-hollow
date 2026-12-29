// Racing the locals (hamilton 2026-12-28): a board by the water or the road, three people who live there to beat, and a
// course round a part of their world. The courses and the sums are in core/races.ts. A race happens on your own screen only.
import * as THREE from 'three';
import { chase, clockOf, LUCK, nth, PRIZE_LV, raceIn, RACING, standings, Track, type Race, type Rival } from '../core/races';
import { game } from '../core/state';
import { RUN, pace } from '../core/pace';
import { $, clamp, esc, lerp } from '../core/util';
import { store } from '../save/store';
import { save } from '../save/profile';
import { tally } from '../save/life';
import { rarityOf } from '../core/rarity';
import { wareOf } from '../core/homewares';
import { findName } from '../core/finds';
import { INAME } from '../ui/icons';
import { addFind } from './finds';
import { view } from '../camera/view';
import { mesh, tm } from '../render/materials';
import { fCanvas } from '../render/furniture';
import { cam } from '../render/scene';
import { islandG } from '../world/island';
import { groundY, landY } from '../world/terrain';
import { solidsNear } from '../world/nearby';
import { fadeSwap } from '../world/rooms';
import { covered } from '../ui/loading';
import { closeModals, openModal } from '../ui/modals';
import { headPic } from '../ui/customizer';
import { bagOpen, equip, freeSlot, renderBag, takeItem, toggleBag } from '../ui/inventory';
import { closeMap } from '../ui/islandmap';
import { animChar, buildChar } from '../entities/character';
import { dropChar, slimChar } from '../entities/slim';
import { gainCoins } from '../entities/combat';
import { launch } from '../entities/fireworks';
import { puff, splash, toast } from '../entities/critters';
import { resolve } from '../entities/player';
import { sfx } from '../audio/sound';
import { AREA, waterAt } from './state';
import { npcApp, npcs } from './build';
import { propMesh } from './props';
import { BOATS } from './boatkinds';
import { crewIn, raceBoat, sinkBoat, takeHelm, type Boat } from './boats';

interface Racer {
  name: string; c: string; app: any; /** how far they've gone in all, and how far off the middle */ s: number; off: number; /** when they finished, 0 until then */ done: number;
  /** seconds left of a burst of speed, or of a stumble */ zip: number; trip: number; x: number; z: number; yaw: number; v: number;
  boat?: Boat; ch?: any; size: number; pace: number; lane: number; run: number; jy: number; vy: number; drift: number;
}
/** Something on the course, a fence or a barrel or an arrow. */
interface Thing { s: number; x: number; z: number; yaw: number; off: number; g: THREE.Object3D; /** how far knocked over, 0 to 1 */ hit: number }

let R: Race | null = null, T: Track, all: Racer[] = [], me: Racer, fast: Thing[] = [], block: Thing[] = [], arches: Thing[] = [], stage: THREE.Group | null = null, arrows: THREE.Mesh[] = [];
let aground = 0, clock = 0, total = 0, from = 0, count = 0, shown = '', lost = 0, wait = 0, startedIn = '';
export const racing = (): boolean => !!R;
const wet = (): boolean => R!.kind === 'boat', surface = (x: number, z: number): number => wet() ? waterAt(x, z) : groundY(x, z);
type Mark = { t: number; wins: number; got?: boolean };
/** Your best times and wins. Trying a world out in the maker keeps them only until you leave. */
let trial: Record<string, Mark> = {};
const best = (): Record<string, Mark> => AREA.test ? trial : game.P.races ||= {};
const rare = (k: string): string => `<b style="color:#8a4fe0">${rarityOf(PRIZE_LV).n} ${INAME[k].toLowerCase()}</b>`;
/** The prize weapon for a first win. If your bag is full it waits for you at the board. */
function prize(r: Race): 'given' | 'waiting' | '' {
  const b = best()[r.id]; if (!b?.wins || b.got) return ''; if (!AREA.test && (freeSlot() < 0 || !takeItem(r.prize.k, 0, PRIZE_LV))) return 'waiting';
  b.got = true; store.set('th_player', game.P); renderBag(); return 'given';
}

/* ---------- what stands about ---------- */
const flagTex = (() => { let t: THREE.Texture | null = null; return () => t ||= fCanvas(256, 64, (x: CanvasRenderingContext2D, w: number, h: number) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#3a2342' : '#fffaf0'; x.fillRect(i * w / 16, j * h / 4, w / 16 + 1, h / 4 + 1); } }, 0); })();
const checks = () => new THREE.MeshToonMaterial({ map: flagTex(), side: THREE.DoubleSide });
const post = (h: number, c = '#e8505b'): THREE.Mesh => { const m = mesh(new THREE.CylinderGeometry(.1, .13, h, 10), tm(c)); m.position.y = h / 2; return m; };
function arch(w: number, h: number): THREE.Group {
  const q = new THREE.Group(); for (const e of [-1, 1]) { const p = post(h + 2); p.position.set(e * w / 2, h / 2 - 1, 0); const b = mesh(new THREE.SphereGeometry(.22, 12, 10), tm('#ffc93c')); b.position.set(e * w / 2, h + .1, 0); q.add(p, b); }
  const f = mesh(new THREE.PlaneGeometry(w, .95), checks()); f.position.y = h - .6; q.add(f); return q;
}
/** An arrow lying flat, pointing the way the course runs. */
const SHAPE = (() => { const s = new THREE.Shape(); [[0, .75], [.95, -.15], [.95, -.75], [0, .1], [-.95, -.75], [-.95, -.15]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); return g; })();
const chevron = (c: string, o: number): THREE.Mesh => { const m = new THREE.Mesh(SHAPE, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); m.userData.noFelt = true; m.renderOrder = 3; return m; };
function pad(): THREE.Group { const q = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = chevron('#ff5fb4', .95); m.scale.setScalar(1.25); m.position.z = i * 1.05 - 1.05; q.add(m); } return q; }
function fence(): THREE.Group {
  const q = new THREE.Group(); for (const e of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(.12, .72, .12), tm('#fffaf0')); p.position.set(e * 1.55, .36, 0); q.add(p); }
  for (let i = 0; i < 7; i++) { const b = mesh(new THREE.BoxGeometry(.45, .17, .09), tm(i % 2 ? '#fffaf0' : '#e8505b')); b.position.set((i - 3) * .45, .56, 0); q.add(b); } return q;
}
let board: THREE.Group | null = null, boardFor = '';
/** The board people meet at for a race. */
function boardTick(): void {
  const r = AREA.on && AREA.doc ? raceIn(AREA.doc.name) : undefined, key = r ? r.id : '';
  if (key === boardFor && (!r || board?.parent)) return; if (board) islandG.remove(board); board = null; boardFor = key; if (!r) return;
  const q = board = new THREE.Group(), B = r.board, art = fCanvas(384, 256, (x: CanvasRenderingContext2D, w: number, h: number) => {
    x.fillStyle = '#fff1cf'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) for (const j of [0, 1, 9, 10]) { x.fillStyle = (i + j) % 2 ? '#3a2342' : '#fffaf0'; x.fillRect(i * 24, j < 5 ? j * 24 : h - (11 - j) * 24, 24, 24); }
    x.fillStyle = '#e8505b'; x.font = '800 104px "Baloo 2", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RACE', w / 2, h / 2 + 6); }, 0);
  for (const e of [-1, 1]) { const p = post(2.3, '#8b5a3c'); p.position.x = e * .85; q.add(p); const pole = post(3.4, '#fffaf0'); pole.position.x = e * 1.5; pole.scale.set(.6, 1, .6); const f = mesh(new THREE.PlaneGeometry(1.1, .7), checks()); f.position.set(e * 2.05, 3, 0); q.add(pole, f); }
  const back = mesh(new THREE.BoxGeometry(2.1, 1.45, .12), tm('#8b5a3c')); back.position.y = 1.75; const face = mesh(new THREE.PlaneGeometry(1.9, 1.26), new THREE.MeshToonMaterial({ map: art }), false); face.position.set(0, 1.75, .07); face.userData.noFelt = true; q.add(back, face);
  q.position.set(B.x, landY(B.x, B.z), B.z); q.rotation.y = B.r; islandG.add(q);
}
/** Where the race board is, if there's a race here to join. */
export const raceBoard = (): { x: number; z: number } | null => { const r = !R && AREA.doc ? raceIn(AREA.doc.name) : undefined; return r ? r.board : null; };

/* ---------- the cards ---------- */
function card(html: string): HTMLElement {
  let e = document.getElementById('mRace'); if (!e) { e = document.createElement('div'); e.id = 'mRace'; e.className = 'modal keep hide'; $('#app').append(e); }
  e.innerHTML = '<div class="card">' + html + '</div>'; openModal('mRace'); return e;
}
const lookOf = (q: Rival) => npcs.find(n => n.d.name === q.who), face = (app: any, mood = 'n') => { try { return headPic(app, mood); } catch { return ''; } };
export function askRace(): void {
  const r = AREA.doc && raceIn(AREA.doc.name); if (!r || R) return; const late = prize(r) === 'given', b = best()[r.id]; if (late) toast('Your prize was waiting here: a ' + rarityOf(PRIZE_LV).n + ' ' + INAME[r.prize.k].toLowerCase() + '!');
  const e = card(`<button class="x" data-close aria-label="Close">×</button><h2>${esc(r.name)}</h2><p class="rcSub">${r.kind === 'boat' ? 'Boat race' : 'Foot race'}, ${r.laps > 1 ? r.laps + ' laps' : 'once round the village'}. ${r.kind === 'boat' ? 'Steer round the barrels.' : 'Jump the fences.'} Pink arrows make you faster.${b ? ' <b>Your best: ' + clockOf(b.t) + '</b>' : ''}</p>${b?.wins ? '' : `<p class="rcSub rcWin">Your first win gives you a ${rare(r.prize.k)}, a ${esc(small(wareOf(r.prize.ware)!.n))} for your house and ${r.coins[0] * 2} coins.</p>`}
<div class="rcWho">${r.rivals.map(q => { const n = lookOf(q); return `<div style="--c:${q.c}"><img src="${n ? face(npcApp(n.d)) : ''}" alt=""><b>${esc(q.who)}</b><small>${esc(q.brag)}</small></div>`; }).join('')}</div><div class="row2"><button class="btn leaf" id="rcGo">Race!</button></div>`);
  e.querySelector<HTMLElement>('#rcGo')!.onclick = () => startRace(r);
}
function results(): void {
  const r = R!, order = standings(all), place = order.indexOf(me) + 1, old = best(), was = old[r.id], record = !was || me.done < was.t, first = place === 1 && !was?.wins;
  const won = place < 4 ? r.coins[place - 1] * (first ? 2 : 1) : 0; old[r.id] = { ...was, t: record ? me.done : was!.t, wins: (was?.wins || 0) + (place === 1 ? 1 : 0) }; if (place === 1) tally(r.kind === 'boat' ? 'boatwins' : 'footwins'); if (won) gainCoins(won);
  const p = prize(r), luck = place === 1 && !first && Math.random() < LUCK && (AREA.test || addFind(r.luck)); store.set('th_player', game.P); if (place === 1) save('race');
  const got = [first ? `a ${esc(small(wareOf(r.prize.ware)!.n))} for your house` : '', p === 'given' ? 'a ' + rare(r.prize.k) : '', luck ? `a ${esc(findName(r.luck).toLowerCase())}` : ''].filter(Boolean).join(' and ');
  const e = card(`<h2>${place === 1 ? 'You won!' : 'You came ' + nth(place)}</h2><div class="rcList">${order.map((q, i) => `<div class="${q === me ? 'me' : ''}" style="--c:${q.c}"><u>${i + 1}</u><img src="${face(q.app, i ? 'n' : 'happy')}" alt=""><b>${esc(q.name)}</b><span>${clockOf(q.done)}</span></div>`).join('')}</div>
<p class="rcSub">${won ? `<b>+${won} coins</b>${first ? ' (double for your first win here)' : ''}. ` : ''}${got ? 'You also got ' + got + '! ' : ''}${p === 'waiting' ? `Your bag is full, so your ${rare(r.prize.k)} is waiting at the race board. ` : ''}${record ? (was ? 'A new best time!' : 'That\'s your time to beat.') : 'Your best is ' + clockOf(was!.t) + '.'}</p><div class="row2"><button class="btn sun" id="rcAgain">Race again</button><button class="btn leaf" id="rcEnd">Done</button></div>`);
  e.querySelector<HTMLElement>('#rcAgain')!.onclick = () => startRace(r); e.querySelector<HTMLElement>('#rcEnd')!.onclick = () => endRace();
}
let hud: HTMLElement | null = null;
function drawHud(): void {
  if (!hud) { hud = document.createElement('div'); hud.id = 'raceHud'; hud.innerHTML = '<div class="rhTop"><b id="rhPlace"></b><span id="rhLap"></span><span id="rhTime"></span></div><div class="rhBar"></div><button class="btn ghost" id="rhQuit">Leave race</button><div id="rhBig"></div>'; $('#app').append(hud); hud.querySelector<HTMLElement>('#rhQuit')!.onclick = () => { if (!me.done && count <= 0) endRace(); }; }
  hud.querySelector('.rhBar')!.innerHTML = all.map(q => `<i class="${q === me ? 'me' : ''}" style="--c:${q.c}"><img src="${face(q.app)}" alt=""></i>`).join('');
}
function big(text: string, cls = ''): void { const e = $('#rhBig'); if (shown === text) return; shown = text; e.className = ''; e.textContent = text; void e.offsetWidth; if (text) e.className = 'on ' + cls; }

/* ---------- starting and stopping ---------- */
export function startRace(r: Race): void {
  if (covered() || !game.me) return; closeModals();
  fadeSwap(() => { if (game.mode !== 'play' || !AREA.on || !game.me) return; clear(); lineUp(r); }, r.name + '…');
}
function lineUp(r: Race): void {
  const m = game.me!; R = r; startedIn = AREA.id + AREA.test; T = new Track(r.pts, r.loop); from = r.loop ? 0 : 7; total = r.loop ? T.len * r.laps : T.len - 1.5; clock = 0; count = 3.6; aground = lost = wait = 0; shown = '';
  Object.assign(RACING, { on: true, hold: true, k: 1 }); if (game.P.eq) equip(null); closeMap(); if (bagOpen) toggleBag(false); document.documentElement.classList.add('racing'); document.documentElement.classList.toggle('sailing', r.kind === 'boat');
  stage = new THREE.Group(); islandG.add(stage); fast = []; block = []; arrows = [];
  const lay = (s: number, off: number, g: THREE.Object3D, up = 0): Thing => { const p = T.at(s, off); g.position.set(p.x, surface(p.x, p.z) + up, p.z); g.rotation.y = p.yaw; stage!.add(g); return { s, off, x: p.x, z: p.z, yaw: p.yaw, g, hit: 0 }; };
  arches = [lay(from, 0, arch(wet() ? 11 : 6.4, wet() ? 5.4 : 3.6))]; if (!r.loop && Math.hypot(T.at(total).x - T.at(from).x, T.at(total).z - T.at(from).z) > 6) arches.push(lay(total, 0, arch(6.4, 3.6)));
  fast = r.fast.map(([u, o]) => lay(u * T.len, o, pad(), wet() ? .1 : .08)); block = r.block.map(([u, o]) => lay(u * T.len, o, wet() ? propMesh({ i: 'rb', k: 'barrel', x: 0, z: 0 } as any) || post(1) : fence(), wet() ? -.25 : 0));
  for (let s = 9; s < T.len - 4; s += wet() ? 13 : 12) for (const e of [-1, 1]) { // the sides of the course
    const o = e * (wet() ? 5 : 2.7), p = T.at(s, o); if (wet() ? waterAt(p.x, p.z) - landY(p.x, p.z) < .25 : solidsNear(p.x, p.z).some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.r + .5) || T.near(p.x, p.z, T.len / 2, T.len, T.len).off < 2.2) continue;
    if (wet()) { const b = propMesh({ i: 'by', k: 'buoy', x: 0, z: 0, c: e < 0 ? '#e8505b' : '#ffc93c' } as any); if (b) { b.scale.setScalar(.8); lay(s, o, b); } }
    else { const g = new THREE.Group(), k = post(1.3, '#fffaf0'), f = mesh(new THREE.PlaneGeometry(.55, .34), tm(e < 0 ? '#e8505b' : '#ffc93c', true)); k.scale.set(.4, 1, .4); f.position.set(.27, 1.1, 0); g.add(k, f); lay(s, o, g); }
  }
  for (let i = 0; i < 3; i++) { const a = chevron('#fff36b', .8); a.scale.setScalar(.8); stage.add(a); arrows.push(a); }
  // everyone to the line: you in the middle on foot, on the second row in a boat
  const grid = wet() ? [[-4, 2], [-4, -2], [-9.5, 2], [-9.5, -2]] : [[-1, -.7], [-1, -2], [-1, 2], [-1, .7]];
  const racer = (i: number, o: Partial<Racer>): Racer => {
    const [ds, off] = grid[i], p = T.at(from + ds, off), q: Racer = { name: '', c: '#fff', app: null, s: from + ds, off: 0, done: 0, zip: 0, trip: 0, x: p.x, z: p.z, yaw: p.yaw, v: 0, size: 1, pace: 1, lane: off, run: RUN.start, jy: 0, vy: 0, drift: Math.random() * 9, ...o };
    if (wet()) q.boat = raceBoat(r.boat!, q.c, p.x, p.z, p.yaw); return q;
  };
  all = r.rivals.map((q, i) => { const n = lookOf(q), app = n ? npcApp(n.d) : {}, ch = slimChar(buildChar(app, q.who)), size = n ? n.d.size : 1; ch.g.scale.setScalar(size); islandG.add(ch.g); return racer(i, { name: q.who, c: q.c, app, ch, size, pace: q.pace }); });
  me = racer(3, { name: 'You', c: '#4ab8ff', app: game.P.app }); all.push(me);
  m.sit = null; m.wx = m.wz = 0; m.jy = 0; m.vy = 0; m.up = false; m.by = undefined; m.c.act = null; m.c.emote = null; m.pos.set(me.x, groundY(me.x, me.z), me.z); m.yaw = me.yaw; if (me.boat) takeHelm(me.boat);
  view.yaw = view.inYaw = Math.PI - me.yaw; view.inS = null; view.camSnap = true; for (const q of all) if (q.ch) place(q, 0); drawHud();
}
function clear(): void {
  for (const q of all) { if (q.boat) sinkBoat(q.boat); if (q.ch) dropChar(q.ch); } all = []; if (stage) islandG.remove(stage); stage = null; arrows = []; hud?.remove(); hud = null; R = null;
  Object.assign(RACING, { on: false, hold: false, k: 1 }); document.documentElement.classList.remove('racing', 'sailing');
}
/** Back to the board. */
export function endRace(): void {
  const r = R; if (!r || covered()) return; closeModals(); fadeSwap(() => { clear(); const m = game.me; if (!m || !AREA.on) return; const B = r.board; m.pos.set(B.x + Math.sin(B.r) * 2, 0, B.z + Math.cos(B.r) * 2); m.pos.y = groundY(m.pos.x, m.pos.z); m.wx = m.wz = 0; m.jy = 0; m.vy = 0; m.by = undefined; m.yaw = B.r + Math.PI; view.camSnap = true; }, 'Back to shore…');
}

/* ---------- racing ---------- */
const small = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
const turnTo = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** The next thing in someone's way, or worth heading for. */
const ahead = (q: Racer, list: Thing[], reach: number): Thing | undefined => { const s = R!.loop ? q.s % T.len : q.s; return list.find(t => { const d = R!.loop ? ((t.s - s) % T.len + T.len) % T.len : t.s - s; return d > 0 && d < reach && t.hit < .5; }); };
function rival(q: Racer, dt: number): void {
  const w = wet(), b = q.boat, k = (q.zip > 0 ? 1.4 : 1) * (q.trip > 0 ? .4 : 1), ease = q.done ? .5 : 1;
  const wall = ahead(q, block, w ? 13 : 0), good = ahead(q, fast, 14); let lane = q.lane + Math.sin(clock * .5 + q.drift) * (w ? .9 : .4);
  if (wall && Math.abs(wall.off - lane) < 2) lane = wall.off + (lane >= wall.off ? 2.4 : -2.4); else if (good && q.pace > .92) lane = lerp(lane, good.off, .7);
  if (w) { const u = T.at(q.s + 5, lane); if (waterAt(u.x, u.z) - landY(u.x, u.z) < .9) lane *= .4; } // keep off the banks
  const top = (w ? BOATS[R!.boat!].speed : RUN.top) * q.pace * chase(q.s - me.s) * k * ease, p = T.at(q.s + (w ? 5 : 2.2), lane), want = Math.atan2(p.x - q.x, p.z - q.z), off = turnTo(q.yaw, want);
  if (w) { q.yaw += clamp(off, -1, 1) * BOATS[R!.boat!].turn * 1.35 * dt; q.v += (top * Math.max(.4, Math.cos(off)) - q.v) * (1 - Math.exp(-dt * 1.2)); }
  else { q.yaw += off * Math.min(1, dt * 9); q.run = pace(q.run, 1, 1, dt); q.v += (top * Math.min(1, q.run) - q.v) * Math.min(1, dt * 6); }
  q.x += Math.sin(q.yaw) * q.v * dt; q.z += Math.cos(q.yaw) * q.v * dt; if (!w) [q.x, q.z] = resolve(q.x, q.z, .3);
  if (!w) { const f = ahead(q, block, 1.5); if (f && q.jy <= 0 && q.vy <= 0 && q.drift > 0) { q.drift = Math.random() < .14 ? -1 : q.drift; if (q.drift > 0) { q.vy = 7.2; q.jy = .001; q.ch.air = 0; q.ch.jst = 'kick'; } } else if (!f && q.drift <= 0) q.drift = Math.random() * 9 + .1; }
  if (b) { b.x = q.x; b.z = q.z; b.r = q.yaw; b.v = q.v; b.lean += (-clamp(off, -1, 1) - b.lean) * Math.min(1, dt * 4); }
}
function place(q: Racer, dt: number): void {
  if (q.boat) { crewIn(q.boat, q.ch, dt); return; }
  if (q.jy > 0 || q.vy > 0) { q.vy -= 26 * dt; q.jy = Math.max(0, q.jy + q.vy * dt); if (!q.jy) { q.vy = 0; q.ch.air = -1; } }
  q.ch.g.position.set(q.x, groundY(q.x, q.z) + q.jy, q.z); q.ch.g.rotation.y = q.yaw; q.ch.runner = true; animChar(q.ch, dt, q.v > .4 && !q.jy, Math.min(1, q.v / RUN.top));
}
/** Nobody sails or runs through anybody: they're eased apart. */
function apart(): void {
  const gap = wet() ? 2.2 : .75;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d >= gap) continue; const push = (gap - d) / d, mine = a === me || b === me ? .25 : .5;
    const shift = (q: Racer, k: number) => { if (q === me) return; q.x += dx * push * k; q.z += dz * push * k; if (q.boat) { q.boat.x = q.x; q.boat.z = q.z; } }; shift(a, a === me ? 0 : -(b === me ? 1 - mine : .5)); shift(b, b === me ? 0 : a === me ? 1 - mine : .5);
  }
}
/** Arrows, barrels and fences, for one racer. */
function touch(q: Racer, x0: number, z0: number): void {
  const mine = q === me, w = wet(), y = mine ? game.me!.jy : q.jy;
  for (const t of fast) if (q.zip < .9 && Math.hypot(q.x - t.x, q.z - t.z) < (w ? 2.3 : 1.7) && y < .4) { q.zip = 1.5; if (mine) { sfx('fwup', 1.4, 1.6); sfx('swish', .8); } puff(q.x, q.z, '#ff8fd0', mine ? 14 : 5); }
  for (const t of block) {
    if (q.trip > 0) break; const f = (x: number, z: number) => (x - t.x) * Math.sin(t.yaw) + (z - t.z) * Math.cos(t.yaw), side = Math.abs((q.x - t.x) * Math.cos(t.yaw) - (q.z - t.z) * Math.sin(t.yaw));
    const hit = w ? t.hit <= 0 && Math.hypot(q.x - t.x, q.z - t.z) < 1.75 : t.hit < .5 && f(x0, z0) < 0 && f(q.x, q.z) >= 0 && f(x0, z0) > -2 && side < 1.75 && y < .38;
    if (!hit) continue; t.hit = 1; q.trip = w ? .7 : .75; q.v *= .45; if (w) { if (q.boat) q.boat.v *= .35; splash(t.x, t.z, 14); } else puff(t.x, t.z, '#fffaf0', 8); if (mine) { sfx('whack', .8); view.camShake = .18; } else sfx('step_wood', .5);
  }
}
export function raceTick(dt: number): void {
  boardTick(); const r = R, m = game.me; if (board) board.visible = !r; if (!r) return;
  if (game.mode !== 'play' || !AREA.on || !m || startedIn !== AREA.id + AREA.test) { clear(); return; }
  for (const q of r.rivals) { const n = lookOf(q); if (n) n.c.g.visible = false; } // they can't be in two places
  if (covered()) { for (const q of all) if (q.ch) place(q, dt); return; }
  if (count > 0) {
    const was = Math.ceil(count); count -= dt; const now = Math.ceil(count); if (now !== was && now > 0 || shown === '' && count < 3) { big(String(now)); sfx('blip1', 2.5, .8); }
    if (count <= 0) { RACING.hold = false; big('Go!', 'go'); sfx('blip5', 3, 1.2); sfx('fwup', 1.2); }
  } else if (!me.done || all.some(q => !q.done)) clock += dt;
  const going = count <= 0; if (going && clock > 1 && shown === 'Go!') big('');
  for (const q of all) {
    q.zip = Math.max(0, q.zip - dt); q.trip = Math.max(0, q.trip - dt); const x0 = q.x, z0 = q.z;
    if (q === me) { if (q.boat) { q.x = q.boat.x; q.z = q.boat.z; } else { q.x = m.pos.x; q.z = m.pos.z; } } else if (going) rival(q, dt);
    if (going) { if (!q.done) { const n = T.near(q.x, q.z, q.s); q.off = n.off; if (q !== me || n.off < r.wide) q.s = n.s; } else q.s += q.v * dt; if (!q.done) touch(q, x0, z0); }
    if (going && !q.done && q.s >= total - .01) finish(q);
  }
  RACING.k = me.done ? .5 : (me.zip > 0 ? 1.4 : 1) * (me.trip > 0 ? .4 : 1); if (me.trip > .6 && !wet()) m.runK = Math.min(m.runK || 1, .5);
  if (going) apart(); for (const q of all) if (q.ch) place(q, dt);
  if (me.zip > 0 && Math.random() < dt * 22) (wet() ? splash(me.x, me.z, 2) : puff(me.x, me.z, '#ffc2e4', 1));
  if (me.boat && going && !me.done) { // run aground: after a moment you're set afloat again, back on the course
    const b = me.boat; aground = Math.abs(b.v) < .7 && me.trip <= 0 && clock > 3 ? aground + dt : 0; if (aground > 2.2) { aground = 0; const p = T.at(me.s); Object.assign(b, { x: p.x, z: p.z, r: p.yaw, v: 2 }); splash(p.x, p.z, 16); sfx('step_water', 1); }
  }
  scenery(dt); hudTick(dt);
  if (me.done && (wait += dt) > 2.4 && wait - dt <= 2.4) { for (const q of all) if (!q.done) q.done = clock + (total - q.s) / Math.max(2, (q.s - from) / clock); RACING.hold = true; results(); }
}
function finish(q: Racer): void {
  q.done = clock; if (q !== me) return; const place = standings(all).indexOf(me) + 1; big(place === 1 ? 'You won!' : nth(place) + ' place', 'go'); sfx(place === 1 ? 'yaybig' : 'yay', 1.6);
  if (place === 1) for (let i = 0; i < 3; i++) setTimeout(() => { if (R && game.me) launch(me.x + (i - 1) * 2, surface(me.x, me.z) + 2, me.z); }, i * 350);
}
function scenery(dt: number): void {
  for (const t of block) {
    if (t.hit > 0) t.hit = Math.max(0, t.hit - dt / 5); const k = Math.min(1, (1 - Math.abs(t.hit * 2 - 1)) * 5 + (t.hit > .5 ? .2 : 0));
    if (wet()) { t.g.position.y = waterAt(t.x, t.z) - .25 + Math.sin(game.T * 2 + t.s) * .07 + (t.hit > .9 ? Math.sin((1 - t.hit) * 31) * .8 : 0); t.g.rotation.set(Math.sin(game.T * 1.5 + t.s) * .15, t.yaw, t.hit > .8 ? (1 - t.hit) * 31 : Math.cos(game.T * 1.2 + t.s) * .15); }
    else t.g.rotation.set(t.hit > 0 ? k * 1.45 : 0, t.yaw, 0, 'YXZ');
  }
  const c = cam.position, mine = Math.hypot(me.x - c.x, me.z - c.z); for (const t of arches) t.g.visible = Math.hypot(t.x - c.x, t.z - c.z) > mine - .5; // never between you and the camera
  for (const t of fast) t.g.children.forEach((m, i) => { ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = .45 + .5 * Math.max(0, Math.sin(game.T * 7 - i * 1.1)); });
  arrows.forEach((a, i) => { const s = me.s + (wet() ? 8 : 5) + i * 1.6, p = T.at(s); a.visible = !me.done && s < total; a.position.set(p.x, surface(p.x, p.z) + .2, p.z); a.rotation.y = p.yaw; (a.material as THREE.MeshBasicMaterial).opacity = .3 + .45 * Math.max(0, Math.sin(game.T * 5 - i * .9)); });
}
let ticked = 0;
function hudTick(dt: number): void {
  if (!hud) return; hud.classList.toggle('hide', game.paused); if ((ticked -= dt) > 0) return; ticked = .1; const place = standings(all).indexOf(me) + 1;
  $('#rhPlace').textContent = nth(place); $('#rhPlace').dataset.p = String(place); $('#rhTime').textContent = clockOf(me.done || clock); $('#rhLap').textContent = R!.laps > 1 ? 'Lap ' + clamp(Math.floor(me.s / T.len) + 1, 1, R!.laps) + ' of ' + R!.laps : '';
  hud.querySelectorAll<HTMLElement>('.rhBar i').forEach((e, i) => { e.style.left = clamp((all[i].s - from) / (total - from), 0, 1) * 100 + '%'; });
  if (count <= 0 && !me.done) { lost = me.off > R!.wide ? lost + .1 : 0; if (lost > .5) big('Back to the arrows!', 'warn'); else if (shown.startsWith('Back')) big(''); }
}
if (location.search.includes('debug')) (window as any).thRace = { get me() { return me; }, get all() { return all; }, get T() { return T; }, get R() { return R; }, get clock() { return clock; }, get total() { return total; }, get block() { return block; }, get count() { return count; }, set count(v: number) { count = v; }, startRace, askRace };
if (location.search.includes('debug')) (window as any).thRaceBoard = () => AREA.doc && raceIn(AREA.doc.name)?.board;
