// What the two bosses bring with them. Queen Silkmaw: webs on the floor that slow you and can be cut, a web she spits, and
// being wrapped up in it. The Hollow: the tide with its planks, and lightning. Every screen draws them, and each player checks
// them against themselves.
import * as THREE from 'three';
import { game } from '../core/state';
import { BEASTS, LAMP, QUEEN, TIDE, stageOf } from '../core/beasts';
import { clamp } from '../core/util';
import { scene } from '../render/scene';
import { addOutline, SPH, tm } from '../render/materials';
import { view } from '../camera/view';
import { groundY, isSwim } from '../world/terrain';
import { walkable } from '../world/grid';
import { AREA, inPeace } from '../area/state';
import { sfx, sfxVol } from '../audio/sound';
import { addPart, puff, spark, splash } from './critters';
import { LAMP_COL } from './beastbody';
import { clearTakes, heldBy, takeTick } from './takeapart';
import { combat, ev, fighting, foes, hurtMe, isHost, myId, mySwinging, popText, send, visible, type Foe } from './combat';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, ang = (a: number) => Math.atan2(sin(a), cos(a)), hear = (x: number, z: number) => Math.max(.3, sfxVol(x, z));
const glow = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
const say = (t: string) => { const m = game.me; if (m) popText(t, m.pos.x, m.pos.y + 2.4, m.pos.z, 'alert'); };
/** Is a swing of yours reaching this spot? */
export const cutting = (x: number, z: number, reach: number): boolean => { const m = game.me!, dx = x - m.pos.x, dz = z - m.pos.z, d = Math.hypot(dx, dz); return mySwinging() && d < reach && (d < 1 || Math.abs(ang(Math.atan2(dx, dz) - m.yaw)) < 1.5); };

/* ---------- webs ---------- */
interface Web { f: Foe; id: number; x: number; z: number; g: THREE.Object3D; t: number; sent: number }
export const webs: Web[] = [];
const SILK = glow('#ffffff', .8);
/** One web, flat, a metre across each way from its middle. Made once and shared. */
let webG: THREE.BufferGeometry | null = null;
function webShape(): THREE.BufferGeometry {
  if (webG) return webG; const pts: number[] = [], line = (ax: number, az: number, bx: number, bz: number, w: number) => { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w; pts.push(ax + nx, 0, az + nz, bx + nx, 0, bz + nz, bx - nx, 0, bz - nz, ax + nx, 0, az + nz, bx - nx, 0, bz - nz, ax - nx, 0, az - nz); };
  const N = 9; for (let i = 0; i < N; i++) { const a = i / N * PI * 2, b = (i + 1) / N * PI * 2; line(0, 0, sin(a), cos(a), .012); for (const r of [.3, .55, .78, .95]) { const m = (a + b) / 2, k = r * .9; line(sin(a) * r, cos(a) * r, sin(m) * k, cos(m) * k, .01); line(sin(m) * k, cos(m) * k, sin(b) * r, cos(b) * r, .01); } }
  webG = new THREE.BufferGeometry(); webG.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return webG;
}
export function addWeb(f: Foe, id: number, x: number, z: number): void {
  if (!walkable(x, z) || isSwim(x, z) || webs.some(w => w.f === f && w.id === id)) return; const g = new THREE.Mesh(webShape(), SILK); g.renderOrder = 2; g.position.set(x, groundY(x, z) + .07, z);
  // lying on the slope
  const e = .6, n = new THREE.Vector3(groundY(x - e, z) - groundY(x + e, z), e * 2, groundY(x, z - e) - groundY(x, z + e)).normalize(); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); scene.add(g); webs.push({ f, id, x, z, g, t: 0, sent: 0 });
}
/** The webs round where she waits: the same ones on every screen. */
export function layWebs(f: Foe): void { for (let i = webs.length - 1; i >= 0; i--) if (webs[i].f === f) { scene.remove(webs[i].g); webs.splice(i, 1); } for (let i = 0; i < QUEEN.webs; i++) { const a = i * 2.4 + f.i, r = 2.6 + i * .85; addWeb(f, i + 1, f.home.x + sin(a) * r, f.home.z + cos(a) * r); } }
export function cutWeb(f: Foe, id: number): void { const i = webs.findIndex(w => w.f === f && w.id === id); if (i < 0) return; const w = webs[i]; scene.remove(w.g); webs.splice(i, 1); puff(w.x, w.z, '#ffffff', 10); sfx('swish', hear(w.x, w.z), 1.6); }
/** Is someone standing on one of hers? She feels every step. */
export const onWeb = (f: Foe, x: number, z: number): boolean => webs.some(w => w.f === f && Math.hypot(w.x - x, w.z - z) < QUEEN.web);
function webTick(dt: number): void {
  const me = game.me, ME = combat.ME; ME.web = Math.max(0, ME.web - dt);
  for (const w of [...webs]) {
    w.t += dt; const k = QUEEN.web * Math.min(1, .2 + w.t * 4); w.g.scale.set(k, 1, k); if (!me || !visible()) continue; const d = Math.hypot(me.pos.x - w.x, me.pos.z - w.z); if (Math.abs(me.pos.y - w.g.position.y) > 1.6) continue;
    if (d < QUEEN.web && !(me.jy > .3)) { if (ME.web <= 0 && ME.wrap <= 0) say('Sticky!'); ME.web = .25; }
    if (w.sent < performance.now() && cutting(w.x, w.z, QUEEN.web + 1.2)) { w.sent = performance.now() + 700; if (isHost()) ev('wc', w.f, [w.id]); else send({ h: [w.f.i, 1, w.id, 0, 0, 0, 'web'] }); }
  }
}

