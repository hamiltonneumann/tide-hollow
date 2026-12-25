// The camera: following you outdoors, the shots for rooms, seats and the town meeting, the slow tour behind the
// title screen, and fading out whatever stands between the camera and you.
// Moved out of main.ts unchanged (migration phase 2); strict types come in a later pass.
import * as THREE from 'three';
import { solidsNear } from '../world/nearby';
import { clamp, lerp, $ } from '../core/util';
import { game } from '../core/state';
import { gW, gH } from '../core/screen';
import { sticks } from '../core/input';
import { stage } from '../render/stage';
import { view } from './view';
import { MAPW, MAPH, mapLook } from '../ui/map';
import { HALLR,SHOPR, DOCK_L, dockW, groundY, isSwim, onDock } from '../world/terrain';
import { pmOn } from '../world/permits';
import { homeDoorNear } from '../world/rooms';
import { allHomes } from '../town/roles';
import { AREA } from '../area/state';
import { MOOR, shipY } from '../world/moor';


export const sm=(t: number)=>t*t*(3-2*t),V2=new THREE.Vector3();
export const SH={list:[] as any[],i:0,t:0,len:6};
export function shotClear(ax: number,az: number,bx: number,bz: number,near: number){const d=Math.hypot(bx-ax,bz-az);if(isSwim(ax,az)&&groundY(ax,az)<-3)return true;
 for(let i=0;i<=12;i++){const u=i/12,x=ax+(bx-ax)*u,z=az+(bz-az)*u;if(d*(1-u)<near)break;for(const c of solidsNear(x,z)){if(c.r>3)continue;if(Math.hypot(c.x-x,c.z-z)<c.r+(i<3?(c.g&&!c.obj?c.crown||1.7:.6):.6))return false/* a tree's leaves spread past its trunk: keep the lens well clear */}}return true}
export function shotAt(x: number,y: number,z: number,ang: number,d0: number,h: number,near: number){for(const d of[d0,d0*.75,d0*1.3])for(const k of[0,.35,-.35,.7,-.7,1.05,-1.05]){const a=ang+k,pt=(aa: number,dd: number)=>({x:x+Math.sin(aa)*dd,z:z+Math.cos(aa)*dd}),A=pt(a-.13,d+1.2),B=pt(a+.13,d-.6);
  if(!shotClear(A.x,A.z,x,z,near)||!shotClear(B.x,B.z,x,z,near))continue;const gy=(q: any)=>Math.max(groundY(q.x,q.z),0);
  return{a:[A.x,gy(A)+h,A.z],b:[B.x,gy(B)+h*.92,B.z],l:[x,y,z]}}return null}
export function shotsMake(){const L: any[]=[];SH.i=0;SH.t=0;if(!game.island){SH.list=L;return}
 L.push({orbit:true,a0:Math.random()*6.28});
 if(game.dock){const e=dockW(DOCK_L-.5,4),e2=dockW(DOCK_L-2,1),l=dockW(0,0);L.push({a:[e.x,2.3,e.z],b:[e2.x,2,e2.z],l:[l.x,1.3,l.z]});
  const f=dockW(3,9),f2=dockW(5,7),s=dockW(DOCK_L+3,0);L.push({a:[f.x,2.6,f.z],b:[f2.x,2.4,f2.z],l:[s.x,3.6,s.z]})/* the pirate ship */}
 if(game.townhall){const s=shotAt(game.townhall.x,2.4,game.townhall.z,0,12.5,2.2,5);if(s)L.push(s)}
 for(const h of allHomes().slice(0,6)){const r=h.rot||0,s=shotAt(h.x+Math.sin(r)*1.2,1.7,h.z+Math.cos(r)*1.2,r+.3,8.5,1.7,3.5);if(s)L.push(s)}
 for(const o of game.objList.slice(0,8)){const d=o.d;if(d.k==='fountain'){const s=shotAt(d.x,1,d.z,Math.random()*6.28,8,1.8,2.5);if(s)L.push(s)}
  else if(d.k==='bridge'){const r=d.rot||0,s=shotAt(d.x,1,d.z,r,9,1.3,4);if(s)L.push(s)}}
 /* one wide shot, then the close ones in a shuffled order */
 const rest=L.slice(1);for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
 SH.list=[L[0],...rest]}
