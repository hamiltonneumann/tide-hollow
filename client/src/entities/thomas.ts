/* Thomas, the island cat (phase 2 split from main.ts, code moved verbatim). */
import { dropChar, slimChar } from './slim';
import * as THREE from 'three';
import { view } from '../camera/view';
import { game } from '../core/state';
import { classOf } from '../core/classes';
import { buildChar, animChar, startAct } from './character';
import { tm, mesh, SPH, addOutline } from '../render/materials';
import { mulberry, clamp, $, pick, lerp } from '../core/util';
import { onDock, onRamp, shapeF, dockW, DOCK_L, isSwim } from '../world/terrain';
import { decorRoom, mailbox } from '../world/rooms';
import { roomPlace } from '../town/village';
import { atHome } from '../core/villagers';
import { NET } from '../net/room';
import { scene, cam } from '../render/scene';
import { hallThomas } from '../town/meeting';
import { V, toast, puff } from './critters';
import { gW, gH } from '../core/screen';
import { TOD, WX } from '../world/sky';
import { gibberish, tapSound } from '../audio/sound';
import { hasBuilt, mayorNeedsDock, mayorNeedsTH, srv, mayorSuit, roleOf, myId, mayorNeedsHouse } from '../town/roles';
import { store } from '../save/store';
import { ICON } from '../ui/icons';
import { WEAR, WEAR_DEF, OUTFITS } from './appearance';
import { sticks } from '../core/input';
import { save } from '../save/profile';
import { stopEmote, toggleEmotes } from './emotes';
import { polar } from '../world/grid';
import { renderHUD } from '../net/party';
import { swimLimit, baseY } from './player';
import { toggleBag, renderEq, freeSlot, addDrop, renderBag } from '../ui/inventory';
import { sayOver, says, followStep, namePill, closeChat } from '../ui/chat';
import type { LocalPlayer, Member, ThomasState } from '../core/types';
import { bubbleMin } from '../camera/talkcam';

/* ---------- Thomas, the island cat ---------- */
view.camShake=0;
game.thomas=null;
export function buildCat(){const fur='#f4a04f',a={legacy:true,height:.86,head:'wide',skin:fur,hair:'none',brows:'soft',eyes:'dot',eyeC:'#2f9c5a',nose:'none',mouth:'none',wear:'none',top:'tee',topC:'#2ec4b6',botC:fur,shoeC:'#fff1e0'};
 const c=buildChar(a,'Thomas'),H=c.head,F=tm(fur),cream=tm('#fff1e0'),pink=tm('#ff9fb4'),dk=tm('#c8742c'),ink=tm('#2a1e2e');
 for(const o of[...H.children])if(o.isMesh&&o.scale.x===.07&&o.scale.y===.1)o.visible=false;// people ears off, cat ears on
 for(const s of[-1,1]){const e=mesh(new THREE.ConeGeometry(.16,.3,4),F);e.position.set(s*.28,.36,-.02);e.rotation.set(0,Math.PI/4,-s*.38);H.add(e);
  const i=mesh(new THREE.ConeGeometry(.08,.16,4),pink,false);i.position.set(s*.27,.35,.06);i.rotation.set(0,Math.PI/4,-s*.38);H.add(i)}
 const mz=mesh(SPH,cream);mz.scale.set(.17,.11,.09);mz.position.set(0,-.13,.34);H.add(mz);
 const ns=mesh(SPH,pink,false);ns.scale.set(.05,.035,.03);ns.position.set(0,-.08,.43);H.add(ns);
 for(const s of[-1,1]){const m=mesh(new THREE.TorusGeometry(.035,.01,5,10,Math.PI),ink,false);m.rotation.z=Math.PI;m.position.set(s*.035,-.14,.43);H.add(m);m.userData.fe='mouth';
  for(const k of[-1,1]){const w=mesh(new THREE.BoxGeometry(.24,.012,.012),ink,false);w.position.set(s*.27,-.11+k*.035,.3);w.rotation.set(0,-s*.35,s*k*.12);H.add(w)}}
 for(const x of[-.1,0,.1]){const st=mesh(new THREE.BoxGeometry(.05,.13,.03),dk,false);st.position.set(x,.27,.3);st.rotation.x=-.75;H.add(st)}
 const tail=new THREE.Group();tail.position.set(0,.5,-.3);c.lower.add(tail);
 for(let i=0;i<6;i++){const b=mesh(SPH,i===5?cream:F);b.scale.setScalar(.075-i*.003);b.position.set(0,i*i*.012,-.07-i*.08);tail.add(b)}
 addOutline(c.rig);c.tail=tail;catFace(c,H,ink);return slimChar(c)}
