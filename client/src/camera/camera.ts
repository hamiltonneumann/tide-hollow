// The camera: following you outdoors, the shots for rooms, seats and the town meeting, and the title screen (world/crew.ts). Fading out whatever stands between the camera and you is in seethrough.ts.
// Moved out of main.ts unchanged (migration phase 2); strict types come in a later pass.
import { atHallDoor } from '../world/townhall';
import { inFront } from '../core/plot';
import * as THREE from 'three';
import { clamp, lerp } from '../core/util';
import { ease, put, spring, TURN, turnTo, type Spring } from '../core/smooth';
import { game } from '../core/state';
import { gW } from '../core/screen';
import { sticks } from '../core/input';
import { stage } from '../render/stage';
import { view } from './view';
import { MAPW, MAPH, mapLook } from '../ui/map';
import { HALLR,MUSR,SHOPR, groundY, onDock } from '../world/terrain';
import { permitOut } from '../ui/buildlist';
import { homeDoorNear } from '../world/rooms';
import { updateFade } from './seethrough';
import { crewCam } from '../world/crew';
import { AREA } from '../area/state';
import { isDelve } from '../core/delve';
import { closeIn } from './talkcam';
import { penCam } from './pencam';
import { myFloat } from '../entities/fishing';


export const sm=(t: number)=>t*t*(3-2*t),V2=new THREE.Vector3();
export const camF: {x:number,y:number,z:number,vx:number,vz:number,on:boolean,top?:number,[k:string]:any}={x:0,y:0,z:0,vx:0,vz:0,on:false};
export const CL=new THREE.Vector3(),camT=new THREE.Vector3(),camL=new THREE.Vector3(),QM=new THREE.Quaternion(),V3=new THREE.Vector3(),V4=new THREE.Vector3();
/** The shot, and after a cutscene a glide from its last picture to the game's own view. */
export function updateCam(dt: number){aimCam(dt);const g=view.glide;if(!g||view.film)return;if(game.mode!=='play'||(g.t+=dt)>(g.len||1.4)){view.glide=null;return}
 const k=sm(g.t/(g.len||1.4)),c=stage.cam;c.position.lerpVectors(g.p,camT,k);QM.copy(c.quaternion);c.quaternion.slerpQuaternions(g.q,QM,k)}
