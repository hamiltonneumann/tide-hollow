// Fishing (hamilton 2026-12-21): hold a pole by any water that's deep enough and press action to cast. Wait for the float
// to dip and the "!", press at once to hook it, then keep pressing to reel it in before it pulls free. What bites depends
// on the water, the hour and the pole (core/fish.ts). Your catch goes in a basket of its own, opened from the inventory:
// eat from it, or cook what's in it at a campfire (entities/campfire.ts).
import { earnXP } from './combat';
import { XP_FISH } from '../core/xp';
import { tally } from '../save/life';
import * as THREE from 'three';
import { game } from '../core/state';
import { $, clamp } from '../core/util';
import { gW, gH } from '../core/screen';
import { mesh, tm, SPH, addOutline } from '../render/materials';
import { scene, cam } from '../render/scene';
import { view } from '../camera/view';
import { isSwim, isPond, offshore, onPier } from '../world/terrain';
import { TOD } from '../world/sky';
import { AREA, SEA_Y, waterAt } from '../area/state';
import { store } from '../save/store';
import { NET } from '../net/room';
import { sfx, rr } from '../audio/sound';
import { floatAt, toast, splash } from './critters';
import { LEAP, catchTick, gotIt, holdUp, showing, startCatch, tapCatch } from './catch';
import type { Ask, Prize } from './catch';
import { feast, healMe, hpFull } from './combat';
import { stopEmote } from './emotes';
import { renderBag } from '../ui/inventory';
import { cardMenu, hue, openCards, says } from '../ui/cards';
import { RODS } from '../core/bankrewards';
import { BASKET, CATCHES, FISH, FISH_BY, RARE, countOf, fishFood, fishIcon, fishName, fishOf, pickFish, poleOf, deepness, LINE, waterName, type Fish } from '../core/fish';
import { CROPS } from '../core/farm';
import { MEALS } from '../core/meals';
import type { Char } from '../core/types';
import { boatLuck } from '../core/boatshop';
import { boatKind } from '../area/boats';
import { oddMesh } from './oddfish';
import { contestAsk, contestKeep, contestPal } from '../world/visits';

const V = new THREE.Vector3(), W = new THREE.Vector3();
const basket = (): Record<string, number> => (game.P.fish ||= {});
export const fishCount = (): number => countOf(game.P.fish);
const save = () => { store.set('th_player', game.P); renderBag(); };
/** Puts a fish in the basket. False if there's no room. */
export function addFish(ware: string): boolean { if (!fishOf(ware) || fishCount() >= BASKET) return false; const b = basket(); b[ware] = (b[ware] || 0) + 1; save(); return true; }
export function takeFish(ware: string): boolean { const b = basket(); if (!(b[ware] > 0)) return false; if (!--b[ware]) delete b[ware]; save(); return true; }