/** A walk round the island from a seed. who: whose home it starts and ends at (Thomas, or a villager). */
export function catPath(seed: number,who='thomas'){const hm=game.civic.npc&&game.civic.npc[who];const r=mulberry(seed^0x5eed);/* he roams the grass, the beach, the dock and a little way into the shallows */const ok=(x: number,z: number)=>(onDock(x,z)||onRamp(x,z)||Math.hypot(x,z)<Math.min(39.5*shapeF(Math.atan2(z,x)),swimLimit(x,z)-1.2))&&!game.colliders.some(c=>!c.cat&&c!==mailbox&&c.x<900&&Math.hypot(c.x-x,c.z-z)<(c.r||0)+.9);/* only things every player has (your own mailbox and rooms don't count) */
 const clear=(a: any,b: any)=>{const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.5);for(let i=1;i<=n;i++){const t=i/n;if(!ok(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}return true};
 let st=null;for(let k=0;k<200&&!st;k++){const[x,z]=polar(Math.sqrt(r())*18,r()*6.28);if(ok(x,z))st={x,z}}if(!st)st={x:0,z:0};{if(hm){const d={x:hm.x+Math.sin(hm.rot||0)*3.1,z:hm.z+Math.cos(hm.rot||0)*3.1};if(ok(d.x,d.z))st=d}}/* with a home, every loop of his walk starts and ends at his door */
 /* paths players lay (hamilton): the more path the island has, the more of his walks follow it. Sorted, so every player works out the same route */
 const pk=[...game.pathSet].sort(),pw=Math.min(.8,pk.length/50),pc=(k: string)=>{const[x,z]=k.split(',').map(Number);return{x:x+.5,z:z+.5}};
 const onPath=(last: any)=>{const near_=pk.filter(k=>{const c=pc(k);return Math.hypot(c.x-last.x,c.z-last.z)<14});if(near_.length<3)return null;
  const s0=near_[Math.floor(r()*near_.length)],c0=pc(s0);if(!ok(c0.x,c0.z)||!clear(last,c0))return null;
  const prev=new Map<string, string|null>([[s0,null]]),q=[s0],far: string[]=[];while(q.length&&prev.size<400){const k=q.shift()!,[x,z]=k.split(',').map(Number);
   for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=(x+a)+','+(z+b);if(!prev.has(n)&&game.pathSet.has(n)){const c=pc(n);if(!ok(c.x,c.z))continue;prev.set(n,k);q.push(n);far.push(n)}}}
  const cand=far.slice(Math.floor(far.length*.4));if(!cand.length)return null;let k: string|null|undefined=cand[Math.floor(r()*cand.length)];const way: string[]=[];while(k){way.push(k);k=prev.get(k)}way.reverse();
  const out: {x:number,z:number,go?:boolean}[]=[{...c0,go:true}];for(let i=2;i<way.length-1;i+=2)out.push({...pc(way[i]),go:true});out.push(pc(way[way.length-1]));return out};
 const pts: {x:number,z:number,go?:boolean}[]=[st];for(let i=0;i<30;i++){const last=pts[pts.length-1];let nx=null;
  if(i%7===3){/* an outing: down to the shore and into the shallows, or along the dock */const toDock=r()<.35,va=(r()-.5)*.8,vb=(r()-.5)*1.4;
   if(toDock&&game.dock){const a=dockW(-1.6,va),b=dockW(DOCK_L-1.2,vb);if(clear(last,a)){pts.push(a,b,a);continue}}
   const ang=Math.atan2(last.z,last.x)+(r()-.5)*.6;for(const R of[37.8,36,33.5,31]){const c={x:Math.cos(ang)*R*shapeF(ang),z:Math.sin(ang)*R*shapeF(ang)};if(ok(c.x,c.z)&&clear(last,c)){nx=c;break}}}
  {if(hm&&i%5===2){const door={x:hm.x+Math.sin(hm.rot||0)*3.1,z:hm.z+Math.cos(hm.rot||0)*3.1};if(ok(door.x,door.z)&&clear(last,door)){pts.push(door);continue}}}/* he pops home now and then */
  if(pk.length>=3&&r()<pw){const w=onPath(last);if(w){pts.push(...w);continue}}
  for(let k=0;k<40&&!nx;k++){const a=r()*6.28,d=3+r()*7,c={x:last.x+Math.cos(a)*d,z:last.z+Math.sin(a)*d};if(ok(c.x,c.z)&&Math.hypot(c.x,c.z)<27*shapeF(Math.atan2(c.z,c.x))&&clear(last,c))nx=c}if(!nx)break;pts.push(nx)}/* everyday wandering stays mostly on the grass */
 const route=pts.concat(pts.slice(0,-1).reverse()),legs=[];let t=0;
 for(let i=0;i<route.length-1;i++){const a=route[i],b=route[i+1],w=Math.hypot(b.x-a.x,b.z-a.z)/1.6,rest=b.go?0:1.5+r()*5;legs.push({a,b,t0:t,w,rest});t+=w+rest}
 return{legs,total:t||1,st}}
// Where Thomas is comes from the island seed and the clock, so every player sees him in the same spot without extra network traffic.
export function catAt(pa: any,tm: number){let s=((tm%pa.total)+pa.total)%pa.total;for(const L of pa.legs)if(s<L.t0+L.w+L.rest){const u=clamp((s-L.t0)/L.w,0,1);return{x:L.a.x+(L.b.x-L.a.x)*u,z:L.a.z+(L.b.z-L.a.z)*u,yaw:Math.atan2(L.b.x-L.a.x,L.b.z-L.a.z),moving:u<1}}return{x:pa.st.x,z:pa.st.z,yaw:0,moving:false}}
/* Thomas in the same spot for everyone (hamilton): his route comes from the island and the clock, so phones must agree on both.
   The clock: the server's time from welcome (NET.skew). The island: whenever anything he walks around changes, every phone re-plans after the same pause */
export const wNow=()=>Date.now()+(NET.skew||0);
export let thSig='',thSigT=0;
let plans=0;
/** Goes up whenever the island has changed and walks need working out again. */
export const planned=()=>plans;
export function thomasSync(dt: number){if(!game.thomas||!game.island)return;thSigT-=dt;if(thSigT>0)return;thSigT=1;
 let n=0,sx=0;for(const c of game.colliders)if(!c.cat&&c!==mailbox&&c.x<900){n++;sx+=Math.round(c.x*10)+Math.round(c.z*7)}
 const sig=n+'|'+sx+'|'+game.pathSet.size+'|'+JSON.stringify(game.civic.npc||{})+'|'+(game.dock?[game.dock.x,game.dock.z,game.dock.rot].join():'-');
 if(sig!==thSig){thSig=sig;clearTimeout((thomasSync as any).t);(thomasSync as any).t=setTimeout(()=>{plans++;if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},1500)}}
export function makeThomas(seed: any){thSig='';if(game.thomas)dropChar(game.thomas.c);const c=buildCat(),path=catPath(seed),s=catAt(path,wNow()/1000);
 c.h=c.h||.9;game.thomas={c,path,pos:new THREE.Vector3(s.x,0,s.z),yaw:s.yaw,talk:0,flee:0,cat:true};game.thomas.col={x:s.x,z:s.z,r:.42,cat:true};game.colliders.push(game.thomas.col);scene.add(c.g)}
