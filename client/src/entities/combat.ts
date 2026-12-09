// Combat: your sword, HP, damage and energy, and the sword-carrying strangers camped on each island.
// Strangers mind their own business until they notice you: they see in front of them (never behind) and sense you when
// you're close, sooner when you run. Strike one from behind before it notices you for triple damage.
// Swings land the moment you tap. Each costs energy, which refills fast; spam until it runs dry and you're exhausted
// until it fills back up.
import * as THREE from 'three';
import { game } from '../core/state';
import { scene, cam } from '../render/scene';
import { buildChar, animChar, startAct } from './character';
import { randomApp } from './appearance';
import { swordToHand, swordToBack, SW } from './sword';
import { mulberry, hash, clamp, $ } from '../core/util';
import { resolve, edge } from './player';
import { walkable, polar, spawnPt, toSpawn } from '../world/grid';
import { isSwim, groundY } from '../world/terrain';
import { NET } from '../net/room';
import { view } from '../camera/view';
import { floats, spark, puff, toast, addPart } from './critters';
import { sfx, sfxVol, rr } from '../audio/sound';
import { gainXP, equip } from '../ui/inventory';
import { gW, gH } from '../core/screen';
import { addOutline, tm, mesh } from '../render/materials';
import { HP_BASE } from '../net/party';

/* ---------- tuning (numbers to play with) ---------- */
export const TUNE={
 dmg:[0,12,12,18],/* your three swings */sneakX:3,/* backstab multiplier */
 foeHP:60,foeDmg:[7,10],foeRun:4.4,foeWalk:1.3,
 sight:9,sightCos:.5,/* sees about 60 degrees either side of straight ahead */
 senseStill:1.3,senseWalk:2.2,senseRun:4,/* how close it feels you from any side */
 enMax:100,enCost:20,enRegen:85,enDelay:.25,tiredRegen:45,/* energy */
 hpRegen:6,xpKill:12,respawn:40};

export interface Foe{c:any;pos:THREE.Vector3;yaw:number;home:{x:number;z:number};hp:number;st:'idle'|'alert'|'draw'|'fight'|'return'|'dead';
 t:number;wait:number;tgt:{x:number;z:number}|null;sus:number;q:boolean;cd:number;stun:number;kb:{x:number;z:number};lost:number;side:number;bar:HTMLElement;glint:boolean;fl:number}
export const foes: Foe[]=[];
let campOf: string|null=null;
const ME={tt:0,en:TUNE.enMax,enT:0,tired:false,combo:0,out:99,ko:0,lunge:null as null|{x:number;z:number;t:number},kb:{x:0,z:0},hpAcc:0};
export const combat={hitstop:0,ME};

/* ---------- helpers ---------- */
const ang=(a: number)=>Math.atan2(Math.sin(a),Math.cos(a));
const V=new THREE.Vector3();
const fighting=(f: Foe)=>f.st==='alert'||f.st==='draw'||f.st==='fight';
const hpMax=()=>game.P.hpMax||HP_BASE;
const visible=()=>!!game.me&&game.mode==='play'&&!game.indoor&&!game.hall&&ME.ko<=0;
/** Slows the whole game for a few frames when a blow lands (hit-stop), which sells the impact. */
export function timeScale(raw: number){if(combat.hitstop>0){combat.hitstop-=raw;return .05}return 1}
function setHP(v: number){game.P.hp=clamp(Math.round(v),0,hpMax());const b=$('#hud .me .bar.hp b'),i=$('#hud .me .bar.hp i');if(b)b.style.width=(game.P.hp/hpMax()*100).toFixed(1)+'%';if(i)i.textContent=game.P.hp+'/'+hpMax()}
function pop(text: string,x: number,y: number,z: number,cls: string,life=.9){const d=document.createElement('div');d.className='ft '+cls;d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y,z,life})}
function flash(k: string){let f=$('#cFlash');if(!f){f=document.createElement('div');f.id='cFlash';$('#app').appendChild(f)}f.className='';void f.offsetWidth;f.className=k}
function moveBy(p: THREE.Vector3,dx: number,dz: number,r=.42){let[x,z]=resolve(p.x+dx,p.z+dz,r);[x,z]=edge(x,z);p.x=x;p.z=z}

