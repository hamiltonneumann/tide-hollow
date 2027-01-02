/* The player (phase 2 split from main.ts, code moved verbatim): making your character, moving, swimming, the action button. */
import { RACING } from '../core/races';
import { atCounter } from '../world/bank';
import { chestNear, openChest } from '../ui/chest';
import { shelterSpot } from '../world/shelter';
import { museumTarget } from '../ui/museum';
import { penStay, shelterAct, shelterLabel } from '../ui/shelter';
import { isPublic, npcInfo } from '../town/roles';
import { atHallDoor } from '../world/townhall';
import * as THREE from 'three';
import { solidsNear } from '../world/nearby';
import { game } from '../core/state';
import { scene } from '../render/scene';
import { buildChar, setHeld, animChar, startAct } from './character';
import { boatEdge, landY, SWIM_MAX, shapeF, dockUV, dockW, DOCK_L, ROOM, onDock, bridgeY, groundY, isSwim, HALLR } from '../world/terrain';
import { lerp, clamp, $ } from '../core/util';
import { MOOR, onDeck, shipY } from '../world/moor';
import { samTarget } from '../world/voyage';
import { caveTarget } from '../world/cave';
import { standTarget } from '../world/boatstand';
import { inTalk, stay } from '../camera/talkcam';
import { missionOn, missionWas, TALK, talkThomas } from './thomas';
import { openFlag } from '../ui/flagpaint';
import { standUp, roomClamp, homeDoorNear, HALL_BOARD_Z, HALL_DESK, HALL_EASEL, seatNear, mailbox, snap, openMailbox, enterHome, openBoard, sitAt, askEnter } from '../world/rooms';
import { closeMap } from '../ui/islandmap';
import { NET } from '../net/room';
import { hallMe } from '../town/meeting';
import { sticks } from '../core/input';
import { view } from '../camera/view';
import { mapLook } from '../ui/map';
import { splash, toast, popBirds, kickUp } from './critters';
import { updatePathHL, brush, pathCell, permitAt, openTown, permitAct } from '../world/permits';
import { isPermit } from '../core/papers';
import { closeList, openList } from '../ui/buildlist';
import { updatePlacing, signs, openSignText } from '../world/signs';
import { hpConfirm } from '../world/houses';
import { nearDrop, pickUp } from '../ui/inventory';
import { findNear, pickFindUp } from '../area/finds';
import { openModal } from '../ui/modals';
import { stopEmote } from './emotes';
import { keys } from '../core/keys';
import { ghostWhack, koHold, moveScale, swordAction, tooTired, aimSteer, climbCost, swimCost, fallHurt, ME, wearBlades, sendLook } from './combat';
import { knockFruit, eatFruit } from './fruit';
import { AREA, areaEdge, waterAt } from '../area/state';
import { sfx } from '../audio/sound';
import { climb, CLIMB, dropped, footing, holdY, leapUp, wall, PULL } from '../area/walk';
import { resolveHigh } from '../area/perch';
import { beside } from '../world/tops';
import { BERTH } from '../area/landing';
import { fishAct, fishing, myFloat } from './fishing';
import { catchStay, tapCatch } from './catch';
import { levelStay } from '../ui/levelup';
import { dropChar, slimChar } from './slim';
import { poleOf } from '../core/fish';
import { pace, RUN, SWIM } from '../core/pace';
import { boatJump, boatNear, getIn, rideAct, rideLabel, rideMe, riding } from '../area/boats';
import { justTalked, resting } from '../core/rest';
import { talkVillager, villagerNear } from '../town/villagers';
import { meetVisitor, visitorLabel, visitorNear } from '../world/visits';
import { keeperLabel, keeperNear, noBanker, serve } from '../town/village';
import { areaTarget, areaAct } from '../area/play';
import { feedLabel, feedNear, feedPet, petEats, meet, saveFor, wildBusy, wildLabel, wildNear } from './wild';
import { revive, reviveLabel, reviveNear } from './petfight';
import { helpUp } from './revive';
import { digHere, digLabel, digNear } from './fetch';
import { farmTarget } from './farm';
import { fireTarget } from './campfire';