export const turnTo=(a: number,b: any,k: number)=>{let d=b-a;d=Math.atan2(Math.sin(d),Math.cos(d));return a+d*Math.min(1,k)};
// someone close by holding the axe scares him off
export function nearTh(th: ThomasState){let best=null,bd=th.nearQ?3.6:3;for(const q of[game.me,...game.bots]){if(!q||!q.c||!q.c.g.parent||(q===game.me&&game.mode!=='play'))continue;const d=Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z);if(d<bd){bd=d;best=q}}th.nearQ=best;return best}
export function threatOf(th: ThomasState){for(const q of[game.me,...game.bots]){if(!q||!q.c||(q.c.heldK!=='axe'&&!q.c.swD)||(q===game.me&&game.mode!=='play'))continue;if(Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)<(th.scaredOf===q?14:7))return q}return null}
// once he's running he keeps going until there's real space between you
export function catStep(th: ThomasState,tx: number,tz: number,sp: number,dt: number){// move toward a point at a capped speed, sliding round trees and staying on land
 const dx=tx-th.pos.x,dz=tz-th.pos.z,d=Math.hypot(dx,dz);if(d<1e-4)return 0;const st=Math.min(d,sp*dt);let nx=th.pos.x+dx/d*st,nz=th.pos.z+dz/d*st;
 for(const c of game.colliders){if(c===th.col)continue;const ex=nx-c.x,ez=nz-c.z,e=Math.hypot(ex,ez),m=.42+(c.r||0);if(e<m&&e>1e-4){nx=c.x+ex/e*m;nz=c.z+ez/e*m}}
 if(!onDock(nx,nz)&&!onRamp(nx,nz)){const r=Math.hypot(nx,nz),R=swimLimit(nx,nz)-.8;if(r>R){nx*=R/r;nz*=R/r}}
 th.pos.x=nx;th.pos.z=nz;return st}
export function photog(th: ThomasState){if(game.me&&game.mode==='play'&&game.P.eq==='camera'&&game.me.c.camT>.9&&Math.hypot(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z)<12)return game.me;for(const b of game.bots)if(b.c&&b.c.heldK==='camera'&&Math.hypot(b.pos.x-th.pos.x,b.pos.z-th.pos.z)<12)return b;return null}
export const YELLS=['Meow!!','!@%!#@','HISS HISS','MRRROWW!','Put that DOWN!','#$%&!!','Not the stick!!','Hsssss!','Leave me ALONE!','Mew?! MEW!!'];
/* his own house (hamilton 2026-12-25): now and then he's in it, in the armchair or pottering about. The clock decides, so everyone finds him there together. Never while a new mayor still needs him */
let inFor: any=null;
function thomasIn(th: ThomasState,dt: number): {moving:boolean}|null{const h=(game.civic.npc||{}).thomas,room=game.indoor&&game.indoor.h.npc==='thomas'?decorRoom():null,door=h&&{x:h.x+Math.sin(h.rot||0)*2.5,z:h.z+Math.cos(h.rot||0)*2.5};
 const out=()=>{if(!th.in)return null;th.in=false;inFor=null;th.sit=null;th.c.emote=null;th.c.g.visible=true;th.by=undefined;if(th.pos.x>900){const d=door||{x:0,z:3};th.pos.set(d.x,0,d.z);th.yaw=h?h.rot||0:0}return null};
 if(room&&th.in&&inFor===room){}/* he stays as long as you do */
 else if(!h||game.mode!=='play'||game.hall||!game.P.gotKit||mayorNeedsTH()||mayorNeedsHouse()||mayorSuit()||th.fol||(th.talk>0&&!th.in)||!atHome('thomas',wNow()/1000))return out();
 if(room){if(inFor!==room){const p=roomPlace(room,Math.floor(wNow()/6e5));inFor=room;th.in=true;th.by=undefined;th.sit=p.seat;th.pos.set(p.x,0,p.z);th.yaw=p.yaw;th.c.g.visible=true;th.lagT=0}
  if(th.talk>0){th.talk-=dt;if((th.pages&&th.pages.length)||th.sticky)th.talk=Math.max(th.talk,1.2);if(th.talk<=0)$('#bubble').classList.add('hide')}
  if(th.sit){if(!th.c.emote||th.c.emote.k!=='sit')th.c.emote={k:'sit',t:0,seat:th.sit.y}}else if(game.me)th.yaw=turnTo(th.yaw,Math.atan2(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z),dt*6);return{moving:false}}
 if(!th.in){const d=Math.hypot(door!.x-th.pos.x,door!.z-th.pos.z);th.lagT=(th.lagT||0)+dt;if(d>.7&&th.lagT<25&&th.pos.x<900){th.c.emote=null;catStep(th,door!.x,door!.z,1.9,dt);th.yaw=turnTo(th.yaw,Math.atan2(door!.x-th.pos.x,door!.z-th.pos.z),dt*8);return{moving:true}}th.in=true;th.lagT=0}
 inFor=null;th.sit=null;th.c.emote=null;th.c.g.visible=false;th.pos.set(2000,0,2000);return{moving:false}}