/* ---------- slash arcs: a pale crescent that flashes along the blade's path ---------- */
const ARC_G=new THREE.RingGeometry(.5,1.5,24,1,-1.15,2.3);
const arcs: {g:THREE.Group;m:THREE.Mesh;t:number}[]=[];
function slashFx(c: any,n: number,col: string){const mat=new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false});
 const m=new THREE.Mesh(ARC_G,mat);m.rotation.x=-Math.PI/2;const w=new THREE.Group();w.rotation.y=-Math.PI/2;w.add(m);
 const tilt=new THREE.Group();tilt.rotation.z=n===1?.22:n===2?-.5:Math.PI/2;tilt.add(w);/* the crescent leans with the swing: flat, rising, or straight down */
 const g=new THREE.Group();g.position.copy(c.g.position);g.position.y+=.8;g.rotation.y=c.g.rotation.y;g.add(tilt);scene.add(g);arcs.push({g,m,t:0})}
function arcTick(dt: number){for(let i=arcs.length-1;i>=0;i--){const a=arcs[i];a.t+=dt;const u=a.t/.16;a.g.scale.setScalar(.85+u*.3);(a.m.material as THREE.MeshBasicMaterial).opacity=.85*(1-u);if(u>=1){scene.remove(a.g);(a.m.material as THREE.Material).dispose();arcs.splice(i,1)}}}

/* ---------- hit feedback: white flash, a blast of bits in the direction of the blow, and popping like a balloon ---------- */
const WHITE=new THREE.MeshBasicMaterial({color:0xffffff});
function flashWhite(f: Foe){if(f.fl<=0)f.c.g.traverse((o: any)=>{if(o.isMesh&&!o.userData.isOl){o.userData.m0=o.material;o.material=WHITE}});f.fl=.085}
function unflash(f: Foe){f.fl=0;f.c.g.traverse((o: any)=>{if(o.isMesh&&o.userData.m0){o.material=o.userData.m0;o.userData.m0=null}})}
function blast(x: number,y: number,z: number,ux: number,uz: number,col: string,n: number){for(let i=0;i<n;i++){const a=Math.atan2(ux,uz)+(Math.random()-.5)*1.3,s=4+Math.random()*7;
  addPart(x,y+(Math.random()-.3)*.5,z,Math.sin(a)*s,1+Math.random()*4.5,Math.cos(a)*s,.3+Math.random()*.3,i%3===0?col:i%3===1?'#ffffff':'#ffe27a',1.3)}}
const bits: {m:THREE.Mesh;v:THREE.Vector3;w:THREE.Vector3;t:number;s0:THREE.Vector3}[]=[];
/** Out of HP: the stranger bursts like a balloon into its pieces, which bounce and crumble away. */
function popFoe(f: Foe,ux: number,uz: number){const c=f.c;unflash(f);c.g.updateMatrixWorld(true);const ctr=f.pos.clone();ctr.y+=.75;
 c.g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl||!o.visible||(o.material&&o.material.transparent))return;const m=new THREE.Mesh(o.geometry,o.material);o.matrixWorld.decompose(m.position,m.quaternion,m.scale);
  const d=m.position.clone().sub(ctr);d.y=Math.abs(d.y)+.35;d.normalize();const s=3.5+Math.random()*4;m.castShadow=true;scene.add(m);
  bits.push({m,v:new THREE.Vector3(d.x*s+ux*3,2.5+d.y*s+Math.random()*2,d.z*s+uz*3),w:new THREE.Vector3((Math.random()-.5)*14,(Math.random()-.5)*14,(Math.random()-.5)*14),t:-Math.random()*.25,s0:m.scale.clone()})});
 c.g.visible=false;puff(f.pos.x,f.pos.z,'#ffffff',22);blast(ctr.x,ctr.y,ctr.z,ux,uz,c.shirt||'#ff5d5d',18);sfx('pop',Math.max(.4,sfxVol(f.pos.x,f.pos.z)),rr(.05))}