/* ---------- player ---------- */
/* the world is a grid of 1 m cells: trees take a cell, a house takes 4 by 4 */
export const cellC=(v: number)=>Math.floor(v)+.5,HOUSE_CELLS=4;
export function makeMe(){if(wearBlades())sendLook();if(game.me)dropChar(game.me.c);const c=slimChar(buildChar(game.P.app,game.P.username||' '));setHeld(c,game.P.eq);scene.add(c.g);game.me={c,pos:game.me?game.me.pos:new THREE.Vector3(),yaw:game.me?game.me.yaw:0,jy:0,vy:0,land:0};c.g.position.copy(game.me.pos);c.g.rotation.y=game.me.yaw;if(!game.P.username&&c.tag)c.tag.visible=false}
/** How far out you can swim: as far as the boats go (hamilton 2026-12-29). What stops you is running out of energy. */
export const swimLimit=()=>boatEdge()-2;
// how far out Thomas goes: a few metres past the sand, stretched around the dock
export function shoreLimit(x: number,z: number){const R=SWIM_MAX*shapeF(Math.atan2(z,x)),d=dockUV(x,z);if(d&&d.u>0&&Math.abs(d.v)<5){const f=dockW(DOCK_L+2.2,d.v);return Math.max(R,Math.hypot(f.x,f.z))}for(const b of game.bridges){if(!b.pier)continue;/* and round a fishing dock */const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;if(u>-b.L/2&&Math.abs(v)<5){const e=b.L/2+2.2;return Math.max(R,Math.hypot(b.x+e*b.c+v*b.s,b.z-e*b.s+v*b.c))}}return R}
/* an area ends at its edge, except around the ship's dock, which can run out past it: there, whichever is nearer holds you */
function areaBounds(x: number,z: number): number[]{const E=areaEdge();
 if(AREA.doc?.sea&&Math.max(Math.abs(x),Math.abs(z))>E){/* past the edge there's only sea: swim out as far as the boats go, but not into the side of a hill */const m=game.me!.pos,F=boatEdge()-2;if(waterAt(x,z)-landY(x,z)>.55)return[clamp(x,-F,F),clamp(z,-F,F)];if(Math.max(Math.abs(m.x),Math.abs(m.z))>E+1)return[m.x,m.z]}
 const ax=clamp(x,-E,E),az=clamp(z,-E,E),L=AREA.land;if(!L||(ax===x&&az===z))return[ax,az];const dx=x-L.x,dz=z-L.z,u=clamp(dx*L.c-dz*L.s,-2,BERTH+4),v=clamp(dx*L.s+dz*L.c,-8,8),bx=L.x+u*L.c+v*L.s,bz=L.z-u*L.s+v*L.c;
 return Math.hypot(bx-x,bz-z)<Math.hypot(ax-x,az-z)?[bx,bz]:[ax,az]}
export function edge(x: number,z: number){if(x>ROOM.x-100)return[x,z];if(AREA.on)return areaBounds(x,z);if(onDock(x,z)||shipY(x,z)!=null||bridgeY(x,z)!=null)return[x,z];const d=Math.hypot(x,z),R=swimLimit();if(d<=R)return[x,z];return[x*R/d,z*R/d]}

export function baseY(o: any,dt: number){if(o.hang!=null){o.by=Math.min(o.hang,o.by+dt*7);if(o.by>=o.hang){o.hang=null;o.c.air=-1;o.land=.18}o.up=true;return o.by}
 const sw=o.c.swim,ty=sw?(AREA.on?waterAt(o.pos.x,o.pos.z):-.45)-.85*o.c.h+.1-(o.sink||0)+Math.sin(game.T*3+o.c.h*9)*.04:o.pos.x>ROOM.x-100?groundY(o.pos.x,o.pos.z):holdY(o,o.pos.x,o.pos.z,o.net?PULL:undefined);o.up=!sw&&o.pos.x<=ROOM.x-100&&(AREA.on?ty-footing(o.pos.x,o.pos.z)>.12:(o.up||o.jy>0)&&(ty-Math.max(groundY(o.pos.x,o.pos.z),-1.05)>.02||beside(o.pos.x,o.pos.z)));o.by=o.by===undefined?ty:lerp(o.by,ty,Math.min(1,dt*(sw?6:ty>o.by?16:12)));return o.by}
// First jump is a kick; jump again in the air for a double jump that flips
export function jump(){if(!game.me||game.me.hang!=null||game.mode!=='play'||game.me.c.swim||ME.wrap>0||ME.ko>0||game.P.eq==='camera'||game.hall||missionOn())return;if(riding()){boatJump();return}if(game.me.sit){standUp();return}if(game.mapOpen){closeMap();return}if(tooTired())return;/* exhausted: no jumping either */
 if(game.me.cl){const me=game.me;if((me.wx||0)*me.wallX!+(me.wz||0)*me.wallZ!>-1.5){if(leapUp(me))sfx('swish',.5,1.25);return}/* up the wall, for the energy climbing that far takes (hamilton 2027-01-02). Pulling away from it, you push off: out and away, not up */me.cl=false;me.regrab=.5;me.vy=4.5;me.jy=Math.max(me.jy,.001);me.dbl=true;me.wx=-me.wallX!*6;me.wz=-me.wallZ!*6;me.c.air=0;me.c.jst='flip';NET.fx(1,1);return}
 if(AREA.on&&!(game.me.jy>0)&&(game.me.slide||!game.me.up&&wall(game.me.pos.x,game.me.pos.z)))return;/* no footing on a steep slope: this is what let players hop up mountains (hamilton) */
 if(game.me.jy>0){if(game.me.dbl)return;game.me.dbl=true;game.me.vy=8.2;game.me.c.air=0;game.me.c.jst='flip';NET.fx(1,1);return}
 game.me.vy=8.5;game.me.jy=.001;game.me.dbl=false;game.me.c.air=0;game.me.c.jst='kick';stopEmote();NET.fx(1,0)}