/* ---------- the web she spits, and being wrapped in it ---------- */
interface Shot { f: Foe; id: number; ax: number; ay: number; az: number; x: number; z: number; t: number; g: THREE.Mesh }
const shots: Shot[] = [];
/** On its way to where you stood. */
export function spit(f: Foe, id: number, x: number, z: number): void { const g = new THREE.Mesh(webShape(), SILK); g.renderOrder = 4; scene.add(g); shots.push({ f, id, ax: f.pos.x + sin(f.yaw) * 1.6, ay: f.pos.y + 1.7 * f.o.size, az: f.pos.z + cos(f.yaw) * 1.6, x, z, t: 0, g }); sfx('swish', hear(f.pos.x, f.pos.z), .6); }
function shotTick(dt: number): void {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], u = Math.min(1, (s.t += dt) / QUEEN.fly), me = game.me; s.g.position.set(s.ax + (s.x - s.ax) * u, s.ay + (groundY(s.x, s.z) + .3 - s.ay) * u + sin(u * PI) * 1.2, s.az + (s.z - s.az) * u); s.g.rotation.set(1.3 * (1 - u), s.t * 9, 0); s.g.scale.setScalar(.3 + u * .9); if (u < 1) continue;
    scene.remove(s.g); shots.splice(i, 1); addWeb(s.f, s.id, s.x, s.z); if (me && visible() && Math.hypot(me.pos.x - s.x, me.pos.z - s.z) < 1.05 && !(me.jy > .35) && Math.abs(me.pos.y - groundY(s.x, s.z)) < 1.6) wrapMe(s.f);
  }
}
/** Who's wrapped up, for how much longer, and what it looks like. */
interface Wrap { t: number; g: THREE.Object3D; f: Foe; sent: number }
export const wraps = new Map<string, Wrap>();
function cocoon(): THREE.Object3D {
  const g = new THREE.Group(), b = new THREE.Mesh(SPH, tm('#f1eef8')); b.position.y = .62; b.scale.set(.5, .68, .46); b.castShadow = true; g.add(b); for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 18), tm('#cfc6e2')), y = -.55 + i * .28, k = Math.sqrt(1 - y * y); r.position.y = .62 + y * .68; r.rotation.set(PI / 2 + (i % 2 ? .18 : -.18), 0, 0); r.scale.set(.51 * k, .47 * k, .6); g.add(r); } addOutline(g); return g;
}
/** Seconds since getting out in which you can't be wrapped up again, or one web after another could hold you for good. */
let loose = 0;
export function wrapMe(f: Foe): void { const me = game.me; if (!me || combat.ME.wrap > 0 || loose > 0 || combat.ME.ko > 0 || combat.ME.guard || inPeace(me.pos.x, me.pos.z)) return; combat.ME.wrap = QUEEN.wrap; me.c.act = null; say(f.b?.k === 'dustail' || f.b?.k === 'klonk' ? 'Grabbed! Tap to wriggle free' : f.b?.k === 'duchess' ? 'Sealed in wax! Tap to break out' : f.b?.k === 'clatter' ? 'Can\'t see! Tap to shake it off' : 'Wrapped up! Tap to wriggle free'); if (isHost()) ev('wr', f, [1], myId()); else send({ h: [f.i, 1, 1, 0, 0, 0, 'wrap'] }); }
/** A tap while you're wrapped up loosens it. */
export function wriggle(): void { const ME = combat.ME, me = game.me; if (!(ME.wrap > 0) || !me) return; ME.wrap -= QUEEN.wriggle; me.yaw += (Math.random() - .5) * .5; sfx('swish', .5, 1.8); }
/** Someone was wrapped up (on) or got out of it, on every screen. */
export function wrapped(f: Foe, id: string, on: boolean): void {
  const w = wraps.get(id); if (w) { scene.remove(w.g); wraps.delete(id); } if (on) { const g = heldBy(f) || cocoon(); scene.add(g); wraps.set(id, { t: QUEEN.wrap + .5, g, f, sent: 0 }); return; }
  if (w) puff(w.g.position.x, w.g.position.z, '#ffffff', 12); if (id === myId() && combat.ME.wrap > 0) { combat.ME.wrap = 0; say('Free!'); }
}
function free(f: Foe, id: string): void { if (isHost()) ev('wr', f, [0], id); else send({ h: [f.i, 1, 0, 0, 0, 0, 'free:' + id] }); }
function wrapTick(dt: number): void {
  const ME = combat.ME, me = game.me, mine = myId(); ME.wrap = ME.ko > 0 ? 0 : Math.max(0, ME.wrap - dt); loose = ME.wrap > 0 || wraps.has(mine) ? QUEEN.free : Math.max(0, loose - dt); const own = wraps.get(mine); if (own && ME.wrap <= 0 && own.sent < performance.now()) { own.sent = performance.now() + 700; free(own.f, mine); }
  for (const [id, w] of [...wraps]) {
    const o: any = id === mine ? me : (game.bots as any[]).find(b => b.id === id); w.t -= dt; if (!o || w.t <= 0) { scene.remove(w.g); wraps.delete(id); continue; }
    w.g.position.copy(o.pos); w.g.rotation.set(0, o.yaw || 0, sin(game.T * 13) * .05); if (id !== mine && me && visible() && ME.wrap <= 0 && w.sent < performance.now() && cutting(o.pos.x, o.pos.z, 2.3)) { w.sent = performance.now() + 700; free(w.f, id); }
  }
}

