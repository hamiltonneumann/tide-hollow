// Combat: your sword, HP, damage and energy, and the sword-carrying strangers camped on each island.
// Strangers mind their own business until they notice you: they see in front of them (never behind) and sense you when
// you're close, sooner when you run. Strike one from behind before it notices you for triple damage.
// The sword is an item: hold it and it comes out of the sheath (the sheath shows while you own one). Swings land the
// moment you tap. Each costs energy, which refills fast; spam until it runs dry and you're exhausted until it fills back up.
// Health never comes back on its own: eat fruit (fruit.ts). Strangers fight in rhythms (swing, hop away, three quick
// swings...) and sometimes dodge yours, hopping back or jumping up.
// Co-op: everyone on an island fights the same strangers. The player in the lowest slot runs them (their brains) and
// sends where they are ten times a second, plus each thing they do (swing, dodge, draw...) as it happens. Everyone else
// sends the hits they land. Each player checks the strangers' swings against themselves. XP orbs from a defeated
// stranger appear only for the player who landed the last hit.
import * as THREE from 'three';
import { game } from '../core/state';
import { scene, cam } from '../render/scene';
import { buildChar, animChar, startAct } from './character';
import { randomApp } from './appearance';
import { swordToHand, swordToBack, SW } from './sword';
import { mulberry, hash, clamp, $ } from '../core/util';
import { resolve, edge, hitTree } from './player';
import { walkable, polar, spawnPt, toSpawn } from '../world/grid';
import { isSwim, groundY } from '../world/terrain';
import { NET } from '../net/room';
import { view } from '../camera/view';
import { floats, spark, puff, toast, addPart } from './critters';
import { sfx, sfxVol, rr } from '../audio/sound';
import { gainXP, dropItem } from '../ui/inventory';
import { gW, gH } from '../core/screen';
import { addOutline, tm, mesh } from '../render/materials';
import { HP_BASE, renderMyBars } from '../net/party';
import { store } from '../save/store';
import { tr } from '../ui/traits';

/* ---------- tuning (numbers to play with) ---------- */
export const TUNE={
 dmg:[0,12,12,18],/* your three swings */sneakX:3,/* backstab multiplier */
 foeHP:60,foeDmg:[7,10],foeRun:5.4,foeSprint:7.8,foeWalk:1.3,/* chasing: a run, a sprint after anyone getting away */
 sight:9,sightCos:.5,/* sees about 60 degrees either side of straight ahead */
 senseStill:1.3,senseWalk:2.2,senseRun:4,/* how close it feels you from any side */
 enMax:100,enCost:20,enRegen:85,enDelay:.25,tiredRegen:45,/* energy */
 dodgeOdds:.35,xpKill:15,orbReach:2.2,respawn:40,
 str:2,/* damage per STR point */accCrit:.03,critMax:.6,critX:1.75,/* ACCURACY: crit chance per point */accDodge:.05,/* and fewer dodges */
 dexCost:.04,dexRegen:.06,/* DEX: cheaper swings, faster refill */luckXP:.1,/* LUCK: more XP */
 tiredRush:1.9,/* strangers attack this much faster at someone exhausted */blockHits:3,blockWin:1.5,blockOdds:.7,blockFor:.95,/* a flurry of hits: guard up */
 lowHP:.35,lowDodge:2.2,/* hurt badly: much dodgier */hurtStun:.5,/* their hits hold you this long */coins:[1,5],/* dropped when beaten */hear:12/* others this close join a fight at once */};
/** Energy a swing costs and how fast it refills, after DEX. */
const enCost=()=>TUNE.enCost*Math.max(.5,1-TUNE.dexCost*tr('dex')),regenX=()=>1+TUNE.dexRegen*tr('dex');
/* how strangers fight: a: one swing, c: a quick combo, d: hop away. They loop through a rhythm, then pick another */
const RHYTHMS=['a d a a a','c d a','a a d c','d c a','a c','c a d a a'];

export interface Foe{c:any;pos:THREE.Vector3;yaw:number;home:{x:number;z:number};hp:number;st:'idle'|'alert'|'draw'|'fight'|'return'|'dead';
 t:number;wait:number;tgt:{x:number;z:number}|null;sus:number;q:boolean;cd:number;stun:number;kb:{x:number;z:number};lost:number;side:number;bar:HTMLElement;glint:boolean;fl:number;plan:string[];chain:number;dodge:number;dcd:number;jy:number;vy:number;
 i:number;who:string|null;cols:string[];nx?:number;nz?:number;nyaw?:number;
 pers:{spd:number;agg:number;flank:number};vel:{x:number;z:number};dash:number;hits:number[];block:number}
export const foes: Foe[]=[];
let campOf: string|null=null;
const ME={tt:0,en:TUNE.enMax,enT:0,tired:false,wasTired:false,stun:0,combo:0,out:99,ko:0,lunge:null as null|{x:number;z:number;t:number},kb:{x:0,z:0}};
export const combat={hitstop:0,ME};

/* ---------- helpers ---------- */
const ang=(a: number)=>Math.atan2(Math.sin(a),Math.cos(a));
const V=new THREE.Vector3();
const fighting=(f: Foe)=>f.st==='alert'||f.st==='draw'||f.st==='fight';
const hpMax=()=>game.P.hpMax||HP_BASE;
const visible=()=>!!game.me&&game.mode==='play'&&!game.indoor&&!game.hall&&ME.ko<=0;
const myId=()=>NET.pid||game.P.id;
/** Am I the one running the strangers? The lowest slot on the island (or you, offline). */
export function isHost(){if(!NET.on)return true;const mine=NET.slot??0;return!game.bots.some((b: any)=>b.net&&b.slot!=null&&b.slot<mine)}
function send(o: any){if(NET.on)NET.send({t:'foe',...o})}
/** Everyone the strangers can see: you, and other players on the island who are outdoors and not knocked out. */
interface Tgt{id:string;pos:THREE.Vector3;speed:number;swim:boolean;vx:number;vz:number;tired?:boolean}
const lastP=new Map<string,{x:number;z:number;vx:number;vz:number}>();
function targets(dt: number): Tgt[]{const out: Tgt[]=[];if(visible())out.push({id:myId(),pos:game.me!.pos,speed:Math.hypot(game.me!.wx||0,game.me!.wz||0),swim:!!game.me!.c.swim,vx:0,vz:0,tired:ME.tired});
 for(const b of game.bots as any[])if(b.net&&!b.inside&&b.pos&&!(b.c&&b.c.koUntil>performance.now()))out.push({id:b.id,pos:b.pos,speed:Math.hypot(b.vx||0,b.vz||0),swim:!!b.c.swim,vx:0,vz:0,tired:!!b.c.exh});
 for(const t of out){const l=lastP.get(t.id),k=Math.min(1,dt*6);if(l&&dt>0){l.vx+=((t.pos.x-l.x)/dt-l.vx)*k;l.vz+=((t.pos.z-l.z)/dt-l.vz)*k;l.x=t.pos.x;l.z=t.pos.z;t.vx=l.vx;t.vz=l.vz}else lastP.set(t.id,{x:t.pos.x,z:t.pos.z,vx:0,vz:0});t.speed=Math.max(t.speed,Math.hypot(t.vx,t.vz))}return out}/* how fast each is going, and which way */
