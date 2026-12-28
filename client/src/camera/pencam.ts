// Close up with a boarded animal (hamilton 2026-12-27): at a pen in the animal shelter the camera comes in from the side until
// it's just the two of you, nose to nose over the fence, on the left of the picture. What you can do is beside you (ui/shelter.ts).
import * as THREE from 'three';
import { gW, gH } from '../core/screen';
import { view } from './view';

/** How long it takes to come in, and to go back out. */
const TIME = .8;
/** From the middle of the two of you: across, up, and toward the front of the room. */
const FROM = { x: 2.6, y: 1.2, z: .5 };
const AT = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
let k = 0, side = 1;

/** Come in on this spot, from its left (-1) or its right (1); null goes back to the game's own view. */
export function penShot(at: { x: number; y: number; z: number } | null, from = 1): void { view.pen = at; if (at) { if (!k) AT.set(at.x, at.y, at.z); side = from; } }
/** Every frame, once the game's own camera is worked out: from is where that stands, look is what it looks at. */
export function penCam(cam: THREE.PerspectiveCamera, from: THREE.Vector3, look: THREE.Vector3, dt: number): void {
  if (view.pen) { k = Math.min(1, k + Math.min(dt, .1) / TIME); AT.lerp(P.set(view.pen.x, view.pen.y, view.pen.z), 1 - Math.exp(-dt * 6)); } else if (k > 0) k = Math.max(0, k - Math.min(dt, .1) / TIME); if (!k) return;
  const e = k * k * (3 - 2 * k), far = Math.max(1, 1.9 / cam.aspect); // a narrow screen needs a step back to fit you both
  P.set(AT.x + side * FROM.x * far, AT.y + FROM.y * far, AT.z + FROM.z * far); Q.setFromRotationMatrix(M.lookAt(P, AT, UP)); cam.position.lerpVectors(from, P, e);
  cam.quaternion.setFromRotationMatrix(M.lookAt(from, look, UP)).slerp(Q, e); cam.setViewOffset(gW(), gH(), gW() * .22 * e, 0, gW(), gH());
}