/* ---------- shapes ---------- */
/** The fish itself, about half a metre long, nose towards +z. */
export function fishMesh(f: Fish, cooked = false): THREE.Group {
  if (f.odd) return oddMesh(f.odd, cooked ? ['#c98a4a', '#eec07e', '#9a5f2e'] : f.c);
  const g = new THREE.Group(), [b, u, fin] = cooked ? ['#c98a4a', '#eec07e', '#9a5f2e'] : f.c, L = .24 * f.len, H = .1 * f.fat, add = (geo: THREE.BufferGeometry, c: string, x: number, y: number, z: number, s?: [number, number, number]) => { const m = mesh(geo, tm(c)); m.position.set(x, y, z); if (s) m.scale.set(...s); g.add(m); return m; };
  add(SPH, b, 0, 0, 0, [H * .6, H, L]); add(SPH, u, 0, -H * .22, .01, [H * .56, H * .8, L * .93]);
  for (const e of [-1, 1]) { add(new THREE.ConeGeometry(.07, .16, 8), fin, 0, e * .045, -L - .03, [.35, 1, 1]).rotation.x = Math.PI / 2 - e * .55; add(SPH, '#2a1d22', e * H * .46, H * .25, L * .62, [.016, .02, .02]); add(SPH, fin, e * H * .6, -H * .15, L * .2, [.012, .03, .06]).rotation.y = e * .6; }
  add(new THREE.ConeGeometry(.06, .11, 8), fin, 0, H * .95, -.01, [.25, 1, 1]);
  if (f.k === 'swordfish') add(new THREE.ConeGeometry(.016, .3, 8), fin, 0, .01, L + .12).rotation.x = Math.PI / 2;
  if (f.k === 'puffer') for (let i = 0; i < 12; i++) { const a = i * 2.4, y = Math.sin(i * 1.7) * .8, r = Math.sqrt(1 - y * y), m = add(new THREE.ConeGeometry(.012, .05, 5), fin, Math.cos(a) * r * H * .62, y * H, Math.sin(a) * r * L * .8); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.set(Math.cos(a) * r, y, Math.sin(a) * r).normalize()); }
  if (f.k === 'angler' && !cooked) { add(new THREE.CylinderGeometry(.007, .007, .16, 6), fin, 0, H + .05, L * .55).rotation.x = .6; const m = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: '#fff3a0' })); m.scale.setScalar(.026); m.position.set(0, H + .12, L * .75); g.add(m); }
  if (f.k === 'shark') { add(new THREE.ConeGeometry(.075, .17, 10), fin, 0, H * 1.35, .02, [.3, 1, 1]).rotation.x = -.45; for (const e of [-1, 1]) add(new THREE.ConeGeometry(.05, .16, 8), fin, e * H * .75, -H * .5, L * .25, [1, 1, .3]).rotation.z = e * 2.1; }
  if (f.k === 'sunfish') for (const e of [-1, 1]) add(new THREE.ConeGeometry(.06, .2, 8), fin, 0, e * H * 1.3, -L * .5, [.3, 1, 1]).rotation.x = e > 0 ? -.3 : Math.PI + .3;
  if (f.k === 'piranha' && !cooked) for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(.011, .032, 5), '#ffffff', (i - 2) * H * .16, -H * .12 + (i % 2) * .008, L * .93 - Math.abs(i - 2) * .008).rotation.x = i % 2 ? 0 : Math.PI;
  if (f.k === 'clown' && !cooked) for (const [z, r] of [[.45, .95], [-.1, 1.04], [-.65, .8]]) add(SPH, '#ffffff', 0, 0, L * z, [H * .62 * r, H * 1.02 * r, .022]);
  if (f.k === 'disco' && !cooked) { const C = ['#ff7ac6', '#ffc93c', '#5fd6c4', '#6b8dff', '#7bd389', '#ff8a3c']; for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4; add(SPH, C[i % 6], Math.cos(a) * r * H * .58, y * H * .97, Math.sin(a) * r * L * .92, [.022, .022, .022]); } }
  if (f.k === 'lantern' && !cooked) for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: '#fff3a0' })), z = .65 - i * .32; m.scale.setScalar(.013); m.position.set(e * H * .5 * Math.sqrt(1 - z * z), -H * .5 * Math.sqrt(1 - z * z), L * z); g.add(m); }
  if (f.k === 'ghost' && !cooked) g.traverse((q: any) => { if (q.isMesh && q.material.color) { q.material = q.material.clone(); q.material.transparent = true; q.material.opacity = .72; } });
  if (f.k === 'koi' && !cooked) for (const [y, z] of [[.6, .06], [.7, -.1]]) add(SPH, '#fffaf0', 0, H * y, z, [H * .5, H * .4, .04]);
  return g;
}
/** A fishing pole held by its grip, pointing along +z. */
export function poleMesh(k: string, skin = ''): THREE.Group {
  const p = poleOf(k)!, g = new THREE.Group(), rod = (r0: number, r1: number, z0: number, z1: number, c: string) => { const m = mesh(new THREE.CylinderGeometry(r1, r0, z1 - z0, 8), tm(c)); m.rotation.x = Math.PI / 2; m.position.z = (z0 + z1) / 2; g.add(m); };
  const s = RODS[skin]; rod(.028, .026, -.18, .2, s ? s.grip : p.grip);
  if (s) { const N = s.a === s.b ? 1 : 10, r = (i: number) => .018 - .012 * i / N; for (let i = 0; i < N; i++) rod(r(i), r(i + 1), .2 + 1.55 * i / N, .2 + 1.55 * (i + 1) / N, i % 2 ? s.b : s.a); } // stripes, or one colour all along
  else { rod(.018, .013, .2, 1, p.c); rod(.013, .006, 1, 1.75, p.luck ? '#fffaf0' : p.c); }
  if (p.luck) { const r = mesh(new THREE.CylinderGeometry(.055, .055, .05, 14), tm(p.luck > 1 ? '#c8323c' : '#8a94a3')); r.rotation.z = Math.PI / 2; r.position.set(0, -.06, .17); g.add(r); const h = mesh(new THREE.BoxGeometry(.02, .07, .02), tm('#3a2342')); h.position.set(.04, -.09, .17); g.add(h); }
  else for (const z of [.4, .65, .9]) { const r = mesh(new THREE.TorusGeometry(.017, .006, 5, 10), tm('#a87c34'), false); r.position.z = z; g.add(r); }
  for (const z of [.6, 1.1, 1.72]) { const r = mesh(new THREE.TorusGeometry(.018, .005, 5, 10), tm('#c3ccd8'), false); r.position.set(0, -.022, z); g.add(r); }
  const tip = new THREE.Object3D(); tip.position.set(0, -.02, 1.74); g.add(tip); g.userData.poleTip = tip; return g;
}