/** Slows the whole game for a few frames when a blow lands (hit-stop), which sells the impact. */
export function timeScale(raw: number){if(combat.hitstop>0){combat.hitstop-=raw;return .05}return 1}
/** Health back from eating (the only way to get it back). */
export function healMe(n: number){setHP((game.P.hp??hpMax())+n)}
export const hpFull=()=>(game.P.hp??hpMax())>=hpMax();
function setHP(v: number){game.P.hp=clamp(Math.round(v),0,hpMax());renderMyBars();store.set('th_player',game.P)/* kept across a reload */}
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
/** Bits that blast out in the direction of the blow, in the colours of whoever was hit. */
function blast(x: number,y: number,z: number,ux: number,uz: number,cols: string[],n: number){for(let i=0;i<n;i++){const a=Math.atan2(ux,uz)+(Math.random()-.5)*1.3,s=4+Math.random()*7;
  addPart(x,y+(Math.random()-.3)*.5,z,Math.sin(a)*s,1+Math.random()*4.5,Math.cos(a)*s,.3+Math.random()*.3,cols[i%cols.length],1.4)}}
const bits: {m:THREE.Mesh;v:THREE.Vector3;w:THREE.Vector3;t:number;s0:THREE.Vector3}[]=[];
/** Out of HP: the stranger bursts like a balloon into its pieces, which bounce and crumble away. */
function popFoe(f: Foe,ux: number,uz: number){const c=f.c;unflash(f);c.g.updateMatrixWorld(true);const ctr=f.pos.clone();ctr.y+=.75;
 c.g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl||!o.visible||(o.material&&o.material.transparent))return;const m=new THREE.Mesh(o.geometry,o.material);o.matrixWorld.decompose(m.position,m.quaternion,m.scale);
  const d=m.position.clone().sub(ctr);d.y=Math.abs(d.y)+.35;d.normalize();const s=3.5+Math.random()*4;m.castShadow=true;scene.add(m);
  bits.push({m,v:new THREE.Vector3(d.x*s+ux*3,2.5+d.y*s+Math.random()*2,d.z*s+uz*3),w:new THREE.Vector3((Math.random()-.5)*14,(Math.random()-.5)*14,(Math.random()-.5)*14),t:-Math.random()*.25,s0:m.scale.clone()})});
 c.g.visible=false;puff(f.pos.x,f.pos.z,f.cols[0],22);blast(ctr.x,ctr.y,ctr.z,ux,uz,f.cols,24);sfx('pop',Math.max(.4,sfxVol(f.pos.x,f.pos.z)),rr(.05))}
function bitTick(dt: number){for(let i=bits.length-1;i>=0;i--){const b=bits[i],m=b.m;b.t+=dt;b.v.y-=20*dt;m.position.addScaledVector(b.v,dt);m.rotation.x+=b.w.x*dt;m.rotation.y+=b.w.y*dt;m.rotation.z+=b.w.z*dt;
  const gy=groundY(m.position.x,m.position.z)+.03;if(m.position.y<gy){m.position.y=gy;b.v.y*=-.35;b.v.x*=.55;b.v.z*=.55;b.w.multiplyScalar(.6)}
  if(b.t>1){const k=Math.max(0,1-(b.t-1)/.6);m.scale.copy(b.s0).multiplyScalar(k);if(k<=0){scene.remove(m);bits.splice(i,1);if(Math.random()<.3)puff(m.position.x,m.position.z,'#e9dcc6',2)}}}}/* crumble */

/* ---------- XP orbs: only the player who landed the last hit sees theirs; walk close and they fly to you ---------- */
const ORB_G=new THREE.SphereGeometry(.09,12,10),ORB_M=new THREE.MeshBasicMaterial({color:'#b6ff6a'}),GLOW_M=new THREE.MeshBasicMaterial({color:'#e9ff9a',transparent:true,opacity:.35,depthWrite:false});
const orbs: {g:THREE.Group;v:THREE.Vector3;t:number;xp:number;pull:boolean;coin?:boolean}[]=[];
const COIN_G=new THREE.CylinderGeometry(.13,.13,.04,16),COIN_M=tm('#ffcf4a');
function spawnOrbs(x: number,y: number,z: number,total: number){const n=5;for(let i=0;i<n;i++){const g=new THREE.Group(),m=new THREE.Mesh(ORB_G,ORB_M),h=new THREE.Mesh(ORB_G,GLOW_M);h.scale.setScalar(2);g.add(m,h);g.position.set(x,y,z);scene.add(g);
  const a=Math.random()*Math.PI*2,s=1.5+Math.random()*2;orbs.push({g,v:new THREE.Vector3(Math.cos(a)*s,4+Math.random()*2,Math.sin(a)*s),t:0,xp:Math.round(total/n),pull:false})}}
/** Coins from a beaten stranger: they hop out and spin on the ground until you walk over (only you see yours). */
function spawnCoins(x: number,y: number,z: number,n: number){for(let i=0;i<n;i++){const g=new THREE.Group(),m=mesh(COIN_G,COIN_M);m.rotation.x=Math.PI/2;g.add(m);addOutline(m);g.position.set(x,y,z);scene.add(g);
  const a=Math.random()*Math.PI*2,s=1.2+Math.random()*1.8;orbs.push({g,v:new THREE.Vector3(Math.cos(a)*s,5+Math.random()*2,Math.sin(a)*s),t:-.15*i,xp:0,pull:false,coin:true})}}