function aimCam(dt: number){updateFade(dt);{const on=!!game.indoor&&game.mode==='play'&&!!game.me&&(game.P.eq==='camera'&&game.me.c.camT>2.1||!!game.me.sit&&!(game.hall&&game.hall.phase==='meet')&&camInRoom()||(closeIn()||!!view.pen)&&camInRoom());/* only once you look through the lens, sit down or talk to somebody (the seated camera sees all around), and only once the camera is inside the room: while it glides down to your seat it would otherwise see the ceiling from outside */for(const g of[game.roomG,game.hallG,game.shopG,game.museumG])if(g&&g.userData.shut)g.userData.shut.visible=on&&g.parent&&(g===(game.RM===HALLR?game.hallG:game.RM===SHOPR?game.shopG:game.RM===MUSR?game.museumG:game.roomG))}{const sh=!game.indoor;if(stage.sun.castShadow!==sh)stage.sun.castShadow=sh}/* no sun shadows inside homes (hamilton: glitchy) */camPrev=camMode;camMode='';if(game.indoor&&!view.film&&game.me&&game.mode==='play'&&game.P.eq!=='camera'&&!(game.hall&&game.hall.phase==='meet')){indoorCam(dt);return}if(game.me&&game.me.sit&&game.mode==='play'&&game.P.eq!=='camera'&&!(game.hall&&game.hall.phase==='meet')){seatCam(dt);return}
 if(stage.cam.view&&stage.cam.view.enabled)stage.cam.clearViewOffset();/* the title and the talk shots (talkcam.ts) slide the picture aside; undo it after */
 if(!Number.isFinite(stage.cam.position.x+stage.cam.position.y+stage.cam.position.z))stage.cam.position.set(0,30,58);/* never let a bad number blank the screen for good */
 if(game.mode==='maker'){if(view.maker)view.maker(stage.cam,dt);return}
 if(game.mode==='title'){if(crewCam(dt))return;const a=game.T*.06;camT.set(Math.cos(a)*58,30,Math.sin(a)*58);stage.cam.position.lerp(camT,1-Math.exp(-dt*2));stage.cam.lookAt(0,0,0);return}
 if(game.mode==='intro')return;
 if(view.film){view.film(stage.cam);return}
 if(game.hall&&game.hall.phase==='meet'&&game.mode==='play'&&game.me){hallCam(dt);return}
 if(game.mode==='custom'){const p=game.me!.pos,h=game.me!.c.h,dist=4.6;const half=dist*Math.tan(stage.cam.fov*Math.PI/360)*stage.cam.aspect;const off=gW()>700?half*.48:half*.42;
  camT.set(p.x,p.y+1.02*h,p.z+dist);camL.set(p.x+off,p.y+.8*h,p.z);stage.cam.position.lerp(camT,1-Math.exp(-dt*5));stage.cam.lookAt(camL);
  if(!dragging())game.me!.c.g.rotation.y=lerp(game.me!.c.g.rotation.y,game.cYaw,.1);return}
 if(game.mapOpen&&game.me!.c.mapG&&game.me!.c.mapW>.35){const f=game.me!.c.mapG.userData.face;f.getWorldPosition(camL);V2.set(0,0,1).applyQuaternion(f.getWorldQuaternion(QM));
  const d=(MAPH*.5)/Math.tan(stage.cam.fov*Math.PI/360)/.84,dw=(MAPW*.5)/Math.tan(stage.cam.fov*Math.PI/360)/stage.cam.aspect/.9;mapLook.k=lerp(mapLook.k,mapLook.on?1:0,Math.min(1,dt*4));const q=QM,k=mapLook.k;V3.set(1,0,0).applyQuaternion(q);V4.set(0,1,0).applyQuaternion(q);
  camL.addScaledVector(V3,mapLook.x*MAPW*.3*k).addScaledVector(V4,-mapLook.y*MAPH*.3*k);// look around: pan and lean in closer
  camT.copy(camL).addScaledVector(V2,Math.max(d,dw)*(1-.42*k));
  stage.cam.position.lerp(camT,1-Math.exp(-dt*4.5));stage.cam.lookAt(camL);return}
 if(game.P.eq==='camera'&&game.me&&game.me.c.camT>1.35){game.me.c.head.getWorldPosition(V2);const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),cp=Math.cos(view.camPitch);camT.set(V2.x+fx*.35,V2.y+.05,V2.z+fz*.35);
  const k=game.me.c.camT<2.6?1-Math.exp(-dt*3.2):1-Math.exp(-dt*12);{const tf=view.baseFov/view.camZoom;if(Math.abs(stage.cam.fov-tf)>.01){stage.cam.fov=lerp(stage.cam.fov,tf,Math.min(1,dt*8));stage.cam.updateProjectionMatrix()}}
  stage.cam.position.lerp(camT,k);// glides in slowly the first time, then stays locked to the eye
  camL.set(camT.x+fx*6*cp,camT.y+6*Math.sin(view.camPitch)-.25,camT.z+fz*6*cp);V4.copy(camL);if(game.me.c.camT<2.6){CL.lerp(V4,k)}else CL.copy(V4);stage.cam.lookAt(CL);return}
 CL.copy(game.me?game.me.pos:V4);if(Math.abs(stage.cam.fov-view.baseFov)>.01){stage.cam.fov=view.baseFov;stage.cam.updateProjectionMatrix()}
 const p=game.me!.pos;const far=stage.cam.aspect<1.4?1.25:1;{/* soft follow: a damped spring trails you a little and eases in and out, leaning slightly ahead of where you run */const F=camF,lx=p.x+(game.me!.wx||0)*.2,lz=p.z+(game.me!.wz||0)*.2;if(!F.on||Math.hypot(F.x-lx,F.z-lz)>9){F.x=lx;F.z=lz;F.y=p.y;F.vx=F.vz=0;F.on=true}const om=4.5,n=Math.ceil(Math.min(dt,.25)/.02),e=Math.min(dt,.25)/n;for(let i=0;i<n;i++)for(const k of['x','z']){const vk='v'+k,t=k==='x'?lx:lz,acc=om*om*(t-F[k])-2*om*F[vk];F[vk]+=acc*e;F[k]+=F[vk]*e}F.y=lerp(F.y,p.y,1-Math.exp(-dt*3))}camF.top=lerp(camF.top||0,game.hp||game.placing||permitOut()?1:0,1-Math.exp(-dt*4));const tp=camF.top;/* placing a house or object: ease up high so you can see the ground grid, from the side you were already looking from */camT.set(camF.x,camF.y+lerp(6.5,13.5,tp)*far,camF.z+lerp(10.5,9.6,tp)*far);camL.set(camF.x,camF.y+.6*tp,camF.z);
 followYaw(dt);view.lockK=clamp(view.lockK+(view.lock?dt/.5:-dt/.8),0,1);const snap=view.camSnap;{/* locked on: frame the pair, looking at the point between you, pulled back a little when they're far. It's on springs, so going on to the next enemy, one that's thrown back, and letting go all glide */const L=view.lock,dx=L?L.x-p.x:0,dz=L?L.z-p.z:0;
  slide(PAIR,[dx*.45,dz*.45,0,clamp((Math.hypot(dx,dz)-4)/14,0,.45)],5,dt,snap);frame(PAIR)}
 {/* your line is out: look a little further ahead and from further back, so the float and its "!" stay in the picture however far you walk from it */const f=myFloat();castK=clamp(castK+(f?dt/.9:-dt/.9),0,1);if(f){CAST.x=(f.x-p.x)*.2;CAST.z=(f.z-p.z)*.2;CAST.out=clamp((Math.hypot(f.x-p.x,f.z-p.z)-6)*.035,0,.5)}if(castK>0){const k=sm(castK),out=1+CAST.out*k;for(const v of[camL,camT]){v.x+=CAST.x*k;v.z+=CAST.z*k}camT.set(camL.x+(camT.x-camL.x)*out,camL.y+(camT.y-camL.y)*out,camL.z+(camT.z-camL.z)*out)}}
 {/* a boss: further back, looking a little toward it and up */const B=view.big;slide(BOSS,B?[clamp((B.x-p.x)*.3,-3,3),clamp((B.z-p.z)*.3,-3,3),B.h*.22,.25+B.h*.12]:[0,0,0,0],3.5,dt,snap);frame(BOSS)}
 {const a=view.yaw;if(Math.abs(a)>1e-4){const ox=camT.x-camL.x,oz=camT.z-camL.z,c=Math.cos(a),sn=Math.sin(a);camT.x=camL.x+ox*c-oz*sn;camT.z=camL.z+ox*sn+oz*c}}
 {/* a drag's tilt (hamilton): raise or lower the camera around you; running eases it home, like the follow rules */const me=game.me!;if(Math.hypot(me.wx||0,me.wz||0)>1.5&&performance.now()-view.dragT>400)view.tilt*=Math.exp(-Math.min(dt,.1)*.5);
  const tilt=view.tilt*(1-tp)*(1-sm(view.lockK));/* up high to build, however low you were looking */if(Math.abs(tilt)>1e-3){const hy=camT.y-camL.y;camT.y=camL.y+hy*(1+tilt*.9);const k=1-Math.max(0,tilt)*.25,ox=camT.x-camL.x,oz=camT.z-camL.z;camT.x=camL.x+ox*k;camT.z=camL.z+oz*k}}
 camMods(dt,far,tp);if(view.low>.001&&!game.indoor){/* the bow: blend toward a low camera over your left shoulder (the bow hand), looking where you aim */
  const lk=sm(view.low),h=view.aimYaw,fx=Math.sin(h),fz=Math.cos(h),rx=-Math.cos(h),rz=Math.sin(h),a=sm(view.aim),cp=Math.cos(view.aimPitch),sp=Math.sin(view.aimPitch);
  const D=lerp(3.4,2.4,a),Hh=lerp(1.8,1.12,a)-sp*1.1*a,side=-lerp(.35,.85,a);
  LT.set(p.x-fx*D*cp+rx*side,p.y+Hh,p.z-fz*D*cp+rz*side);LL.set(p.x+fx*14*cp+rx*side*.5,p.y+1.4+14*sp,p.z+fz*14*cp+rz*side*.5);
  camT.lerp(LT,lk);camL.lerp(LL,lk)}if(AREA.on)overHills(camT,camL,dt,snap);stage.cam.position.lerp(camT,view.camSnap?1:1-Math.exp(-dt*lerp(10,18,sm(view.aim))));view.camSnap=false;/* lower, looking across the island (hamilton's tuning, 2026-12-06) */
 shake(dt);stage.cam.lookAt(camL);if(view.hook)view.hook(stage.cam)}
