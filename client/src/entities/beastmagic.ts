// What the enemies that aren't ninjas leave in the air and on the ground: a Capling's cloud, a Hexcowl's balls of magic and
// Grumbolt's shockwave. Every screen draws them, and each player checks them against themselves.
import * as THREE from 'three';
import { game } from '../core/state';
import { BOLT, CLOUD, spell } from '../core/beasts';
import { clamp } from '../core/util';
import { scene } from '../render/scene';
import { SPH } from '../render/materials';
import { view } from '../camera/view';
import { groundY } from '../world/terrain';
import { inPeace } from '../area/state';
import { sfx, sfxVol, rr } from '../audio/sound';
import { addPart, puff, spark } from './critters';
import { bossTick, clearBosses } from './bossmagic';
import { boltHit, combat, hurtMe, isHost, mySwinging, popText, send, visible, type Foe } from './combat';

const ang = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), hear = (x: number, z: number) => Math.max(.3, sfxVol(x, z));
const glow = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });

/* ---------- the Caplings' cloud ---------- */
interface Cloud { g: THREE.Group; x: number; z: number; r: number; t: number; m: THREE.Material[] }
const clouds: Cloud[] = [];
export function cloud(x: number, z: number, r: number): void {
  const g = new THREE.Group(), m = [glow('#c8f06a', .5), glow('#eaffb0', .5)]; g.position.set(x, groundY(x, z), z);
  for (let i = 0; i < 20; i++) { const a = i * 2.4, d = r * Math.sqrt((i + .5) / 20) * .9, o = new THREE.Mesh(SPH, m[i % 2]); o.position.set(Math.sin(a) * d, .3 + i % 4 * .3, Math.cos(a) * d); o.scale.setScalar(.38 + i % 3 * .12); o.renderOrder = 4; g.add(o); }
  scene.add(g); clouds.push({ g, x, z, r, t: 0, m }); puff(x, z, '#c8f06a', 14); sfx('pop', hear(x, z), .6);
}
/** Seconds your head stays clear after being dizzy. */
let stars = 0, clear = 0;
function cloudTick(dt: number): void {
  const me = game.me, ME = combat.ME; let hit = false;
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i], k = c.t / CLOUD.for; c.t += dt; const grow = .25 + .75 * Math.min(1, c.t / .3); c.g.scale.set(grow, grow * (1 + k * .3), grow); c.g.rotation.y += dt * .3; for (const m of c.m) m.opacity = .5 * Math.min(1, (1 - k) * 2.5);
    if (me && visible() && c.t > .15 && k < .85 && Math.hypot(me.pos.x - c.x, me.pos.z - c.z) < c.r * grow && Math.abs(me.pos.y - c.g.position.y) < 2.5 && !inPeace(me.pos.x, me.pos.z)) hit = true;
    if (k >= 1) { scene.remove(c.g); for (const m of c.m) m.dispose(); clouds.splice(i, 1); }
  }
  const was = ME.dizzy; [ME.dizzy, clear] = ME.ko > 0 ? [0, 0] : spell(was, clear, hit, CLOUD.dizzy, CLOUD.clear, dt); if (me && was <= 0 && ME.dizzy > 0) { popText('Dizzy!', me.pos.x, me.pos.y + 2.3, me.pos.z, 'alert'); sfx('hurt', .5, 1.5); }
  if (ME.dizzy > 0) { if (me && (stars -= dt) <= 0) { stars = .09; const a = performance.now() / 160; addPart(me.pos.x + Math.sin(a) * .45, me.pos.y + 1.85, me.pos.z + Math.cos(a) * .45, 0, .2, 0, .4, 0xffe27a, 1.1, true); } }
}