/* ---------- the Hollow's tide ---------- */
interface Tide { f: Foe; g: THREE.Group; sea: THREE.Mesh; rafts: { g: THREE.Object3D; x: number; z: number; down: number }[]; k: number; y: number }
export const tides: Tide[] = [];
function raft(i: number): THREE.Object3D { const g = new THREE.Group(); for (let n = -2; n <= 2; n++) { const L = 2 * Math.sqrt(TIDE.raft ** 2 - (n * .54) ** 2), m = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, L), tm(['#a87f5a', '#c9a37a', '#7d5a40'][Math.abs(n + i) % 3])); m.position.x = n * .54; m.castShadow = m.receiveShadow = true; g.add(m); } const r = new THREE.Mesh(new THREE.BoxGeometry(2.5, .05, .16), tm('#5a3446')); r.position.y = .1; g.add(r); addOutline(g); g.rotation.y = i * 1.1; return g; }
function tideOf(f: Foe): Tide {
  let t = tides.find(q => q.f === f); if (t) return t; const g = new THREE.Group(), sea = new THREE.Mesh(new THREE.CircleGeometry(TIDE.wide, 56).rotateX(-PI / 2), glow('#3fb9dc', .6)), foam = new THREE.Mesh(new THREE.RingGeometry(TIDE.wide - .22, TIDE.wide, 56).rotateX(-PI / 2), glow('#ffffff', .85)); sea.renderOrder = 1; foam.renderOrder = 2; foam.position.y = .01; g.add(sea, foam); const y = groundY(f.home.x, f.home.z); g.position.set(f.home.x, y, f.home.z); scene.add(g);
  t = { f, g, sea, rafts: [], k: 0, y }; for (let i = 0; i < TIDE.rafts; i++) { const a = i / TIDE.rafts * PI * 2, r = i % 2 ? TIDE.wide * .72 : TIDE.wide * .4, x = f.home.x + sin(a) * r, z = f.home.z + cos(a) * r; if (!walkable(x, z)) continue; const q = raft(i); q.position.set(x - f.home.x, 0, z - f.home.z); g.add(q); t.rafts.push({ g: q, x, z, down: 0 }); } tides.push(t); return t;
}
const onRaft = (t: Tide, x: number, z: number) => t.rafts.find(r => r.down <= 0 && Math.hypot(r.x - x, r.z - z) < TIDE.raft + .15);
/** A fist comes down here: a plank under it goes under for a while. */
export function sinkAt(f: Foe, x: number, z: number): void { const t = tides.find(q => q.f === f); if (!t || t.k < .5) return; for (const r of t.rafts) if (Math.hypot(r.x - x, r.z - z) < TIDE.raft + .7) { r.down = TIDE.under; splash(r.x, r.z, 12); } }
function tideTick(dt: number): void {
  const me = game.me, ME = combat.ME; ME.wet = Math.max(0, ME.wet - dt); let storm = false;
  for (const f of foes) if (f.b?.k === 'hollow' && fighting(f)) { const s = stageOf(f.hp, f.o.hp); if (s >= 2) tideOf(f); if (s >= 3) storm = true; }
  if (AREA.storm !== storm) { AREA.storm = storm; if (storm) say('A storm is rolling in!'); }
  for (let i = tides.length - 1; i >= 0; i--) {
    const t = tides[i], up = fighting(t.f) && foes.includes(t.f), was = t.k; t.k = clamp(t.k + (up ? dt / 4 : -dt / 2.5), 0, 1); if (!up && t.k <= 0) { scene.remove(t.g); tides.splice(i, 1); continue; } if (was === 0) say('The tide is coming in!');
    t.g.position.y = t.y - .25 + t.k * (.25 + TIDE.deep) + sin(game.T * 1.3) * .02; for (const [n, r] of t.rafts.entries()) { r.down = Math.max(0, r.down - dt); const low = Math.min(1, r.down * 2, (TIDE.under - r.down) * 4 + (r.down ? 0 : 1)); r.g.position.y = .05 - (r.down > 0 ? .55 * clamp(low, 0, 1) : 0) + sin(game.T * 1.7 + n) * .025; r.g.rotation.z = sin(game.T * 1.2 + n * 2) * .025; }
    if (t.k < .6 || !me || !visible() || me.jy > .1 || Math.hypot(me.pos.x - t.f.home.x, me.pos.z - t.f.home.z) > TIDE.wide || me.pos.y > t.g.position.y || onRaft(t, me.pos.x, me.pos.z)) continue;
    if (ME.wet <= 0) say('Get on a plank!'); ME.wet = .3; ME.enT = 0; if (!ME.tired) ME.en = Math.max(0, ME.en - TIDE.drain * dt); if (Math.random() < dt * 5) splash(me.pos.x, me.pos.z, 2);
  }
}