function orbTick(dt: number){const me=game.me;for(let i=orbs.length-1;i>=0;i--){const o=orbs[i],g=o.g;o.t+=dt;
  if(me&&o.t>.6&&game.mode==='play'){const dx=me.pos.x-g.position.x,dy=me.pos.y+1-g.position.y,dz=me.pos.z-g.position.z,d=Math.hypot(dx,dy,dz);if(d<TUNE.orbReach)o.pull=true;
   if(o.pull){const s=Math.min(d/dt,4+o.t*6);g.position.x+=dx/d*s*dt;g.position.y+=dy/d*s*dt;g.position.z+=dz/d*s*dt;if(d<.45){if(o.coin){game.P.coins=(game.P.coins||0)+1;store.set('th_player',game.P);const mo=$('#hud .money span');if(mo)mo.textContent=game.P.coins.toLocaleString();sfx('tap',.8,1.6+Math.random()*.2)}else{gainXP(o.xp);sfx('blip'+Math.min(5,(orbs.length%6)),.8)}scene.remove(g);orbs.splice(i,1)}continue}}
  if(o.coin)g.rotation.y+=dt*4;o.v.y-=14*dt;g.position.addScaledVector(o.v,dt);const gy=groundY(g.position.x,g.position.z)+.35+Math.sin(o.t*3+i)*.06;if(g.position.y<gy){g.position.y=gy;o.v.set(0,0,0)}
  if(o.t>90){scene.remove(g);orbs.splice(i,1)}}}

/* ---------- you ---------- */
/** Holding the sword (it's an item) draws it; putting it away sheathes it. */
export function drawSword(){const c=game.me!.c;if(c.swD||c.swim||game.indoor)return;if(c.act&&!SW[c.act.k])c.act=null;c.swD=true;startAct(c,'draw',()=>swordToHand(c));NET.fx(12,1);ME.out=0}
export function sheathe(instant?: boolean){const c=game.me&&game.me.c;if(!c||!c.swD)return;c.swD=false;if(instant||c.swim){c.act=null;swordToBack(c)}else startAct(c,'sheathe',()=>swordToBack(c));NET.fx(12,2)}
/** The action button while holding the sword: swing. A door, seat or mailbox in reach wins, unless a fight is on. */
export function swordAction(hasTarget: boolean){const c=game.me&&game.me.c;if(ME.ko>0)return true;if(!c||!c.sword||game.P.eq!=='sword')return false;
 const near=foes.some(f=>fighting(f)&&f.pos.distanceTo(game.me!.pos)<8);if(hasTarget&&!near)return false;swordAttack();return true}
function nearestFoe(R: number){const me=game.me!;let best: Foe|null=null,bs=1e9;for(const f of foes){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R)continue;
  const s=d*(Math.abs(ang(Math.atan2(dx,dz)-me.yaw))<1.2?1:1.8);if(s<bs){bs=s;best=f}}return best}
/** Exhausted: no swings and no jumps until the energy is back (says so, now and then). */
export function tooTired(){const me=game.me;if(!ME.tired||!me)return false;if(performance.now()-ME.tt>700){ME.tt=performance.now();pop('Too tired!',me.pos.x,me.pos.y+2,me.pos.z,'tired',.7)}return true}
export function swordAttack(){const me=game.me!,c=me.c;if(!c.swD){drawSword();return}
 if(tooTired()||ME.stun>0)return;
 const a=c.act;if(a){const m=SW[a.k];/* a tap during a swing's follow-through cuts straight into the next swing (no waiting on the recovery) */
  if(!m||!a.k.startsWith('sw')||a.t<m.hit+.04){if(a.k==='draw'||a.k.startsWith('sw'))me.comboQ=true;return}c.act=null}
 if(ME.en<enCost()){ME.tired=true;c.tired=1;pop('Exhausted!',me.pos.x,me.pos.y+2,me.pos.z,'tired');return}
 ME.en-=enCost();ME.enT=0;if(ME.en<enCost()){ME.tired=true;c.tired=1;pop('Exhausted!',me.pos.x,me.pos.y+2,me.pos.z,'tired')}
 const chain=performance.now()-(c.lastEnd||0)<420||(a&&a.k.startsWith('sw'));const n=chain?ME.combo%3+1:1;ME.combo=n;
 const f=nearestFoe(3.6);/* lock on: face the nearest one in reach and dash in */
 if(f){const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);me.yaw=Math.atan2(dx,dz);c.g.rotation.y=me.yaw;const go=Math.max(0,d-1.2);if(go>.05)ME.lunge={x:dx/d*go/.06,z:dz/d*go/.06,t:.06}}
 else ME.lunge={x:Math.sin(me.yaw)*5,z:Math.cos(me.yaw)*5,t:.05};
 if(isHost()){for(const o of foes)maybeDodge(o,me.pos.x,me.pos.z,me.yaw,tr('acc'))}else send({a:[+me.pos.x.toFixed(2),+me.pos.z.toFixed(2),+me.yaw.toFixed(2),tr('acc')]});/* whoever runs the strangers decides who dodges */
 startAct(c,'sw'+n,()=>strike(n));slashFx(c,n,'#eaf8ff');sfx('swish',1,rr(.08)*(1+n*.06));NET.fx(12,2+n);ME.out=0}
function strike(n: number){const me=game.me;if(!me)return;const R=n===3?2.5:2.3,arc=n===3?.8:1.35;let hit=0,crit=false;
 for(const f of foes){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R||Math.abs(ang(Math.atan2(dx,dz)-me.yaw))>arc)continue;
  if(f.dodge>0){pop('Miss',f.pos.x,f.pos.y+2,f.pos.z,'tired',.6);continue}/* dodged it */
  if(f.block>0){const ux=dx/(d||1),uz=dz/(d||1);blockFx(f,ux,uz);ME.kb={x:-ux*5,z:-uz*5};ME.lunge=null;hit=-99;continue}/* guard up: bounced off */
  const behind=Math.abs(ang(Math.atan2(-dx,-dz)-f.yaw))>Math.PI*.55,sneak=!fighting(f)&&behind;/* you're outside what it can see, and it hasn't noticed you */
  let dmg=TUNE.dmg[n]+TUNE.str*tr('str')+Math.floor(Math.random()*4),kind=0;if(sneak){dmg*=TUNE.sneakX;crit=true;kind=1}
  else if(Math.random()<Math.min(TUNE.critMax,TUNE.accCrit*tr('acc'))){dmg=Math.round(dmg*TUNE.critX);crit=true;kind=2}/* ACCURACY: a critical hit */
  const ux=dx/(d||1),uz=dz/(d||1);hurtFx(f,dmg,ux,uz,kind);hit++;
  if(isHost())hurtApply(f,dmg,ux,uz,n===3,myId());else{send({h:[f.i,dmg,+ux.toFixed(2),+uz.toFixed(2),n===3?1:0]});f.c.act=null;startAct(f.c,'hurt');f.kb={x:ux*7,z:uz*7}}
  if(hit===1){ME.kb={x:-dx/(d||1)*3.2,z:-dz/(d||1)*3.2};ME.lunge=null}}/* the blow bounces you back a little */
 if(hit<0)return;if(!hit){let bt: any=null,bd=2.4;for(const t of game.trees){const tx=t.x-me.pos.x,tz=t.z-me.pos.z,td=Math.hypot(tx,tz);if(td<bd&&Math.abs(ang(Math.atan2(tx,tz)-me.yaw))<1.2){bd=td;bt=t}}if(bt){hitTree(bt);sfx('whack',.6,1.3)}}/* the blade knocks trees too (fruit falls) */
 if(hit){combat.hitstop=crit?.12:n===3?.09:.075;view.camShake=Math.max(view.camShake,crit?.22:n===3?.16:.1);sfx('whack',1,rr(.06)*(crit?.85:1));if(crit)flash('crit')}}/* freeze a few frames, a small shake, a sharp whack */