/* ---------- magic: it can be hit back ---------- */
interface Bolt { id: number; f: Foe; g: THREE.Group; x: number; z: number; vx: number; vz: number; t: number; dmg: number; back: boolean; mine: boolean }
export const bolts: Bolt[] = [];
const CORE = glow('#ffd0f4', 1), HALO = glow('#ff5bd0', .5);
export function bolt(f: Foe, id: number, vx: number, vz: number, dmg: number): void {
  const g = new THREE.Group(); for (const [r, m, z] of [[.14, CORE, 0], [.26, HALO, 0], [.13, HALO, -.24], [.09, HALO, -.48], [.06, HALO, -.7]] as const) { const o = new THREE.Mesh(SPH, m); o.scale.setScalar(r * 1.25); o.position.z = z; o.renderOrder = 4; g.add(o); }
  scene.add(g); bolts.push({ id, f, g, x: f.pos.x + vx * .7, z: f.pos.z + vz * .7, vx, vz, t: 0, dmg, back: false, mine: false }); sfx('swish', hear(f.pos.x, f.pos.z), 1.5);
}
/** Someone hit one back (every screen turns theirs round). */
export function boltBack(f: Foe, id: number): void { const b = bolts.find(b => b.f === f && b.id === id); if (b && !b.back) { b.back = true; b.t = 0; } }
/** Magic about to reach you, and which way it's coming from: a swing now goes for that. */
export function incoming(): { yaw: number } | null {
  const me = game.me; if (!me) return null; let b: Bolt | null = null, bd = 4.5; for (const q of bolts) { if (q.back) continue; const dx = q.x - me.pos.x, dz = q.z - me.pos.z, d = Math.hypot(dx, dz); if (d < bd && dx * q.vx + dz * q.vz < 0) { bd = d; b = q; } }
  return b && { yaw: Math.atan2(b.x - me.pos.x, b.z - me.pos.z) };
}
function boltTick(dt: number): void {
  const me = game.me;
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i], v = b.back ? BOLT.back : BOLT.fast; b.t += dt; let gone = b.t > BOLT.life;
    if (b.back) { const dx = b.f.pos.x - b.x, dz = b.f.pos.z - b.z, d = Math.hypot(dx, dz) || 1; b.vx = dx / d; b.vz = dz / d; if (b.f.st === 'dead') gone = true; else if (d < .7) { gone = true; if (b.mine) boltHit(b.f, b.vx, b.vz); } }
    b.x += b.vx * v * dt; b.z += b.vz * v * dt; b.g.position.set(b.x, groundY(b.x, b.z) + 1.15 + Math.sin(b.t * 7) * .06, b.z); b.g.rotation.y = Math.atan2(b.vx, b.vz); b.g.scale.setScalar(1 + Math.sin(b.t * 18) * .1);
    if (!b.back && !gone && me && visible()) {
      const dx = b.x - me.pos.x, dz = b.z - me.pos.z, d = Math.hypot(dx, dz), level = Math.abs(b.g.position.y - 1 - me.pos.y) < 1.4;
      if (level && d < 2.6 && mySwinging() && Math.abs(ang(Math.atan2(dx, dz) - me.yaw)) < 1.25) { // your blade meets it: back where it came from
        b.back = b.mine = true; b.t = 0; for (let k = 0; k < 10; k++) spark(b.g.position); popText('Sent back!', me.pos.x, me.pos.y + 2.3, me.pos.z, 'alert'); sfx('whack', 1, 1.9 + rr(.05) * .05); view.camShake = Math.max(view.camShake, .12); combat.hitstop = Math.max(combat.hitstop, .06); send(isHost() ? { e: ['bb', b.f.i, [b.id], ''] } : { h: [b.f.i, 1, b.id, 0, 0, 0, 'back'] });
      } else if (level && d < .6) { gone = true; hurtMe(Math.max(1, Math.round(b.dmg)), b.vx, b.vz); }
    }
    if (gone) { puff(b.x, b.z, '#ff9be6', 6); scene.remove(b.g); bolts.splice(i, 1); }
  }
}

/* ---------- Grumbolt's shockwave: jump it ---------- */
interface Wave { m: THREE.Mesh; x: number; z: number; r: number; far: number; fast: number; dmg: number; hit: boolean }
const waves: Wave[] = [], WAVE_G = new THREE.TorusGeometry(1, .05, 6, 56).rotateX(Math.PI / 2);
export function wave(x: number, z: number, far: number, fast: number, dmg: number): void {
  const m = new THREE.Mesh(WAVE_G, glow('#ffe9c0', .9)); m.position.set(x, groundY(x, z) + .15, z); m.renderOrder = 3; scene.add(m); waves.push({ m, x, z, r: .4, far, fast, dmg, hit: false }); puff(x, z, '#d8c49a', 16); sfx('land', hear(x, z), .5); sfx('whack', hear(x, z), .5);
  if (game.me) { const d = Math.hypot(game.me.pos.x - x, game.me.pos.z - z); if (d < 14) view.camShake = Math.max(view.camShake, .4 * (1 - d / 14)); }
}
function waveTick(dt: number): void {
  const me = game.me;
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i], was = w.r; w.r += w.fast * dt; w.m.scale.set(w.r, 1 + 2.5 * (1 - w.r / w.far), w.r); (w.m.material as THREE.MeshBasicMaterial).opacity = .9 * clamp((1 - w.r / w.far) * 2, 0, 1); const a = Math.random() * 6.28; addPart(w.x + Math.sin(a) * w.r, w.m.position.y, w.z + Math.cos(a) * w.r, 0, 2.5, 0, .35, 0xd8c49a, 1.3);
    if (!w.hit && me && visible()) { const dx = me.pos.x - w.x, dz = me.pos.z - w.z, d = Math.hypot(dx, dz); if (d <= w.r + .3 && d >= was - .3 && Math.abs(me.pos.y - me.jy - w.m.position.y) < 1.6) { w.hit = true; if (!(me.jy > .3)) hurtMe(Math.max(1, Math.round(w.dmg)), dx / (d || 1), dz / (d || 1)); } }
    if (w.r >= w.far) { scene.remove(w.m); (w.m.material as THREE.Material).dispose(); waves.splice(i, 1); }
  }
}

export function magicTick(dt: number): void { cloudTick(dt); boltTick(dt); waveTick(dt); bossTick(dt); }
export function clearMagic(): void { for (const c of clouds) scene.remove(c.g); for (const b of bolts) scene.remove(b.g); for (const w of waves) scene.remove(w.m); clouds.length = bolts.length = waves.length = 0; combat.ME.dizzy = clear = 0; clearBosses(); }