export function updateThomas(dt: number){const th=game.thomas;if(!th)return;if(game.hall&&game.hall.phase==='meet'&&hallThomas(th,dt))return;const s=catAt(th.path,wNow()/1000);let moving=false,spd=.5,hm: {moving:boolean}|null=null;
 const thr=threatOf(th);th.scaredOf=thr;if(thr&&thr===game.me)th.chasedMe=Date.now();
 if(thr){th.fol=null;// run away, fast
  if(th.talk>0){th.talk=0;th.pages=null;$('#bubble').classList.add('hide')}th.c.emote=null;th.mim=false;th.flee=1.5;
  let ax=th.pos.x-thr.pos.x,az=th.pos.z-thr.pos.z,l=Math.hypot(ax,az)||1;ax/=l;az/=l;
  const r=Math.hypot(th.pos.x,th.pos.z);if(r>20*shapeF(Math.atan2(th.pos.z,th.pos.x))){const ux=th.pos.x/r,uz=th.pos.z/r;if(ax*ux+az*uz>0){let tx=-uz,tz=ux;if(tx*ax+tz*az<0){tx=-tx;tz=-tz}ax=tx;az=tz}}// near the shore: run along it, not into the sea
  // and he lets you know what he thinks of it
  th.yell=(th.yell||0)-dt;if(th.yell<=0){th.yell=1.5+Math.random()*1.3;let l;do l=YELLS[Math.floor(Math.random()*YELLS.length)];while(l===th.lastYell&&YELLS.length>1);th.lastYell=l;sayOver(th,l);const sy=says[says.length-1];if(sy&&sy.who===th)sy.life=1.6}
  catStep(th,th.pos.x+ax*3,th.pos.z+az*3,8.6,dt);th.yaw=turnTo(th.yaw,Math.atan2(ax,az),dt*14);moving=true;spd=1.5}
 else if((hm=thomasIn(th,dt))){moving=hm.moving}
 else if(th.fol&&followStep(th,dt)){th.yell=0;moving=th.folMv!;spd=th.folSp!}
 else{th.yell=0;
 if(th.flee>0){th.flee-=dt;if(th.flee>0&&game.me)th.yaw=turnTo(th.yaw,Math.atan2(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z),dt*6)}// catches his breath, watching you
 // a friendly cat: when someone right next to him does an emote, he does it with them
 let src=null;const near_=(q: LocalPlayer | Member)=>Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)<4.5;
 if(th.flee<=0){if(game.me&&game.mode==='play'&&game.me.c.emote&&near_(game.me))src=game.me;else for(const b of game.bots)if(b.c.emote&&near_(b)){src=b;break}}
 if(src){th.mim=true}else if(th.mim){th.mim=false;th.c.emote=null}
 if(th.flee>0){}
 else if(th.mim&&th.talk<=0){// joins in: steps to your side with a little space, then faces the camera
  const side=th.pos.x>=src!.pos.x?1:-1,tx=src!.pos.x+side*1.7,tz=src!.pos.z+.2,dd=Math.hypot(tx-th.pos.x,tz-th.pos.z);
  if(dd>.12){catStep(th,tx,tz,2.4,dt);th.yaw=turnTo(th.yaw,Math.atan2(tx-th.pos.x,tz-th.pos.z),dt*10);moving=true;spd=.6;th.c.emote=null}
  else{if(!th.c.emote||th.c.emote.k!==src!.c.emote.k)th.c.emote={k:src!.c.emote.k,t:0};if(th.c.emote.k!=='sleep')th.yaw=turnTo(th.yaw,Math.atan2(cam.position.x-th.pos.x,cam.position.z-th.pos.z),dt*6)}}
 else if(th.talk>0){th.talk-=dt;if((th.pages&&th.pages.length)||th.sticky)th.talk=Math.max(th.talk,1.2);/* tutorials and missions wait for you: action or walking away ends them */th.yaw=turnTo(th.yaw,th.talkYaw,dt*8);if(th.talk<=0)$('#bubble').classList.add('hide')}
 else if(th.listen!>0){th.listen!-=dt;const q=th.listenTo;if(q&&q.pos)th.yaw=turnTo(th.yaw,Math.atan2(q.pos.x-th.pos.x,q.pos.z-th.pos.z),dt*6)}/* stops and looks at whoever is talking to him */
 else if(photog(th)){const q=photog(th),lx=q===game.me?cam.position.x:q!.pos.x,lz=q===game.me?cam.position.z:q!.pos.z;th.yaw=turnTo(th.yaw,Math.atan2(lx-th.pos.x,lz-th.pos.z),dt*6)}// stops and looks into the lens
 else if(nearTh(th)){const q=th.nearQ;th.yaw=turnTo(th.yaw,Math.atan2(q.pos.x-th.pos.x,q.pos.z-th.pos.z),dt*6)}/* someone came close: he stops and looks at them until they leave */
 else{const dx=s.x-th.pos.x,dz=s.z-th.pos.z,d=Math.hypot(dx,dz);
  // follow his route smoothly; if he fell behind (after a chat, an emote or a scare) he trots to catch up instead of jumping
  const blocked=game.me&&game.mode==='play'&&Math.hypot(game.me.pos.x-th.pos.x,game.me.pos.z-th.pos.z)<.95&&((game.me.pos.x-th.pos.x)*dx+(game.me.pos.z-th.pos.z)*dz)>0;// you're in his way: he waits
  th.lagT=d>1.5?(th.lagT||0)+dt:0;if(d>14||th.lagT>8){th.pos.x=s.x;th.pos.z=s.z;th.lagT=0;th.by=undefined}/* fell well behind (stuck on a building, a long chat): he pops back onto his route, so every player sees him in the same spot */else if(!blocked&&d>.01){const sp=d>1.5?3.4:Math.max(1.7,d*4);catStep(th,s.x,s.z,sp,dt);spd=d>1.5?.9:.5}
  moving=!blocked&&(d>.08||s.moving);if(d>.15&&!blocked)th.yaw=turnTo(th.yaw,Math.atan2(dx,dz),dt*8);else if(!blocked&&s.moving)th.yaw=turnTo(th.yaw,s.yaw,dt*8)}}
 th.c.swim=isSwim(th.pos.x,th.pos.z);th.c.swimMove=moving;th.pos.y=baseY(th,dt);th.c.g.position.copy(th.pos);th.c.g.rotation.y=th.yaw;th.col!.x=th.pos.x;th.col!.z=th.pos.z;
 animChar(th.c,dt,moving,spd);if(thr){const A=th.c.arms,w=Math.sin(game.T*19);A[0].rotation.z=-2.5+w*.55;A[1].rotation.z=2.5+w*.55;A[0].rotation.x=A[1].rotation.x=Math.sin(game.T*11)*.3}/* arms flailing as he runs */if(th.talk>0){const k=Math.min(1,th.talk,TALK-th.talk);th.c.head.rotation.x=(Math.sin(game.T*6)*.035+.03)*k;th.c.head.rotation.z+=Math.sin(game.T*3)*.015*k/* a gentle nod, not a sway */}else th.c.head.rotation.x=0;th.c.tail.rotation.y=Math.sin(game.T*(thr?9:2.6))*.4;th.c.tail.rotation.x=(thr?-.9:-.15)+Math.sin(game.T*1.7)*.12;
 {const tk=th.talk>0;if(th.c.tag)th.c.tag.visible=!tk;if(game.me&&game.me.c.tag&&game.P.username)game.me.c.tag.visible=!tk}// name tags step aside for the close-up
 updateThBub();if(th.talk>0){V.set(th.pos.x,th.pos.y+1.6,th.pos.z).project(cam);const b=$('#bubble'),w=b.offsetWidth,hx=(V.x*.5+.5)*gW(),cx=clamp(hx,w/2+14,gW()-w/2-14);b.style.left=cx+'px';b.style.top=Math.max(bubbleMin(b),(-V.y*.5+.5)*gH()-6)+'px';/* sits just over his head (hamilton: was floating too high) */b.style.setProperty('--tx',clamp(hx-(cx-w/2),26,w-26)+'px')}}
