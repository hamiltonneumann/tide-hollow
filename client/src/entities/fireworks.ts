// Fireworks (hamilton 2026-12-27), a reward for reaching level 20: a rocket climbs from your hands and bursts high above you.
import { addPart } from './critters';
import { sfx, sfxVol } from '../audio/sound';
import { stage } from '../render/stage';

interface Rocket { x: number; y: number; z: number; vx: number; vz: number; t: number; c: string }
const COLS = ['#ff5d6c', '#ffd84a', '#5fe08a', '#6fc4ff', '#ff8fe0', '#b98cff'], UP = .95, MAX = 8;
const sky: Rocket[] = [];
export function launch(x: number, y: number, z: number): void {
  if (sky.length >= MAX) return;
  // it leans away from whoever is watching, so the burst is up ahead of them and not over the top of the screen
  const cx = stage.cam.position.x, cz = stage.cam.position.z, d = Math.hypot(x - cx, z - cz) || 1, j = () => (Math.random() - .5) * 2;
  sky.push({ x, y, z, vx: (x - cx) / d * 2.6 + j(), vz: (z - cz) / d * 2.6 + j(), t: 0, c: COLS[Math.floor(Math.random() * COLS.length)] }); sfx('fwup', sfxVol(x, z));
}
function burst(r: Rocket): void {
  sfx('fwboom', sfxVol(r.x, r.z)); const c2 = COLS[(COLS.indexOf(r.c) + 2) % COLS.length];
  // two shells, spread evenly over a ball: the outer one in its color, a slower one inside in another
  for (const [n, s, c, l] of [[46, 3.6, r.c, 1.15], [22, 1.8, c2, 1.4]] as const) for (let i = 0; i < n; i++) {
    const v = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - v * v);
    addPart(r.x, r.y, r.z, Math.cos(a) * q * s, v * s, Math.sin(a) * q * s, l * (.85 + Math.random() * .3), c, 2.6, true);
  }
}
export function fireworkTick(dt: number): void {
  for (let i = sky.length - 1; i >= 0; i--) {
    const r = sky[i]; r.t += dt; const v = 4 * Math.max(.15, 1 - r.t / UP * .8); r.y += v * dt; r.x += r.vx * dt; r.z += r.vz * dt;
    addPart(r.x, r.y, r.z, (Math.random() - .5) * .6, -1.5, (Math.random() - .5) * .6, .4, Math.random() < .5 ? '#fff4cf' : r.c, 1.2, true);
    if (r.t >= UP) { sky.splice(i, 1); burst(r); }
  }
}