/** A blow that lands on a raised guard: sparks, a clang, no damage. */
function blockFx(f: Foe,ux: number,uz: number){const c=f.c;if(c.sword&&c.sword.userData.tip){c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<6;i++)spark(V)}
 pop('Blocked',f.pos.x,f.pos.y+2.1,f.pos.z,'tired',.7);sfx('whack',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),1.9);view.camShake=Math.max(view.camShake,.08);combat.hitstop=Math.max(combat.hitstop,.05);f.kb={x:ux*2,z:uz*2}}

/** You take a hit. */
function hurtMe(dmg: number,ux: number,uz: number){const me=game.me!,c=me.c;setHP((game.P.hp??hpMax())-dmg);ME.out=0;ME.kb={x:ux*6,z:uz*6};ME.lunge=null;
 pop('-'+dmg,me.pos.x,me.pos.y+1.9,me.pos.z,'hurt');blast(me.pos.x,me.pos.y+1,me.pos.z,ux,uz,[game.P.app.topC||'#ff5d6c',game.P.app.skin||'#f6c9a0'],10);flash('hurt');view.camShake=Math.max(view.camShake,.2);combat.hitstop=.07;sfx('whack',.9,.8);sfx('hurt',.8,rr(.05));
 if((game.P.hp??0)<=0){knockOut();return}c.act=null;startAct(c,'hurt');ME.stun=TUNE.hurtStun;me.comboQ=false;NET.fx(12,6)}/* reeling: a beat before you can hit back */
function knockOut(){const me=game.me!,c=me.c;ME.ko=2.6;sheathe(true);c.act=null;c.emote={k:'ko',t:0};toast('You were knocked out!');NET.fx(12,7);if(isHost())for(const f of foes)if(fighting(f)&&f.who===myId())giveUp(f)}
/** Holds you still while you're knocked out; true while it lasts. Called by the player update. */
export function koHold(dt: number){if(ME.ko<=0||!game.me)return false;const me=game.me;ME.ko-=dt;me.c.g.position.copy(me.pos);animChar(me.c,dt,false,0);
 if(ME.ko<=0){me.c.emote=null;toSpawn();me.c.g.position.copy(me.pos);me.c.g.rotation.y=me.yaw;setHP(hpMax());/* you wake up rested */ME.en=TUNE.enMax;ME.tired=false;me.c.tired=0;puff(me.pos.x,me.pos.z,'#fff4dc',14)}return true}
/** Your movement speed while fighting: rooted mid-swing, slow when exhausted. */
export function moveScale(){const c=game.me&&game.me.c;if(!c)return 1;return (c.act&&SW[c.act.k]&&c.act.k.startsWith('sw')?.15:1)*(ME.tired?.55:1)*(ME.stun>0?.1:1)}

/* ---------- strangers ---------- */
function makeFoe(x: number,z: number,r: ()=>number,i: number): Foe{const app: any={...randomApp(r),sword:true,brows:'mad'},c=buildChar(app,'');/* they look cross */
 /* a red scarf marks them out from friends (their real look comes later) */
 const sc=mesh(new THREE.TorusGeometry(.13,.05,8,18),tm('#d9213b'));sc.rotation.x=Math.PI/2;sc.position.y=.8;c.lower.add(sc);
 const tail=mesh(new THREE.BoxGeometry(.08,.2,.03),tm('#d9213b'));tail.position.set(.06,.7,-.2);tail.rotation.set(.3,0,.25);c.lower.add(tail);addOutline(sc);addOutline(tail);
 scene.add(c.g);const bar=document.createElement('div');bar.className='fhp hide';bar.innerHTML='<b></b>';$('#app').appendChild(bar);
 const y=r()*Math.PI*2;return{c,pos:new THREE.Vector3(x,groundY(x,z),z),yaw:y,home:{x,z},hp:TUNE.foeHP,st:'idle',t:0,wait:1+r()*3,tgt:null,sus:0,q:false,cd:1,stun:0,kb:{x:0,z:0},lost:0,side:r()<.5?-1:1,bar,glint:false,fl:0,plan:[],chain:0,dodge:0,dcd:0,jy:0,vy:0,i,who:null,cols:[app.topC,app.botC,app.skin,app.hairC,app.shoeC],
  pers:{spd:.88+r()*.3,agg:.5+r()*.7,flank:(r()<.5?-1:1)*(.25+r()*.5)},vel:{x:0,z:0},dash:0,hits:[],block:0}}/* each one a bit different: quicker, pushier, comes at you from its own side */
export function clearFoes(){for(const f of foes){scene.remove(f.c.g);f.bar.remove()}foes.length=0;campOf=null;for(const b of bits)scene.remove(b.m);bits.length=0;for(const o of orbs)scene.remove(o.g);orbs.length=0}
/** A camp of three in a quiet spot away from where you arrive, the same spot every visit (seeded by the island's code). */
function spawnCamp(code: string){clearFoes();campOf=code;const r=mulberry(hash(code+':camp')),sp=spawnPt();let cx=0,cz=0;
 for(let k=0;k<80;k++){const[x,z]=polar(14+r()*16,r()*Math.PI*2);if(!walkable(x,z)||isSwim(x,z)||Math.hypot(x-sp.x,z-sp.z)<13)continue;cx=x;cz=z;break}/* terrain only, so every player on the island puts the camp in the same place */
 if(!cx&&!cz)return;for(let i=0;i<3;i++){const a=i*2.1+r(),x=cx+Math.cos(a)*1.8,z=cz+Math.sin(a)*1.8;foes.push(makeFoe(x,z,r,foes.length))}}