export function titleCam(dt: number){if(!game.island||!SH.list.length)return false;{const w=gW(),h=gH();if(w>h*1.2)stage.cam.setViewOffset(w,h,w*.2,0,w,h)}/* the menu card covers the right side: the picture slides so the subject sits on the left */SH.t+=Math.min(dt,.1);const sh=SH.list[SH.i%SH.list.length],len=sh.orbit?SH.len*1.4:SH.len;
 if(SH.t>len){SH.t=0;SH.i++;return titleCam(0)}
 const u=SH.t/len,e=u*u*(3-2*u)*.4+u*.6;/* mostly even, a little ease at the ends */
 if(sh.orbit){const a=sh.a0+u*.5;stage.cam.position.set(Math.cos(a)*52,26-u*3,Math.sin(a)*52);stage.cam.lookAt(0,1,0);return true}
 stage.cam.position.set(sh.a[0]+(sh.b[0]-sh.a[0])*e,sh.a[1]+(sh.b[1]-sh.a[1])*e,sh.a[2]+(sh.b[2]-sh.a[2])*e);stage.cam.lookAt(sh.l[0],sh.l[1],sh.l[2]);return true}
export const camF: {x:number,y:number,z:number,vx:number,vz:number,on:boolean,top?:number,[k:string]:any}={x:0,y:0,z:0,vx:0,vz:0,on:false};
export const CL=new THREE.Vector3(),camT=new THREE.Vector3(),camL=new THREE.Vector3(),QM=new THREE.Quaternion(),V3=new THREE.Vector3(),V4=new THREE.Vector3();
/* talking to Thomas: anything standing between the camera and the two of you turns see-through */
/* see-through: each object eases to .28 opacity over about a third of a second, and back (hamilton: gradual, intentional) */
/* mostly solid: still writes depth, so a building's inside parts never flicker through */
/* placed objects fade too (hamilton): lamps, fountains, bridges (a bridge checks a few spots along its length, and never while you're on it) */
/* only tall things fade (hamilton): lamp posts; fountains, bridges and fences stay solid */
export const fadeOn=new Map(),FADE_LO=.28,FADE_T=.45;
export function fadeStart(g: any){const st={k:0,to:1,ms:[] as any[]};g.traverse((o: any)=>{if(!o.isMesh)return;const ol=!!o.userData.isOl,m0=o.material,mk=(m: any)=>{const f=m.clone();if(f.userData.dither)return f;/* plants dissolve in dots instead (flora/shader.ts) */f.transparent=true;f.depthWrite=false;return f};
 if(!ol)o.material=Array.isArray(m0)?m0.map(mk):mk(m0);else o.visible=false;/* outlines keep their own (shared, live) material and just hide */st.ms.push({o,m0,ol,op:([] as any[]).concat(m0).map(m=>m.opacity==null?1:m.opacity)})});return st}