/* talk shot: the bubble sits at the top, the HUD steps aside (hamilton) */
// Thomas knows his island: a random fact, built from the island itself
export function islandFact(){const n=(game.island&&game.island.name)||'this island',nT=game.trees.filter(t=>Math.hypot(t.x,t.z)<29).length,nP=game.trees.length-nT,here=game.party.length;
 const F=[`${n} has ${nT} trees and ${nP} palm trees. I've napped under every one.`,
  `The dock on ${n} is the best place to feel the sea breeze.`,
  `${n} is about ${Math.round(74*(1+.03))} steps from one beach to the other.`,
  `You can swim a little way out from ${n}, but the sea gets big fast. Stay close!`,
  `Friends can visit ${n} with the code ${(game.island&&game.island.code)||'on your menu'}.`,
  `It's ${TOD.last||'a lovely time'} on ${n}. Island time follows the host's clock.`,
  here>1?`There are ${here} islanders on ${n} right now. Busy day!`:`It's just us on ${n} right now. Peaceful, isn't it?`,
  `Once you have a house on ${n}, your own mailbox sits right out front. Send a photo sometime!`,
  `The sand on ${n} is warmest in the afternoon. Perfect for a nap.`];
 return pick(Math.random,F.filter(knownHere))}
/* nothing about the dock or its ship while there isn't one */
const knownHere=(l: string)=>!!game.dock||!/\bdock\b/i.test(l);
export const CAREFUL=['Please be careful with that thing!','You nearly gave me a heart attack! Please be careful!','That stick is for trees, not cats!','Phew... I thought I was done for. Please be careful!'];
export const TALK=6;
export const TIPS=[
 'The map shows the whole island. Open it from your backpack, or press M.',
 'With the camera out, tap to snap a photo. Use + and − to zoom in and out.',
 'Your photos are kept in your passport. Tap your name at the top of the screen to open it.',
 'In your passport you can change your look, rename yourself, see your friends and share your island.',
 'Drag things around in your backpack to sort them. Drag one out to drop it on the ground.',
 'Anyone can pick up something that\'s been dropped. If nobody does, it washes away after a few minutes!',
 'Swords are for adventures, not for me! Please keep it pointed elsewhere.',
 'Tap a player\'s name at the top to see their passport and add them as a friend.',
 'Take my picture and send it to me from your Photos. I love getting mail!',
 'See the pirate ship at the end of the dock? Climb aboard and talk to Sailor Sam. He sails to all sorts of places!'];
export function sayThomas(t: string){if(game.thomas)game.thomas.sticky=false;for(let i=says.length-1;i>=0;i--)if(says[i].who===game.thomas){says[i].d.remove();says.splice(i,1)}/* one bubble at a time */const b=$('#bubble');b.innerHTML='';b.classList.add('named');b.append(namePill('Thomas',game.thomas&&game.thomas.c.shirt),thHL(t));b.classList.remove('more');b.classList.remove('hide');game.thomas!.talk=TALK;gibberish(t,game.thomas!.pos.x,game.thomas!.pos.z);if(NET.on&&NET.ws&&NET.ws.readyState===1)NET.send({t:'thsay',text:String(t).slice(0,170)})}
/* everyone else sees what he says to you (hamilton) */
/* tutorial and mission talks play as one paged conversation (action shows the next page); random facts and tips stay one per chat */
/* Thomas's lines: places and items in red, player names in blue */
export const TH_WORDS=['town hall','pirate ship','Sailor Sam','palm trees','palm tree','mailbox','backpack','pockets','camera','photos','photo','beach','house','dock','trees','tree','flag','map','stick','sand path','permits','sea'];
export function thHL(text: string){const f=document.createDocumentFragment(),rx=(x: string)=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),names=[game.P.username,...game.party.map(p=>p.name)].map(n=>String(n||'').trim()).filter(n=>n.length>1),isl=game.island&&game.island.name?[game.island.name]:[];
 const all=[...isl,...TH_WORDS,...names].sort((a,b)=>b.length-a.length);if(!all.length){f.append(text);return f}
 const re=new RegExp('(^|[^\\w])('+all.map(rx).join('|')+')(?![\\w])','gi'),low=names.map(n=>n.toLowerCase());let last=0,m;text=String(text);
 while((m=re.exec(text))){const st=m.index+m[1].length;f.append(text.slice(last,st));const e=document.createElement('span');e.className=low.includes(m[2].toLowerCase())?'hlN':'hlP';e.textContent=m[2];f.append(e);last=st+m[2].length}
 f.append(text.slice(last));return f}
