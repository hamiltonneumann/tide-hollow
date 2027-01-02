// Your companion's passport (hamilton 2026-12-27): the paw on your picture opens it, and it's laid out just like yours. It says what the
// animal is, how rare, and what it can do for you, in words rather than numbers. It shares the picture's renderer with your own passport.
import * as THREE from 'three';
import { game } from '../core/state';
import { bagOn, can, canCarry, JOB_NAME, rareName, speciesOf, type Pet } from '../core/wild';
import { temperOf } from '../core/temper';
import { animAnimal, dropAnimal, makeAnimal, type Animal } from '../entities/animals';
import { dress } from '../entities/petgear';
import { toast } from '../entities/critters';
import { packByItem, packByWorn } from '../core/packs';
import { ICON } from './icons';
import { givePack, takePack } from './inventory';
import { OL } from '../render/materials';
import { headPic } from './customizer';
import { onHold } from './hold';
import { closeModals, openModal } from './modals';
import { openMine, passScene, PS, spins } from './passport';
import { petWearDot, showPetWear } from './petwear';

const at = (id: string) => document.getElementById(id)!;
let pet: Animal | null = null, free: () => void = () => {}, lodge: (() => boolean) | null = null, wired = false, w = 0, h = 0, tall = 0;
/** How far off the camera has to be to fit it in from any side, and how tall it is. */
let far = 3, high = 1;

function wire(): void {
  if (wired) return; wired = true; const pic = at('ppPhoto'), me = at('ppMe'); spins(pic);
  me.addEventListener('pointerdown', e => e.stopPropagation()); // or the picture takes the finger to spin the animal round
  me.onclick = at('ppBack').onclick = () => openMine();
  at('ppWearGo').onclick = () => wear(true); at('pwDone').onclick = () => wear(false);
  onHold(at('ppBoard') as HTMLButtonElement, () => { if (lodge?.()) closeModals(); }, () => toast('Hold it down to board your pet'));
  onHold(at('ppFree') as HTMLButtonElement, () => { closeModals(); free(); }, () => toast('Hold it down to release your pet'));
}
/** Turns the page to what it can wear (ui/petwear.ts), and back. */
function wear(on: boolean): void {
  at('ppInfo').classList.toggle('hide', on); at('ppWear').classList.toggle('hide', !on); at('ppWearGo').classList.toggle('hide', on);
  if (on) showPetWear(p => { if (pet) dress(pet, p.j, bagOn(p) || '', p); }, () => { w = 0; }); else petWearDot();
}
/** A Packer's bag: which one it has, and the backpacks you have with you that it can carry instead. */
function bagRow(p: Pet): void {
  const row = at('ppBagRow'), b = bagOn(p); row.classList.toggle('hide', !b); if (!b) return; const dd = at('ppBag'), P = game.P; dd.replaceChildren(packByWorn(b)!.name);
  const button = (label: string, inside: string, go: () => boolean) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'pedit'; e.title = label; e.setAttribute('aria-label', label); e.innerHTML = inside; e.onclick = () => { if (go()) { if (pet) dress(pet, p.j, bagOn(game.P.pet as Pet) || '', game.P.pet as Pet); bagRow(game.P.pet as Pet); } }; dd.append(e); };
  if (P.petBag) button('Take back the ' + packByWorn(P.petBag)!.name.toLowerCase(), '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 4 10l5 5M4 10h10a5.500 5.500 0 0 1 0 11h-3"/></svg>', takePack);
  const mine = [...new Set(P.inv)].map(packByItem).filter(d => d && canCarry(p.r, d) && d.worn !== b).sort((x, y) => y!.slots - x!.slots).slice(0, 2);
  for (const d of mine) button(`Give it your ${d!.name.toLowerCase()}`, ICON[d!.item] + '<i>+</i>', () => givePack(P.inv.indexOf(d!.item)));
}
/** Opens it. `release` is what happens once Release Pet has been held down, and `board` sends it to the animal shelter, if the island has one. */
export function openPetPass(p: Pet, release: () => void, board: (() => boolean) | null): void {
  passScene(); wire(); free = release; lodge = board; at('ppBoard').classList.toggle('hide', !board); tall = document.querySelector<HTMLElement>('#mPass .card.pass')!.offsetHeight || tall;
  if (pet) dropAnimal(pet); pet = makeAnimal(p.k, p.c); dress(pet, p.j, bagOn(p) || '', p); wear(false); const box = new THREE.Box3().setFromObject(pet.g), size = box.getSize(new THREE.Vector3());
  high = box.max.y; far = Math.hypot(size.x, size.y, size.z) / 2 / Math.sin(Math.PI / 12); PS.scene.add(pet.g); PS.yaw = .55; PS.drag = null;
  at('ppName').textContent = p.n; at('ppKind').textContent = speciesOf(p.k)!.n; at('ppCoat').textContent = speciesOf(p.k)!.coats[p.c].n; const r = at('ppRare'); r.textContent = rareName(p.r); r.dataset.r = String(p.r);
  at('ppJob').textContent = JOB_NAME[p.j]; at('ppDoes').textContent = can(p) + ' ' + temperOf(p).says; bagRow(p); at('ppMe').innerHTML = `<img alt="" src="${headPic(game.P.app)}">`;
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