export function fadeEnd(st: any){for(const e of st.ms){if(e.ol){e.o.visible=true;continue}([] as any[]).concat(e.o.material).forEach(m=>m.dispose());e.o.material=e.m0}}
export function fadeApply(st: any){const u=st.k*st.k*(3-2*st.k);for(const e of st.ms){if(e.ol){e.o.visible=false;continue}/* outline hulls can't be half see-through: they'd show as a solid shape through the faded walls */const a=1-(1-FADE_LO)*u;([] as any[]).concat(e.o.material).forEach((m,i)=>{m.opacity=e.op[i]*a;m.depthWrite=a>.75||!!m.userData.dither})}}
export function objCands(){const L=[];for(const o of game.objList){const d=o.d;if(o.g&&d.k==='lamp')L.push([o.g,d.x,d.z,.75])}return L}
export function inTheWay(C: THREE.Vector3,T: THREE.Vector3,x: number,z: number,r: number){const dx=T.x-C.x,dz=T.z-C.z,L=dx*dx+dz*dz||1,t=((x-C.x)*dx+(z-C.z)*dz)/L;if(t<=0||t>=.97)return false;return Math.hypot(C.x+dx*t-x,C.z+dz*t-z)<r}
export function updateFade(dt: number){dt=Math.min(.1,dt||.016);const want=new Set();/* anything between the camera and you is see-through, always (hamilton); during a talk, Thomas too */
 if(game.me&&game.mode==='play'){const C=stage.cam.position,talk=!!(game.thomas&&game.thomas.talk>0);
  const cand=[...game.trees.map(t=>[t.g,t.x,t.z,t.crown||1.7,!!t.lod/* a big crown right under the lens hides half the picture */]),...allHomes().map(h=>[h.g,h.x,h.z,2.4]),...(game.townhall?[[game.townhall.g,game.townhall.x,game.townhall.z,4.3]]:[]),...objCands()];
  for(const[g,x,z,r,lens]of cand)if(g&&((talk&&inTheWay(C,game.thomas!.pos,x,z,r))||inTheWay(C,game.me.pos,x,z,r)||lens&&Math.hypot(C.x-x,C.z-z)<r+2.6))want.add(g);
  /* aboard the ship, or with the camera over its deck, its sails would fill the picture */if(MOOR.rig&&!view.film&&(shipY(game.me.pos.x,game.me.pos.z)!=null||Math.hypot(C.x-MOOR.x,C.z-MOOR.z)<8||inTheWay(C,game.me.pos,MOOR.x,MOOR.z,3)))want.add(MOOR.rig)}
 for(const g of want){let st=fadeOn.get(g);if(!st){st=fadeStart(g);fadeOn.set(g,st)}st.to=1}
 for(const[g,st]of fadeOn){if(!want.has(g))st.to=0;const d=dt/FADE_T;st.k=st.to?Math.min(1,st.k+d):Math.max(0,st.k-d);
  if(!st.to&&st.k<=0||!g.parent){fadeEnd(st);fadeOn.delete(g)}else fadeApply(st)}}
