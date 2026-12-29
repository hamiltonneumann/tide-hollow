// Decorating your own house (hamilton 2026-12-28): the camera goes up, the room is on the left and everything you can put in it on the
// right, a page for each way of opening things up. Tap a thing to put it in the room, drag it about, turn it, colour it or put it away.
// The list and the rules are core/homewares.ts.
import * as THREE from 'three';
import { game } from '../core/state';
import { $, esc } from '../core/util';
import { asks, clash, DYES, FLOORS, fresh, heightOf, isOpen, MOST, onWall, paperKey, settle, spotFor, tidyHome, turned, WALLS, wareOf, WARES, type By, type Done, type Home, type Need, type Put } from '../core/homewares';
import { gp } from '../core/keys';
import { gH, gW } from '../core/screen';
import { cam, scene } from '../render/scene';
import { view } from '../camera/view';
import { ROOM } from '../world/terrain';
import { myHome, sizeOf, tellHome } from '../world/homelayout';
import { paper } from '../world/papers';
import { decorObjs, roomDecor } from '../world/rooms';
import { myId } from '../town/roles';
import { petsMade } from '../entities/wild';
import { portraitOf } from '../maker/thumbs';
import { toast } from '../entities/critters';
import { placeSound, tapSound } from '../audio/sound';
import { bestLv, save } from '../save/profile';
import { equip, toggleBag } from './inventory';

/* ---------- how far along you are ---------- */
function done(): Done {
  const P = game.P, L = P.life || {}, beat = new Set([...(P.beat || []), ...Object.values(P.kits || {}).flatMap(k => k?.beat || [])]);
  return { lv: bestLv(), boss: [...beat], world: P.worlds || [], friends: L.friends || 0, pets: petsMade(), finds: L.finds || 0, fish: L.fish || 0, chests: L.chests || 0, race: Object.keys(P.races || {}).filter(k => P.races![k].wins), races: (L.boatwins || 0) + (L.footwins || 0), had: P.wares || [] };
}
/** Opened since you last looked at it. */
const unseen = new Set<string>();
const nameOf = (k: string): string => wareOf(k)?.n || [...WALLS.map(p => [paperKey('wall', p.k), p.n + ' wallpaper']), ...FLOORS.map(p => [paperKey('floor', p.k), p.n + ' floor'])].find(([q]) => q === k)?.[1] || k;
/** Writes down what has opened up, so it's yours for good, and says so. */
function lookForNew(): void {
  const k = fresh(done()); if (!k.length) return; game.P.wares = [...(game.P.wares || []), ...k]; save('wares'); for (const q of k) unseen.add(q);
  toast(k.length === 1 ? `New for your house: ${nameOf(k[0])}` : `${k.length} new things for your house!`); badge();
}

