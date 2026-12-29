// The close-up when you catch something (hamilton 2026-12-28): the camera comes down in front of you while you hold it up,
// drifts a little closer, and goes back to where it was. What you do meanwhile is in entities/catch.ts.
import * as THREE from 'three';
import { game } from '../core/state';
import { solidsNear } from '../world/nearby';
import { groundY } from '../world/terrain';
import { view } from './view';

/** Seconds to come in, and to go back out. */
const IN = .75, OUT = .8;
/** How far in front of you the lens ends up, and how high; and the height it looks at. */
const FAR = 3.4, NEAR = 2.8, UP = 1.35, LOOK = 1.12;
const AT = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
const CALM = matchMedia('(prefers-reduced-motion:reduce)');
let k = 0, t = 0, way = 0, room = FAR, side = 0;

/** How far the lens can stand from you that way (radians), up to FAR, with nothing in between. */
function clear(p: THREE.Vector3, a: number): number {
  for (let r = .8; r <= FAR + .01; r += .3) {
    const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (groundY(x, z) > p.y + UP * r / FAR + .3) return r - .4;
    for (const q of solidsNear(x, z)) if (Math.hypot(q.x - x, q.z - z) < (r > 2 && q.crown || q.r) + .3) return r - .4;
  }
  return FAR;
}
/** Picks the way to face for the picture: toward the camera as it is, or the nearest way round that has room for it. */
export function frameCatch(p: THREE.Vector3, cam: THREE.Vector3, stern: number | null = null): number {
  let to = Math.atan2(cam.x - p.x, cam.z - p.z);
  if (stern !== null) { const d = Math.atan2(Math.sin(to - stern), Math.cos(to - stern)); if (Math.abs(d) < .95) to = stern + (d < 0 ? -.95 : .95); } // in a boat, not over its engine
  way = to; room = 0;
  for (const d of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, Math.PI]) { const r = clear(p, to + d); if (r > room + .2) { room = r; way = to + d; } if (room >= FAR) break; }
  room = Math.max(1.6, room); t = 0; return way;
}
/** Every frame, once the game's own camera is worked out: from is where that stands, look is what it looks at. */
export function catchCam(cam: THREE.PerspectiveCamera, from: THREE.Vector3, look: THREE.Vector3, dt: number): void {
  dt = Math.min(dt, .1); if (view.show) { k = Math.min(1, k + dt / IN); t += dt; AT.set(view.show.x, view.show.y, view.show.z); side = view.show.side || 0; } else if (k > 0) k = Math.max(0, k - dt / OUT); if (!k) return;
  if (game.mode !== 'play' || game.indoor) { k = 0; return; }
  const e = k * k * (3 - 2 * k), wide = Math.max(1, 1.5 / cam.aspect), d = Math.min(room, FAR + (NEAR - FAR) * (CALM.matches ? .5 : Math.min(1, t / 3.4))) * wide;
  const s = side * d * Math.tan(cam.fov * Math.PI / 360) * cam.aspect; AT.x += Math.cos(way) * s; AT.z -= Math.sin(way) * s;
  P.set(AT.x + Math.sin(way) * d, AT.y + UP, AT.z + Math.cos(way) * d); P.y = Math.max(P.y, groundY(P.x, P.z) + .5); AT.y += LOOK;
  Q.setFromRotationMatrix(M.lookAt(P, AT, Y)); AT.y -= LOOK; AT.x -= Math.cos(way) * s; AT.z += Math.sin(way) * s; cam.position.lerpVectors(from, P, e); cam.quaternion.setFromRotationMatrix(M.lookAt(from, look, Y)).slerp(Q, e);
}
