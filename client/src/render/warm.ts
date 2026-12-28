// The first time something is drawn a new way, the graphics chip has to be given a program for it, and that stops the game for a
// frame or two or more. So every program a place needs is made while the loading screen is still up, the see-through ones too.
import * as THREE from 'three';
import { stage } from './stage';
import { dotted, holdPrograms } from '../camera/seethrough';
import { beforeLift } from '../ui/loading';

const known = new WeakMap<THREE.Material, number>();
/** Makes whatever is missing. Quick when nothing is new. */
export function warmUp(): void {
  const { R, scene, cam } = stage, trial = new THREE.Group(), copies: THREE.Material[] = [], from = { value: 0 }; let fresh = false;
  scene.traverse((o: any) => {
    if (!o.isMesh) return; const bit = (o.receiveShadow ? 1 : 2) << (o.isInstancedMesh ? 2 : 0); // each of these is a program of its own
    for (const m of [o.material].flat() as any[]) {
      const had = known.get(m) || 0; if (had & bit) continue; known.set(m, had | bit); fresh = true;
      if (o.isInstancedMesh || m.isShaderMaterial && !o.userData.isOl) continue; // these never fade (camera/seethrough.ts)
      const c = dotted(m, from), t = new THREE.Mesh(o.geometry, c); t.receiveShadow = o.receiveShadow; trial.add(t); copies.push(c);
    }
  });
  if (!fresh) return;
  scene.add(trial); R.compile(scene, cam); scene.remove(trial);
  for (const c of copies) { holdPrograms(c); c.dispose(); }
}
beforeLift(warmUp);