/* ---------- lightning ---------- */
interface Zap { x: number; z: number; t: number; m: THREE.Mesh; b: THREE.Mesh | null; dmg: number }
const zaps: Zap[] = [];
const ZAP_G = new THREE.RingGeometry(.8, 1, 32).rotateX(-PI / 2);
export function zap(x: number, z: number, dmg: number): void { const m = new THREE.Mesh(ZAP_G, glow('#ffe27a', .9)); m.position.set(x, groundY(x, z) + .22, z); m.renderOrder = 3; scene.add(m); zaps.push({ x, z, t: 0, m, b: null, dmg }); }
function zapTick(dt: number): void {
  for (let i = zaps.length - 1; i >= 0; i--) {
    const q = zaps[i], me = game.me, W = TIDE.warn; q.t += dt; q.m.scale.setScalar(TIDE.zap * (1.5 - .5 * Math.min(1, q.t / W)));
    if (q.t >= W && !q.b) { q.b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .22, 16, 6), glow('#fff7c8', .95)); q.b.position.set(q.x, q.m.position.y + 8, q.z); q.b.renderOrder = 4; scene.add(q.b); sfx('land', hear(q.x, q.z), .5); sfx('whack', hear(q.x, q.z), .45); for (let k = 0; k < 10; k++) spark(q.m.position); view.camShake = Math.max(view.camShake, .15); if (me && visible()) { const dx = me.pos.x - q.x, dz = me.pos.z - q.z, d = Math.hypot(dx, dz); if (d < TIDE.zap && Math.abs(me.pos.y - q.m.position.y) < 2.5) hurtMe(Math.max(1, Math.round(q.dmg)), dx / (d || 1), dz / (d || 1)); } }
    if (q.b) (q.b.material as THREE.MeshBasicMaterial).opacity = clamp(1 - (q.t - W) / .3, 0, 1); if (q.t > W + .3) { scene.remove(q.m, q.b!); zaps.splice(i, 1); }
  }
}