/* ---------- the pages ---------- */
type Page = 'lv' | 'boss' | 'world' | 'friends' | 'pets' | 'got' | 'race' | 'room';
const svg = (d: string) => `<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">${d}</svg>`;
const PAGES: { k: Page; n: string; by: By[]; pic: string }[] = [
  { k: 'lv', n: 'Your level', by: ['lv'], pic: svg('<path d="m16 4 3.700 7.600 8.300 1.200-6 5.900 1.400 8.300-7.400-3.900L8.600 27 10 18.700l-6-5.900 8.300-1.200z" fill="#ffc93c"/>') },
  { k: 'boss', n: 'World bosses', by: ['boss'], pic: svg('<path d="m5 11 6 5 5-10 5 10 6-5-2.500 14h-17z" fill="#ff6b5b"/><path d="M8 21h16"/>') },
  { k: 'world', n: 'Worlds visited', by: ['world'], pic: svg('<circle cx="16" cy="16" r="11.500" fill="#6fd0ee"/><path d="M9 8c4 0 6 2 5 5s-5 2-6 5l-3-1M20 27c-2-4 0-7 3-7s4-1 4-3" fill="#7bd389"/>') },
  { k: 'friends', n: 'Villagers brought home', by: ['friends'], pic: svg('<path d="M16 27C8 21 4 17 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 5-4 9-12 15z" fill="#ff8fc7"/>') },
  { k: 'pets', n: 'Animals befriended', by: ['pets'], pic: svg('<path d="M16 15c4 0 8 4 8 8s-4 4-8 3c-4 1-8 1-8-3s4-8 8-8z" fill="#c98d5a"/><circle cx="7" cy="14" r="2.500" fill="#c98d5a"/><circle cx="12.500" cy="8" r="2.700" fill="#c98d5a"/><circle cx="19.500" cy="8" r="2.700" fill="#c98d5a"/><circle cx="25" cy="14" r="2.500" fill="#c98d5a"/>') },
  { k: 'got', n: 'Things collected', by: ['finds', 'fish', 'chests'], pic: svg('<path d="M10 6h12l6 7-12 14L4 13z" fill="#9b8bff"/><path d="M4 13h24M12 13l4 14 4-14"/>') },
  { k: 'race', n: 'Races won', by: ['race', 'races'], pic: svg('<path d="M10 5h12v7a6 6 0 0 1-12 0z" fill="#ffc93c"/><path d="M10 7H5c0 5 2 7 5.500 7M22 7h5c0 5-2 7-5.500 7M16 18v5"/><path d="M10 23h12v4H10z" fill="#ff6b5b"/>') },
  { k: 'room', n: 'Walls and floors', by: [], pic: svg('<path d="M5 6h18v8H5z" fill="#5fcf8f"/><path d="M23 10h4v7H16v3M14 20h4v8h-4z" fill="#ffc93c"/>') },
];
const LOCK = '<svg class="dcl" viewBox="0 0 24 24" stroke="#3a2342" stroke-width="2.400" stroke-linejoin="round" aria-hidden="true"><path d="M7.500 11V8a4.500 4.500 0 0 1 9 0v3" fill="none"/><path d="M5 11h14v10H5z" fill="#ffc93c"/></svg>';
interface Tile { k: string; n: string; need?: Need; thumb?: string; face?: string; on: boolean }
function tiles(p: Page): { h?: string; list: Tile[] }[] {
  const h = home, face = (what: 'wall' | 'floor', k: string) => paper(what, k).url;
  if (p !== 'room') return [{ list: WARES.filter(w => w.need && PAGES.find(q => q.k === p)!.by.includes(w.need.by)).map(w => ({ k: w.k, n: w.n, need: w.need, thumb: w.m.startsWith('p:') ? w.m.slice(2) : 'f_' + w.m, on: h.put.some(q => q.k === w.k) })) }];
  return [{ h: 'Wallpaper', list: WALLS.map(q => ({ k: paperKey('wall', q.k), n: q.n, need: q.need, face: face('wall', q.k), on: (h.wall || 'cottage') === q.k })) }, { h: 'Floor', list: FLOORS.map(q => ({ k: paperKey('floor', q.k), n: q.n, need: q.need, face: face('floor', q.k), on: (h.floor || 'oak') === q.k })) }];
}

/* ---------- the room while you decorate ---------- */
let home: Home = { put: [] }, open = false, page: Page = 'lv', sel = -1, box: HTMLElement | null = null, mark: THREE.Mesh | null = null, drag: { was: Put; dx: number; dz: number; bad: string; moved: boolean } | null = null;
export const decorating = (): boolean => open;
const own = () => { const h = game.indoor?.h; return h && h === game.houses[myId()] ? h : null; };
/** How wide the menu on the right is. */
const side = () => box?.querySelector<HTMLElement>('.dcSide')?.offsetWidth || gW() * .42;
/** From high up at the front, as close as the whole room still fits beside the menu. */
function shoot(c: THREE.PerspectiveCamera): void {
  if (!own()) { shut(); return; } if (game.me) game.me.c.g.visible = false;
  const W = gW(), H = gH(), s = side(), up = 1.02, tv = Math.tan(c.fov * Math.PI / 360), th = tv * c.aspect * (W - s) / W; let d = 0;
  for (const x of [-5.3, 5.3]) for (const [y, z] of [[0, 5.2], [3.2, -5.2], [3.2, 5.2]]) { const a = y - .9, v = a * Math.cos(up) - z * Math.sin(up), n = a * Math.sin(up) + z * Math.cos(up); d = Math.max(d, n + Math.abs(x) / (th * .97), n + Math.abs(v) / (tv * .9)); }
  c.position.set(ROOM.x, ROOM.y + .9 + Math.sin(up) * d, ROOM.z + Math.cos(up) * d); c.lookAt(ROOM.x, ROOM.y + .9, ROOM.z); c.setViewOffset(W, H, s / 2, 0, W, H);
}
const others = (i: number) => home.put.filter((_, j) => j !== i);
function rebuild(): void { game.P.home = home; const h = own(); if (h) roomDecor(h); showMark(); }
/** The light patch under the thing you have hold of: red where it can't go. */
function showMark(bad = false): void {
  if (!mark) { mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false })); mark.renderOrder = 5; scene.add(mark); }
  const p = home.put[sel]; mark.visible = open && !!p; if (!p) return; const on = wareOf(p.k)!.on, [w, d] = turned(sizeOf(p.k), p.r); (mark.material as THREE.MeshBasicMaterial).color.set(bad ? '#ff4d4d' : '#fff27a');
  if (on === 'wall') { mark.rotation.set(0, p.r * Math.PI / 2, 0); mark.scale.set(sizeOf(p.k)[0] * 2 + .3, 2.1, 1); mark.position.set(ROOM.x + p.x * .994, ROOM.y + (wareOf(p.k)!.y || 2), ROOM.z + p.z * .994); }
  else { mark.rotation.set(-Math.PI / 2, 0, 0); mark.scale.set(w * 2 + .3, d * 2 + .3, 1); mark.position.set(ROOM.x + p.x, ROOM.y + .05, ROOM.z + p.z); }
}

