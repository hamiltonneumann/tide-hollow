// The first time something is drawn, its shape and pictures have to be sent to the graphics chip, which also has to be given a
// program for drawing it. Any of that can stop the game for a frame or more: the pirate ship did it every time it first came into
// view from the dock. So while the loading screen is still up, one of everything the place is made of is drawn once, wherever it
// is, and the see-through copies too. Drawn, not only prepared: an iPhone finishes making a program when it's first used.
import * as THREE from 'three';
import { stage } from './stage';
import { dotted, holdPrograms } from '../camera/seethrough';
import { beforeLift } from '../ui/loading';
import { extras } from './extras';
import { inkShows } from './materials';
import { readyWakes } from './wakes';

/** What has been drawn already: these shapes, each with these materials. */
const known = new WeakMap<THREE.BufferGeometry, Set<string>>(), faded = new WeakMap<THREE.Material, number>();
/** A stand-in for a thing: the same shape and material, so the chip gets what it needs, without moving or showing the thing itself. */
function standIn(o: any, m: any): THREE.Object3D {
  let t: any; if (o.isInstancedMesh) { t = new THREE.InstancedMesh(o.geometry, m, 1); t.setMatrixAt(0, new THREE.Matrix4()); if (o.instanceColor) t.setColorAt(0, new THREE.Color(1, 1, 1)); }
  else t = o.isPoints ? new THREE.Points(o.geometry, m) : o.isLineSegments ? new THREE.LineSegments(o.geometry, m) : o.isLine ? new THREE.Line(o.geometry, m) : new THREE.Mesh(o.geometry, m);
  t.castShadow = o.castShadow; t.receiveShadow = o.receiveShadow; t.customDepthMaterial = o.customDepthMaterial; t.frustumCulled = false; t.renderOrder = o.renderOrder; return t;
}
/** Draws whatever hasn't been drawn yet. Quick when nothing is new. */
export function warmUp(): void {
  readyWakes();
  const { R, scene, cam } = stage, trial = new THREE.Group(), copies: THREE.Material[] = [], from = { value: 0 };
  const people: (() => void)[] = []; scene.traverse(o => { if (o.userData.blink) people.push(o.userData.blink); }); for (const blink of people) blink(); // or everyone's shut eyes are painted the first time they blink
  scene.traverse((o: any) => {
    if (!o.isMesh && !o.isPoints && !o.isLine || !o.geometry?.attributes.position) return;
    const ms = [o.material].flat() as any[], how = [o.receiveShadow, o.castShadow, !!o.isInstancedMesh, ms.map(m => m.uuid)].join(), had = known.get(o.geometry) || new Set<string>(); if (had.has(how)) return;
    had.add(how); known.set(o.geometry, had); trial.add(standIn(o, o.material));
    if (!o.isMesh || o.isInstancedMesh) return; const bit = o.receiveShadow ? 1 : 2;
    for (const m of ms) {
      const f = faded.get(m) || 0; if (f & bit || m.isShaderMaterial && (!o.userData.isOl || m.userData.dither)) continue; faded.set(m, f | bit); // the rest never fade, or are see-through copies already (camera/seethrough.ts)
      const c = dotted(m, from); trial.add(standIn(o, c)); copies.push(c);
    }
  });
  const more = extras.map(f => f()); for (const e of more) for (const o of e.list) { o.frustumCulled = false; trial.add(o); }
  if (!trial.children.length) return;
  trial.position.copy(cam.position); trial.scale.setScalar(.001); // all of it a speck at the camera, so there's next to nothing to colour in
  const shadows = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = true;
  scene.add(trial); inkShows(true); try { R.compile(scene, cam); R.render(scene, cam); } finally { scene.remove(trial); inkShows(); }
  for (const c of copies) { holdPrograms(c); c.dispose(); } for (const t of trial.children) (t as any).isInstancedMesh && (t as THREE.InstancedMesh).dispose();
  for (const e of more) e.done();
  R.shadowMap.needsUpdate = true; R.render(scene, cam); R.shadowMap.needsUpdate = shadows; // and the real picture again
}
beforeLift(warmUp);