/* ---------- a line in the water, yours or a friend's ---------- */
interface Line { c: () => Char; x: number; y: number; z: number; t: number; g: THREE.Group; str: THREE.Line; from: THREE.Vector3; dip: number; /** how tight it's pulled, 0 to 1 */ taut: number }
const lines = new Map<string, Line>();
function throwLine(id: string, c: () => Char, x: number, y: number, z: number): void {
  dropLine(id); const g = new THREE.Group();
  for (const [col, s, y0] of [['#ff5d5d', .085, .04], ['#fffaf0', .08, -.01]] as const) { const m = mesh(SPH, tm(col)); m.scale.set(s, s * .8, s); m.position.y = y0; g.add(m); } const st = mesh(new THREE.CylinderGeometry(.01, .01, .1, 6), tm('#3a2342')); st.position.y = .14; g.add(st); addOutline(g); scene.add(g);
  const str = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3)), new THREE.LineBasicMaterial({ color: '#fffaf0', transparent: true, opacity: .85 })); str.frustumCulled = false; scene.add(str);
  lines.set(id, { c, x, y, z, t: 0, g, str, from: tipOf(c(), new THREE.Vector3()), dip: 0, taut: 0 });
}
function dropLine(id: string): void { const l = lines.get(id); if (!l) return; scene.remove(l.g, l.str); l.str.geometry.dispose(); lines.delete(id); }
function tipOf(c: Char, out: THREE.Vector3): THREE.Vector3 { const t = c.held && c.held.userData.poleTip; return t ? t.getWorldPosition(out) : out.copy(c.g.position).setY(c.g.position.y + 1.4); }
const FLY = .75;
function lineTick(l: Line, dt: number): void {
  l.t += dt; const u = Math.min(1, l.t / FLY), a = tipOf(l.c(), V);
  if (u < 1) l.g.position.set(l.from.x + (l.x - l.from.x) * u, l.from.y + (l.y - l.from.y) * u * u + Math.sin(u * Math.PI) * 2.2, l.from.z + (l.z - l.from.z) * u);
  else { if (l.t - dt < FLY) { splash(l.x, l.z, 6); sfx('step_water', .5, 1.3); } l.g.position.set(l.x, l.y + Math.sin(game.T * 2.6 + l.x) * .025 - l.dip * .16, l.z); l.g.rotation.x = Math.sin(game.T * 1.9) * .12; }
  const p = l.str.geometry.attributes.position as THREE.BufferAttribute, b = W.copy(l.g.position); b.y += .18; const sag = (l.dip > .5 ? .04 : .7) * (1 - l.taut);
  for (let i = 0; i < 13; i++) { const k = i / 12; p.setXYZ(i, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * sag, a.z + (b.z - a.z) * k); } p.needsUpdate = true;
}
/** Fish (and keys) on their way into someone's hands. */
interface Leap { g: THREE.Group; c: () => Char; f: Prize; from: THREE.Vector3; t: number; /** on its way back into the water there, instead */ to?: THREE.Vector3 }
const leaps: Leap[] = [];
function leap(f: Fish, c: () => Char, x: number, y: number, z: number): void { const g = fishMesh(f); g.scale.setScalar(1.6); addOutline(g); toss(f, g, c, x, y, z); splash(x, z, 14); }
/** Sends something flying from there into someone's hands. */
export function toss(f: Prize, g: THREE.Group, c: () => Char, x: number, y: number, z: number): void { g.position.set(x, y, z); scene.add(g); leaps.push({ g, c, f, from: new THREE.Vector3(x, y, z), t: 0 }); }