export function sayPages(list: any[]){const pg=list[0],o=typeof pg==='string'?{t:pg}:pg;sayThomas(o.t);thFace(o.face||'n');if(o.give)giveThomas(o.give);if(o.fly)giveFly(o.fly);if(o.then)o.then();game.thomas!.sticky=true;game.thomas!.pages=list.slice(1);$('#bubble').classList.toggle('more',game.thomas!.pages!.length>0)}
/* a new mayor's first jobs (hamilton 2026-12-24): the town hall, then anything at all from its building permits, then the dock, which lets the pirate ship land */
let lessonOn='';/* the island where he has already explained permits, so his thought bubble rests until there's something new */
const hallPages=(first: string)=>[{t:first,face:'wow'},{t:'Here it is, in your pockets. Hold it and pick a nice open spot: it\'s big, so give it plenty of room.',fly:['townhall'],then:()=>srv({t:'thomas_th'}),face:'happy'},{t:'Move it around until its outline is black, not red. Then build it, and come and see me!',face:'wink'}];
const lessonPages=()=>[{t:'What a town hall! Now let\'s practise building.',face:'happy'},{t:'Go inside, walk up to the permit desk and open Building Permits. A path, a tree, a fence: take whichever you like.',face:'think'},{t:'Hold the permit and pick a spot to build. Pick the same spot again to take it away.',face:'n',then:()=>{lessonOn=game.island!.code}},{t:'Build anything you like, then come and see me. I\'ve got a bigger job for you!',face:'wink'}];
function giveDock(){if(freeSlot()<0)toast('Your pockets are full. Make room, then ask Thomas for the dock');else giveThomas(['dock'])}
const dockPages=(first: string)=>[{t:first,face:'wow'},{t:'There\'s a ship out at sea with nowhere to land. Without a dock, nobody can go exploring!',face:'worry'},{t:'Here, I\'ve got everything you need. It\'s in your pockets now.',then:giveDock,face:'happy'},{t:'Take it to the beach and hold it. Point it out to sea, then build it!',face:'wink'}];
export function talkThomas(){if(game.thomas!.talk>0&&!$('#bubble').classList.contains('hide')&&game.thomas!.pages&&game.thomas!.pages.length){sayPages(game.thomas!.pages);return}
 if(game.thomas!.talk>0&&!$('#bubble').classList.contains('hide')){game.thomas!.talk=0;game.thomas!.pages=null;$('#bubble').classList.add('hide');return}/* action again ends the chat */
 let sticky=false;const nm=(game.P.username||'').trim()||'friend',sorry=game.thomas!.chasedMe&&Date.now()-game.thomas!.chasedMe<300000,now=performance.now();let line;
 game.thomas!.pages=null;stopEmote();thFace('n');game.me!.yaw=Math.atan2(game.thomas!.pos.x-game.me!.pos.x,game.thomas!.pos.z-game.me!.pos.z);game.thomas!.talkYaw=Math.atan2(game.me!.pos.x-game.thomas!.pos.x,game.me!.pos.z-game.thomas!.pos.z)+1.05;/* he faces the camera, with you just off to one side */
 if(sorry){line=CAREFUL[Math.floor(Math.random()*CAREFUL.length)];game.thomas!.chasedMe=0}
 else if(!game.P.metThomas&&!game.P.pack){game.P.metThomas=true;save('met thomas',true);return sayPages([{t:`Hi ${nm}! I'm Thomas. Welcome to ${(game.island&&game.island.name)||'the island'}!`,face:'happy'},{t:'You\'ll need somewhere to keep your things, so here\'s a starter backpack. I\'ll pop it in your pockets.',give:['backpack'],face:'wow'},{t:'Tap the empty box in the corner to see your pockets, then drag the backpack onto the box to wear it.',face:'think'},{t:'Come and find me once it\'s on. I have a few more things for you!',face:'wink'}])}
 else if(!game.P.pack){sticky=true;if(!game.P.inv.includes('backpack')&&!game.drops.some((d)=>d.k==='backpack')){giveThomas(['backpack']);thFace('worry');line='Lost your backpack? Here, I had a spare. Drag it onto the empty box to put it on!'}else{thFace('think');line='Put your backpack on first! Open your pockets and drag it onto the empty box.'}}
 else if(!game.P.gotKit){/* the welcome (hamilton: one tidy conversation): who he is, a camera and a map, a few tips, and straight on to the town hall for a new mayor */
  const first=!game.P.metThomas;if(first){game.P.metThomas=true;save('met thomas',true)}const cl=classOf(game.P.cls),isl=(game.island&&game.island.name)||'the island';
  const pages: any[]=[...(first?[{t:`Hi ${nm}! I'm Thomas. Welcome to ${isl}!`,face:'happy'}]:[]),
   {t:cl?`A ${cl.name.toLowerCase()}, with a backpack and everything! You came ready.`:`That backpack suits you, ${nm}!`,face:'wow'},
   {t:'Here, these are for you: a camera and a map.',give:['camera','map'],face:'happy',then:()=>{game.P.gotKit=true;game.P.thomasQ=[];save('thomas kit',true)}},
   {t:TIPS[0],face:'think'},{t:TIPS[1],face:'n'},{t:TIPS[2],face:'wink'}];
  if(mayorNeedsTH())pages.push(...hallPages(`One more thing: you're the mayor of ${isl}! Every island needs a town hall before anything else.`));
  else pages.push({t:'That\'s all for now. Come and talk to me any time!',face:'happy'});
  return sayPages(pages)}
 else if(mayorNeedsTH())return sayPages(hallPages(`You're the mayor of ${game.island!.name}! Every island needs a town hall.`));
 else if(mayorNeedsDock()&&game.P.inv.includes('dock')){sticky=true;thFace('think');line='The dock is in your pockets. Take it to the beach, hold it, point it out to sea and build it!'}
 else if(mayorNeedsDock()&&hasBuilt())return sayPages(dockPages(`You're a real builder now, Mayor ${nm}! And ${game.island!.name} needs a dock.`));
 else if(mayorNeedsDock()){if(lessonOn!==game.island!.code)return sayPages(lessonPages());sticky=true;thFace('think');line='Take a permit from the desk in the town hall and build something with it. Anything you like! Then come and see me.'}
 else if(mayorSuit()){return sayPages([{t:`Mayor ${nm}! A mayor should look the part, don't you think?`,face:'happy'},{t:'Here: a proper suit: jacket, shirt and a bold tie, and some smart shoes to go with it.',fly:['w_buttonup','w_dress'],face:'wow',then:()=>{unlockWear('shirt','buttonup');unlockWear('shoes','dress');game.P.gotSuit=true;save('thomas suit',true)}},{t:'Clothes go in your wardrobe, not your pockets. Tap your name box, then Customize character, and look under Wardrobe.',face:'think'},{t:'Keep exploring and you\'ll find more things to wear!',face:'wink'}])}
 else if(roleOf(myId())==='mayor'&&game.civic.thReady&&!game.civic.th){sticky=true;thFace('think');line='Build the town hall first! Hold it from your pockets and find a big open spot. Then come and see me.'}
 else if(mayorNeedsHouse()&&!game.P.inv.includes('house')){line=`Every mayor needs a home! Your house permit is waiting at the town hall: go to the permit desk inside and open New Constructions.`}
 else if(game.P.thomasMail|0){const g=game.P.thomasMail|0;line=g>1?`Thank you for the ${g} photos, ${nm}! They're going straight on my fridge.`:`Thank you for the photo, ${nm}! It's going straight on my fridge.`;game.P.thomasMail=0;save('thomas mail')}
 else if(game.P.thomasQ&&game.P.thomasQ.length){const k=game.P.thomasQ.shift();store.set('th_player',game.P);line=k!<0?'That\'s all for now. Come and talk to me any time for more tips!':TIPS[k!];game.thomas!.lastNew=now}
 else if(!game.thomas!.lastNew||now-game.thomas!.lastNew>60000){game.thomas!.lastNew=now;line=`${Math.random()<.25?pick(Math.random,[`Hi ${nm}! `,`Oh, ${nm}! `,`Hey there, ${nm}! `]):''}${(game.P.tipN|0)%2?TIPS[[game.dock?9:3,3,5,7,8,0,1,2,4,6][((game.P.tipN|0)>>1)%10]]:islandFact()}`;game.P.tipN=(game.P.tipN|0)+1;store.set('th_player',game.P)}
 else line=smallTalk(nm);/* no new tip yet: a bit of small talk that fits the moment */
 sayThomas(line);game.thomas!.sticky=sticky}