function engage(f: Foe,who: string|null,quick=false){if(fighting(f)||f.st==='dead')return;f.st='alert';f.t=quick?.15:.4;f.sus=1;f.who=who;ev('al',f)}
function giveUp(f: Foe){if(f.st==='dead')return;f.st='return';f.tgt={...f.home};f.lost=0;f.sus=0;f.who=null;ev('gu',f)}
/** What a hit looks and sounds like on a stranger (every screen shows it). */
/** kind: 0 a plain hit, 1 a sneak attack, 2 a critical hit */
function hurtFx(f: Foe,dmg: number,ux: number,uz: number,kind: number){const crit=kind>0;
 pop(String(dmg),f.pos.x,f.pos.y+1.9,f.pos.z,crit?'dmg crit':'dmg');if(crit)pop(kind===1?'Sneak attack!':'Critical!',f.pos.x,f.pos.y+2.4,f.pos.z,'sneak',1.1);
 blast(f.pos.x,f.pos.y+1,f.pos.z,ux,uz,f.cols,crit?22:14);flashWhite(f)}
/** The hit itself, on the screen that runs the strangers: damage, knock-back, stun, and the fight starting. */
function hurtApply(f: Foe,dmg: number,ux: number,uz: number,heavy: boolean,by: string){if(f.st==='dead')return;
 if(f.block>0){ev('bk',f,[+ux.toFixed(2),+uz.toFixed(2)],by);return}/* guard up: the blade bounces off */
 const crit=!fighting(f)&&dmg>TUNE.dmg[3]+3;f.hp-=dmg;const now=game.T;f.hits=f.hits.filter(t=>now-t<TUNE.blockWin);f.hits.push(now);
 f.kb={x:ux*(heavy?9:7),z:uz*(heavy?9:7)};/* shoved back; it comes right back at you */
 if(f.hp<=0){f.st='dead';f.t=0;f.c.act=null;f.kb={x:0,z:0};ev('po',f,[+ux.toFixed(2),+uz.toFixed(2)],by);return}
 ev('hu',f,[dmg,+ux.toFixed(2),+uz.toFixed(2),crit?1:0],by);f.stun=heavy?.55:.36;f.cd=Math.max(f.cd,.45);f.glint=false;f.chain=0;
 /* hit again and again: next time it gets its guard up (once the stagger wears off) */
 if(fighting(f)&&f.hits.length>=TUNE.blockHits&&Math.random()<TUNE.blockOdds){f.hits=[];f.block=-1}
 if(!fighting(f))engage(f,by,true);for(const o of foes)if(o!==f&&!fighting(o)&&o.st!=='dead'&&o.pos.distanceTo(f.pos)<TUNE.hear)engage(o,by,true)}/* the others nearby jump straight in */
/** You start a swing: a stranger squared up to you may dodge it, hopping back (with a flip) or jumping straight up. */
function maybeDodge(f: Foe,ax: number,az: number,ayaw: number,acc=0){if(f.st!=='fight'||f.stun>0||f.dcd>0||f.jy>0)return;const c=f.c;if(c.act&&SW[c.act.k]&&c.act.t>=SW[c.act.k].hit-.05)return;/* too late: already swinging */
 const dx=f.pos.x-ax,dz=f.pos.z-az,d=Math.hypot(dx,dz);if(d>2.9||Math.abs(ang(Math.atan2(dx,dz)-ayaw))>1.2||Math.random()>Math.min(.85,TUNE.dodgeOdds*(f.hp<TUNE.foeHP*TUNE.lowHP?TUNE.lowDodge:1))*Math.max(.3,1-TUNE.accDodge*acc))return;dodgeOut(f,dx/(d||1),dz/(d||1))}
function dodgeOut(f: Foe,ux: number,uz: number){f.chain=0;f.dcd=(1.3+Math.random()*1.2)*(f.hp<TUNE.foeHP*TUNE.lowHP?.45:1);f.cd=Math.min(f.cd,.3);ev('dg',f,[Math.random()<.6?1:0,+ux.toFixed(2),+uz.toFixed(2)])}
function foeSwing(f: Foe,k: string){ev('sw',f,[k])}

/* ---------- what strangers do, on every screen: the one running them sends each as it happens ---------- */
const ST=['idle','alert','draw','fight','return','dead'] as const;
/** Do it here and tell everyone else. */
function ev(k: string,f: Foe,a: any[]=[],by: string=''){applyEv(k,f,a,by);send({e:[k,f.i,a,by]})}
function applyEv(k: string,f: Foe,a: any[],by: string){const c=f.c;
 if(k==='al'){f.st='alert';pop('!',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.8)}
 else if(k==='dr'){f.st='draw';c.swD=true;startAct(c,'draw',()=>swordToHand(c))}
 else if(k==='gu'){f.st='return';if(c.swD){c.swD=false;c.act=null;startAct(c,'sheathe',()=>swordToBack(c))}}
 else if(k==='sw'){const sk=String(a[0]);if(!SW[sk])return;if(!c.swIn){c.swD=true;swordToHand(c)}f.glint=false;startAct(c,sk,()=>{foeStrike(f);slashFx(c,sk.endsWith('1')?1:2,'#ff8a8a');sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),rr(.08))})}
 else if(k==='dg'){const back=!!a[0];c.act=null;f.vy=back?5:8.5;f.jy=.001;c.air=0;c.jst=back?'flip':'kick';f.kb={x:a[1]*(back?9:2),z:a[2]*(back?9:2)};f.dodge=.34;sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),rr(.1)*.8)}
 else if(k==='bg'){f.block=TUNE.blockFor;c.act=null;if(!c.swIn){c.swD=true;swordToHand(c)}startAct(c,'eblk')}
 else if(k==='bk'){blockFx(f,a[0],a[1]);if(by===myId()){ME.kb={x:-a[0]*5,z:-a[1]*5};ME.lunge=null}}
 else if(k==='hu'){if(by!==myId())hurtFx(f,a[0],a[1],a[2],a[3]|0);c.act=null;startAct(c,'hurt');f.kb={x:a[1]*7,z:a[2]*7}}
 else if(k==='po'){if(by!==myId())hurtFx(f,0,a[0],a[1],0);f.st='dead';f.t=0;c.act=null;f.bar.classList.add('hide');popFoe(f,a[0],a[1]);if(by===myId()){spawnOrbs(f.pos.x,f.pos.y+1,f.pos.z,Math.round(TUNE.xpKill*(1+TUNE.luckXP*tr('luck'))));const[lo,hi]=TUNE.coins;spawnCoins(f.pos.x,f.pos.y+1,f.pos.z,lo+Math.floor(Math.random()*(hi-lo+1)))}}/* XP only for whoever finished it */
 else if(k==='rs'){f.st='idle';f.block=0;f.hits=[];f.hp=TUNE.foeHP;f.pos.set(f.home.x,groundY(f.home.x,f.home.z),f.home.z);f.nx=f.home.x;f.nz=f.home.z;c.emote=null;c.act=null;c.swD=false;swordToBack(c);c.g.visible=true;f.sus=0;f.q=false;f.plan=[];f.chain=0;f.jy=f.vy=0;c.air=-1;puff(f.pos.x,f.pos.z,f.cols[0],10)}}