/* ---------- your finger on the room ---------- */
const ray = new THREE.Raycaster(), V = new THREE.Vector3(), aim = (e: PointerEvent) => { const p = gp(e); ray.setFromCamera({ x: p.x / gW() * 2 - 1, y: 1 - p.y / gH() * 2 }, cam); return ray.ray; };
/** Where the finger is, in the room: on the floor, or for things on a wall the wall it's over. */
function spot(e: PointerEvent, wall: boolean): { x: number; z: number } | null {
  const r = aim(e), at = (n: THREE.Vector3, c: number) => { const p = r.intersectPlane(new THREE.Plane(n, c), V); return p && { x: p.x - ROOM.x, y: p.y - ROOM.y, z: p.z - ROOM.z }; };
  if (wall) for (const p of [at(new THREE.Vector3(0, 0, 1), 5 - ROOM.z), at(new THREE.Vector3(1, 0, 0), 5 - ROOM.x), at(new THREE.Vector3(-1, 0, 0), 5 + ROOM.x)]) if (p && p.y > .1 && p.y < 3.6 && Math.abs(p.x) < 5.05 && Math.abs(p.z) < 5.05) return p;
  return at(new THREE.Vector3(0, 1, 0), -ROOM.y);
}
function touched(e: PointerEvent): number {
  aim(e); const hit = ray.intersectObjects(decorObjs, true)[0]; if (!hit) return -1; let o: THREE.Object3D | null = hit.object; while (o && !decorObjs.includes(o)) o = o.parent; return o ? decorObjs.indexOf(o) : -1;
}
function down(e: PointerEvent): void {
  e.preventDefault(); const i = touched(e); pick(i); if (i < 0) return; const p = home.put[i], at = spot(e, wareOf(p.k)!.on === 'wall'); if (!at) return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag = { was: p, dx: p.x - at.x, dz: p.z - at.z, bad: '', moved: false };
}
function move(e: PointerEvent): void {
  const p = home.put[sel]; if (!drag || !p) return; const wall = wareOf(p.k)!.on === 'wall', at = spot(e, wall); if (!at) return;
  const q = settle({ ...p, x: at.x + (wall ? 0 : drag.dx), z: at.z + (wall ? 0 : drag.dz) }, sizeOf(p.k)); if (q.x === p.x && q.z === p.z && q.r === p.r) return;
  if (!drag.moved) { drag.moved = true; tools(); } drag.bad = clash(q, others(sel), sizeOf); home.put[sel] = q; const o = decorObjs[sel]; o.position.set(q.x, heightOf(q, others(sel), sizeOf), q.z); o.rotation.y = q.r * Math.PI / 2; showMark(!!drag.bad); say(drag.bad);
}
function lift(): void {
  const d = drag; drag = null; if (!d?.moved) return; if (d.bad) { home.put[sel] = d.was; say(d.bad); } else { placeSound('build'); say(''); } rebuild(); tools();
}

