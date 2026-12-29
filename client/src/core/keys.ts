/* Keyboard and pointer input (phase 2 split from main.ts, code moved verbatim). */
import { game } from './state';
import { equip, toggleBag } from '../ui/inventory';
import { canRot, rotateBuild, hpDown, hpUp } from '../world/houses';
import { jump, doAction } from '../entities/player';
import { PRESS, actRelease, pickFoe, ME } from '../entities/combat';
import { view } from '../camera/view';
import { openMine } from '../ui/passport';
import { cv } from '../render/scene';
import { inTalk } from '../camera/talkcam';
import { missionOn, talkThomas } from '../entities/thomas';
import { gW } from './screen';
import { PLACE_WALK, pmOn, pmDown, pm, pmUp } from '../world/permits';
import { closeList } from '../ui/buildlist';
import { sticks } from './input';
import { mapTapAt } from '../ui/islandmap';
import { $ } from './util';
import { toggleEmotes } from '../entities/emotes';
import { npcAt } from '../entities/npctap';

/* ---------- input ---------- */
export const keys: Record<string, boolean>={};
game.touchMode=false;
if(matchMedia('(pointer:coarse)').matches)document.documentElement.classList.add('touch');
addEventListener('keydown',e=>{if((e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).tagName==='TEXTAREA')return;keys[e.code]=true;if(game.mode!=='play'||game.paused)return;
 if(e.code==='Escape'&&game.list){closeList();return}
 if(e.code==='Escape'&&game.placing){equip(null);return}
 if(e.code==='KeyR'&&canRot()){rotateBuild();return}
 if(e.code==='KeyI'){toggleBag();return}if(e.code==='KeyT'){toggleEmotes();return}if(e.code==='KeyQ'){equip(null);return}
 if(/^Digit[1-6]$/.test(e.code)){const k=game.P.inv[+e.code.slice(5)-1];if(k)equip(k);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump()}if(e.code==='KeyE'||e.code==='Enter'){e.preventDefault();if(!e.repeat){PRESS.on=true;PRESS.id='key';doAction()}}/* held: guard, or draw the bow */if(e.code==='Escape')openMine()});
addEventListener('keyup',e=>{keys[e.code]=false;if((e.code==='KeyE'||e.code==='Enter')&&PRESS.on&&PRESS.id==='key')actRelease()});
for(const ev of['pointerup','pointercancel'])addEventListener(ev,e=>{if(PRESS.on&&PRESS.id===(e as PointerEvent).pointerId)actRelease()});/* only the finger that pressed action lets it go (not the one on the stick) */
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;dropStick()});
// Screen -> game coordinates (the game turns itself sideways on a portrait screen)
export const gp=(e: any)=>game.ROT?{x:e.clientY,y:game.VW-e.clientX}:{x:e.clientX,y:e.clientY};
// taps: a tap or click is the action (never a jump)
export function tap(_fromTouch?: boolean){doAction()}
/* a tap or click is always the action, right away; jumping is only Space or the jump button */
cv.addEventListener('pointerdown',e=>{if(game.mode!=='play')return;
 if(missionOn()){if(e.pointerType!=='mouse'){game.touchMode=true;document.documentElement.classList.add('touch')}if(e.pointerType!=='mouse'||e.button===0)talkThomas();return}/* tutorial talk: any tap turns the page */
 if(e.pointerType==='mouse'&&e.button===2&&(game.hp||pmOn())){if(camDragOk(true)){CAMD={id:e.pointerId,x0:e.clientX,y0:e.clientY,lx:e.clientX,ly:e.clientY,drag:true,defer:false,t:performance.now(),sw:false};try{cv.setPointerCapture(e.pointerId)}catch(x){}}return}/* building with a mouse: the right button still turns the camera */
 if(game.hp&&!game.paused&&!(e.pointerType!=='mouse'&&gp(e).x<gW()*PLACE_WALK&&!sticks.L)){try{cv.setPointerCapture(e.pointerId)}catch(x){}hpDown(e);return}/* placing: only a narrow strip on the far left walks you *//* placing a house: the screen moves the plot */
 if(pmOn()&&pmDown(e))return;/* path maker: taps lay or lift tiles */
 if(e.pointerType==='mouse'){if(e.button===2&&camDragOk()){CAMD={id:e.pointerId,x0:e.clientX,y0:e.clientY,lx:e.clientX,ly:e.clientY,drag:true,defer:false,t:performance.now(),sw:false};try{cv.setPointerCapture(e.pointerId)}catch(x){}return}/* desktop: hold the right button and drag to turn the camera */if(e.button===0&&!mapTapAt(gp(e))){if(pickFoe(gp(e).x,gp(e).y))return;/* clicked a stranger: lock on (or let go) */const n=npcAt(gp(e));if(n){n.talk();return}/* clicked an islander close by: chat */PRESS.on=true;PRESS.id=e.pointerId;PRESS.x=e.clientX;PRESS.y=e.clientY;tap()}return}
 game.touchMode=true;document.documentElement.classList.add('touch');try{cv.setPointerCapture(e.pointerId)}catch(x){}const g=gp(e);
 if(g.x<gW()*.5&&!sticks.L){sticks.L={id:e.pointerId,x0:g.x,y0:g.y,dx:0,dy:0,t0:performance.now(),npc:!!npcAt(g)};/* on an islander: a quick tap (no walk) chats when you lift */const el=$('#stickL');el.style.left=g.x+'px';el.style.top=g.y+'px';el.classList.remove('hide');(el.firstChild as HTMLElement).style.transform='';return}
 /* phones: the right side acts the instant your finger lands, even mid-run */if(!mapTapAt(g)){if(pickFoe(g.x,g.y))return;/* tapped a stranger: lock on (or let go) */const n=npcAt(g);if(n){n.talk();return}/* tapped an islander close by: chat, whatever you hold */
  /* the right finger also turns the camera (hamilton): drag it and the camera swings round with you.
     Sword out: the press still swings or guards straight away; a drag that starts before the guard comes up is just a look, and a drag with the guard up keeps blocking.
     Nothing drawn: the tap waits until you lift, so a drag never picks things up or opens doors. The bow already looks where you drag it to aim. */
  const ok=camDragOk(),sw=!!(game.me&&game.me.c.swD);if(ok&&!sw){CAMD={id:e.pointerId,x0:e.clientX,y0:e.clientY,lx:e.clientX,ly:e.clientY,drag:false,defer:true,t:performance.now(),sw:false};return}
  if(ok)CAMD={id:e.pointerId,x0:e.clientX,y0:e.clientY,lx:e.clientX,ly:e.clientY,drag:false,defer:false,t:performance.now(),sw:true};
  PRESS.on=true;PRESS.id=e.pointerId;PRESS.x=e.clientX;PRESS.y=e.clientY;tap(true)}});