/* ---------- its name and health along the top, and room for it in the picture ---------- */
let bar: HTMLElement | null = null;
function barTick(): void {
  const me = game.me; let f: Foe | null = null, bd = 22; if (me && visible()) for (const q of foes) if (q.b && BEASTS[q.b.k].boss && fighting(q)) { const d = Math.hypot(q.pos.x - me.pos.x, q.pos.z - me.pos.z); if (d < bd) { bd = d; f = q; } }
  view.big = f ? { x: f.pos.x, z: f.pos.z, h: f.b!.top * f.o.size } : null; if (!f) { bar?.classList.add('hide'); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'bossBar'; bar.innerHTML = '<span></span><div><b></b></div><i></i>'; document.querySelector('#app')!.append(bar); } bar.classList.remove('hide');
  const [name, track, note] = bar.children as unknown as HTMLElement[], hol = f.b!.k === 'hollow', put = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; }; put(name, f.o.name || BEASTS[f.b!.k].n); (track.firstChild as HTMLElement).style.width = Math.max(0, f.hp / f.o.hp * 100).toFixed(1) + '%';
  put(note, hol ? 'Weak to ' + LAMP.says[f.b!.lamp].slice(0, -1).toLowerCase() : f.b!.open > 0 ? 'Now! Hit her soft side' : ''); note.style.color = hol ? LAMP_COL[f.b!.lamp] : '';
}

export function bossTick(dt: number): void { barTick(); webTick(dt); shotTick(dt); wrapTick(dt); tideTick(dt); zapTick(dt); takeTick(dt); if (combat.ME.web > 0 && Math.random() < dt * 4 && game.me) addPart(game.me.pos.x, game.me.pos.y + .1, game.me.pos.z, 0, 1, 0, .3, 0xffffff, .8); }
export function clearBosses(): void {
  for (const w of webs) scene.remove(w.g); for (const s of shots) scene.remove(s.g); for (const w of wraps.values()) scene.remove(w.g); for (const t of tides) scene.remove(t.g); for (const q of zaps) { scene.remove(q.m); if (q.b) scene.remove(q.b); }
  webs.length = shots.length = tides.length = zaps.length = 0; wraps.clear(); clearTakes(); AREA.storm = false; view.big = null; bar?.classList.add('hide'); const ME = combat.ME; ME.web = ME.wrap = ME.wet = loose = 0;
}