/* ---------- what the buttons do ---------- */
function pick(i: number): void { sel = i; showMark(); tools(); if (i >= 0) say(''); }
/** Turns it, or if it doesn't fit that way there, moves it over a little. */
function turn(): void {
  const p = home.put[sel]; if (!p || wareOf(p.k)!.on === 'wall') return; const q = spotFor({ ...p, r: (p.r + 1) % 4 }, others(sel), sizeOf); if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 2) { say('There\'s no room to turn it here'); return; } home.put[sel] = q; tapSound(); rebuild();
}
function away(): void { const p = home.put[sel]; if (!p || wareOf(p.k)!.one) return; home.put.splice(sel, 1); placeSound('lift'); pick(-1); rebuild(); draw(); }
function nudge(x: number, z: number): void { const p = home.put[sel]; if (!p) return; const q = settle({ ...p, x: p.x + x, z: p.z + z }, sizeOf(p.k)), bad = clash(q, others(sel), sizeOf); if (bad) { say(bad); return; } home.put[sel] = q; say(''); rebuild(); tools(); }
function colour(c: string): void { const p = home.put[sel]; if (!p) return; home.put[sel] = { ...p, c }; tapSound(); rebuild(); tools(); }
function choose(k: string): void {
  const t = tiles(page).flatMap(g => g.list).find(q => q.k === k); if (!t) return; unseen.delete(k); const d = done();
  if (!isOpen(k, t.need, d)) { const a = asks(t.need!, d); say(`${a.t} for the ${t.n}`, a.of > 1 ? a : undefined); draw(); return; }
  const [what, id] = k.split(':'); if (id) { if (what === 'wall') home.wall = id; else home.floor = id; placeSound('build'); say(''); rebuild(); draw(); return; }
  if (home.put.length >= MOST) { say(`Your house is full: ${MOST} things is the most`); return; }
  const w = wareOf(k)!, q = spotFor(w.on === 'wall' ? { k, ...onWall(0, -5) } : { k, x: 0, z: w.on === 'flat' ? .5 : 0, r: 0 }, home.put, sizeOf); if (!q) { say('There\'s no room left for it'); return; }
  // rugs go under what's there already, so they never cover a table's light patch or hide from your finger
  home.put.push(q); placeSound('build'); rebuild(); pick(home.put.length - 1); say(w.on === 'wall' ? 'Drag it along the walls' : 'Drag it where you want it'); draw();
}