export function updateCam(dt: number){updateFade(dt);{const on=!!game.indoor&&game.mode==='play'&&!!game.me&&(game.P.eq==='camera'&&game.me.c.camT>2.1||!!game.me.sit&&!(game.hall&&game.hall.phase==='meet'));/* only once you look through the lens, or sit down (the seated camera sees all around) */for(const g of[game.roomG,game.hallG,game.shopG])if(g&&g.userData.shut)g.userData.shut.visible=on&&g.parent&&(g===(game.RM===HALLR?game.hallG:game.RM===SHOPR?game.shopG:game.roomG))}{const sh=!game.indoor;if(stage.sun.castShadow!==sh)stage.sun.castShadow=sh}/* no sun shadows inside homes (hamilton: glitchy) */if(game.me&&game.me.sit&&game.mode==='play'&&game.P.eq!=='camera'&&!(game.hall&&game.hall.phase==='meet')){seatCam(dt);return}if(game.indoor&&game.me&&game.mode==='play'&&game.P.eq!=='camera'&&!(game.hall&&game.hall.phase==='meet')){roomCam(dt);return}
 if(stage.cam.view&&stage.cam.view.enabled&&!(game.thomas&&game.thomas.talk>0)){stage.cam.clearViewOffset();if(game.thomas)game.thomas.camUp=0}/* talk shot shifts the picture down; undo it after */
 if(!Number.isFinite(stage.cam.position.x+stage.cam.position.y+stage.cam.position.z))stage.cam.position.set(0,30,58);/* never let a bad number blank the screen for good */
 if(game.mode==='maker'){if(view.maker)view.maker(stage.cam,dt);return}
 if(game.mode==='title'){if(titleCam(dt))return;const a=game.T*.06;camT.set(Math.cos(a)*58,30,Math.sin(a)*58);stage.cam.position.lerp(camT,1-Math.exp(-dt*2));stage.cam.lookAt(0,0,0);return}
 if(game.mode==='intro')return;
 if(view.film){view.film(stage.cam);return}
 if(game.hall&&game.hall.phase==='meet'&&game.mode==='play'&&game.me){hallCam(dt);return}
 if(game.mode==='custom'){const p=game.me!.pos,h=game.me!.c.h,dist=4.6;const half=dist*Math.tan(stage.cam.fov*Math.PI/360)*stage.cam.aspect;const off=gW()>700?half*.48:half*.42;
  camT.set(p.x,p.y+1.02*h,p.z+dist);camL.set(p.x+off,p.y+.8*h,p.z);stage.cam.position.lerp(camT,1-Math.exp(-dt*5));stage.cam.lookAt(camL);
  if(!dragging())game.me!.c.g.rotation.y=lerp(game.me!.c.g.rotation.y,game.cYaw,.1);return}
 // talking to Thomas: swing round to a front shot of him, looking past your shoulder
 if(game.thomas&&game.thomas.talk>0){/* talk shot (hamilton: well composed, no headroom): you and Thomas fill the space from just under the bubble to the bottom of the screen */
  const th=game.thomas,fx=Math.sin(th.talkYaw!),fz=Math.cos(th.talkYaw!),mx=(th.pos.x+game.me!.pos.x)/2,mz=(th.pos.z+game.me!.pos.z)/2,gy=Math.min(th.pos.y,game.me!.pos.y),bb=$('#bubble');
  const top=bb.classList.contains('hide')?gH()*.18:game.SAFE_T+16+bb.offsetHeight+18,bot=gH()-Math.max(14,gH()*.04),f=Math.max(.3,(bot-top)/gH()),tn=Math.tan(stage.cam.fov*Math.PI/360);
  const FH=1.98,sep=Math.hypot(th.pos.x-game.me!.pos.x,th.pos.z-game.me!.pos.z)+1.4,D=Math.max(FH/(f*2*tn),sep/(2*tn*stage.cam.aspect*.8),2.6);
  camT.set(mx+fx*D,gy+FH*.62,mz+fz*D);stage.cam.position.lerp(camT,1-Math.exp(-dt*4));camL.set(mx,gy+FH*.5,mz);stage.cam.lookAt(camL);
  const want=(top+bot)/2-gH()/2;th.camUp=lerp(th.camUp||0,want,Math.min(1,dt*5));stage.cam.setViewOffset(gW(),gH(),0,-th.camUp,gW(),gH());return}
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
 const p=game.me!.pos;const far=stage.cam.aspect<1.4?1.25:1;{/* soft follow: a damped spring trails you a little and eases in and out, leaning slightly ahead of where you run */const F=camF,lx=p.x+(game.me!.wx||0)*.2,lz=p.z+(game.me!.wz||0)*.2;if(!F.on||Math.hypot(F.x-lx,F.z-lz)>9){F.x=lx;F.z=lz;F.y=p.y;F.vx=F.vz=0;F.on=true}const om=4.5,n=Math.ceil(Math.min(dt,.25)/.02),e=Math.min(dt,.25)/n;for(let i=0;i<n;i++)for(const k of['x','z']){const vk='v'+k,t=k==='x'?lx:lz,acc=om*om*(t-F[k])-2*om*F[vk];F[vk]+=acc*e;F[k]+=F[vk]*e}F.y=lerp(F.y,p.y,1-Math.exp(-dt*3))}camF.top=lerp(camF.top||0,game.hp||game.placing||pmOn()?1:0,1-Math.exp(-dt*4));const tp=camF.top;/* placing a house or object: ease up to the old high angle so you can see the ground grid */camT.set(camF.x,camF.y+lerp(6.5,11.5,tp)*far,camF.z+lerp(10.5,8.6,tp)*far);camL.set(camF.x,camF.y+.6*tp,camF.z);
 followYaw(dt);view.lockK=clamp(view.lockK+(view.lock?dt/.5:-dt/.8),0,1);if(view.lockK>0&&view.lock){/* locked on: frame the pair, looking at the point between you, pulled back a little when they're far */const k=sm(view.lockK),L=view.lock,mx=(L.x-p.x)*.45*k,mz=(L.z-p.z)*.45*k,dd=Math.hypot(L.x-p.x,L.z-p.z),out=1+clamp((dd-4)/14,0,.45)*k;
  camL.x+=mx;camL.z+=mz;camT.x+=mx;camT.z+=mz;camT.set(camL.x+(camT.x-camL.x)*out,camL.y+(camT.y-camL.y)*out,camL.z+(camT.z-camL.z)*out)}
 {const a=view.yaw;if(Math.abs(a)>1e-4){const ox=camT.x-camL.x,oz=camT.z-camL.z,c=Math.cos(a),sn=Math.sin(a);camT.x=camL.x+ox*c-oz*sn;camT.z=camL.z+ox*sn+oz*c}}
 {/* a drag's tilt (hamilton): raise or lower the camera around you; running eases it home, like the follow rules */const me=game.me!;if(Math.hypot(me.wx||0,me.wz||0)>1.5&&performance.now()-view.dragT>400)view.tilt*=Math.exp(-Math.min(dt,.1)*.5);
  if(Math.abs(view.tilt)>1e-3&&!view.lock){const hy=camT.y-camL.y;camT.y=camL.y+hy*(1+view.tilt*.9);const k=1-Math.max(0,view.tilt)*.25,ox=camT.x-camL.x,oz=camT.z-camL.z;camT.x=camL.x+ox*k;camT.z=camL.z+oz*k}}
 camMods(dt,far,tp);if(view.low>.001&&!game.indoor){/* the bow: blend toward a low camera over your left shoulder (the bow hand), looking where you aim */
  const lk=sm(view.low),h=view.aimYaw,fx=Math.sin(h),fz=Math.cos(h),rx=-Math.cos(h),rz=Math.sin(h),a=sm(view.aim),cp=Math.cos(view.aimPitch),sp=Math.sin(view.aimPitch);
  const D=lerp(3.4,2.4,a),Hh=lerp(1.8,1.12,a)-sp*1.1*a,side=-lerp(.35,.85,a);
  LT.set(p.x-fx*D*cp+rx*side,p.y+Hh,p.z-fz*D*cp+rz*side);LL.set(p.x+fx*14*cp+rx*side*.5,p.y+1.4+14*sp,p.z+fz*14*cp+rz*side*.5);
  camT.lerp(LT,lk);camL.lerp(LL,lk)}if(AREA.on)overHills(camT,camL);stage.cam.position.lerp(camT,view.camSnap?1:1-Math.exp(-dt*(view.aim>.5?18:10)));view.camSnap=false;/* lower, looking across the island (hamilton's tuning, 2026-12-06) */
 if(view.camShake>0){view.camShake-=dt;const k=view.camShake*.9;camL.x+=(Math.random()-.5)*k;camL.y+=(Math.random()-.5)*k}stage.cam.lookAt(camL);if(view.hook)view.hook(stage.cam)}