export const SMALL=['I was just counting the trees. I lost count.','Have you been down to the dock lately?','I found a perfect napping spot today. I\'m not telling where.','A butterfly landed on my nose earlier. Best moment of my week.','Do you ever just sit and listen to the waves? It\'s my favourite sound.','I tried to catch a fish off the dock once. The fish won.','My whiskers say the weather will stay nice. They\'re usually right.','Some days I walk the whole beach just to see what washed up.','I like it when the island is busy. More people to say hello to!','If you hear purring in the bushes, that\'s just me resting.','The best thing about an island? Every path leads back to the sea.','I keep every photo I\'m sent on my fridge. It\'s getting very full.','Shh... I think there\'s a crab under the dock. Or it\'s a shell.','The palm trees here sway like they\'re dancing. I join in sometimes.','Have you sent anyone a photo yet? The mailbox by the dock does it.','I like your style today, NAME!','Walking with you is nice. You don\'t step on my tail.','Sailor Sam says there are islands made of nothing but fish. I don\'t believe him. But I hope so.','The pirate ship creaks at night. It sounds like snoring. Good snoring.','If you sail off with Sam, bring your friends. And bring me a snack.'];
export const SMALL_T={morning:['Good morning! The dew on the grass makes my paws all wet.','Mornings are for stretching. Big, long stretches.','The sun\'s just coming up over the dock. Best seat on the island!'],day:['Lovely day for a walk, isn\'t it?','It\'s warm today. Perfect for a nap in the sun.','The sand is nice and toasty right now. My favourite.','Busy afternoon! I\'ve already said hello to three butterflies.'],evening:['The sky goes all orange in the evening. It matches my fur!','Evening is my favourite time for a slow walk along the beach.','The waves get quieter around sunset. Can you hear it?'],night:['It\'s getting late! I can see so many stars from the dock.','Night walks are lovely, but don\'t wander too far in the dark.','Yawn... I should be curled up somewhere by now.']};
export const SMALL_HELD: Record<string, string[]>={axe:['Careful where you swing that stick! Trees are my friends.','Shaking trees is fun, but give them a rest now and then.'],camera:['Ooh, the camera! Want me to pose? I have a good side. Both sides, really.','Take a photo of the sunset sometime. It\'s worth it.'],map:['Got your map out? Tap it to plant a flag where you want to go.']};
export let smallLast: string[]=[];
export function smallTalk(nm: string){const hr=TOD.hr!=null?TOD.hr:12,tk=hr<5||hr>=21?'night':hr<11?'morning':hr<17?'day':'evening',pool=[];
 for(let i=0;i<3;i++)pool.push(...SMALL_T[tk]);/* the time of day comes up often */
 {const W=(<Record<string, string[]>>{rain:['Rain again! Good thing fur dries.','I like the sound of rain on the leaves. Very nap-friendly.'],storm:['Did you hear that thunder? I wasn\'t scared. You were scared.','Stormy! Maybe we should all stay near the town hall.'],fog:['Foggy morning! I can barely see my own tail.','The fog makes the island feel like a secret.'],cloudy:['Cloudy today. The sun is taking a nap too, I think.']})[WX.kind];if(W&&!game.indoor)for(let i=0;i<3;i++)pool.push(...W);if(WX.k.b>.5)pool.push('Look, a rainbow! Quick, take a picture!')}
 if(game.P.eq&&SMALL_HELD[game.P.eq])for(let i=0;i<2;i++)pool.push(...SMALL_HELD[game.P.eq]);
 const others=game.bots.map(b=>String(b.name||(b.c&&b.c.name)||'').trim()).filter(Boolean);if(others.length){const o=others[Math.floor(Math.random()*others.length)];pool.push(`Have you said hi to ${o}? They waved at me earlier.`,`It\'s nice having ${o} on the island too. The more the merrier!`)}
 pool.push(...SMALL,islandFact(),islandFact());
 let l: string,n=0;do l=pool[Math.floor(Math.random()*pool.length)].replace('NAME',nm);while((smallLast.includes(l)||!knownHere(l))&&++n<20);smallLast=[l,...smallLast].slice(0,8);return l}
/* Thomas's faces for tutorials and missions (hamilton): happy ^ ^, wow (big eyes, little o mouth), think (eyes up, one brow), wink, worried */
export function catFace(c: any,H: any,ink: THREE.Material | THREE.Material[]){const f: {eye:Record<number,any>,brow:Record<number,any>,mouth:any[],arc:Record<number,any>,o?:any}={eye:{},brow:{},mouth:[],arc:{}};
 for(const o of H.children){const k=o.userData.fe;if(!k)continue;if(k==='mouth'){f.mouth.push(o);continue}const side=k.endsWith('-1')?-1:1;
  o.userData.p0=o.position.clone();o.userData.s0=o.scale.clone();o.userData.r0=o.rotation.z;f[k.startsWith('eye')?'eye':'brow'][side]=o}
 for(const s of[-1,1]){const e=f.eye[s];if(!e)continue;const a=mesh(new THREE.TorusGeometry(.05,.014,6,12,Math.PI),ink,false);a.position.copy(e.position);a.position.y-=.015;a.position.z+=.004;a.rotation.copy(e.rotation);a.visible=false;H.add(a);f.arc[s]=a}
 const o=mesh(SPH,ink,false);o.scale.set(.04,.045,.02);o.position.set(0,-.17,.425);o.visible=false;H.add(o);f.o=o;c.catF=f;c.faceK='n'}
export function thFace(k: string){const c=game.thomas&&game.thomas.c,f=c&&c.catF;if(!f||c.faceK===k)return;c.faceK=k;
 for(const s of[-1,1]){const e=f.eye[s],b=f.brow[s],a=f.arc[s];if(!e||!b)continue;
  e.position.copy(e.userData.p0);e.scale.copy(e.userData.s0);b.position.copy(b.userData.p0);b.rotation.z=b.userData.r0;
  const closed=k==='happy'||(k==='wink'&&s===-1);e.visible=!closed;a.visible=closed;
  if(k==='happy')b.position.y+=.025;
  if(k==='wow'){e.scale.multiplyScalar(1.4);b.position.y+=.045}
  if(k==='think'){e.position.y+=.018;e.position.x+=.012;if(s===1){b.position.y+=.04;b.rotation.z+=.25}}
  if(k==='wink'&&s===1)b.position.y+=.02;
  if(k==='worry'){b.position.y+=.02;b.rotation.z=b.userData.r0+s*.38;e.scale.multiplyScalar(.85)}}
 for(const m of f.mouth)m.visible=k!=='wow';f.o.visible=k==='wow'}