/** A message about the strangers from another player. */
export function onFoeMsg(m: any){const host=isHost();
 if(m.e&&!host){const[k,i,a,by]=m.e,f=foes[i|0];if(f)applyEv(String(k),f,Array.isArray(a)?a:[],String(by||''))}
 else if(m.s&&!host){m.s.forEach((q: number[],i: number)=>{const f=foes[i];if(!f||!Array.isArray(q))return;f.nx=q[0]/100;f.nz=q[1]/100;f.nyaw=q[2]/100;f.hp=q[3];const st=ST[q[4]]||'idle';
   if(st==='dead'&&f.st!=='dead'){f.st='dead';f.c.g.visible=false}else if(st!=='dead'&&f.st==='dead'&&!f.c.g.visible)applyEv('rs',f,[],'');f.st=st;
   if(fighting(f)&&!f.c.swIn&&!f.c.act){f.c.swD=true;swordToHand(f.c)}else if(!fighting(f)&&f.c.swIn&&!f.c.act){f.c.swD=false;swordToBack(f.c)}})}/* catches up a late joiner too */
 else if(m.h&&host){const[i,dmg,ux,uz,heavy]=m.h,f=foes[i|0];if(f&&isFinite(dmg)&&dmg>0&&dmg<=400)hurtApply(f,dmg,+ux||0,+uz||0,!!heavy,String(m.by||''))}
 else if(m.a&&host){const[x,z,y,acc]=m.a;if([x,z,y].every(isFinite))for(const f of foes)maybeDodge(f,x,z,y,clamp(+acc||0,0,99))}}
let snapT=0;
function snapshot(dt: number){snapT-=dt;if(snapT>0||!NET.on||!foes.length)return;snapT=.1;send({s:foes.map(f=>[Math.round(f.pos.x*100),Math.round(f.pos.z*100),Math.round(ang(f.yaw)*100),Math.max(0,Math.round(f.hp)),ST.indexOf(f.st)])})}
/** Another player runs the strangers: glide to where they say, play what they do. */
function followTick(f: Foe,dt: number){const c=f.c;if(f.nx!=null&&f.nz!=null){const k=Math.min(1,dt*10),dx=f.nx-f.pos.x,dz=f.nz-f.pos.z;if(Math.hypot(dx,dz)>4){f.pos.x=f.nx;f.pos.z=f.nz}else{f.pos.x+=dx*k;f.pos.z+=dz*k}}
 if(f.nyaw!=null)f.yaw+=ang(f.nyaw-f.yaw)*Math.min(1,dt*12);if(f.dodge>0)f.dodge-=dt;
 if(f.jy>0||f.vy>0){f.vy-=26*dt;f.jy=Math.max(0,f.jy+f.vy*dt);if(f.jy===0){f.vy=0;c.air=-1}}
 const lx=c.g.position.x,lz=c.g.position.z,moved=Math.hypot(f.pos.x-lx,f.pos.z-lz)/Math.max(dt,1e-4);f.pos.y=groundY(f.pos.x,f.pos.z)+f.jy;c.g.position.copy(f.pos);c.g.rotation.y=f.yaw;animChar(c,dt,moved>.3,clamp(moved/4,.4,1.2))}
function foeStrike(f: Foe){const me=game.me;if(!me||!visible())return;const dx=me.pos.x-f.pos.x,dz=me.pos.z-f.pos.z,d=Math.hypot(dx,dz);
 if(d<2.2&&Math.abs(ang(Math.atan2(dx,dz)-f.yaw))<1.2&&!(me.jy>.35)){const[a,b]=TUNE.foeDmg;hurtMe(a+Math.floor(Math.random()*(b-a+1)),dx/(d||1),dz/(d||1))}}