/* in an area the ground can rise between the camera and you: lift the camera until it sees over the top */
function overHills(C: THREE.Vector3,T: THREE.Vector3,dt: number,snap: boolean){if(isDelve(AREA.id)){closer(C,T,dt,snap);return}let up=0;for(let i=0;i<=8;i++){const t=i/8*.85,x=C.x+(T.x-C.x)*t,z=C.z+(T.z-C.z)*t,y=C.y+(T.y-C.y)*t,need=groundY(x,z)+1.1*(1-t)+.25-y;if(need>0)up=Math.max(up,need/(1-t))}up=Math.min(up,16);WAY.up=snap?up:lerp(WAY.up,up,1-Math.exp(-dt*(up>WAY.up?12:3)));C.y+=WAY.up}
/* down in the dungeon the rock is too high to see over: the camera comes in close instead, and up a little, until nothing is in between */
function closer(C: THREE.Vector3,T: THREE.Vector3,dt: number,snap: boolean){let k=1;for(let i=3;i<=20;i++){const t=i/20;if(groundY(T.x+(C.x-T.x)*t,T.z+(C.z-T.z)*t)+.4>T.y+(C.y-T.y)*t){k=Math.max(.4,t-.08);break}}k=WAY.k=snap?k:lerp(WAY.k,k,1-Math.exp(-dt*(k<WAY.k?12:2.5)));/* in quickly, back out slowly: walking past a pillar doesn't make it pump */if(k<.999){C.lerpVectors(T,C,k);C.y+=(1-k)*2.6}}
const WAY={up:0,k:1};
/** A shift of the whole shot (across, along, up) and how much further back it stands, each on a spring. */
type Shift=[Spring,Spring,Spring,Spring];
const PAIR: Shift=[spring(),spring(),spring(),spring()],BOSS: Shift=[spring(),spring(),spring(),spring()];
function slide(S: Shift,to: number[],speed: number,dt: number,snap: boolean){S.forEach((q,i)=>snap?put(q,to[i]):ease(q,to[i],speed,dt))}
function frame(S: Shift){const x=S[0].v,z=S[1].v,y=S[2].v,out=1+S[3].v;camL.x+=x;camL.y+=y;camL.z+=z;camT.x+=x;camT.y+=y;camT.z+=z;camT.set(camL.x+(camT.x-camL.x)*out,camL.y+(camT.y-camL.y)*out,camL.z+(camT.z-camL.z)*out)}
/** A blow rocks the picture: a quick soft sway that swells and dies away, not a new random spot every frame. */
const SHAKE={k:0,t:0};
function shake(dt: number){view.camShake=Math.max(0,view.camShake-dt);SHAKE.k=lerp(SHAKE.k,view.camShake,1-Math.exp(-dt*22));if(SHAKE.k<.002){SHAKE.k=SHAKE.t=0;return}SHAKE.t+=dt;const k=SHAKE.k*.3;camL.x+=Math.sin(SHAKE.t*33)*k;camL.y+=Math.sin(SHAKE.t*41)*k}
export const dragging=()=>false;
export const angWrap=(a: number)=>Math.atan2(Math.sin(a),Math.cos(a));
/* the player leads (hamilton): as you run, the camera swings gently round behind the way you're heading.
   It never whips: it turns at most ~50 degrees a second (~35 while you run back toward it).
   Building keeps whatever angle you had (hamilton 2026-12-29): the camera only goes up high, and stays that way round until you put the permit away.
   view.yaw 0 is the usual view (camera south of you, looking north); positive turns the camera's view to the right. */