/* handing things over: Thomas reaches out and each item arcs from his paw to you */
export const flies: any[]=[],icoTex: Record<string, THREE.CanvasTexture>={};
export function itemTex(k: string | number){if(icoTex[k])return icoTex[k];const cv=document.createElement('canvas');cv.width=cv.height=160;const x=cv.getContext('2d')!,t=new THREE.CanvasTexture(cv);icoTex[k]=t;
 x.fillStyle='#fff';x.strokeStyle='#3a2342';x.lineWidth=9;x.beginPath();x.arc(80,80,70,0,7);x.fill();x.stroke();
 const im=new Image();im.onload=()=>{x.drawImage(im,26,26,108,108);t.needsUpdate=true};
 im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent((ICON[k]||'').replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" '));return t}
/* new clothes: into the wardrobe, with a dot on your name box -> passport -> Customize -> Wardrobe */
export function unlockWear(slot: string,id: string){if(!WEAR[slot]||!WEAR[slot][id])return;const own=game.P.ward[slot]=game.P.ward[slot]||[WEAR_DEF[slot]];if(own.includes(id))return;own.push(id);game.P.wNew.push(slot+':'+id);store.set('th_player',game.P);renderHUD();renderPassDot();toast('New in your wardrobe: '+WEAR[slot][id]+'!')}
/** A whole outfit into the wardrobe (for the shop, later): each of its pieces, then pick its colours in Customize. */
export function unlockOutfit(k: string){const o=OUTFITS[k];if(!o)return;for(const[slot,id]of Object.entries(o.wear))unlockWear(slot,id)}
export function renderPassDot(){const b=$('#pCustom');if(!b)return;b.style.position='relative';let d=b.querySelector('.nb');if(game.P.wNew.length&&!d){d=document.createElement('i');d.className='nb';b.append(d)}else if(!game.P.wNew.length&&d)d.remove()}
export function giveFly(ks: any[]){if(!game.thomas||!game.me)return;try{startAct(game.thomas.c,'whack',()=>{})}catch(e: any){}
 ks.forEach((k: any,i: number)=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:itemTex(k),depthTest:false,transparent:true}));sp.renderOrder=20;sp.scale.setScalar(.01);sp.visible=false;scene.add(sp);flies.push({sp,k,t:-i*.38,d:.75})})}
export function updateFlies(dt: number){for(let i=flies.length-1;i>=0;i--){const f=flies[i];f.t+=dt;if(f.t<0)continue;const u=Math.min(1,f.t/f.d),e=u*u*(3-2*u);f.sp.visible=true;
 const a=game.thomas!.pos,b=game.me!.pos,ax=a.x+(b.x-a.x)*.18,az=a.z+(b.z-a.z)*.18;
 f.sp.position.set(lerp(ax,b.x,e),lerp(a.y+.7,b.y+.8,e)+Math.sin(u*Math.PI)*.45,lerp(az,b.z,e));
 f.sp.scale.setScalar(u<.15?u/.15*.55:u>.85?.55*(1-(u-.85)/.15*.7):.55+Math.sin(u*Math.PI)*.1);
 if(u>=1){scene.remove(f.sp);f.sp.material.dispose();flies.splice(i,1);puff(b.x,b.z,'#ffe27a',8);tapSound();if(!game.me!.c.act)try{startAct(game.me!.c,'whack',()=>{})}catch(e: any){}}}}
/* a tutorial or mission talk holds you until it's read: no walking off, no bag or chat over it */
export function talkOn(){return!!(game.thomas&&game.thomas.talk>0&&game.mode==='play'&&!$('#bubble').classList.contains('hide'))}
export function missionOn(){return!!(game.thomas&&game.thomas.talk>0&&game.thomas.sticky&&game.mode==='play'&&!$('#bubble').classList.contains('hide'))}
export let missionWas=false;
export function missionTick(){document.documentElement.classList.toggle('talking',talkOn());const on=missionOn();if(on!==missionWas){missionWas=on;document.documentElement.classList.toggle('mission',on);
 if(on){toggleBag(false);try{closeChat()}catch(e: any){}toggleEmotes(false);if(sticks.L){sticks.L=null;$('#stickL').classList.add('hide')}}renderEq()}
 if(game.thomas&&game.thomas.talk<=0&&game.thomas.c.faceK&&game.thomas.c.faceK!=='n')thFace('n')}
export function giveThomas(ks: any[]){let lost=0;for(const k of ks){if(game.P.inv.includes(k))continue;const i=freeSlot();if(i<0){lost++;game.drops.length<99&&addDrop({id:'d_'+Date.now().toString(36)+k,k,x:game.me!.pos.x,z:game.me!.pos.z+1,by:'thomas'});continue}game.P.inv[i]=k}
 store.set('th_player',game.P);renderBag();giveFly(ks.filter((k: string | null)=>game.P.inv.includes(k)));
 if(lost)toast('No room, so Thomas set it down next to you')}
/* a thought bubble drifts over Thomas whenever he has something to give you or tell you */
export function thomasHas(){if(!game.P.metThomas)return true;if(!game.P.pack)return!game.P.inv.includes('backpack')&&!game.drops.some((d)=>d.k==='backpack');/* mission open: nothing new until the backpack is on (unless it's lost) */return!game.P.gotKit||(mayorNeedsDock()&&!game.P.inv.includes('dock')&&(hasBuilt()||lessonOn!==game.island!.code))||mayorNeedsTH()||mayorSuit()||(game.P.thomasMail|0)>0||!!(game.P.thomasQ&&game.P.thomasQ.length)}
export function updateThBub(){const el=$('#thBub'),th=game.thomas,show=!!(th&&game.mode==='play'&&!game.hall&&!(th.talk>0)&&!(th.flee>0)&&thomasHas()&&th.c.g.visible);el.classList.toggle('hide',!show);if(!show)return;
 V.set(th.pos.x+Math.sin(game.T*1.3)*.18,th.pos.y+1.95+Math.sin(game.T*2.1)*.08,th.pos.z).project(cam);el.style.display=V.z>1?'none':'';el.style.left=(V.x*.5+.5)*gW()+'px';el.style.top=(-V.y*.5+.5)*gH()+'px'}