/* ---------- your own cast ---------- */
type Phase = 'wait' | 'bite' | 'reel';
let cast: null | { ph: Phase; t: number; next: number; f: Fish; got: number; deep: number; reach: number; pole: string; nib: number } = null;
export const fishing = (): boolean => !!cast;
/** Where your float is, while your line is out. */
export const myFloat = (): { x: number; z: number } | null => cast && lines.get('me') || null;
/** Is this friend's line in the water? */
export const lineIs = (id: string): boolean => lines.has(id);
export function stopFishing(tell = true): void { if (!cast) return; cast = null; dropLine('me'); show(); if (tell) NET.fx(13, 0); }
/** The water in front of you, if a line would reach any. */
function waterAhead(): { x: number; z: number } | null { const m = game.me!; return farWater(m.pos, m.yaw); }
/** As far out as the line reaches (LINE.reach), in the first water in front of them. */
function farWater(pos: { x: number; y: number; z: number }, yaw: number): { x: number; z: number } | null {
  const wet = (d: number) => { const x = pos.x + Math.sin(yaw) * d, z = pos.z + Math.cos(yaw) * d; return isSwim(x, z) && (!AREA.on || Math.abs(surface(x, z) - pos.y) < 5); }; let a = 2.2; while (a <= 6.5 && !wet(a)) a += .4; if (a > 6.5) return null;
  let b = a; while (b + .4 <= LINE.reach && wet(b + .4)) b += .4; if (b + .4 <= LINE.reach) b = Math.max(a, b - .6); /* not right against the far bank */ return { x: pos.x + Math.sin(yaw) * b, z: pos.z + Math.cos(yaw) * b };
}
/** A few steps out: how an area's people fish. */
export function waterFrom(pos: { x: number; y: number; z: number }, yaw: number): { x: number; z: number } | null { for (const d of [5, 4, 3, 6.5, 2.2]) { const x = pos.x + Math.sin(yaw) * d, z = pos.z + Math.cos(yaw) * d; if (isSwim(x, z) && (!AREA.on || Math.abs(surface(x, z) - pos.y) < 5)) return { x, z }; } return null; }
const surface = (x: number, z: number): number => AREA.on ? waterAt(x, z) : -.45;
/** One of an area's people casts, or reels in (area/working.ts). */
export const folkLine = (id: string, c: () => Char, w: { x: number; z: number }): void => throwLine(id, c, w.x, surface(w.x, w.z), w.z);
export const lineOut = (id: string): void => dropLine(id);
const isSea = (x: number, z: number): boolean => AREA.on ? !!AREA.doc?.sea && waterAt(x, z) <= SEA_Y + .01 : !isPond(x, z);
/** The action button with a pole in your hands: cast, hook, reel. */
export function fishAct(): void {
  const m = game.me, p = poleOf(game.P.eq); if (!m || !p || m.c.act) return; if (showing()) { tapCatch(); return; }
  if (!cast) {
    if (game.indoor || m.c.swim || m.jy > 0) return; if (fishCount() >= BASKET) { toast('Your food basket is full. Eat, cook or sell some first'); return; }
    const w = waterAhead(); if (!w) { toast('Face some deeper water to fish'); return; }
    stopEmote(); const y = surface(w.x, w.z), sea = isSea(w.x, w.z), deep = deepness(offshore(w.x, w.z), onPier(m.pos.x, m.pos.z)); throwLine('me', () => game.me!.c, w.x, y, w.z); sfx('swish', .7, 1.2); NET.fx(13, 1);
    cast = { ph: 'wait', t: 0, next: FLY + (2.2 + Math.random() * 5.5) * (1 - p.luck * .18), f: pickFish(p.luck + boatLuck(boatKind()), sea, TOD.n > .5, Math.random, deep), got: 0, deep, reach: Math.hypot(w.x - m.pos.x, w.z - m.pos.z), pole: p.k, nib: 1.2 + Math.random() }; return;
  }
  if (cast.ph === 'wait') { if (cast.t > FLY) stopFishing(); return; } // reeled in early: nothing on the hook
  if (cast.ph === 'bite') { cast.ph = 'reel'; cast.t = 0; cast.got = .3; sfx('whack', .5, 1.6); return; }
  cast.got += .13 + p.luck * .025; sfx('tap', .5, 1 + cast.got * .8); const l = lines.get('me'); if (l) splash(l.x, l.z, 2);
}
function snapped(why: string): void { stopFishing(); sfx('whack', .5, 1.9); toast(why); }
function land(f: Fish): void {
  const l = lines.get('me')!; leap(f, () => game.me!.c, l.x, l.y, l.z); addFish('f:' + f.k); if (!f.junk) { tally('fish'); earnXP(XP_FISH[f.rar]); } NET.fx(13, 10 + CATCHES.indexOf(f)); stopFishing(false); sfx('step_water', 1, 1.2); startCatch(f, f.junk ? undefined : ask(f, new THREE.Vector3(l.x, l.y, l.z)));
}
/** In a fishing contest you say which fish count (world/visits.ts). at: the water it came from, and goes back to. */
function ask(f: Fish, at: THREE.Vector3): Ask | undefined {
  const q = contestAsk(f); if (!q) return; const back = (k: string) => { if (!takeFish('f:' + k)) return; const g = fishMesh(FISH_BY[k]), p = game.me!.pos; g.scale.setScalar(1.6); addOutline(g); scene.add(g); leaps.push({ g, c: () => game.me!.c, f: FISH_BY[k], from: new THREE.Vector3(p.x, p.y + 1.1, p.z), t: 0, to: at }); };
  return { ...q, done: (keep, chose) => { if (!keep) { back(f.k); if (!chose) toast(`You let the ${f.n.toLowerCase()} go`); return; } const out = contestKeep(f); NET.fx(13, KEPT + CATCHES.indexOf(f)); if (out) back(out); if (!chose) toast(`You kept the ${f.n.toLowerCase()}`); } };
}
/** What friends are told when a fish is kept for the contest: this much on top of its place in CATCHES. Below KEY_FX (entities/keyget.ts). */
const KEPT = 100;
let ring: HTMLElement | null = null;
/** The "!" over the float when something bites, and how close the fish is to being yours. */
function show(): void {
  if (!cast || cast.ph === 'wait') { if (ring) ring.className = 'hide'; return; }
  if (!ring) { ring = document.createElement('div'); ring.id = 'reel'; ring.setAttribute('aria-hidden', 'true'); $('#says').appendChild(ring); }
  const l = lines.get('me')!, bite = cast.ph === 'bite'; V.set(l.x, l.y + .95, l.z).project(cam); ring.className = bite ? 'bite' : ''; ring.textContent = bite ? '!' : '';
  ring.style.left = (V.x * .5 + .5) * gW() + 'px'; ring.style.top = (-V.y * .5 + .5) * gH() + 'px'; ring.style.setProperty('--k', clamp(cast.got, 0, 1) * 360 + 'deg'); ring.style.setProperty('--c', cast.got < .25 ? '#ff5d5d' : cast.got < .6 ? '#ffc93c' : '#4fd06a');
}
export function fishTick(dt: number): void {
  for (const [id, l] of lines) { if (id !== 'me' && !id.startsWith('npc:') && !game.bots.some(b => b.id === id && poleOf(b.c.heldK))) { dropLine(id); continue; } lineTick(l, dt); }
  for (let i = leaps.length - 1; i >= 0; i--) { const q = leaps[i]; q.t += dt; const u = Math.min(1, q.t / LEAP); if (q.to) { q.g.position.lerpVectors(q.from, q.to, u); q.g.position.y += Math.sin(u * Math.PI) * 1.8; q.g.rotation.set(q.t * 9, q.t * 5, 0); if (u >= 1) { scene.remove(q.g); leaps.splice(i, 1); splash(q.to.x, q.to.z, 12); sfx('step_water', .8, 1.2); } continue; } const h = q.c().g.position; q.g.position.set(q.from.x + (h.x - q.from.x) * u, q.from.y + (h.y + 1.1 - q.from.y) * u + Math.sin(u * Math.PI) * 1.8, q.from.z + (h.z - q.from.z) * u); q.g.rotation.set(q.t * 9, q.t * 5, 0); if (u >= 1) { scene.remove(q.g); leaps.splice(i, 1); const c = q.c(); if (c !== game.me?.c) holdUp(c, q.f, q.g); else if (view.show) { holdUp(c, q.f, q.g); gotIt(q.f); } } }
  catchTick(dt); const m = game.me, l = lines.get('me'); if (!cast) return;
  if (!m || !l || game.mode !== 'play' || game.P.eq !== cast.pole || game.indoor) { stopFishing(); return; }
  if (m.c.swim) { snapped('Getting in the water broke your line'); return; }
  { const most = cast.reach + LINE.slack, d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z); if (d > most) { snapped('Your line broke. That was too far to walk'); return; } l.taut = clamp((d - cast.reach - 1) / (LINE.slack - 2), 0, 1); }
  if (game.paused) return; cast.t += dt; l.dip = 0;
  if (cast.t >= FLY && cast.t - dt < FLY) { const n = waterName(cast.deep); if (n) floatAt(n, l.x, l.y + 1.1, l.z); }
  if (cast.ph === 'wait') {
    // little nibbles that aren't the real thing
    if (cast.t > cast.nib && cast.t < cast.next - .7) { l.dip = .35; if (cast.t > cast.nib + .14) cast.nib += 1 + Math.random() * 1.8; }
    if (cast.t > cast.next) { cast.ph = 'bite'; cast.t = 0; splash(l.x, l.z, 10); sfx('pop', 1, .7); }
  } else if (cast.ph === 'bite') { l.dip = 1; if (cast.t > 1.3) { toast('It got away!'); stopFishing(); return; } } else {
    l.dip = .8 + Math.sin(game.T * 14) * .2; cast.got -= RARE[cast.f.rar].pull * dt; const k = clamp(cast.got, 0, 1), w = Math.sin(cast.t * 3.1) * .7;
    const dx = m.pos.x - l.x, dz = m.pos.z - l.z, d = Math.hypot(dx, dz) || 1; l.g.position.x = l.x + dx / d * k * (d - 1.6) * .7 - dz / d * w; l.g.position.z = l.z + dz / d * k * (d - 1.6) * .7 + dx / d * w;
    if (Math.random() < dt * 6) splash(l.g.position.x, l.g.position.z, 2);
    if (cast.got >= 1) { land(cast.f); return; } if (cast.got <= 0 || cast.t > 25) { toast('It got away!'); stopFishing(); return; }
  }
  show();
}
/** A friend cast (1), stopped (0), caught something (10 and up) or kept it for the contest (KEPT and up). */
export function netFish(b: any, a: number): void {
  if (a >= KEPT) { const f = CATCHES[a - KEPT]; if (f) contestPal(b.id, f); return; }
  if (a === 1) { const w = farWater(b.pos, b.tyaw) || { x: b.pos.x + Math.sin(b.tyaw) * 5, z: b.pos.z + Math.cos(b.tyaw) * 5 }; throwLine(b.id, () => b.c, w.x, surface(w.x, w.z), w.z); return; }
  const l = lines.get(b.id), f = CATCHES[a - 10]; if (l && f) leap(f, () => b.c, l.x, l.y, l.z); dropLine(b.id);
}