/* in an area the ground can rise between the camera and you: lift the camera until it sees over the top */
function overHills(C: THREE.Vector3,T: THREE.Vector3){let up=0;for(let i=0;i<=8;i++){const t=i/8*.85,x=C.x+(T.x-C.x)*t,z=C.z+(T.z-C.z)*t,y=C.y+(T.y-C.y)*t,need=groundY(x,z)+1.1*(1-t)+.25-y;if(need>0)up=Math.max(up,need/(1-t))}C.y+=Math.min(up,16)}
export const dragging=()=>false;
export const angWrap=(a: number)=>Math.atan2(Math.sin(a),Math.cos(a));
/* the player leads (hamilton): as you run, the camera swings gently round behind the way you're heading.
   It never whips: it turns at most ~50 degrees a second (~35 while you run back toward it).
   Placing a house, a permit or an object eases it back to the usual north-up view so the grid lines up with the screen.
   view.yaw 0 is the usual view (camera south of you, looking north); positive turns the camera's view to the right. */
export function followYaw(dt: number){const me=game.me!,vx=me.wx||0,vz=me.wz||0,spd=Math.hypot(vx,vz);dt=Math.min(dt,.1);
 if(game.placing||game.hp||pmOn()){view.yaw*=Math.exp(-dt*3);if(Math.abs(view.yaw)<1e-3)view.yaw=0;return}
 if(game.me&&game.me.cl)return;/* climbing: the camera keeps still, so up stays up */
 if(view.low>.05){view.yaw=angWrap(Math.PI-view.aimYaw);return}/* drawing the bow: stay behind where you aim, so letting go eases straight back */
 if(view.lock&&!game.mapOpen){/* locked on: swing round behind you, facing the stranger, so neither of you leaves the screen */const d=angWrap(Math.atan2(view.lock.x-me.pos.x,-(view.lock.z-me.pos.z))+view.side-view.yaw),cap=1.7*dt;view.yaw=angWrap(view.yaw+clamp(d*(1-Math.exp(-dt*3)),-cap,cap));return}
 if(spd<1.5||game.mapOpen||performance.now()-view.dragT<400){camF.tsg=0;return}/* a finger is turning it: let it */
 /* running toward the camera (hamilton): it swings round behind you too, a little slower, and keeps turning the same way
    instead of flip-flopping while you're pointed almost straight at it */
 let d=angWrap(Math.atan2(vx,-vz)-view.yaw);const back=Math.abs(d)>2.4;if(back){if(Math.abs(d)>2.8&&camF.tsg)d=camF.tsg*Math.abs(d);camF.tsg=camF.tsg||Math.sign(d)||1}else camF.tsg=0;
 const step=d*(1-Math.exp(-dt*.9*Math.min(1,spd/6))),cap=(back?.6:.9)*dt;view.yaw=angWrap(view.yaw+clamp(step,-cap,cap))}