function bitTick(dt: number){for(let i=bits.length-1;i>=0;i--){const b=bits[i],m=b.m;b.t+=dt;b.v.y-=20*dt;m.position.addScaledVector(b.v,dt);m.rotation.x+=b.w.x*dt;m.rotation.y+=b.w.y*dt;m.rotation.z+=b.w.z*dt;
  const gy=groundY(m.position.x,m.position.z)+.03;if(m.position.y<gy){m.position.y=gy;b.v.y*=-.35;b.v.x*=.55;b.v.z*=.55;b.w.multiplyScalar(.6)}
  if(b.t>1){const k=Math.max(0,1-(b.t-1)/.6);m.scale.copy(b.s0).multiplyScalar(k);if(k<=0){scene.remove(m);bits.splice(i,1);if(Math.random()<.3)puff(m.position.x,m.position.z,'#e9dcc6',2)}}}}/* crumble */

/* ---------- you ---------- */
/** F, the sword button, or a tap/click while the sword is out. */
export function swordKey(){const me=game.me;if(!me||game.mode!=='play'||game.paused||game.hall||ME.ko>0)return;if(!me.c.sword)return;if(!me.c.swD)drawSword();else swordAttack()}
export function drawSword(){const c=game.me!.c;if(c.swD||c.swim||game.indoor)return;if(c.act&&!SW[c.act.k])c.act=null;if(game.P.eq)equip(null);c.swD=true;startAct(c,'draw',()=>swordToHand(c));NET.fx(12,1);ME.out=0}
export function sheathe(instant?: boolean){const c=game.me&&game.me.c;if(!c||!c.swD)return;c.swD=false;if(instant||c.swim){c.act=null;swordToBack(c)}else startAct(c,'sheathe',()=>swordToBack(c));NET.fx(12,2)}
/** The action button with the sword: swing when it's out; draw it when a fight is on and nothing else is in reach. */
export function swordAction(hasTarget: boolean){const c=game.me&&game.me.c;if(!c||!c.sword||ME.ko>0)return ME.ko>0;
 const near=foes.some(f=>fighting(f)&&f.pos.distanceTo(game.me!.pos)<8);/* a door, seat or mailbox in reach wins, unless a fight is on */
 if(c.swD&&(!hasTarget||near)){swordAttack();return true}
 if(!c.swD&&!hasTarget&&near){drawSword();return true}return false}
function nearestFoe(R: number){const me=game.me!;let best: Foe|null=null,bs=1e9;for(const f of foes){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R)continue;
  const s=d*(Math.abs(ang(Math.atan2(dx,dz)-me.yaw))<1.2?1:1.8);if(s<bs){bs=s;best=f}}return best}
export function swordAttack(){const me=game.me!,c=me.c;if(!c.swD){drawSword();return}
 if(ME.tired){if(performance.now()-ME.tt>700){ME.tt=performance.now();pop('Too tired!',me.pos.x,me.pos.y+2,me.pos.z,'tired',.7)}return}
 const a=c.act;if(a){const m=SW[a.k];/* a tap during a swing's follow-through cuts straight into the next swing (no waiting on the recovery) */
  if(!m||!a.k.startsWith('sw')||a.t<m.hit+.04){if(a.k==='draw'||a.k.startsWith('sw'))me.comboQ=true;return}c.act=null}
 if(ME.en<TUNE.enCost){ME.tired=true;c.tired=1;pop('Exhausted!',me.pos.x,me.pos.y+2,me.pos.z,'tired');return}
 ME.en-=TUNE.enCost;ME.enT=0;if(ME.en<TUNE.enCost){ME.tired=true;c.tired=1;pop('Exhausted!',me.pos.x,me.pos.y+2,me.pos.z,'tired')}
 const chain=performance.now()-(c.lastEnd||0)<420||(a&&a.k.startsWith('sw'));const n=chain?ME.combo%3+1:1;ME.combo=n;
 const f=nearestFoe(3.6);/* lock on: face the nearest one in reach and dash in */
 if(f){const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);me.yaw=Math.atan2(dx,dz);c.g.rotation.y=me.yaw;const go=Math.max(0,d-1.2);if(go>.05)ME.lunge={x:dx/d*go/.06,z:dz/d*go/.06,t:.06}}
 else ME.lunge={x:Math.sin(me.yaw)*5,z:Math.cos(me.yaw)*5,t:.05};
 startAct(c,'sw'+n,()=>strike(n));slashFx(c,n,'#eaf8ff');sfx('swish',1,rr(.08)*(1+n*.06));NET.fx(12,2+n);ME.out=0}