/* ---------- the menu ---------- */
function say(t: string, far?: { got: number; of: number }): void { const e = box?.querySelector('.dcSay'); if (e) e.innerHTML = t ? `<span>${esc(t)}</span>${far ? `<i class="dcBar"><u style="width:${far.got / far.of * 100}%"></u><b>${far.got} of ${far.of}</b></i>` : ''}` : `<span>${home.put.length} of ${MOST} things in your house</span>`; }
function tools(): void {
  const e = box?.querySelector<HTMLElement>('.dcTools'), p = home.put[sel]; if (!e) return; e.classList.toggle('hide', !p || !!drag?.moved); if (!p) return; e.classList.toggle('up', wareOf(p.k)!.on !== 'wall' && p.z + turned(sizeOf(p.k), p.r)[1] > 2); /* out of the way of what you have hold of */ const w = wareOf(p.k)!;
  e.innerHTML = `<div><b>${esc(w.n)}</b>${w.on === 'wall' ? '' : '<button type="button" class="btn" data-do="turn">Turn</button>'}${w.one ? '' : '<button type="button" class="btn" data-do="away">Put away</button>'}</div>${w.dye ? `<div class="dcDyes">${DYES.map(c => `<button type="button" data-dye="${c}" style="background:${c}" class="${p.c === c ? 'on' : ''}" aria-label="Colour ${c}"></button>`).join('')}</div>` : ''}`;
}
function draw(): void {
  if (!box) return; const d = done(), P = PAGES.find(p => p.k === page)!, groups = tiles(page), all = groups.flatMap(g => g.list), n = all.filter(t => isOpen(t.k, t.need, d)).length, grid = box.querySelector<HTMLElement>('.dcGrid')!, top = grid.scrollTop;
  box.querySelector('.dcTabs')!.innerHTML = PAGES.map(p => `<button type="button" role="tab" data-page="${p.k}" aria-selected="${p.k === page}" aria-label="${p.n}" title="${p.n}">${p.pic}${tiles(p.k).some(g => g.list.some(t => unseen.has(t.k))) ? '<s></s>' : ''}</button>`).join('');
  box.querySelector('.dcHead')!.innerHTML = `<b>${P.n}</b><small>${n} of ${all.length} open</small>`;
  grid.innerHTML = groups.map(g => (g.h ? `<h4>${g.h}</h4>` : '') + g.list.map(t => {
    const ok = isOpen(t.k, t.need, d), a = t.need && !ok ? asks(t.need, d) : null, many = !t.k.includes(':') ? home.put.filter(q => q.k === t.k).length : 0;
    return `<button type="button" class="dtile${ok ? '' : ' shut'}${t.k.includes(':') && t.on ? ' on' : ''}" data-ware="${t.k}" aria-label="${esc(t.n)}${a ? ', locked: ' + esc(a.t) : ''}">${t.face ? `<i class="dcFace" style="background-image:url(${t.face})"></i>` : `<img alt="" data-thumb="${t.thumb}">`}<b>${esc(t.n)}</b>${a ? `<em>${esc(a.t)}</em>${LOCK}` : many ? `<u>${many}</u>` : unseen.has(t.k) ? '<s>New</s>' : ''}</button>`;
  }).join('')).join(''); grid.scrollTop = top;
  for (const i of grid.querySelectorAll<HTMLImageElement>('[data-thumb]')) portraitOf(i.dataset.thumb!, u => { i.src = u; });
}
function make(): HTMLElement {
  const e = document.createElement('div'); e.id = 'deco'; e.className = 'hide';
  e.innerHTML = '<div class="dcStage"></div><button type="button" class="btn dcDone" data-do="done">Done</button><div class="dcTools hide"></div><section class="dcSide" aria-label="Decorate your house"><div class="dcTabs" role="tablist"></div><div class="dcHead"></div><div class="dcGrid"></div><p class="dcSay" role="status"></p></section>';
  $('#app').append(e); const st = e.querySelector<HTMLElement>('.dcStage')!; st.addEventListener('pointerdown', down); st.addEventListener('pointermove', move); st.addEventListener('pointerup', lift); st.addEventListener('pointercancel', lift);
  e.addEventListener('click', ev => {
    const b = (ev.target as Element).closest<HTMLElement>('button'); if (!b) return; const s = b.dataset;
    if (s.page) { page = s.page as Page; box!.querySelector('.dcGrid')!.scrollTop = 0; say(''); tapSound(); draw(); } else if (s.ware) choose(s.ware); else if (s.dye) colour(s.dye); else if (s.do === 'turn') turn(); else if (s.do === 'away') away(); else if (s.do === 'done') shut();
  }); return e;
}
function keys(e: KeyboardEvent): void {
  if (!open) return; const by: Record<string, () => void> = { KeyR: turn, Delete: away, Backspace: away, Escape: () => (sel >= 0 ? pick(-1) : shut()), ArrowLeft: () => nudge(-.25, 0), ArrowRight: () => nudge(.25, 0), ArrowUp: () => nudge(0, -.25), ArrowDown: () => nudge(0, .25) }, f = by[e.code];
  if (!f || !box?.contains(e.target as Node) && e.target !== document.body) return; e.preventDefault(); e.stopPropagation(); f();
}
export function openDecorate(): void {
  if (open || !own() || !game.me || game.mode !== 'play' || game.paused) return; lookForNew(); toggleBag(false); if (game.P.eq) equip(null); if (!box) { box = make(); addEventListener('keydown', keys, true); }
  const h = myHome(); home = tidyHome({ ...h, put: h.put.map(p => ({ ...p })) }); open = true; sel = -1; game.paused = true; game.me.sit = null; box.classList.remove('hide'); document.documentElement.classList.add('decorating'); view.film = shoot; badge(); tools(); say(''); draw(); tapSound();
}
function shut(): void {
  if (!open) return; open = false; drag = null; sel = -1; if (mark) mark.visible = false; view.film = null; view.camSnap = true; cam.clearViewOffset(); game.paused = false; box!.classList.add('hide'); document.documentElement.classList.remove('decorating'); if (game.me) game.me.c.g.visible = true;
  save('home', true); tellHome(); const me = game.me; if (me && own() && game.colliders.some(c => Math.hypot(c.x - me.pos.x, c.z - me.pos.z) < c.r + .3)) { me.pos.x = ROOM.x; me.pos.z = ROOM.z + 3.4; } // something stands where you were
}

/* ---------- the button in your house ---------- */
let btn: HTMLButtonElement | null = null, next = 0;
const PIC = svg('<path d="M7 15v-4a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v4" fill="#ff9f7a"/><path d="M4 17a3 3 0 0 1 6 0v3h12v-3a3 3 0 0 1 6 0v8H4z" fill="#ff6b5b"/><path d="M8 25v3M24 25v3"/>');
function badge(): void { btn?.classList.toggle('new', unseen.size > 0); }
/** Every frame: the button is there in your own house, and now and then we see if anything new has opened up. */
export function decorTick(): void {
  const on = !!own() && game.mode === 'play';
  if (on && !btn) { btn = document.createElement('button'); btn.id = 'bDeco'; btn.type = 'button'; btn.className = 'round'; btn.title = 'Decorate'; btn.setAttribute('aria-label', 'Decorate your house'); btn.innerHTML = PIC; btn.onclick = openDecorate; $('#side').prepend(btn); badge(); }
  btn?.classList.toggle('hide', !on); if (open || game.T < next || game.mode !== 'play') return; next = game.T + 4; if (game.houses[myId()]) lookForNew();
}