export function followYaw(dt: number){const me=game.me!,vx=me.wx||0,vz=me.wz||0,spd=Math.hypot(vx,vz);dt=Math.min(dt,.1);
 const turn=(want: number)=>{/* its speed eases too, so it never starts or stops with a jerk */spin+=(want-spin)*(1-Math.exp(-dt*TURN.grip));if(Math.abs(spin)<1e-4)spin=0;if(spin)view.yaw=angWrap(view.yaw+spin*dt)};
 if(game.placing||game.hp||permitOut()){camF.tsg=spin=0;return}
 if(game.me&&game.me.cl){spin=0;return}/* climbing: the camera keeps still, so up stays up */
 if(view.low>.05){spin=0;view.yaw=angWrap(view.yaw+angWrap(Math.PI-view.aimYaw-view.yaw)*(1-Math.exp(-dt*6)));return}/* drawing the bow: come round behind where you aim, so letting go eases straight back */
 if(view.lock&&!game.mapOpen){/* locked on: swing round behind you, facing the stranger, so neither of you leaves the screen */const x=view.lock.x-me.pos.x,z=view.lock.z-me.pos.z;turn(turnTo(angWrap(Math.atan2(x,-z)+view.side-view.yaw),Math.hypot(x,z),spin));return}
 if(performance.now()-view.dragT<400){camF.tsg=spin=0;return}/* a finger is turning it: let it */
 if(spd<1.5||game.mapOpen){camF.tsg=0;turn(0);return}
 /* running toward the camera (hamilton): it swings round behind you too, a little slower, and keeps turning the same way
    instead of flip-flopping while you're pointed almost straight at it */
 let d=angWrap(Math.atan2(vx,-vz)-view.yaw);const back=Math.abs(d)>2.4;if(back){if(Math.abs(d)>2.8&&camF.tsg)d=camF.tsg*Math.abs(d);camF.tsg=camF.tsg||Math.sign(d)||1}else camF.tsg=0;
 const cap=back?.6:.9;turn(clamp(d*.9*Math.min(1,spd/6),-cap,cap))}