export function resolve(x: number,z: number,r: number){for(const c of solidsNear(x,z)){const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz),m=r+c.r;if(d<m&&d>1e-4){x=c.x+dx/d*m;z=c.z+dz/d*m}}return[x,z]}
export function updateMe(dt: number){if(game.hall&&game.hall.phase==='meet'){hallMe(dt);return}if(rideMe(dt)){target=null;const act=$('#act'),t=rideLabel();if(t)act.textContent='Tap: '+t;act.classList.toggle('hide',!t);return}if(koHold(dt))return;let mx=0,mz=0;
 if(game.me!.sit){/* seated (hamilton): the walk keys / stick swing the over-the-shoulder camera; only the action button or jump stands you up */
  {let ax=0,az=0;if(keys.KeyA||keys.ArrowLeft)ax-=1;if(keys.KeyD||keys.ArrowRight)ax+=1;if(keys.KeyW||keys.ArrowUp)az-=1;if(keys.KeyS||keys.ArrowDown)az+=1;if(sticks.L){ax+=sticks.L.dx/50;az+=sticks.L.dy/50}
   const sc=game.me!.sc||(game.me!.sc={a:0,p:0}),k=game.touchMode?1.3:1.7;sc.a=clamp(sc.a-ax*dt*k,-2.5,2.5);sc.p=clamp(sc.p-az*dt*k*.6,-.35,.5)}
  if(!game.me!.sit.room.parent)standUp();else{const p=game.me!.sit;game.me!.pos.set(p.x,groundY(p.x,p.z),p.z);game.me!.yaw=p.yaw;if(!game.me!.c.emote||game.me!.c.emote.k!=='sit')game.me!.c.emote={k:'sit',t:0,seat:p.y,lie:!!p.lie};game.me!.c.swim=false;game.me!.c.g.position.copy(game.me!.pos);game.me!.c.g.rotation.y=game.me!.yaw;animChar(game.me!.c,dt,false,0);updateTarget();return}}
 if(keys.KeyW||keys.ArrowUp)mz-=1;if(keys.KeyS||keys.ArrowDown)mz+=1;if(keys.KeyA||keys.ArrowLeft)mx-=1;if(keys.KeyD||keys.ArrowRight)mx+=1;
 if(sticks.L){mx+=sticks.L.dx/50;mz+=sticks.L.dy/50}
 if(RACING.on&&RACING.hold)mx=mz=0;/* waiting for Go! */
 if(missionWas||penStay(Math.hypot(mx,mz))||stay(Math.hypot(mx,mz))||catchStay(Math.hypot(mx,mz))||levelStay(Math.hypot(mx,mz))){mx=mz=0}/* a tutorial talk holds you in place until it's read */
 let aiming=false;{/* drawing the bow: you can still walk (stick or WASD, a slow strafe); the arrow keys, a drag or the mouse aim (hamilton) */let ax=0,az=0;if(keys.ArrowLeft)ax-=1;if(keys.ArrowRight)ax+=1;if(keys.ArrowUp)az-=1;if(keys.ArrowDown)az+=1;
  if(aimSteer(dt,ax,az)){aiming=true;mx=mz=0;if(keys.KeyW)mz-=1;if(keys.KeyS)mz+=1;if(keys.KeyA)mx-=1;if(keys.KeyD)mx+=1;if(sticks.L){mx+=sticks.L.dx/50;mz+=sticks.L.dy/50}if(missionWas||inTalk())mx=mz=0}}
 {/* walk relative to the camera (it follows the way you run): up is always away from the camera */const l0=Math.hypot(mx,mz);
  if(game.me!.cl&&l0>=.15){/* on a wall the stick keeps meaning what it did when you grabbed on */}else if(game.indoor){view.inYaw=0;view.inS=null}else if(l0<.15){view.inYaw=view.yaw;view.inS=null}else{/* while you hold the stick, its frame eases round to match the camera (hamilton: smooth, no snap);
   a new direction catches up a little faster for a moment, so switching keys still feels like the screen */const sa=Math.atan2(mx,mz);if(view.inS==null||Math.abs(Math.atan2(Math.sin(sa-view.inS),Math.cos(sa-view.inS)))>.6)view.inFast=.35;view.inS=sa;
   view.inFast=Math.max(0,view.inFast-dt);const d=Math.atan2(Math.sin(view.yaw-view.inYaw),Math.cos(view.yaw-view.inYaw));view.inYaw+=d*(1-Math.exp(-Math.min(dt,.1)*(view.inFast>0?3:.7)))}}
 {const fy=game.indoor?0:view.inYaw,h0=Math.PI-fy;/* the bow's low camera: walk relative to where it looks, turning back to the usual frame as the camera eases home */const k=view.low>0?view.low*view.low*(3-2*view.low):0,h=h0+Math.atan2(Math.sin(view.aimYaw-h0),Math.cos(view.aimYaw-h0))*k,f=-mz,r=mx;if(Math.abs(h-Math.PI)>1e-6){mx=f*Math.sin(h)-r*Math.cos(h);mz=f*Math.cos(h)+r*Math.sin(h)}}
 if(ME.dizzy>0){mx=-mx;mz=-mz}/* a Capling's cloud turns you around (beastmagic.ts) */
 let len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len;len=1}
 /* a run builds up: you set off at a jog and gain momentum over a couple of seconds (core/pace.ts); a sharp turn costs some of it, and the moment you reach full speed a puff of dust kicks up behind you (hamilton) */
 const M0=game.me!,fast=keys.ShiftLeft&&!RACING.on?1.5:1;{const go=len>.15&&!M0.c.swim,v=Math.hypot(M0.wx||0,M0.wz||0);M0.runK=M0.c.swim?RUN.start:pace(M0.runK||RUN.start,go?len*fast:0,go&&v>1?(mx*M0.wx!+mz*M0.wz!)/(len*v):1,dt);
  if(M0.runK<.8)M0.dusted=false;else if(go&&M0.runK>=1&&!M0.dusted){M0.dusted=true;if(!game.indoor){const y=Math.atan2(M0.wx||0,M0.wz||0);for(let k=0;k<7;k++)kickUp(M0.pos.x-Math.sin(y)*.3,M0.pos.z-Math.cos(y)*.3,y,7)}}}
 const sp=(M0.c.swim?SWIM.speed*fast:len>0?RUN.top*Math.min(M0.runK,len*fast)/len:0)*moveScale()*(RACING.on?RACING.k:1);{/* ease into and out of a run instead of starting at full speed */const ka=1-Math.exp(-dt*(ME.oil>0?1.3:len>.15?11:14)/* you slide on Klonk's oil */);game.me!.wx=lerp(game.me!.wx||0,mx*sp,ka);game.me!.wz=lerp(game.me!.wz||0,mz*sp,ka)}let sx=game.me!.wx*dt,sz=game.me!.wz*dt;
 if(game.P.eq==='camera'){if(game.me!.c.camT>1.2){const k=game.touchMode?.4:1;/* gentler on phones */game.me!.yaw-=mx*dt*1.5*k;view.camPitch=clamp(view.camPitch-mz*dt*k,-.55,.5)}sx=sz=0;len=0;game.me!.wx=game.me!.wz=0}// camera out: you stand still; the stick pans and tilts
 // soft shoreline: walking outward slows down over the last stretch of sand, so you glide along the edge instead of hitting a wall
 {const x=game.me!.pos.x,z=game.me!.pos.z,d=Math.hypot(x,z);if(!game.indoor&&!AREA.on&&d>1&&!onDock(x+sx,z+sz)&&shipY(x+sx,z+sz)==null&&shipY(x,z)==null&&bridgeY(x+sx,z+sz)==null&&bridgeY(x,z)==null){const Re=swimLimit(),soft=2.2,ux=x/d,uz=z/d,out=sx*ux+sz*uz;
  if(out>0&&d>Re-soft){let k=clamp((Re-d)/soft,0,1);k=k*k*(3-2*k);sx-=ux*out*(1-k);sz-=uz*out*(1-k)}}}
 let nx=game.me!.pos.x+sx,nz=game.me!.pos.z+sz;{const m=game.me!;[nx,nz]=!game.indoor&&(m.jy>0||m.vy>0||m.up)?resolveHigh(nx,nz,.42,(m.by??m.pos.y)+Math.max(0,m.jy),m.jy>0):resolve(nx,nz,.42);if(onDeck(m.pos.x,m.pos.z))[nx,nz]=MOOR.inside(nx,nz);/* the ship is out: there's nothing to step onto */else if(MOOR.away&&shipY(nx,nz)!=null&&shipY(m.pos.x,m.pos.z)==null&&!onDock(nx,nz)){nx=m.pos.x;nz=m.pos.z}}
 [nx,nz]=edge(nx,nz);if(game.indoor)[nx,nz]=roomClamp(nx,nz);else{const me=game.me!;[nx,nz]=climb(me,nx,nz,dt,len>.15&&!game.mapOpen,!tooTired()&&!ME.aiming&&game.P.eq!=='camera');/* hills, cliffs, steps and ledges */if(me.rise)climbCost(me.rise/CLIMB.up,true);else if(me.cl)climbCost(dt,!!me.clM);me.c.climbJ=me.leap!>0;if(!!me.c.climb!==!!me.cl){/* what your body shows, not what me.cl was a moment ago: a blow or a push off lets go of the wall before this runs (hamilton 2027-01-02) */me.c.climb=!!me.cl;NET.fx(14,me.cl?1:0);if(me.cl){me.wx=me.wz=0;me.c.air=-1;me.c.act=null;stopEmote()}}me.c.climbM=!!me.clM}
 if(game.mapOpen){// the stick / arrow keys look around the map instead of walking
  if(len>.15){mapLook.on=true;mapLook.x=clamp(mapLook.x+mx*dt*1.1,-1,1);mapLook.y=clamp(mapLook.y+mz*dt*1.1,-1,1)}nx=game.me!.pos.x;nz=game.me!.pos.z;len=0;mx=mz=0;game.me!.wx=game.me!.wz=0}
 game.me!.pos.x=nx;game.me!.pos.z=nz;const moving=len>.15||Math.hypot(game.me!.wx,game.me!.wz)>1;if(moving&&game.me!.c.emote)stopEmote();if(moving&&game.thomas&&game.thomas.talk>0&&game.thomas.talk<TALK-.4){game.thomas.talk=0;game.thomas.pages=null;$('#bubble').classList.add('hide')}
 if(!game.me!.c.act&&game.me!.comboQ&&!game.me!.c.swD){game.me!.comboQ=false;swingAxe()}
 // jump
 if(game.me!.jy>0||game.me!.vy>0){game.me!.vy-=26*dt;game.me!.jy=Math.max(0,game.me!.jy+game.me!.vy*dt);if(game.me!.jy===0){game.me!.sl=Math.max(0,-game.me!.vy!)*.6;game.me!.vy=0;game.me!.land=.18;game.me!.c.air=-1;game.me!.dbl=false}}
 const sw=isSwim(nx,nz)&&!(game.me!.jy>0)&&!game.me!.up;if(sw&&!game.me!.c.swim){stopEmote();closeMap();splash(nx,nz,8)}if(!sw&&game.me!.c.swim)splash(nx,nz,5);game.me!.c.swim=sw;game.me!.c.swimMove=moving;swimCost(dt,sw,len>.15,fast>1);
 if(sw&&moving){game.me!.spl=(game.me!.spl||0)-dt;if(game.me!.spl<=0){game.me!.spl=.35;splash(nx,nz,3)}}
 game.me!.pos.y=baseY(game.me,dt)+game.me!.jy;
 if(AREA.on){const d=dropped(game.me);if(d)fallHurt(d)}
 // face where you walk
 if(game.mapOpen&&!moving){let dy=Math.PI-game.me!.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));game.me!.yaw+=dy*Math.min(1,dt*8)}
 const lk=ME.lockF;/* locked on: you face them whichever way you run, standing still and in the air too, until you let go or they're beaten (hamilton) */
 if((lk||len>.15)&&game.P.eq!=='camera'&&!aiming&&!(lk&&game.mapOpen)){const ty=lk?Math.atan2(lk.pos.x-game.me!.pos.x,lk.pos.z-game.me!.pos.z):Math.atan2(mx,mz);/* only steer while you're pushing: easing to a stop keeps your facing */let dy=ty-game.me!.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));game.me!.yaw+=dy*Math.min(1,dt*14)}
 {const f=len>.15||lk||game.mapOpen?null:myFloat();if(f){/* standing still with your line out: you watch your float */const d=Math.atan2(f.x-game.me!.pos.x,f.z-game.me!.pos.z)-game.me!.yaw;game.me!.yaw+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*8)}}
 if(game.me!.cl){const w=Math.atan2(game.me!.wallX!,game.me!.wallZ!);game.me!.yaw+=Math.atan2(Math.sin(w-game.me!.yaw),Math.cos(w-game.me!.yaw))*Math.min(1,dt*12);game.me!.c.climbS=game.me!.wallS}/* chest to the wall */
 game.me!.c.g.position.copy(game.me!.pos);game.me!.c.g.rotation.y=game.me!.yaw;game.me!.c.runner=true;animChar(game.me!.c,dt,moving&&game.me!.jy===0&&!game.me!.cl,len);
 if(game.me!.land>0){game.me!.land-=dt;const k=Math.sin(game.me!.land/.18*Math.PI)*.05;game.me!.c.g.scale.set(1+k,1-k,1+k)}else game.me!.c.g.scale.set(1,1,1);
 /* XP only comes from combat (not in the game yet), so walking gives none */
 updateTarget()}