function strike(n: number){const me=game.me;if(!me)return;const R=n===3?2.5:2.3,arc=n===3?.8:1.35;let hit=0,crit=false;
 for(const f of foes){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R||Math.abs(ang(Math.atan2(dx,dz)-me.yaw))>arc)continue;
  const behind=Math.abs(ang(Math.atan2(-dx,-dz)-f.yaw))>Math.PI*.55,sneak=!fighting(f)&&behind;/* you're outside what it can see, and it hasn't noticed you */
  let dmg=TUNE.dmg[n]+Math.floor(Math.random()*4);if(sneak){dmg*=TUNE.sneakX;crit=true}hurtFoe(f,dmg,dx/(d||1),dz/(d||1),sneak,n===3);hit++;
  if(hit===1){ME.kb={x:-dx/(d||1)*3.2,z:-dz/(d||1)*3.2};ME.lunge=null}}/* the blow bounces you back a little */
 if(hit){combat.hitstop=crit?.12:n===3?.09:.075;view.camShake=Math.max(view.camShake,crit?.22:n===3?.16:.1);sfx('whack',1,rr(.06)*(crit?.85:1));if(crit)flash('crit')}}/* freeze a few frames, a small shake, a sharp whack */

/** You take a hit. */
function hurtMe(dmg: number,ux: number,uz: number){const me=game.me!,c=me.c;setHP((game.P.hp??hpMax())-dmg);ME.out=0;ME.kb={x:ux*6,z:uz*6};ME.lunge=null;
 pop('-'+dmg,me.pos.x,me.pos.y+1.9,me.pos.z,'hurt');blast(me.pos.x,me.pos.y+1,me.pos.z,ux,uz,'#ff5d6c',10);flash('hurt');view.camShake=Math.max(view.camShake,.2);combat.hitstop=.07;sfx('whack',.9,.8);sfx('hurt',.8,rr(.05));
 if((game.P.hp??0)<=0){knockOut();return}c.act=null;startAct(c,'hurt');NET.fx(12,6)}
function knockOut(){const me=game.me!,c=me.c;ME.ko=2.6;sheathe(true);c.act=null;c.emote={k:'ko',t:0};toast('You were knocked out!');for(const f of foes)if(fighting(f))giveUp(f)}
/** Holds you still while you're knocked out; true while it lasts. Called by the player update. */
export function koHold(dt: number){if(ME.ko<=0||!game.me)return false;const me=game.me;ME.ko-=dt;me.c.g.position.copy(me.pos);animChar(me.c,dt,false,0);
 if(ME.ko<=0){me.c.emote=null;toSpawn();me.c.g.position.copy(me.pos);me.c.g.rotation.y=me.yaw;setHP(hpMax());ME.en=TUNE.enMax;ME.tired=false;me.c.tired=0;puff(me.pos.x,me.pos.z,'#fff4dc',14)}return true}
/** Your movement speed while fighting: rooted mid-swing, slow when exhausted. */
export function moveScale(){const c=game.me&&game.me.c;if(!c)return 1;return (c.act&&SW[c.act.k]&&c.act.k.startsWith('sw')?.15:1)*(ME.tired?.55:1)}