function foeTick(f: Foe,dt: number,ts: Tgt[]){if(!isHost()){followTick(f,dt);return}const c=f.c;let mx=0,mz=0,sp=0;
 /* who it's looking at: the player it's fighting, else the nearest */
 let p: Tgt|null=null;if(f.who)p=ts.find(t=>t.id===f.who)||null;if(!p){let bd=1e9;for(const t of ts){const dd=Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z);if(dd<bd){bd=dd;p=t}}if(p&&fighting(f))f.who=p.id}
 const see=!!p,dx=see?p!.pos.x-f.pos.x:0,dz=see?p!.pos.z-f.pos.z:0,d=see?Math.hypot(dx,dz):1e9,toMe=Math.atan2(dx,dz);
 const turn=(to: number,k: number)=>{f.yaw+=ang(to-f.yaw)*Math.min(1,dt*k)};
 if(f.st==='dead'){f.t+=dt;
  if(f.t>TUNE.respawn)ev('rs',f)}
 else if(f.st==='idle'||f.st==='return'){/* minding its own business: wander near camp, stop, look around */
  if(f.tgt){const tx=f.tgt.x-f.pos.x,tz=f.tgt.z-f.pos.z,td=Math.hypot(tx,tz);if(td<.35){f.tgt=null;f.wait=2+Math.random()*4;if(f.st==='return'){f.st='idle';f.hp=TUNE.foeHP}}else{mx=tx/td;mz=tz/td;sp=TUNE.foeWalk*(f.st==='return'?1.6:1);turn(Math.atan2(tx,tz),6)}}
  else{f.wait-=dt;if(Math.random()<dt*.4)f.side=-f.side;f.yaw+=f.side*dt*.25;/* glancing around */if(f.wait<=0){const a=Math.random()*6.28,r=Math.random()*3.5,x=f.home.x+Math.cos(a)*r,z=f.home.z+Math.sin(a)*r;if(walkable(x,z)&&!isSwim(x,z))f.tgt={x,z};else f.wait=1}}
  /* noticing you: seen if you're in front of it, felt if you're close (closer still if you creep, further if you run) */
  let rate=0;for(const t of ts){const tx=t.pos.x-f.pos.x,tz=t.pos.z-f.pos.z,td=Math.hypot(tx,tz);let r=0;if(td<TUNE.sight&&Math.cos(ang(Math.atan2(tx,tz)-f.yaw))>TUNE.sightCos)r=5-3.8*td/TUNE.sight;
   const R=t.speed>7?TUNE.senseRun:t.speed>1?TUNE.senseWalk:TUNE.senseStill;if(td<R)r=Math.max(r,1.7);if(r>rate){rate=r;p=t}}/* any player it sees or feels */
  const pa=p?Math.atan2(p.pos.x-f.pos.x,p.pos.z-f.pos.z):0;
  if(rate){f.sus+=rate*dt;if(f.sus>.35){if(!f.q){f.q=true;pop('?',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.7)}turn(pa,2.5);f.tgt=null;mx=mz=0;sp=0}}else{f.sus=Math.max(0,f.sus-dt*.35);if(!f.sus)f.q=false}
  if(f.sus>=1)engage(f,p?p.id:null)}
 else{/* the fight */
  if(!see||d>18||p!.swim){f.lost+=dt;if(f.lost>3){giveUp(f);return}}else f.lost=0;
  if(f.block<0&&f.stun<=0.05)ev('bg',f);/* guard up */
  if(f.stun>0)f.stun-=dt;
  else if(f.block>0){turn(toMe,12)}/* holding the guard: no swings */
  else if(f.st==='alert'){turn(toMe,9);f.t-=dt;if(f.t<=0&&!c.act)ev('dr',f)}
  else if(f.st==='draw'){turn(toMe,9);if(!c.act)f.st='fight'}
  else if(c.act&&SW[c.act.k]&&/^e(sw|c)/.test(c.act.k)){if(c.act.t<SW[c.act.k].hit-.1)turn(toMe,9);if(f.dash>0){f.dash-=dt;if(d>1.3){mx=dx/d;mz=dz/d;sp=14*f.pers.spd}}/* committed once the wind-up is held */
   if(!f.glint&&c.act.t>SW[c.act.k].hit-.1){f.glint=true;c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<3;i++)spark(V)}}
  else if(see&&f.chain>0&&d<2.7&&f.jy<=0){f.chain--;turn(toMe,30);foeSwing(f,f.chain%2?'ec2':'ec1');if(!f.chain)f.cd=.6+Math.random()*.4}/* the next hit of a combo, straight away */
  else if(see){turn(toMe,10);f.cd-=dt*(p!.tired?TUNE.tiredRush:1);/* you're spent: it presses in */f.chain=0;const busy=foes.some(o=>o!==f&&o.c.act&&/^e(sw|c)/.test(o.c.act.k));/* they take turns, one attacker at a time */
   const want=f.cd<=0&&!busy?1.45:2.4,P=f.pers,away=(p!.vx*dx+p!.vz*dz)/(d||1)/* how fast you're getting away */;
   if(d>want+.25){/* the chase: aim where you're going, swing in from its own side, sprint when you run */
    const lead=clamp(d/7,.15,.6),lx=p!.pos.x+p!.vx*lead-f.pos.x,lz=p!.pos.z+p!.vz*lead-f.pos.z,la=Math.atan2(lx,lz)+P.flank*clamp((d-2.5)/6,0,1)+Math.sin(game.T*2.3+f.i*2)*.18*clamp(d/5,0,1);
    mx=Math.sin(la);mz=Math.cos(la);sp=(away>2.5||d>6?TUNE.foeSprint:TUNE.foeRun)*P.spd;
    if(f.cd<=0&&!busy&&d>2.4&&d<5.2&&f.jy<=0&&Math.random()<dt*P.agg*2.2){f.dash=.22;f.chain=0;foeSwing(f,'ec1');f.cd=.5+Math.random()*.4}}/* a dashing slash to close the gap */
   else if(d<want-.45){mx=-dx/d;mz=-dz/d;sp=2.6}else{mx=-dz/d*f.side;mz=dx/d*f.side;sp=1.6*P.spd;if(Math.random()<dt*.6)f.side=-f.side}/* circle you between swings */
   if(f.dash>0){f.dash-=dt;mx=dx/d;mz=dz/d;sp=14*P.spd;if(d<1.3)f.dash=0}
   if(f.cd<=0&&!busy&&d<2.1&&f.jy<=0){if(!f.plan.length)f.plan=RHYTHMS[Math.floor(Math.random()*RHYTHMS.length)].split(' ');let step=f.plan.shift();if(step==='d'&&p!.tired)step='a';
    if(step==='d'){dodgeOut(f,-dx/d,-dz/d);f.cd=.25}
    else if(step==='c'){f.chain=1+Math.floor(Math.random()*2);foeSwing(f,'ec1')}
    else{foeSwing(f,Math.random()<.5?'esw1':'esw2');f.cd=.35+Math.random()*.35}}}}
 /* move: steering, knock-back, and staying out of each other's way and yours */
 {const k=Math.min(1,dt*(sp>f.pers.spd*6?7:10));f.vel.x+=(mx*sp-f.vel.x)*k;f.vel.z+=(mz*sp-f.vel.z)*k}/* momentum: they lean into a run and skid out of it */
 let ox=f.vel.x*dt,oz=f.vel.z*dt;if(f.kb.x||f.kb.z){ox+=f.kb.x*dt;oz+=f.kb.z*dt;const k=Math.exp(-dt*9);f.kb.x*=k;f.kb.z*=k;if(Math.hypot(f.kb.x,f.kb.z)<.05)f.kb.x=f.kb.z=0}
 if(f.st!=='dead'){for(const o of foes){if(o===f||o.st==='dead')continue;const ex=f.pos.x-o.pos.x,ez=f.pos.z-o.pos.z,ed=Math.hypot(ex,ez);if(ed<.9&&ed>1e-3){ox+=ex/ed*(.9-ed)*.5;oz+=ez/ed*(.9-ed)*.5}}
  if(see&&d<.95&&d>1e-3){ox-=dx/d*(.95-d);oz-=dz/d*(.95-d)}}
 if(f.dodge>0)f.dodge-=dt;if(f.dcd>0)f.dcd-=dt;if(f.jy>0||f.vy>0){f.vy-=26*dt;f.jy=Math.max(0,f.jy+f.vy*dt);if(f.jy===0){f.vy=0;c.air=-1}if(f.jy>0)ox=f.kb.x*dt,oz=f.kb.z*dt}/* in the air: no steering */
 const was=f.pos.clone();if(!isSwim(f.pos.x+ox,f.pos.z+oz))moveBy(f.pos,ox,oz,.42);
 const moved=Math.hypot(f.pos.x-was.x,f.pos.z-was.z)/Math.max(dt,1e-4);f.pos.y=groundY(f.pos.x,f.pos.z)+f.jy;c.g.position.copy(f.pos);c.g.rotation.y=f.yaw;animChar(c,dt,moved>.3,clamp(moved/4,.4,1.2))}