export let target: any=null;
export function updateTarget(){target=null;updatePathHL();const act=$('#act'),k='Tap: ';
 if(fishing()){act.textContent=k+'reel in';act.classList.remove('hide');return}/* your line is out: the button is for that, whoever you walk past */
 const found=game.placing||game.hp||isPermit(game.P.eq)||riding()?null:findNear(),reach=()=>{target={find:found!.q,nohit:true};act.textContent=k+'pick up '+found!.name;act.classList.remove('hide')};
 if(found&&found.d<.8){reach();return}/* right at your feet: before anyone standing by */
 if(!game.placing&&!game.hp&&reviveNear()){target={revive:true,nohit:true};act.textContent=k+reviveLabel();act.classList.remove('hide');return}
 if(!game.placing&&!game.hp&&digNear()){target={dig:true,nohit:true};act.textContent=k+digLabel();act.classList.remove('hide');return}
 if(AREA.on){const t=areaTarget();if(t){target=t;act.textContent=k+t.label;act.classList.remove('hide');return}}
 if(!AREA.on&&!game.indoor&&!game.hp&&!game.placing&&!isPermit(game.P.eq)){const b=boatNear();if(b&&b.d<1.5){target={boat:b.b,nohit:true};act.textContent=k+(b.b.who.length?'hop in':'drive the boat');act.classList.remove('hide');return}}
 {const t=samTarget()||(isPermit(game.P.eq)?null:standTarget()||caveTarget());if(t){target=t;act.textContent=k+t.label;act.classList.remove('hide');return}}
 {const n=keeperNear();if(n){target={vil:n,keeper:true,nohit:true};act.textContent=k+keeperLabel();act.classList.remove('hide');return}}
 if(!isPermit(game.P.eq)&&visitorNear()){target={vil:visitorNear(),visitor:true,nohit:true};act.textContent=k+visitorLabel();act.classList.remove('hide');return}
 {const w=villagerNear();if(w&&!(isPermit(game.P.eq)&&!game.hp)&&!homeDoorNear()){target={vil:w,nohit:true};act.textContent=k+'talk to '+w.name;act.classList.remove('hide');return}}
 if(game.placing){updatePlacing();act.textContent=game.placing.ok?k+'put sign here':'Can\'t put a sign here';act.classList.remove('hide');return}
 if(!game.indoor){/* doors win over a chat (hamilton): no talking to Thomas by accident on the doorstep. And over a permit in your hand: going in puts it away */
  if(game.townhall&&atHallDoor(game.me!.pos)){target=game.townhall;act.textContent=k+'enter town hall';act.classList.remove('hide');return}
  const d=homeDoorNear();if(d){target={door:true,h:d};act.textContent=k+(d.shop?'enter '+d.lab.textContent:isPublic(d.npc)?'enter '+npcInfo(d.npc).what:'enter home');act.classList.remove('hide');return}}
 if(game.thomas&&!(game.thomas.flee>0)&&!resting(game.thomas.c)&&Math.hypot(game.thomas.pos.x-game.me!.pos.x,game.thomas.pos.z-game.me!.pos.z)<2.4){target=game.thomas;act.textContent=k+'talk to Thomas';act.classList.remove('hide');return}
 if(isPermit(game.P.eq)&&!game.hp&&!game.indoor){const q=brush();if(!q||game.list){target={list:true,nohit:true};act.textContent=k+(game.list?'close the list':'pick what to build');act.classList.toggle('hide',game.touchMode);return}const c=pathCell(),st: any=permitAt(q,c);target={pathTile:true,nohit:true,c,has:!!st.has,why:st.why||''};act.textContent=st.has?k+(q.sh?'dig up':'remove'):st.why?st.why:k+(q.tr&&q.tr!=='rock'?'plant':'place');act.classList.toggle('hide',game.touchMode||!!st.hush);return}/* phones tap the ground itself */
 if(game.townhall&&atHallDoor(game.me!.pos)){target=game.townhall;act.textContent=k+'enter town hall';act.classList.remove('hide');return}
 if(game.indoor&&game.RM===HALLR&&Math.hypot(game.me!.pos.x-(HALLR.x-HALLR.W/2+1.1),game.me!.pos.z-(HALLR.z+HALL_BOARD_Z))<1.9){target={board:true,nohit:true};act.textContent=k+'notice board';act.classList.remove('hide');return}
 if(game.indoor&&game.RM===HALLR&&Math.hypot(game.me!.pos.x-(HALLR.x+HALL_EASEL.x-1),game.me!.pos.z-(HALLR.z+HALL_EASEL.z))<1.4){target={easel:true,nohit:true};act.textContent=k+'paint the flag';act.classList.remove('hide');return}
 if(game.indoor&&game.RM===HALLR&&Math.hypot(game.me!.pos.x-(HALLR.x+HALL_DESK.x),game.me!.pos.z-(HALLR.z+HALL_DESK.z+1.2))<1.9){target={desk:true,nohit:true};act.textContent=k+'permit desk';act.classList.remove('hide');return}
 if(atCounter()&&!game.me!.sit){target={bank:true,nohit:true};act.textContent=k+'look for the banker';/* nobody's behind the counter, or keeperNear had them: no records without one (hamilton 2026-12-28) */act.classList.remove('hide');return}
 if(!game.me!.sit){const n=shelterSpot(),t=n===null?'':shelterLabel(n);if(t){target={stall:n,nohit:true};act.textContent=k+t;act.classList.remove('hide');return}}
 if(!game.me!.sit){const t=museumTarget();if(t){target=t;act.textContent=k+t.label;act.classList.remove('hide');return}}
 if(!game.me!.sit&&chestNear()){target={chest:true,nohit:true};act.textContent=k+'open your chest';act.classList.remove('hide');return}
 if(game.me!.sit){target={stand:true,nohit:true};act.textContent=k+(game.me!.sit.lie?'get up':'stand up');act.classList.remove('hide');return}
 {const p=seatNear();if(p){target={seat:p,nohit:true};act.textContent=k+(p.lie?'lie down':'sit down');act.classList.remove('hide');return}}
 const feed=()=>{target={feed:true,nohit:true};act.textContent=(petEats()?'':k)+feedLabel();act.classList.remove('hide')};/* holding fruit beside your own animal (hamilton 2027-01-02) */
 if(game.indoor){if(feedNear()){feed();return}target=null;act.classList.add('hide');return}
 {const d=homeDoorNear();if(d){target={door:true,h:d};act.textContent=k+(isPublic(d.npc)?'enter '+npcInfo(d.npc).what:'enter home');act.classList.remove('hide');return}}
 {const t=farmTarget()||fireTarget();if(t){target=t;act.textContent=k+t.label;act.classList.remove('hide');return}}/* the garden, and a campfire at home */
 if(mailbox&&!mailbox.off&&Math.hypot(mailbox.x-game.me!.pos.x,mailbox.z-game.me!.pos.z)<2.3){target=mailbox;act.textContent=k+'check mail';act.classList.remove('hide');return}
 if(found){reach();return}
 {const w=wildNear();if(w){target={wild:w,nohit:true};act.textContent=(wildBusy(w)?'':k)+wildLabel(w);act.classList.remove('hide');return}}
 if(feedNear()){feed();return}/* after a wild one: they come first */
 let best=null,bd=2.6;for(const g of signs){const d=Math.hypot(g.x-game.me!.pos.x,g.z-game.me!.pos.z);if(d<bd){bd=d;best=g}}
 if(!best){bd=2.6;for(const t of game.trees){const d=Math.hypot(t.x-game.me!.pos.x,t.z-game.me!.pos.z);if(d<bd){bd=d;best=t}}}
 target=best;if(best){act.textContent=k+(best.sign?'edit or remove sign':game.P.eq==='axe'?'whack tree':'shake tree');act.classList.remove('hide')}
 else if(game.P.eq==='axe'){act.textContent=k+'swing stick';act.classList.remove('hide')}else act.classList.add('hide')}