/* ---------- strangers ---------- */
function makeFoe(x: number,z: number,r: ()=>number): Foe{const c=buildChar(randomApp(r),'');
 /* a red scarf marks them out from friends (their real look comes later) */
 const sc=mesh(new THREE.TorusGeometry(.13,.05,8,18),tm('#d9213b'));sc.rotation.x=Math.PI/2;sc.position.y=.8;c.lower.add(sc);
 const tail=mesh(new THREE.BoxGeometry(.08,.2,.03),tm('#d9213b'));tail.position.set(.06,.7,-.2);tail.rotation.set(.3,0,.25);c.lower.add(tail);addOutline(sc);addOutline(tail);
 scene.add(c.g);const bar=document.createElement('div');bar.className='fhp hide';bar.innerHTML='<b></b>';$('#app').appendChild(bar);
 const y=r()*Math.PI*2;return{c,pos:new THREE.Vector3(x,groundY(x,z),z),yaw:y,home:{x,z},hp:TUNE.foeHP,st:'idle',t:0,wait:1+r()*3,tgt:null,sus:0,q:false,cd:1,stun:0,kb:{x:0,z:0},lost:0,side:r()<.5?-1:1,bar,glint:false,fl:0}}
export function clearFoes(){for(const f of foes){scene.remove(f.c.g);f.bar.remove()}foes.length=0;campOf=null;for(const b of bits)scene.remove(b.m);bits.length=0}
/** A camp of three in a quiet spot away from where you arrive, the same spot every visit (seeded by the island's code). */
function spawnCamp(code: string){clearFoes();campOf=code;const r=mulberry(hash(code+':camp')),sp=spawnPt();let cx=0,cz=0;
 for(let k=0;k<80;k++){const[x,z]=polar(14+r()*16,r()*Math.PI*2);if(!walkable(x,z)||isSwim(x,z)||Math.hypot(x-sp.x,z-sp.z)<13)continue;if(game.colliders.some(q=>Math.hypot(q.x-x,q.z-z)<q.r+3))continue;cx=x;cz=z;break}
 if(!cx&&!cz)return;for(let i=0;i<3;i++){const a=i*2.1+r(),x=cx+Math.cos(a)*1.8,z=cz+Math.sin(a)*1.8;if(walkable(x,z)&&!isSwim(x,z))foes.push(makeFoe(x,z,r))}}
function engage(f: Foe,quick=false){if(fighting(f)||f.st==='dead')return;f.st='alert';f.t=quick?.15:.4;f.sus=1;pop('!',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.8)}
function giveUp(f: Foe){if(f.st==='dead')return;f.st='return';f.tgt={...f.home};f.lost=0;f.sus=0;if(f.c.swD){f.c.swD=false;f.c.act=null;startAct(f.c,'sheathe',()=>swordToBack(f.c))}}
function hurtFoe(f: Foe,dmg: number,ux: number,uz: number,crit: boolean,heavy: boolean){f.hp-=dmg;
 pop(String(dmg),f.pos.x,f.pos.y+1.9,f.pos.z,crit?'dmg crit':'dmg');if(crit)pop('Sneak attack!',f.pos.x,f.pos.y+2.4,f.pos.z,'sneak',1.1);
 blast(f.pos.x,f.pos.y+1,f.pos.z,ux,uz,f.c.shirt||'#ff5d5d',crit?22:14);flashWhite(f);
 f.kb={x:ux*(heavy?9:7),z:uz*(heavy?9:7)};/* shoved back; it comes right back at you */
 if(f.hp<=0){f.st='dead';f.t=0;f.c.act=null;f.bar.classList.add('hide');f.kb={x:0,z:0};popFoe(f,ux,uz);gainXP(TUNE.xpKill);return}
 f.c.act=null;startAct(f.c,'hurt');f.stun=heavy?.55:.36;f.cd=Math.max(f.cd,.45);f.glint=false;
 if(!fighting(f))engage(f,true);for(const o of foes)if(o!==f&&!fighting(o)&&o.st!=='dead'&&o.pos.distanceTo(f.pos)<10){engage(o);o.t+=.3+Math.random()*.3}}/* the others hear the fight */