/** How fast the camera is turning (radians a second). */
let spin=0;
const CAST={x:0,z:0,out:0};let castK=0;
const LT=new THREE.Vector3(),LL=new THREE.Vector3();
/** Where the seated camera wants to be (over your shoulder, or beside the bed), into T and L. */
function seatShot(T: THREE.Vector3,L: THREE.Vector3){const sc=game.me!.sc||(game.me!.sc={a:0,p:0}),H=V2;game.me!.c.head.getWorldPosition(H);const a=game.me!.yaw+sc.a,fx=Math.sin(a),fz=Math.cos(a),rx=-Math.cos(a),rz=Math.sin(a);
 if(game.me!.sit&&game.me!.sit.lie||!game.me!.sit&&SEAT.lie){/* in bed: a soft high shot from the side of the bed, swung by the stick */const b=a+Math.PI/2;T.set(H.x+Math.sin(b)*2.3,H.y+1.9+sc.p*1.4,H.z+Math.cos(b)*2.3);L.set(H.x+fx*.6,H.y,H.z+fz*.6)}
 else{T.set(H.x-fx*2.6+rx*1.15,H.y+.6+sc.p*1.2,H.z-fz*2.6+rz*1.15);
 L.set(H.x+fx*5+rx*.9,H.y+.1-sc.p*2.2,H.z+fz*5+rz*.9)}
 if(game.me!.sit)SEAT.lie=!!game.me!.sit.lie;
 if(game.indoor&&game.RM){const w=game.RM.W/2-.35,d=game.RM.D/2-.35;T.x=clamp(T.x,game.RM.x-w,game.RM.x+w);T.z=clamp(T.z,game.RM.z-d,game.RM.z+d+1.5);T.y=Math.min(T.y,game.RM.y+3.2)}}