$('#act').addEventListener('click',()=>doAction());
export function shakeTree(t: any){t.shake=.6}
let savedAt=-9;
export function doAction(){if(game.mode!=='play'||!game.me||game.paused)return;if(missionOn()){talkThomas();return}if(tapCatch())return;if(game.hall)return;if(game.hp){hpConfirm();return}if(game.mapOpen){closeMap();return}if(riding()){rideAct();return}
 if(ME.ko>0||helpUp())return;/* a friend who's down comes before anything else */
 if(target&&target.revive){revive();return}/* first of all, even with enemies about: there isn't long */
 if(fishing()){fishAct();return}
 if(target&&target.boat){getIn(target.boat);return}
 if(justTalked())return;
 if(ghostWhack())return;
 if(swordAction(!!(target&&(target.area||target.find||target.dig||target.vil||target.wild||!target.nohit&&!target.sign&&(target.cat||target.door||target.townhall||target.mail||target.seat||target.stand||target.board||target.desk||target.bank||target.chest||target.stall!==undefined)))))return;/* sword out: the action button swings it */
 if(target&&target.find){pickFindUp(target.find);return}
 if(target&&target.dig){digHere();return}
 if(target&&target.area){areaAct(target);return}
 if(target&&target.keeper&&game.P.eq!=='camera'){serve();return}
 if(target&&target.visitor&&game.P.eq!=='camera'){meetVisitor();return}
 if(target&&target.vil&&game.P.eq!=='camera'){talkVillager(target.vil);return}
 {const dp=nearDrop();if(dp&&!(game.P.eq==='camera'&&game.me.c.camT>2.1)){pickUp(dp);return}}/* camera held but not raised still picks things up */
 if(target&&target.wild&&game.P.eq!=='camera'){meet(target.wild);return}
 if(poleOf(game.P.eq)&&!game.indoor){fishAct();return}/* a pole in your hands: cast, hook, reel in */
 if(game.P.eq==='camera'){snap();return}
 if(target&&target.feed){feedPet();return}
 if(game.P.eq==='fruit'&&!(target&&(target.door||target.townhall||target.mail||target.seat||target.stand))){const w=saveFor();if(w){if(game.T-savedAt>2.5||game.T<savedAt){savedAt=game.T;toast(`This fruit is for the ${w}. Let it come to you`)}return}eatFruit();return}/* holding fruit: eat one, unless there's a wild animal to give it to (hamilton 2026-12-29) */
 if(target&&target.mail){openMailbox();return}
 if(target&&target.townhall){enterHome(game.townhall);return}
 if(target&&target.desk){openTown();return}
 if(target&&target.bank){noBanker();return}
 if(target&&target.chest){openChest();return}
 if(target&&target.stall!==undefined){shelterAct(target.stall);return}
 if(target&&target.easel){openFlag();return}
 if(target&&target.board){openBoard();return}
 if(target&&target.stand){standUp();return}
 if(target&&target.seat){sitAt(target.seat);return}
 if(target&&target.door){if(target.h.shop||isPublic(target.h.npc))enterHome(target.h);else askEnter(target.h);return}
 if(target&&target.list){if(!game.list)openList();else if(game.pick)closeList();return}
 if(target&&target.pathTile){permitAct(brush(),target.c,target.has?'remove':'add');return}/* (Thomas has a .path of his own: his walking route) */
 if(target&&target.cat){talkThomas();return}
 if(game.placing){if(!game.placing.ok){toast('Can\'t put a sign there');return}game.signEdit={x:game.placing.x,z:game.placing.z,rot:game.placing.rot};openSignText('');return}
 if(target&&target.sign){game.signEdit={sign:target};$('#soText').textContent=target.text;openModal('mSignOpt');return}
 if(game.P.eq==='axe'){swingAxe();return}
 if(game.me.c.act)return;
 const t=target&&!target.sign&&!target.nohit?target:null;stopEmote();
 startAct(game.me.c,'whack',()=>{if(t)hitTree(t)});NET.fx(4)}
export function hitTree(t: any){shakeTree(t);knockFruit(t);NET.fx(3,game.trees.indexOf(t));if(t.rest<=0){t.rest=20}}
// Axe: press again during a swing to chain a 3-hit combo (slash, spinning sweep, leap slam)
export function swingAxe(){const a=game.me!.c.act;if(a){if(a.k.startsWith('axe')&&a.t>a.dur*.45)game.me!.comboQ=true;return}stopEmote();
 const chain=performance.now()-(game.me!.c.lastEnd||0)<450&&game.me!.lastAxe;const n=chain?game.me!.lastAxe!%3+1:1;game.me!.lastAxe=n;
 const t=target&&!target.sign&&!target.cat&&!target.nohit?target:null;
 startAct(game.me!.c,'axe'+n,()=>{const me=game.me!;popBirds(me.pos.x+Math.sin(me.yaw)*1.2,me.pos.y+.8,me.pos.z+Math.cos(me.yaw)*1.2,1.6);if(t)hitTree(t);if(n===3)view.camShake=.35});NET.fx(5,n)}
