// A villager's passport (hamilton 2026-12-29): a tap on their name in the town hall's list opens it, laid out like yours and your
// companion's. The list only has the short of it, and the rest is here. It shares the picture's renderer with your own passport.
import { game } from '../core/state';
import { dayOf, JOB_NAME, person, skillBox, type Villager } from '../core/villagers';
import { animChar, buildChar } from '../entities/character';
import { dropChar } from '../entities/slim';
import { OL } from '../render/materials';
import { hearts, mySkill } from '../town/villagers';
import { twView } from '../world/permits';
import { openModal } from './modals';
import { passScene, PS, spins } from './passport';
import { setBg } from './passart';
import { folkBg } from '../core/passbg';

const at = (id: string) => document.getElementById(id)!;
let c: any = null, size = 1, w = 0, h = 0, wired = false;

export function openVilPass(v: Villager): void {
  passScene(); if (!wired) { wired = true; spins(at('vpPhoto')); at('vpBack').onclick = () => { twView('twVil'); openModal('mTown'); }; }
  if (c) dropChar(c); c = buildChar(v.app, v.name); size = v.s || 1; c.g.scale.setScalar(size); PS.scene.add(c.g); PS.yaw = -.35; PS.drag = null;
  at('vpName').textContent = v.name; at('vpPers').textContent = person(v.pers).n; at('vpHearts').replaceChildren(hearts(v.h));
  at('vpSkill').innerHTML = skillBox(mySkill(v), v) || 'Still a secret'; at('vpJob').textContent = v.job ? JOB_NAME[v.job] : 'None yet';
  at('vpHome').textContent = v.go ? 'Packing to leave' : (game.civic.npc || {})[v.id] ? 'Has a house' : 'Needs a house'; at('vpGift').textContent = v.given === dayOf(Date.now()) ? 'Given' : 'Not yet';
  setBg(at('vpPhoto'), folkBg(v.id)); at('vpPhoto').prepend(PS.r.domElement); w = 0; openModal('mVilPass');
}
/** Each frame it's open. */
export function renderVilPass(dt: number): void {
  if (!c) return; if (at('mVilPass').classList.contains('hide')) { dropChar(c); c = null; return; }
  const pic = at('vpPhoto'), W = pic.clientWidth, H = pic.clientHeight; if (!W || !H) return;
  if (w !== W || h !== H) { w = W; h = H; PS.w = 0; PS.r.setSize(W, H, false); PS.cam.aspect = W / H; PS.cam.updateProjectionMatrix(); }
  const tall = c.h * size; PS.cam.position.set(0, 1.05 * tall + .4, (W / H < .8 ? 5.4 : 4.1) * Math.max(1, size)); PS.cam.lookAt(0, .78 * tall + .2, 0);
  c.g.rotation.y = PS.yaw; animChar(c, dt, false);
  const ow = OL.w.value, oa = OL.asp.value; OL.w.value = 4 / H; OL.asp.value = W / H; PS.r.render(PS.scene, PS.cam); OL.w.value = ow; OL.asp.value = oa;
}