function foeStrike(f: Foe){const me=game.me;if(!me||!visible())return;const dx=me.pos.x-f.pos.x,dz=me.pos.z-f.pos.z,d=Math.hypot(dx,dz);
 if(d<2.2&&Math.abs(ang(Math.atan2(dx,dz)-f.yaw))<1.2&&!(me.jy>.35)){const[a,b]=TUNE.foeDmg;hurtMe(a+Math.floor(Math.random()*(b-a+1)),dx/(d||1),dz/(d||1))}}

function foeTick(f: Foe,dt: number){const me=game.me,c=f.c;let mx=0,mz=0,sp=0;const see=visible()&&!!me;
 const dx=see?me!.pos.x-f.pos.x:0,dz=see?me!.pos.z-f.pos.z:0,d=see?Math.hypot(dx,dz):1e9,toMe=Math.atan2(dx,dz);
 const turn=(to: number,k: number)=>{f.yaw+=ang(to-f.yaw)*Math.min(1,dt*k)};
 if(f.st==='dead'){f.t+=dt;
  if(f.t>TUNE.respawn){f.st='idle';f.hp=TUNE.foeHP;f.pos.set(f.home.x,groundY(f.home.x,f.home.z),f.home.z);c.emote=null;c.act=null;c.swD=false;swordToBack(c);c.g.visible=true;f.sus=0;f.q=false;puff(f.pos.x,f.pos.z,'#e9dcc6',10)}}
 else if(f.st==='idle'||f.st==='return'){/* minding its own business: wander near camp, stop, look around */
  if(f.tgt){const tx=f.tgt.x-f.pos.x,tz=f.tgt.z-f.pos.z,td=Math.hypot(tx,tz);if(td<.35){f.tgt=null;f.wait=2+Math.random()*4;if(f.st==='return'){f.st='idle';f.hp=TUNE.foeHP}}else{mx=tx/td;mz=tz/td;sp=TUNE.foeWalk*(f.st==='return'?1.6:1);turn(Math.atan2(tx,tz),6)}}
  else{f.wait-=dt;if(Math.random()<dt*.4)f.side=-f.side;f.yaw+=f.side*dt*.25;/* glancing around */if(f.wait<=0){const a=Math.random()*6.28,r=Math.random()*3.5,x=f.home.x+Math.cos(a)*r,z=f.home.z+Math.sin(a)*r;if(walkable(x,z)&&!isSwim(x,z))f.tgt={x,z};else f.wait=1}}
  /* noticing you: seen if you're in front of it, felt if you're close (closer still if you creep, further if you run) */
  let rate=0;if(see){const front=Math.cos(ang(toMe-f.yaw));if(d<TUNE.sight&&front>TUNE.sightCos)rate=Math.max(rate,5-3.8*d/TUNE.sight);
   const ms=Math.hypot(me!.wx||0,me!.wz||0),R=ms>7?TUNE.senseRun:ms>1?TUNE.senseWalk:TUNE.senseStill;if(d<R)rate=Math.max(rate,1.7)}
  if(rate){f.sus+=rate*dt;if(f.sus>.35){if(!f.q){f.q=true;pop('?',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.7)}turn(toMe,2.5);f.tgt=null;mx=mz=0;sp=0}}else{f.sus=Math.max(0,f.sus-dt*.35);if(!f.sus)f.q=false}
  if(f.sus>=1)engage(f)}
 else{/* the fight */
  if(!see||d>18||me!.c.swim){f.lost+=dt;if(f.lost>3){giveUp(f);return}}else f.lost=0;
  if(f.stun>0)f.stun-=dt;
  else if(f.st==='alert'){turn(toMe,9);f.t-=dt;if(f.t<=0&&!c.act){f.st='draw';c.swD=true;startAct(c,'draw',()=>swordToHand(c))}}
  else if(f.st==='draw'){turn(toMe,9);if(!c.act)f.st='fight'}
  else if(c.act&&SW[c.act.k]&&c.act.k.startsWith('esw')){if(c.act.t<.5)turn(toMe,7);/* committed once the wind-up is held */
   if(!f.glint&&c.act.t>.4){f.glint=true;c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<3;i++)spark(V)}}
  else if(see){turn(toMe,10);f.cd-=dt;const busy=foes.some(o=>o!==f&&o.c.act&&o.c.act.k.startsWith('esw'));/* they take turns, one swing at a time */
   const want=f.cd<=0&&!busy?1.45:2.4;
   if(d>want+.25){mx=dx/d;mz=dz/d;sp=TUNE.foeRun}else if(d<want-.45){mx=-dx/d;mz=-dz/d;sp=2.2}else{mx=-dz/d*f.side;mz=dx/d*f.side;sp=1.3;if(Math.random()<dt*.5)f.side=-f.side}/* circle you between swings */
   if(f.cd<=0&&!busy&&d<2.1){const k=Math.random()<.5?'esw1':'esw2';f.glint=false;startAct(c,k,()=>{foeStrike(f);slashFx(c,k==='esw1'?1:2,'#ff8a8a')});f.cd=1.1+Math.random()*.9}}}
 /* move: steering, knock-back, and staying out of each other's way and yours */
 let ox=mx*sp*dt,oz=mz*sp*dt;if(f.kb.x||f.kb.z){ox+=f.kb.x*dt;oz+=f.kb.z*dt;const k=Math.exp(-dt*9);f.kb.x*=k;f.kb.z*=k;if(Math.hypot(f.kb.x,f.kb.z)<.05)f.kb.x=f.kb.z=0}
 if(f.st!=='dead'){for(const o of foes){if(o===f||o.st==='dead')continue;const ex=f.pos.x-o.pos.x,ez=f.pos.z-o.pos.z,ed=Math.hypot(ex,ez);if(ed<.9&&ed>1e-3){ox+=ex/ed*(.9-ed)*.5;oz+=ez/ed*(.9-ed)*.5}}
  if(see&&d<.95&&d>1e-3){ox-=dx/d*(.95-d);oz-=dz/d*(.95-d)}}
 const was=f.pos.clone();if(!isSwim(f.pos.x+ox,f.pos.z+oz))moveBy(f.pos,ox,oz,.42);
 const moved=Math.hypot(f.pos.x-was.x,f.pos.z-was.z)/Math.max(dt,1e-4);f.pos.y=groundY(f.pos.x,f.pos.z);c.g.position.copy(f.pos);c.g.rotation.y=f.yaw;animChar(c,dt,moved>.3,clamp(moved/4,.4,1.2))}

