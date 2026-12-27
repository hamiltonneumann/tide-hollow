// Your companion's passport (hamilton 2026-12-27): the paw on your picture opens it, and it's laid out just like yours. It says what the
// animal is, how rare, and what it can do for you, in words rather than numbers. It shares the picture's renderer with your own passport.
import * as THREE from 'three';
import { game } from '../core/state';
import { can, JOB_NAME, rareName, speciesOf, type Pet } from '../core/wild';
import { animAnimal, dropAnimal, makeAnimal, type Animal } from '../entities/animals';
import { dress } from '../entities/petgear';
import { toast } from '../entities/critters';
import { OL } from '../render/materials';
import { headPic } from './customizer';
import { onHold } from './hold';
import { closeModals, openModal } from './modals';
import { openMine, passScene, PS, spins } from './passport';

const at = (id: string) => document.getElementById(id)!;
let pet: Animal | null = null, free: () => void = () => {}, wired = false, w = 0, h = 0, tall = 0;
/** How far off the camera has to be to fit it in from any side, and how tall it is. */
let far = 3, high = 1;

function wire(): void {
  if (wired) return; wired = true; const pic = at('ppPhoto'), me = at('ppMe'); spins(pic);
  me.addEventListener('pointerdown', e => e.stopPropagation()); // or the picture takes the finger to spin the animal round
  me.onclick = at('ppBack').onclick = () => openMine();
  onHold(at('ppFree') as HTMLButtonElement, () => { closeModals(); free(); }, () => toast('Hold it down to release your pet'));
}
/** Opens it. `release` is what happens once Release Pet has been held down. */
export function openPetPass(p: Pet, release: () => void): void {
  passScene(); wire(); free = release; tall = document.querySelector<HTMLElement>('#mPass .card.pass')!.offsetHeight || tall;
  if (pet) dropAnimal(pet); pet = makeAnimal(p.k, p.c); dress(pet, p.j); const box = new THREE.Box3().setFromObject(pet.g), size = box.getSize(new THREE.Vector3());
  high = box.max.y; far = Math.hypot(size.x, size.y, size.z) / 2 / Math.sin(Math.PI / 12); PS.scene.add(pet.g); PS.yaw = .55; PS.drag = null;
  at('ppName').textContent = p.n; at('ppKind').textContent = speciesOf(p.k)!.n; const r = at('ppRare'); r.textContent = rareName(p.r); r.dataset.r = String(p.r);
  at('ppJob').textContent = JOB_NAME[p.j]; at('ppDoes').textContent = can(p); at('ppMe').innerHTML = `<img alt="" src="${headPic(game.P.app)}">`;
  at('ppPhoto').prepend(PS.r.domElement); w = 0; openModal('mPetPass'); document.querySelector<HTMLElement>('#mPetPass .card')!.style.minHeight = tall ? tall + 'px' : '';
}
/** Each frame it's open. */
export function renderPetPass(dt: number): void {
  if (!pet) return; if (at('mPetPass').classList.contains('hide')) { dropAnimal(pet); pet = null; return; }
  const pic = at('ppPhoto'), W = pic.clientWidth, H = pic.clientHeight; if (!W || !H) return;
  if (w !== W || h !== H) { w = W; h = H; PS.w = 0; PS.r.setSize(W, H, false); PS.cam.aspect = W / H; PS.cam.updateProjectionMatrix(); }
  const d = Math.max(far / Math.min(1, W / H) * .92, high / .41), y = d * .18; PS.cam.position.set(0, y + d * .15, d); PS.cam.lookAt(0, y, 0); // its feet on the sand, its ears inside the frame
  pet.g.rotation.y = PS.yaw; animAnimal(pet, dt, game.T, 0, {});
  const ow = OL.w.value, oa = OL.asp.value; OL.w.value = 4 / H; OL.asp.value = W / H; PS.r.render(PS.scene, PS.cam); OL.w.value = ow; OL.asp.value = oa;
}