/* ---------- each frame ---------- */
function barTick(){for(const f of foes){const show=f.st!=='dead'&&f.hp<TUNE.foeHP&&f.c.g.visible;/* only once you've landed a hit */if(!show){f.bar.classList.add('hide');continue}
  V.set(f.pos.x,f.pos.y+2.05,f.pos.z).project(cam);if(V.z>1){f.bar.classList.add('hide');continue}f.bar.classList.remove('hide');f.bar.style.left=(V.x*.5+.5)*gW()+'px';f.bar.style.top=(-V.y*.5+.5)*gH()+'px';(f.bar.firstChild as HTMLElement).style.width=(f.hp/TUNE.foeHP*100).toFixed(1)+'%'}
 let e=$('#enBar');if(!e){e=document.createElement('div');e.id='enBar';e.innerHTML='<b></b>';$('#app').appendChild(e)}const me=game.me;
 if(!me||game.mode!=='play'||(ME.en>=TUNE.enMax&&!ME.tired)){e.classList.add('hide');return}V.set(me.pos.x,me.pos.y+2.2,me.pos.z).project(cam);
 e.classList.remove('hide');e.classList.toggle('tired',ME.tired);e.style.left=(V.x*.5+.5)*gW()+'px';e.style.top=(-V.y*.5+.5)*gH()+'px';(e.firstChild as HTMLElement).style.width=(ME.en/TUNE.enMax*100).toFixed(1)+'%'}
export function combatTick(dt: number,raw=dt){for(const f of foes){if(f.fl>0){f.fl-=raw;if(f.fl<=0)unflash(f)}
  if(f.block>0){f.block-=dt;if(f.block<=0){f.block=0;f.cd=0;f.chain=1+(Math.random()<.5?1:0)}}}/* guard down: straight into a counter */bitTick(dt);weaponClock();
 const code=game.island&&game.mode!=='title'?game.island.code:null;if(code!==campOf){if(code)spawnCamp(code);else clearFoes()}
 arcTick(dt);const me=game.me;
 if(me&&game.mode==='play'&&ME.ko<=0){const c=me.c;
  const own=[...game.P.inv,...(game.P.packInv||[])].includes('sword');/* the sheath shows while you own a sword, for everyone */
  if(c.swBack&&c.swBack.visible!==own){c.swBack.visible=own;game.P.app.sword=own;NET.send({t:'look',app:game.P.app,name:game.P.username})}
  const want=game.P.eq==='sword'&&!game.indoor&&!c.swim;if(want&&!c.swD)drawSword();else if(!want&&c.swD)sheathe(game.indoor||c.swim);
  if(c.swD&&!c.act&&me.comboQ){me.comboQ=false;swordAttack()}
  /* energy: refills fast after a short pause; once you're exhausted it must fill all the way */
  if(ME.stun>0)ME.stun-=dt;if(ME.tired!==ME.wasTired){ME.wasTired=ME.tired;NET.fx(12,ME.tired?8:9)}/* let the others' strangers know */
  ME.enT+=dt;if(ME.enT>TUNE.enDelay||ME.tired)ME.en=Math.min(TUNE.enMax,ME.en+dt*(ME.tired?TUNE.tiredRegen:TUNE.enRegen)*regenX());if(ME.tired&&ME.en>=TUNE.enMax){ME.tired=false}c.tired=ME.tired?Math.min(1,(c.tired||0)+dt*6):Math.max(0,(c.tired||0)-dt*4);
  if(ME.lunge){const L=ME.lunge;L.t-=dt;moveBy(me.pos,L.x*dt,L.z*dt);if(L.t<=0)ME.lunge=null}
  if(ME.kb.x||ME.kb.z){moveBy(me.pos,ME.kb.x*dt,ME.kb.z*dt);const k=Math.exp(-dt*9);ME.kb.x*=k;ME.kb.z*=k;if(Math.hypot(ME.kb.x,ME.kb.z)<.05)ME.kb.x=ME.kb.z=0}
  me.c.g.position.x=me.pos.x;me.c.g.position.z=me.pos.z;
  ME.out=foes.some(fighting)?0:ME.out+dt}/* no health regeneration: eat fruit */
 const ts=targets(dt);for(const f of foes)foeTick(f,dt,ts);if(isHost())snapshot(dt);orbTick(dt);barTick()}


/* ---------- the clock shows the weapon you're holding ---------- */
/** Its stats, after your traits: damage range, swings before you tire, crit chance. */
export function swordStats(){const s=TUNE.str*tr('str');return{dmg:[TUNE.dmg[1]+s,TUNE.dmg[3]+s+3],spd:Math.floor(TUNE.enMax/enCost()),crit:Math.round(Math.min(TUNE.critMax,TUNE.accCrit*tr('acc'))*100)}}
let wsKey='';
function weaponClock(){const on=game.P.eq==='sword',st=on?swordStats():null,key=on?JSON.stringify(st):'';if(key===wsKey)return;wsKey=key;
 $('#clock').classList.toggle('wpn',on);if(!st)return;$('#ckWn').textContent='Sword';$('#ckWs').innerHTML=`DMG <b>${st.dmg[0]}-${st.dmg[1]}</b><i>|</i>SPD <b>${st.spd}</b><i>|</i>CRIT <b>${st.crit}%</b>`}

/* ---------- other players' swords ---------- */
/** Effect 12 from another player: 1 draw, 2 put away, 3-5 swings, 6 hit, 7 knocked out. */
export function netSword(c: any,a: number){if(!c.sword)return;
 if(a===1){c.swD=true;startAct(c,'draw',()=>swordToHand(c))}
 else if(a===2){c.swD=false;startAct(c,'sheathe',()=>swordToBack(c))}
 else if(a>=3&&a<=5){if(!c.swIn){c.swD=true;swordToHand(c)}c.act=null;startAct(c,'sw'+(a-2));slashFx(c,a-2,'#eaf8ff')}
 else if(a===6){c.act=null;startAct(c,'hurt')}
 else if(a===7)c.koUntil=performance.now()+2600
 else if(a===8||a===9)c.exh=a===8}/* exhausted, or rested again: strangers press harder while you're spent *//* knocked out: strangers leave them be */

/* add ?debug to the address to poke at fights from the browser console */
if(location.search.includes('debug'))(window as any).thDebug={game,foes,combat,TUNE,swordAttack,drawSword,sheathe,view,gainXP,dropItem,
 /* look at a character up close from angle a (radians around it) */orbit:(o: any,a: number,dist=3.2)=>{view.hook=o?(cm: any)=>{const p=o.c?o.c.g.position:o;cm.position.set(p.x+Math.sin(a)*dist,p.y+1.3,p.z+Math.cos(a)*dist);cm.lookAt(p.x,p.y+.75,p.z)}:null}};