/* ---------- each frame ---------- */
function barTick(){for(const f of foes){const show=f.st!=='dead'&&f.hp<TUNE.foeHP&&f.c.g.visible;/* only once you've landed a hit */if(!show){f.bar.classList.add('hide');continue}
  V.set(f.pos.x,f.pos.y+2.05,f.pos.z).project(cam);if(V.z>1){f.bar.classList.add('hide');continue}f.bar.classList.remove('hide');f.bar.style.left=(V.x*.5+.5)*gW()+'px';f.bar.style.top=(-V.y*.5+.5)*gH()+'px';(f.bar.firstChild as HTMLElement).style.width=(f.hp/TUNE.foeHP*100).toFixed(1)+'%'}
 let e=$('#enBar');if(!e){e=document.createElement('div');e.id='enBar';e.innerHTML='<b></b>';$('#app').appendChild(e)}const me=game.me;
 if(!me||game.mode!=='play'||(ME.en>=TUNE.enMax&&!ME.tired)){e.classList.add('hide');return}V.set(me.pos.x,me.pos.y+2.2,me.pos.z).project(cam);
 e.classList.remove('hide');e.classList.toggle('tired',ME.tired);e.style.left=(V.x*.5+.5)*gW()+'px';e.style.top=(-V.y*.5+.5)*gH()+'px';(e.firstChild as HTMLElement).style.width=(ME.en/TUNE.enMax*100).toFixed(1)+'%'}