/* ---------- the basket (cooking is entities/campfire.ts) ---------- */
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export function openBasket(): void { openCards(draw()); }
/** What eating something from the basket gives back. */
export function foodSays(k: string): string { const f = fishFood(k); return '+' + f.hp + ' health' + (f.en ? ', ' + f.en + ' s without tiring' : ''); }
/** The button that eats one. done: once it's eaten. */
export function eatBtn(k: string, done: () => void): HTMLElement {
  const food = fishFood(k), e = el('button', 'btn leaf', 'Eat'); e.type = 'button'; e.disabled = !food.en && hpFull(); e.setAttribute('aria-label', 'Eat ' + fishName(k).toLowerCase());
  e.onclick = () => { if (!food.en && hpFull()) return; if (!takeFish(k)) return; healMe(food.hp); if (food.en) feast(food.en); sfx('munch', 1, rr(.06)); done(); }; return e;
}
/** The button that gets rid of one piece of junk. */
function backBtn(k: string): HTMLElement { const e = el('button', 'btn', 'Throw it away'); e.type = 'button'; e.setAttribute('aria-label', 'Throw away the ' + fishName(k).toLowerCase()); e.onclick = () => { if (!takeFish(k)) return; sfx('swish', .8, .9); draw(); }; return e; }
function draw(): HTMLElement {
  const b = basket(), order = [...MEALS.map(m => ({ k: 'm:' + m.k, i: 0 })), ...Object.keys(b).filter(k => k.startsWith('b:')).sort().map(k => ({ k, i: 0 })), ...CROPS.map(q => ({ k: 'v:' + q.k, i: 0 })), ...CATCHES.flatMap((f, i) => ['c:' + f.k, 'f:' + f.k].map(k => ({ k, i })))].filter(q => b[q.k] > 0);
  const box = cardMenu('mFish', 'Food basket', fishIcon('f:' + FISH[0].k), order.map(({ k, i }) => ({ k, pic: fishIcon(k), name: fishName(k), n: b[k], c: /^[mb]:/.test(k) ? '#ffd45e' : k.startsWith('v:') ? '#9fe08a' : k.startsWith('c:') ? '#ffad5a' : hue([9, 2, 6, 5, 3, 0][i % 6]) })), k =>
    fishOf(k)!.f.junk ? [says(fishName(k), 'Worth nothing. Nobody wants it.'), backBtn(k)] : [says(fishName(k), foodSays(k) + (fishOf(k)!.cooked ? '' : fishOf(k)!.f.veg ? '. Cook with it at a campfire, or sell it to a merchant.' : '. Cook it at a campfire.')), eatBtn(k, draw)], 'No food yet. Buy some from a cook, or hold a fishing pole by the water and press action to cast.');
  if (order.length) { const n = el('small', '', fishCount() + ' of ' + BASKET); box.querySelector('h2')!.append(n); } return box;
}
export const isFish = (ware: string): boolean => !!fishOf(ware);
/** For the browser tests: pulls one of these out of the water, or opens the basket. */
if (location.search.includes('debug')) (window as any).thCatch = (k: string) => { if (!k) { openBasket(); return; } const f = CATCHES.find(q => q.k === k)!, m = game.me!; leap(f, () => game.me!.c, m.pos.x + Math.sin(m.yaw) * 5, -.4, m.pos.z + Math.cos(m.yaw) * 5); startCatch(f, f.junk ? undefined : ask(f, new THREE.Vector3(m.pos.x + Math.sin(m.yaw) * 5, -.4, m.pos.z + Math.cos(m.yaw) * 5))); };