/** A finger (or the right mouse button) turning the camera. */
let CAMD: null|{id:number,x0:number,y0:number,lx:number,ly:number,drag:boolean,defer:boolean,t:number,sw:boolean}=null;
/** Outdoors, walking about, with no bow, raised camera, seat, map, lock-on or placing in charge of the view. */
function camDragOk(mouse=false){const me=game.me;return !!me&&game.mode==='play'&&!game.indoor&&!me.sit&&!game.mapOpen&&(mouse||!game.hp&&!game.placing&&!pmOn())&&!view.lock&&game.P.eq!=='bow'&&game.P.eq!=='camera'&&!game.hall&&!missionOn()&&!inTalk()}
cv.addEventListener('pointermove',e=>{const d=CAMD;if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.lx,dy=e.clientY-d.ly;d.lx=e.clientX;d.ly=e.clientY;
 if(!d.drag){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<14)return;d.drag=true;if(d.sw&&!ME.guarded){ME.pend=false;ME.hold=false}}/* turned into a look before the guard came up: no swing, no guard */
 if(!camDragOk(e.pointerType==='mouse'))return;let rx=dx,ry=dy;if(game.ROT){rx=dy;ry=-dx}/* the game turns itself sideways on a portrait screen */
 const s=((game.P.set&&+game.P.set.aim)||1)*.0055;view.yaw=Math.atan2(Math.sin(view.yaw+rx*s),Math.cos(view.yaw+rx*s));view.tilt=Math.max(-.5,Math.min(.6,view.tilt+ry*s*.8));view.dragT=performance.now()});
export const tapStart: Record<number, any>={};
cv.addEventListener('pointermove',e=>{const st=sticks.L;if(!st||st.id!==e.pointerId)return;const g=gp(e);let dx=g.x-st.x0,dy=g.y-st.y0;const d=Math.hypot(dx,dy);if(d>50){dx*=50/d;dy*=50/d}st.dx=dx;st.dy=dy;($('#stickL').firstChild as HTMLElement).style.transform=`translate(${dx}px,${dy}px)`});
export function endPtr(e: any){{const d=CAMD;if(d&&d.id===e.pointerId){CAMD=null;try{cv.releasePointerCapture(e.pointerId)}catch(x){}if(d.defer&&!d.drag&&e.type!=='pointercancel'&&game.mode==='play'){PRESS.on=true;PRESS.id=e.pointerId;PRESS.x=e.clientX;PRESS.y=e.clientY;tap(true)}/* nothing drawn and no drag: it was a tap (the release that follows lets it go, as before) */if(!d.sw)return}}if(game.hp&&game.hp.drag&&game.hp.drag.id===e.pointerId){hpUp(e);return}/* only the finger that's placing: the one on the stick still has to let go of it (hamilton: placing the dock left you running for good) */if(pm.drag&&pm.drag.id===e.pointerId){pmUp(e);return}const st=sticks.L;if(st&&st.id===e.pointerId){sticks.L=null;$('#stickL').classList.add('hide');const quick=e.type!=='pointercancel'&&Math.hypot(st.dx,st.dy)<10&&performance.now()-st.t0<350;if(game.mapOpen&&quick)mapTapAt({x:st.x0,y:st.y0});else if(st.npc&&quick){const n=npcAt({x:st.x0,y:st.y0});if(n)n.talk()}return}
 const t=tapStart[e.pointerId];delete tapStart[e.pointerId];if(!t||e.type==='pointercancel')return;const g=gp(e);if(Math.hypot(g.x-t.x,g.y-t.y)<24&&performance.now()-t.t<450&&!mapTapAt(g))tap(true)}
cv.addEventListener('pointerup',endPtr);
cv.addEventListener('pointercancel',endPtr);
/* the finger went away without saying so (a phone's own gesture, another app): the stick lets go too */
const dropStick=()=>{sticks.L=null;$('#stickL').classList.add('hide')};
cv.addEventListener('lostpointercapture',e=>{if(sticks.L&&sticks.L.id===e.pointerId)dropStick()});