/** Where the room's fixed camera wants to be, into T and L. */
function roomShot(T: THREE.Vector3,L: THREE.Vector3){const far=game.RM!.camX,dx=game.me!.pos.x-game.RM!.x,rx=far?clamp(dx,-far,far):dx,k=far?1:game.RM===HALLR?.45:.3;T.set(game.RM!.x+rx*k,game.RM!.y+(game.RM!.camH||7.4),game.RM!.z+game.RM!.D/2+(game.RM!.camD||5.2));L.set(game.RM!.x+rx*k,game.RM!.y+.6,game.RM!.z+.4)}
/** Is the camera itself inside the current room (below its ceiling, within its walls)? */
function camInRoom(){const R=game.RM,c=stage.cam.position;return !!R&&Math.abs(c.x-R.x)<R.W/2-.1&&Math.abs(c.z-R.z)<R.D/2+.05&&c.y<R.y+3.3}
let camMode='',camPrev='';const SEAT={k:0,lie:false},RT=new THREE.Vector3(),RL=new THREE.Vector3();
/** Coming from another kind of shot: start the eased look point where the camera is actually looking, so it never swings in from a stale spot. */
function syncLook(L: THREE.Vector3){stage.cam.getWorldDirection(V3);CL.copy(stage.cam.position).addScaledVector(V3,Math.max(1,stage.cam.position.distanceTo(L)))}
/* sitting down and standing up indoors (hamilton: smoother): the room shot and the seated shot blend on one eased curve over about a second,
   position and look together, so the camera glides down to your shoulder (and back up) instead of swooping and snapping */
export function indoorCam(dt: number){camMode='in';const sit=!!game.me!.sit,snap=view.camSnap;if(camPrev!=='in')syncLook(camL);
 SEAT.k=snap?(sit?1:0):clamp(SEAT.k+(sit?dt/1.1:-dt/.9),0,1);roomShot(camT,camL);
 if(SEAT.k>0){seatShot(RT,RL);const e=sm(SEAT.k);camT.lerp(RT,e);camL.lerp(RL,e)}
 const g=snap?1:1-Math.exp(-dt*7);stage.cam.position.lerp(camT,g);if(snap)CL.copy(camL);else CL.lerp(camL,g);view.camSnap=false;stage.cam.lookAt(CL);
 if(Math.abs(stage.cam.fov-view.baseFov)>.01){stage.cam.fov=view.baseFov;stage.cam.updateProjectionMatrix()}if(stage.cam.view&&stage.cam.view.enabled)stage.cam.clearViewOffset();penCam(stage.cam,camT,camL,dt)}
/** Seated outdoors (a bench by the path): ease in from wherever the camera was. */
export function seatCam(dt: number){camMode='seat';seatShot(camT,camL);if(camPrev!=='seat')syncLook(camL);SEAT.k=1;
 stage.cam.position.lerp(camT,view.camSnap?1:1-Math.exp(-dt*3.5));view.camSnap=false;CL.lerp(camL,1-Math.exp(-dt*4));stage.cam.lookAt(CL);
 if(Math.abs(stage.cam.fov-view.baseFov)>.01){stage.cam.fov=view.baseFov;stage.cam.updateProjectionMatrix()}if(stage.cam.view&&stage.cam.view.enabled)stage.cam.clearViewOffset()}