const LT=new THREE.Vector3(),LL=new THREE.Vector3();
export function seatCam(dt: number){const sc=game.me!.sc||(game.me!.sc={a:0,p:0}),H=V2;game.me!.c.head.getWorldPosition(H);const a=game.me!.yaw+sc.a,fx=Math.sin(a),fz=Math.cos(a),rx=-Math.cos(a),rz=Math.sin(a);
 if(game.me!.sit&&game.me!.sit.lie){/* in bed: a soft high shot from the side of the bed, swung by the stick */const b=a+Math.PI/2;camT.set(H.x+Math.sin(b)*2.3,H.y+1.9+sc.p*1.4,H.z+Math.cos(b)*2.3);camL.set(H.x+fx*.6,H.y,H.z+fz*.6)}
 else{camT.set(H.x-fx*2.6+rx*1.15,H.y+.6+sc.p*1.2,H.z-fz*2.6+rz*1.15);
 camL.set(H.x+fx*5+rx*.9,H.y+.1-sc.p*2.2,H.z+fz*5+rz*.9)}
 if(game.indoor&&game.RM){const w=game.RM.W/2-.35,d=game.RM.D/2-.35;camT.x=clamp(camT.x,game.RM.x-w,game.RM.x+w);camT.z=clamp(camT.z,game.RM.z-d,game.RM.z+d+1.5);camT.y=Math.min(camT.y,game.RM.y+3.2)}
 stage.cam.position.lerp(camT,view.camSnap?1:1-Math.exp(-dt*5));view.camSnap=false;CL.lerp(camL,1-Math.exp(-dt*7));stage.cam.lookAt(CL);
 if(Math.abs(stage.cam.fov-view.baseFov)>.01){stage.cam.fov=view.baseFov;stage.cam.updateProjectionMatrix()}if(stage.cam.view&&stage.cam.view.enabled)stage.cam.clearViewOffset()}