export function combatTick(dt: number,raw=dt){for(const f of foes)if(f.fl>0){f.fl-=raw;if(f.fl<=0)unflash(f)}bitTick(dt);
 const code=game.island&&game.mode!=='title'?game.island.code:null;if(code!==campOf){if(code)spawnCamp(code);else clearFoes()}
 arcTick(dt);const me=game.me;
 if(me&&game.mode==='play'&&ME.ko<=0){const c=me.c;
  if(c.swD&&(game.P.eq||game.indoor||c.swim))sheathe(true);
  if(c.swD&&!c.act&&me.comboQ){me.comboQ=false;swordAttack()}
  /* energy: refills fast after a short pause; once you're exhausted it must fill all the way */
  ME.enT+=dt;if(ME.enT>TUNE.enDelay||ME.tired)ME.en=Math.min(TUNE.enMax,ME.en+dt*(ME.tired?TUNE.tiredRegen:TUNE.enRegen));if(ME.tired&&ME.en>=TUNE.enMax){ME.tired=false}c.tired=ME.tired?Math.min(1,(c.tired||0)+dt*6):Math.max(0,(c.tired||0)-dt*4);
  if(ME.lunge){const L=ME.lunge;L.t-=dt;moveBy(me.pos,L.x*dt,L.z*dt);if(L.t<=0)ME.lunge=null}
  if(ME.kb.x||ME.kb.z){moveBy(me.pos,ME.kb.x*dt,ME.kb.z*dt);const k=Math.exp(-dt*9);ME.kb.x*=k;ME.kb.z*=k;if(Math.hypot(ME.kb.x,ME.kb.z)<.05)ME.kb.x=ME.kb.z=0}
  me.c.g.position.x=me.pos.x;me.c.g.position.z=me.pos.z;
  const inFight=foes.some(fighting);ME.out=inFight?0:ME.out+dt;if(c.swD&&ME.out>10&&!c.act)sheathe();
  if(!inFight&&ME.out>4&&(game.P.hp??hpMax())<hpMax()){ME.hpAcc+=dt*TUNE.hpRegen;if(ME.hpAcc>=1){const n=Math.floor(ME.hpAcc);ME.hpAcc-=n;setHP((game.P.hp??hpMax())+n)}}}
 for(const f of foes)foeTick(f,dt);barTick()}

$('#bSword').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();swordKey()});

/* ---------- other players' swords ---------- */
/** Effect 12 from another player: 1 draw, 2 put away, 3-5 swings, 6 hit. */
export function netSword(c: any,a: number){if(!c.sword)return;
 if(a===1){c.swD=true;startAct(c,'draw',()=>swordToHand(c))}
 else if(a===2){c.swD=false;startAct(c,'sheathe',()=>swordToBack(c))}
 else if(a>=3&&a<=5){if(!c.swIn){c.swD=true;swordToHand(c)}c.act=null;startAct(c,'sw'+(a-2));slashFx(c,a-2,'#eaf8ff')}
 else if(a===6){c.act=null;startAct(c,'hurt')}}

/* add ?debug to the address to poke at fights from the browser console */
if(location.search.includes('debug'))(window as any).thDebug={game,foes,combat,TUNE,swordKey,swordAttack,drawSword,sheathe,view,
 /* look at a character up close from angle a (radians around it) */orbit:(o: any,a: number,dist=3.2)=>{view.hook=o?(cm: any)=>{const p=o.c?o.c.g.position:o;cm.position.set(p.x+Math.sin(a)*dist,p.y+1.3,p.z+Math.cos(a)*dist);cm.lookAt(p.x,p.y+.75,p.z)}:null}};