export const CM={still:0,d:0,i:0,dx:0,dz:0,nx:0,nz:1};
export function camMods(dt: number,far: number,tp: number){const p=game.me!.pos,moving=Math.hypot(game.me!.wx||0,game.me!.wz||0)>.25||!!sticks.L&&Math.hypot(sticks.L.dx,sticks.L.dy)>8||game.me!.c.air>=0;
 CM.still=moving?0:CM.still+dt;const ok=CM.still>.55&&tp<.05&&!game.me!.c.swim&&!game.mapOpen&&!game.indoor;
 let door=null;if(ok){if(game.townhall&&atHallDoor(p)){const r=game.townhall.rot||0;door={...inFront(game.townhall,2.7),nx:Math.sin(r),nz:Math.cos(r)}}else{const h=homeDoorNear();if(h){const r=h.rot||0;door={x:h.x+Math.sin(r)*2.1,z:h.z+Math.cos(r)*2.1,nx:Math.sin(r),nz:Math.cos(r)}}}}
 const dk=ok&&!door&&game.dock&&onDock(p.x,p.z);
 if(door){CM.dx=door.x;CM.dz=door.z;CM.nx=door.nx;CM.nz=door.nz}
 CM.d=lerp(CM.d,door?1:0,1-Math.exp(-dt*(door?1.8:4)));/* on the dock it stays put: no drift out to sea, and no settling lower (hamilton 2026-12-24) */
 const idle=ok&&!door&&!dk&&CM.still>3;CM.i=idle?Math.min(1,CM.i+dt/3):Math.max(0,CM.i-dt*2);/* idle a few seconds: the camera settles lower */
 if(CM.i>.002){const k=sm(CM.i),a=view.yaw;camT.y=lerp(camT.y,camF.y+3.7*far,k);camT.x=lerp(camT.x,camF.x-Math.sin(a)*8.6*far,k);camT.z=lerp(camT.z,camF.z+Math.cos(a)*8.6*far,k);camL.y=lerp(camL.y,camF.y+1.1,k)}
 if(CM.d>.002){const k=sm(CM.d),mx=lerp(p.x,CM.dx,.35),mz=lerp(p.z,CM.dz,.35);
  camT.x=lerp(camT.x,mx+CM.nx*5.4,k);camT.y=lerp(camT.y,p.y+2.9,k);camT.z=lerp(camT.z,mz+CM.nz*5.4,k);camL.x=lerp(camL.x,mx,k);camL.y=lerp(camL.y,p.y+1.25,k);camL.z=lerp(camL.z,mz,k)}}
export function roomCam(dt: number){indoorCam(dt)}
export function hallCam(dt: number,snap?: boolean | undefined){const S=game.hall!.spot;if(S.in){game.hall!.orbit+=dt*.16;const sw=Math.sin(game.hall!.orbit);camT.set(HALLR.x+sw*2.4,HALLR.y+6.6+Math.sin(game.hall!.orbit*.7)*.3,HALLR.z+HALLR.D/2+3);if(snap){stage.cam.position.copy(camT)}else stage.cam.position.lerp(camT,1-Math.exp(-dt*1.6));camL.set(HALLR.x+sw*.8,HALLR.y+.9,HALLR.z-1.4);stage.cam.lookAt(camL);
  if(Math.abs(stage.cam.fov-view.baseFov)>.01){stage.cam.fov=view.baseFov;stage.cam.updateProjectionMatrix()}if(stage.cam.view&&stage.cam.view.enabled)stage.cam.clearViewOffset();return}game.hall!.orbit+=dt*.16;const ang=S.a+Math.sin(game.hall!.orbit)*1.05,R=11.5;/* sweeps back and forth around the crowd, the speaker in the middle */
 camT.set(S.x+Math.cos(ang)*R,4.6+Math.sin(game.hall!.orbit*.7)*.8,S.z+Math.sin(ang)*R);stage.cam.position.lerp(camT,1-Math.exp(-dt*1.6));camL.set(S.x+Math.cos(S.a)*1.2,1.3,S.z+Math.sin(S.a)*1.2);stage.cam.lookAt(camL)}
