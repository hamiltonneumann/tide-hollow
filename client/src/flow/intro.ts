/* The wake-up intro (phase 2 split from main.ts, code moved verbatim). */
import { game } from '../core/state';
import { $, clamp } from '../core/util';
import { cam } from '../render/scene';
import { wake } from '../world/island';
import { openCustom } from '../ui/customizer';
import { needClass } from '../ui/classpick';
import { hideGameUI } from './flow';

/* ---------- intro: waking up ---------- */
export let introT=0;let introDone=false;
export function intro(){game.mode='intro';introT=0;introDone=false;hideGameUI();game.me!.pos.set(wake.x,0,wake.y);game.me!.yaw=Math.atan2(-wake.x,-wake.y);game.me!.c.g.position.copy(game.me!.pos);game.me!.c.g.rotation.set(-Math.PI/2,game.me!.yaw,0,'YXZ');
 $('#lids').classList.remove('hide');$('#skip').classList.remove('hide');setLids(0)}
export function setLids(o: number){$('#lids').style.background=o<=0?'#2a1830':`radial-gradient(ellipse ${70+o*90}% ${o*130}% at 50% 50%,transparent 0 92%,#2a1830 100%)`}
export function updateIntro(dt: number){if(introDone)return;/* the class picker can hold the intro open: don't roll the camera again behind it */introT+=dt;const t=introT;
 const lid=t<1?0:t<1.6?(t-1)/.6*.45:t<1.9?.45-(t-1.6)/.3*.45:t<2.3?0:t<3.1?(t-2.3)/.8:1;setLids(Math.min(1,lid));
 const say=$('#say');if(t>3.2&&t<5.4){say.textContent=t<4.3?'Mmm… waves?':'Where… am I?';say.classList.remove('hide')}else say.classList.add('hide');
 const up=clamp((t-5.4)/1,0,1),e=up*up*(3-2*up);
 game.me!.c.g.rotation.set(-Math.PI/2*(1-e),game.me!.yaw,0,'YXZ');game.me!.c.g.position.set(game.me!.pos.x,.3*(1-e)+Math.sin(e*Math.PI)*.4,game.me!.pos.z);
 if(t<5.4){const fx=-Math.sin(game.me!.yaw),fz=-Math.cos(game.me!.yaw);cam.position.set(game.me!.pos.x+fx*.5,4+t*.15,game.me!.pos.z+fz*.5);cam.up.set(fx,0,fz);cam.lookAt(game.me!.pos.x+fx*.9,0,game.me!.pos.z+fz*.9)}else cam.up.set(0,1,0)
 if(t>6.6)finishIntro()}
export function finishIntro(){introDone=true;cam.up.set(0,1,0);$('#lids').classList.add('hide');$('#skip').classList.add('hide');$('#say').classList.add('hide');game.me!.c.g.rotation.set(0,0,0);game.me!.c.g.position.copy(game.me!.pos);needClass(()=>openCustom(true))}/* a new world: pick a class first */
$('#skip').onclick=()=>{if(game.mode==='intro')finishIntro()};