export const CM={still:0,d:0,k:0,i:0,dx:0,dz:0,nx:0,nz:1};
export function camMods(dt: number,far: number,tp: number){const p=game.me!.pos,moving=Math.hypot(game.me!.wx||0,game.me!.wz||0)>.25||!!sticks.L&&Math.hypot(sticks.L.dx,sticks.L.dy)>8||game.me!.c.air>=0;
 CM.still=moving?0:CM.still+dt;const ok=CM.still>.55&&tp<.05&&!game.me!.c.swim&&!game.mapOpen&&!game.indoor;
 let door=null;if(ok){if(game.townhall&&Math.hypot(game.townhall.x-p.x,game.townhall.z+2.7-p.z)<2.8)door={x:game.townhall.x,z:game.townhall.z+2.7,nx:0,nz:1};else{const h=homeDoorNear();if(h){const r=h.rot||0;door={x:h.x+Math.sin(r)*2.1,z:h.z+Math.cos(r)*2.1,nx:Math.sin(r),nz:Math.cos(r)}}}}
 const dk=ok&&!door&&game.dock&&onDock(p.x,p.z);
 if(door){CM.dx=door.x;CM.dz=door.z;CM.nx=door.nx;CM.nz=door.nz}
 CM.d=lerp(CM.d,door?1:0,1-Math.exp(-dt*(door?1.8:4)));CM.k=dk?Math.min(1,CM.k+dt/5):Math.max(0,CM.k-dt*1.6);/* dock: a slow 5 s drift down behind you (hamilton) */
 const idle=ok&&!door&&!dk&&CM.still>3;CM.i=idle?Math.min(1,CM.i+dt/3):Math.max(0,CM.i-dt*2);/* idle a few seconds: the camera settles lower */
 if(CM.i>.002){const k=sm(CM.i),a=view.yaw;camT.y=lerp(camT.y,camF.y+3.7*far,k);camT.x=lerp(camT.x,camF.x-Math.sin(a)*8.6*far,k);camT.z=lerp(camT.z,camF.z+Math.cos(a)*8.6*far,k);camL.y=lerp(camL.y,camF.y+1.1,k)}
 if(CM.d>.002){const k=sm(CM.d),mx=lerp(p.x,CM.dx,.35),mz=lerp(p.z,CM.dz,.35);
  camT.x=lerp(camT.x,mx+CM.nx*5.4,k);camT.y=lerp(camT.y,p.y+2.9,k);camT.z=lerp(camT.z,mz+CM.nz*5.4,k);camL.x=lerp(camL.x,mx,k);camL.y=lerp(camL.y,p.y+1.25,k);camL.z=lerp(camL.z,mz,k)}
 if(CM.k>.002&&game.dock){const k=sm(CM.k),ox=game.dock.c,oz=-game.dock.s;/* out along the dock, toward the open sea */
  const sx=-oz,sz=ox;camT.x=lerp(camT.x,p.x-ox*5.6+sx*.9,k);camT.y=lerp(camT.y,p.y+2.3,k);camT.z=lerp(camT.z,p.z-oz*5.6+sz*.9,k);camL.x=lerp(camL.x,p.x+ox*14,k);camL.y=lerp(camL.y,p.y+.8,k);/* tilted down ~20% of the screen (hamilton): more sea, less sky */camL.z=lerp(camL.z,p.z+oz*14,k)}}
export function roomCam(dt: number){const rx=game.me!.pos.x-game.RM!.x,k=game.RM===HALLR?.45:.3;camT.set(game.RM!.x+rx*k,game.RM!.y+(game.RM!.camH||7.4),game.RM!.z+game.RM!.D/2+(game.RM!.camD||5.2));stage.cam.position.lerp(camT,view.camSnap?1:1-Math.exp(-dt*6));view.camSnap=false;camL.set(game.RM!.x+rx*k,game.RM!.y+.6,game.RM!.z+.4);stage.cam.lookAt(camL);
 if(Math.abs(stage.cam.fov-view.baseFov)>.01){stage.cam.fov=view.baseFov;stage.cam.updateProjectionMatrix()}if(stage.cam.view&&stage.cam.view.enabled)stage.cam.clearViewOffset()}
export function hallCam(dt: number,snap?: boolean | undefined){const S=game.hall!.spot;if(S.in){game.hall!.orbit+=dt*.16;const sw=Math.sin(game.hall!.orbit);camT.set(HALLR.x+sw*2.4,HALLR.y+6.6+Math.sin(game.hall!.orbit*.7)*.3,HALLR.z+HALLR.D/2+3);if(snap){stage.cam.position.copy(camT)}else stage.cam.position.lerp(camT,1-Math.exp(-dt*1.6));camL.set(HALLR.x+sw*.8,HALLR.y+.9,HALLR.z-1.4);stage.cam.lookAt(camL);
  if(Math.abs(stage.cam.fov-view.baseFov)>.01){stage.cam.fov=view.baseFov;stage.cam.updateProjectionMatrix()}if(stage.cam.view&&stage.cam.view.enabled)stage.cam.clearViewOffset();return}game.hall!.orbit+=dt*.16;const ang=S.a+Math.sin(game.hall!.orbit)*1.05,R=11.5;/* sweeps back and forth around the crowd, the speaker in the middle */
 camT.set(S.x+Math.cos(ang)*R,4.6+Math.sin(game.hall!.orbit*.7)*.8,S.z+Math.sin(ang)*R);stage.cam.position.lerp(camT,1-Math.exp(-dt*1.6));camL.set(S.x+Math.cos(S.a)*1.2,1.3,S.z+Math.sin(S.a)*1.2);stage.cam.lookAt(camL)}
