// The mayor's opening (hamilton 2026-12-10): you wake on a ship out at sea, pirates attack, Thomas helps you
// through your first fight, the ship goes down and you jump; "Several hours later…" you wake on your island's beach.
// Only the island's founder (its mayor) plays it, the first time they land; everyone else just washes up on the
// beach as before. It is played alone: nothing about the ship or its pirates is sent to anyone (combat, room).
// The deck is a box the ground, the shore and the strangers all respect (world/shipzone.ts), staged just off the
// island at z -118 with its bow toward -x, so starboard (where the pirates come from) is the far side, -z.
import * as THREE from 'three';
import { game } from '../core/state';
import { $, clamp, lerp } from '../core/util';
import { scene } from '../render/scene';
import { mesh, tm, addOutline } from '../render/materials';
import { SHIP, shipY } from '../world/shipzone';
import { WX, TOD, hostMinutes } from '../world/sky';
import { buildChar, animChar } from '../entities/character';
import { buildCat } from '../entities/thomas';
import { addPart, splash, toast } from '../entities/critters';
import { spawnPirate, foes, combat, fullHP } from '../entities/combat';
import { sayOver } from '../ui/chat';
import { equip, freeSlot, renderEq } from '../ui/inventory';
import { classOf } from '../core/classes';
import { INAME } from '../ui/icons';
import { sfx } from '../audio/sound';
import { view } from '../camera/view';
import { roleOf } from '../town/roles';
import { NET } from '../net/room';
import { needClass } from '../ui/classpick';
import { intro, setLids } from './intro';
import { startPlay } from './flow';

/** Who sees the ship: the mayor on their island's first landing. Everyone else washes up on the beach. */
export function startIntro(){if(roleOf(NET.on?NET.pid:game.P.id)==='mayor')needClass(startShip);else intro()}

/* ---------- the ships ---------- */
const WOOD='#7a4a2a',DARK='#4a2c18',DECK='#c99a64',SAIL='#f3ead2',GOLD='#e0b040';
const box=(w: number,h: number,d: number,c: string)=>mesh(new THREE.BoxGeometry(w,h,d),tm(c));
const cyl=(r0: number,r1: number,h: number,c: string,n=10)=>mesh(new THREE.CylinderGeometry(r0,r1,h,n),tm(c));
/** A wooden beam from a to b (on the deck plane, at height y), for rails. */
function beam(g: THREE.Group,ax: number,az: number,bx: number,bz: number,y: number,t: number,c: string){const L=Math.hypot(bx-ax,bz-az),m=box(L,t,t,c);m.position.set((ax+bx)/2,y,(az+bz)/2);m.rotation.y=-Math.atan2(bz-az,bx-ax);g.add(m);return m}
/** A sail: a cloth bellied out in the wind, on a yard. */
function sail(w: number,h: number,col: string){const g=new THREE.PlaneGeometry(w,h,8,6),p=g.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)/w*2,v=p.getY(i)/h*2;p.setZ(i,(1-u*u)*(1-v*v*.3)*.55)}g.computeVertexNormals();
 const m=mesh(g,new THREE.MeshToonMaterial({color:col,side:THREE.DoubleSide}));m.rotation.y=-Math.PI/2;return m}
interface Ship{g:THREE.Group;main:THREE.Group;fore:THREE.Group;gap:THREE.Object3D;wake:THREE.Mesh;nest:THREE.Vector3}
/** A two-masted ship, bow toward -x. Deck at local y 0 (hull below), deck box ±hl by ±hw. */
function buildShip(pirate: boolean): Ship{const g=new THREE.Group(),hl=SHIP.hl+.3,hw=SHIP.hw+.3,bow=-hl-2.8;
 const hullC=pirate?'#2f2624':WOOD,deckC=pirate?'#6a5240':DECK,railC=pirate?'#1d1614':DARK,sailC=pirate?'#2c2a33':SAIL;
 const sh=new THREE.Shape();sh.moveTo(hl,-hw+.4);sh.quadraticCurveTo(hl+.15,0,hl,hw-.4);sh.lineTo(hl-.4,hw);sh.lineTo(-hl+1.2,hw);sh.quadraticCurveTo(-hl-.9,hw-.3,bow,0);sh.quadraticCurveTo(-hl-.9,-hw+.3,-hl+1.2,-hw);sh.lineTo(hl-.4,-hw);sh.lineTo(hl,-hw+.4);
 const hull=mesh(new THREE.ExtrudeGeometry(sh,{depth:3.7,bevelEnabled:false,curveSegments:10}),tm(hullC));hull.rotation.x=Math.PI/2;hull.position.y=-.02;g.add(hull);/* shape y is world z; the extrusion runs down */
 const band=mesh(new THREE.ExtrudeGeometry(sh,{depth:.32,bevelEnabled:false,curveSegments:10}),tm(pirate?'#8f2a2a':'#e9d8b0'));band.rotation.x=Math.PI/2;band.position.y=-.55;band.scale.set(1.012,1.04,1);g.add(band);/* a painted stripe */
 const deck=mesh(new THREE.ExtrudeGeometry(sh,{depth:.1,bevelEnabled:false,curveSegments:10}),tm(deckC),false);deck.rotation.x=Math.PI/2;deck.position.y=.06;deck.scale.set(.97,.94,1);g.add(deck);
 for(let k=-3;k<=3;k++){const l=box(hl*2-1.2,.012,.03,pirate?'#4c3a2e':'#a87c4e');l.castShadow=false;l.position.set(-.3,.075,k*.82);g.add(l)}/* plank seams */
 /* the rails: posts and a cap all round, a gap (one piece) on the near side where you jump */
 const rail=(ax: number,az: number,bx: number,bz: number)=>{const L=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(L/1.3)),gr=new THREE.Group();for(let i=0;i<=n;i++){const p=box(.12,.85,.12,railC);p.position.set(ax+(bx-ax)*i/n,.45,az+(bz-az)*i/n);gr.add(p)}beam(gr,ax,az,bx,bz,.88,.16,railC);beam(gr,ax,az,bx,bz,.45,.08,railC);g.add(gr);return gr};
 const gx0=3.2,gx1=5.4,e=hw-.12;
 rail(-hl+1.2,-e,hl-.3,-e);rail(-hl+1.2,e,gx0,e);const gap=rail(gx0,e,gx1,e);rail(gx1,e,hl-.3,e);rail(hl-.1,-e+.3,hl-.1,e-.3);rail(-hl+1.2,-e,bow+.4,0);rail(-hl+1.2,e,bow+.4,0);
 const bs=cyl(.09,.14,4.2,WOOD);bs.rotation.z=Math.PI/2+.25;bs.position.set(bow-1.2,.9,0);g.add(bs);/* the bowsprit */
 /* masts, yards and sails */
 const mast=(x: number,H: number)=>{const m=new THREE.Group();m.position.set(x,0,0);const pole=cyl(.17,.24,H,WOOD);pole.position.y=H/2;m.add(pole);
  for(const[y,w,h]of[[H*.42,5.6,2.9],[H*.74,4.4,2.2]]){const yd=cyl(.08,.08,w+.8,DARK,6);yd.rotation.x=Math.PI/2;yd.position.y=y+h/2;m.add(yd);const s=sail(w,h,sailC);s.position.set(-.15,y,0);m.add(s)}g.add(m);return m};
 const main=mast(.6,11),fore=mast(-6.2,9);
 const nest=cyl(.75,.6,.6,DARK,12);nest.position.y=9.1;main.add(nest);
 const flag=mesh(new THREE.PlaneGeometry(1.3,.8),new THREE.MeshToonMaterial({color:pirate?'#111':'#2f6fd6',side:THREE.DoubleSide}));flag.position.set(.65,11.3,0);flag.rotation.y=Math.PI/2*0;main.add(flag);
 if(pirate){const sk=mesh(new THREE.CircleGeometry(.18,14),new THREE.MeshBasicMaterial({color:'#f4f0e6',side:THREE.DoubleSide}),false);sk.position.set(.65,11.33,.01);main.add(sk)}
 /* cannons through the rails, both sides */
 for(const s of[-1,1])for(const x of[-3.6,1.8,7.2]){const c=cyl(.2,.26,1.5,'#2b2b30',10);c.rotation.x=Math.PI/2*s;c.position.set(x,.55,s*(hw-.65));g.add(c);const w=box(.7,.35,.8,DARK);w.position.set(x,.2,s*(hw-.95));g.add(w)}
 /* the stern: the wheel on its post */
 if(!pirate){const post=box(.3,1,.3,DARK);post.position.set(8.4,.5,0);g.add(post);const wh=new THREE.Group();wh.position.set(8.2,1.15,0);wh.rotation.y=Math.PI/2;
  const rim=mesh(new THREE.TorusGeometry(.55,.05,6,20),tm(WOOD));wh.add(rim);for(let i=0;i<8;i++){const sp=box(1.35,.05,.05,WOOD);sp.rotation.z=i*Math.PI/8*2/2;wh.add(sp)}g.add(wh);
  /* the weapon rack by the mainmast, near side */
  const rk=new THREE.Group();rk.position.set(-.9,0,-hw+.75);rk.rotation.y=Math.PI;const fr=box(1.6,.12,.3,DARK);fr.position.y=1.05;rk.add(fr);for(const sx of[-.75,.75]){const l=box(.12,1.1,.3,DARK);l.position.set(sx,.55,0);rk.add(l)}
  for(const[sx,c]of[[-.45,'#cfd8e3'],[0,'#e8edf2'],[.45,'#cfd8e3']]as[number,string][]){const b=box(.08,.95,.04,c);b.position.set(sx,.62,.12);b.rotation.z=.12;rk.add(b);const hi=box(.26,.06,.08,GOLD);hi.position.set(sx-.04,.98,.12);rk.add(hi)}g.add(rk);
  /* barrels and crates */
  for(const[x,z]of[[-8.2,-2.1],[-7.6,-2.4],[5.6,2.1],[9.4,-2.2],[-4.6,2.3]]){const b=cyl(.38,.34,.85,'#8a5a32',12);b.position.set(x,.43,z);g.add(b);const r=cyl(.4,.4,.06,'#3a3a3a',12);r.position.set(x,.62,z);g.add(r)}
  for(const[x,z]of[[3.4,-2.3],[-9.2,1.9]]){const c=box(.9,.8,.9,'#a87444');c.position.set(x,.4,z);c.rotation.y=.3;g.add(c)}}
 addOutline(g);
 const wake=mesh(new THREE.CircleGeometry(1,28),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.35,depthWrite:false}),false);wake.rotation.x=-Math.PI/2;wake.scale.set(hl+2.4,hw+1.4,1);/* foam where the hull meets the sea (in world space, not tipped with the ship) */
 return{g,main,fore,gap,wake,nest:new THREE.Vector3(.6,9.4,0)}}

/* ---------- the people ---------- */
interface Npc{c:any;pos:THREE.Vector3;yaw:number;name:string;app?:any;to:{x:number;z:number}|null;sp:number;onDeck:boolean}
function npc(app: any,name: string,x: number,z: number,yaw: number): Npc{const c=buildChar(app,name);scene.add(c.g);return{c,pos:new THREE.Vector3(x,0,z),yaw,name,app,to:null,sp:3,onDeck:true}}
/** A pirate's hat: a dark tricorn with a band (the captain's is the same, with gold). */
function hat(c: any,col: string,bandC=GOLD){const H=c.head,top=cyl(.3,.36,.26,col,14);top.position.y=.5;H.add(top);const brim=cyl(.66,.66,.05,col,14);brim.scale.set(1,1,.7);brim.position.y=.4;H.add(brim);const band=cyl(.37,.37,.06,bandC,14);band.position.y=.42;H.add(band);addOutline(top);addOutline(brim)}

/* ---------- the scene ---------- */
type Phase='wake'|'captain'|'rack'|'fight'|'sink'|'leap'|'done';
const S={ph:'wake' as Phase,t:0,T:0,steps:[] as {at:number;fn:()=>void}[],wave:0,mine:[] as Array<{st:string}>,tipT:0,enTip:false,guardTip:false,boom:0,fires:[] as THREE.Vector3[],fall:0,lx:0,lz:0,ly:0,wk:'sword',bow:false,leapT:0,catJ:0,skipped:false,prevEq:null as string|null,tod:0};
let us: Ship|null=null,them: Ship|null=null,capt: Npc|null=null,cat: Npc|null=null,look: Npc|null=null,crew: Npc[]=[],cols: any[]=[];
const W=(x: number,z: number)=>({x:SHIP.x+x,z:SHIP.z+z});/* ship-local (bow toward -x) to world */
const RACK=W(-.9,-1.6),WHEEL=W(7.2,0),GAP=W(4.3,2.5);
function at(dt: number,fn: ()=>void){S.steps.push({at:S.t+dt,fn})}
function go(ph: Phase){S.ph=ph;S.t=0;S.steps=[]}
function say(who: Npc|null,t: string){if(who&&who.c.g.parent)sayOver(who,t,140)}
function objective(t: string|null,mark?: {x:number;z:number}){const o=$('#shipObj');if(t){o.textContent=t;o.classList.remove('hide');o.classList.remove('pop');void o.offsetWidth;o.classList.add('pop')}else o.classList.add('hide');game.mark=mark?{...mark}:null}
function tip(t: string|null,secs=0){const o=$('#shipTip');if(t){o.innerHTML=t;o.classList.remove('hide');S.tipT=secs}else o.classList.add('hide')}
const touch=()=>!!game.touchMode;

export function startShip(){game.mode='play';S.skipped=false;
 if(!us){us=buildShip(false);them=buildShip(true)}
 scene.add(us.g,us.wake,them!.g,them!.wake);them!.g.visible=them!.wake.visible=false;
 us.main.rotation.set(0,0,0);us.main.visible=true;us.gap.visible=true;
 Object.assign(SHIP,{on:true,roll:0,pitch:0,sink:0,open:false,lock:true,survived:false});
 S.T=0;S.wave=0;S.mine=[];S.fires=[];S.fall=0;S.boom=0;S.enTip=false;S.guardTip=false;
 /* the crew: the captain at the wheel, the lookout up the mainmast, two hands at the far-side cannons, Thomas */
 capt=npc({height:1.12,gender:'girl',hair:'braid',skin:'#e8b48a',hairC:'#f7f1e3',topC:'#24406b',botC:'#efe2c6',shoeC:'#2a1e1a'},'Captain Wren',WHEEL.x+1.1,WHEEL.z,-Math.PI/2);hat(capt.c,'#1b1b24');
 look=npc({height:.95,gender:'boy',hair:'messy',skin:'#c4865a',hairC:'#2b1d16',topC:'#e4572e',botC:'#3b4a6b',shoeC:'#2a1e1a'},'Lookout',0,0,Math.PI);look.onDeck=false;scene.remove(look.c.g);us.main.add(look.c.g);look.c.g.position.set(0,8.85,0);look.c.g.rotation.y=Math.PI;
 crew=[npc({height:1,gender:'boy',hair:'crop',skin:'#f6c9a0',hairC:'#6b3e22',topC:'#f3ead2',botC:'#3b4a6b',shoeC:'#2a1e1a'},'Sailor',W(1.8,-1.9).x,W(1.8,-1.9).z,Math.PI),
  npc({height:1.05,gender:'girl',hair:'pony',skin:'#8d5a3b',hairC:'#2b1d16',topC:'#f3ead2',botC:'#7a3b2e',shoeC:'#2a1e1a'},'Sailor',W(-3.6,-1.9).x,W(-3.6,-1.9).z,Math.PI)];
 cat=Object.assign({c:buildCat()},{pos:new THREE.Vector3(W(-6.6,-.9).x,0,W(-6.6,-.9).z),yaw:Math.PI*.15,name:'Thomas',to:null,sp:4.2,onDeck:true}) as Npc;scene.add(cat.c.g);
 /* what you can't walk through */
 cols=[{x:W(.6,0).x,z:W(.6,0).z,r:.4},{x:W(-6.2,0).x,z:W(-6.2,0).z,r:.4},{x:W(8.4,0).x,z:W(8.4,0).z,r:.45},{x:RACK.x,z:RACK.z-.75,r:.75},
  ...[[-8.2,-2.1],[-7.6,-2.4],[5.6,2.1],[9.4,-2.2],[-4.6,2.3],[3.4,-2.3],[-9.2,1.9]].map(([x,z])=>({x:W(x,z).x,z:W(x,z).z,r:.5}))];game.colliders.push(...cols);
 /* you: on deck near the bow, weapon in the bag until you take one from the rack */
 const me=game.me!;me.pos.set(W(-5.2,.4).x,0,W(-5.2,.4).z);me.pos.y=shipY(me.pos.x,me.pos.z);me.yaw=Math.PI/2;me.wx=me.wz=0;me.c.g.position.copy(me.pos);me.c.g.rotation.set(0,me.yaw,0);
 const cl=classOf(game.P.cls);S.wk=cl?cl.weapon:'sword';S.bow=S.wk==='bow';S.prevEq=game.P.eq||null;if(game.P.eq)equip(game.P.eq);/* put away */
 WX.force='cloudy';S.tod=TOD.shift;TOD.shift+=(16.6*60-hostMinutes())/60;startPlay();document.documentElement.classList.add('onShip');fullHP();
 $('#lids').classList.remove('hide');setLids(0);$('#skip').classList.remove('hide');$('#shipFade').className='';
 go('wake');
 at(2.6,()=>say(cat,'Oi! You\'re finally awake!'));
 at(5.6,()=>say(cat,'The captain wants a word. She\'s up at the wheel, at the back of the ship.'));
 at(6.4,()=>objective('Talk to the captain at the wheel',WHEEL))}

/** Every frame, from the main loop. */
export function shipTick(dt: number){if(!SHIP.on||!us)return;S.t+=dt;S.T+=dt;const me=game.me;if(!me)return;
 for(let i=S.steps.length-1;i>=0;i--)if(S.t>=S.steps[i].at){const s=S.steps[i];S.steps.splice(i,1);s.fn()}
 if(S.tipT>0){S.tipT-=dt;if(S.tipT<=0)tip(null)}
 /* the sea: a gentle roll and bob, then a list and a sinking stern once she's hit */
 const sinking=S.ph==='sink'||S.ph==='leap',k=sinking?clamp(S.boom/14,0,1):0;
 SHIP.roll=.035*Math.sin(S.T*.8)+k*.11;SHIP.pitch=-.012*Math.sin(S.T*.55+1)-k*.05;SHIP.sink=.08*Math.sin(S.T*1.1)+k*1.1;
 us.g.position.set(SHIP.x,SHIP.y-SHIP.sink,SHIP.z);us.g.rotation.set(-SHIP.roll,0,SHIP.pitch);us.wake.position.set(SHIP.x,.06,SHIP.z);
 if(them!.g.visible){const tz=SHIP.z-10.6,p=them!.g.position;p.z+=(tz-p.z)*Math.min(1,dt*.28);p.x+=(SHIP.x+1.5-p.x)*Math.min(1,dt*.3);p.y=SHIP.y-.1+.1*Math.sin(S.T*1.05+2);them!.g.rotation.set(.04*Math.sin(S.T*.9+1),0,.015*Math.sin(S.T*.6));them!.wake.position.set(p.x,.06,p.z)}
 /* the people stand on the deck as it moves */
 for(const n of[capt,cat,...crew])if(n&&n.onDeck){if(n.to){const dx=n.to.x-n.pos.x,dz=n.to.z-n.pos.z,d=Math.hypot(dx,dz);if(d<.15)n.to=null;else{const s=Math.min(d,n.sp*dt);n.pos.x+=dx/d*s;n.pos.z+=dz/d*s;n.yaw=Math.atan2(dx,dz)}}
  n.pos.y=shipY(n.pos.x,n.pos.z);n.c.g.position.copy(n.pos);n.c.g.rotation.y=n.yaw;animChar(n.c,dt,!!n.to,n.sp/4)}
 if(look&&look.c.g.parent)animChar(look.c,dt,false);
 if(cat){cat.c.tail.rotation.y=Math.sin(S.T*(S.ph==='fight'?9:2.6))*.4}
 /* fire and smoke once she's burning */
 if(S.fires.length)for(const f of S.fires){if(Math.random()<dt*14){const p=f.clone();us.g.localToWorld(p);addPart(p.x+(Math.random()-.5)*.7,p.y+.2,p.z+(Math.random()-.5)*.7,(Math.random()-.5)*.6,2+Math.random()*1.5,(Math.random()-.5)*.6,.55+Math.random()*.3,Math.random()<.5?0xff7a1a:0xffc53a,1.3,true)}
  if(Math.random()<dt*5){const p=f.clone();us.g.localToWorld(p);addPart(p.x,p.y+1.4,p.z,(Math.random()-.5)*.4,1.4,(Math.random()-.5)*.4,1.6,0x55555f,2.2,true)}}
 if(S.fall>0&&S.fall<1){S.fall=Math.min(1,S.fall+dt/1.4);const u=S.fall*S.fall;us.main.rotation.x=-1.32*u;if(S.fall>=1){view.camShake=Math.max(view.camShake,.5);sfx('crack',1,.7);for(let i=0;i<30;i++){const p=new THREE.Vector3(.6,.5,-SHIP.hw-1-Math.random()*6);us.g.localToWorld(p);splash(p.x,p.z,2)}}}
 if(S.ph==='wake'){const t=S.t,lid=t<.6?0:t<1.4?(t-.6)/.8*.5:t<1.7?.5-(t-1.4)/.3*.5:t<2.1?0:t<2.9?(t-2.1)/.8:1;setLids(Math.min(1,lid));if(t>=2.9&&SHIP.lock){SHIP.lock=false;$('#lids').classList.add('hide')}
  if(S.t>6.4&&near(WHEEL,2.6))captainTalk()}
 else if(S.ph==='rack'){if(near(RACK,1.7))takeBlade()}
 else if(S.ph==='fight')fightTick();
 else if(S.ph==='sink'){S.boom+=dt;if(SHIP.open&&near(GAP,1.5))leap()}
 else if(S.ph==='leap')leapTick(dt)}
const near=(p: {x:number;z:number},r: number)=>!!game.me&&Math.hypot(game.me.pos.x-p.x,game.me.pos.z-p.z)<r;

function captainTalk(){go('captain');objective(null);const c=capt!;c.yaw=Math.atan2(game.me!.pos.x-c.pos.x,game.me!.pos.z-c.pos.z);
 say(c,'There you are, sleepyhead! Fair winds today. We\'ll make port by sundown.');
 at(4.2,()=>{sfx('bell',.8);say(look,'SHIP OFF THE STARBOARD SIDE!');them!.g.visible=them!.wake.visible=true;them!.g.position.set(SHIP.x-6,SHIP.y,SHIP.z-46)});
 at(6.6,()=>{c.yaw=Math.PI;say(c,'Black sails... PIRATES! ALL HANDS TO BATTLE STATIONS!');sfx('bell',.9)});
 at(9.8,()=>{cannon(false);say(cat,'They\'re firing on us!')});
 at(11.2,()=>{cannon(true)});
 at(12.6,()=>{cannon(false,true);c.yaw=Math.atan2(game.me!.pos.x-c.pos.x,game.me!.pos.z-c.pos.z);say(c,'Don\'t just stand there! Grab a blade from the rack!');
  cat!.to={x:RACK.x+1.6,z:RACK.z+.4};go('rack');objective('Grab a weapon from the rack',RACK)})}

/** A cannon shot. ours: one of our hands fires back; hit: it lands on our deck. */
function cannon(ours: boolean,hit=false){view.camShake=Math.max(view.camShake,ours?.15:hit?.45:.25);sfx('boom',ours?.8:1,ours?1.1:.9);
 const src=new THREE.Vector3(ours?1.8:-1,.6,ours?-SHIP.hw-.6:SHIP.hw+.4);(ours?us!.g:them!.g).localToWorld(src);
 for(let i=0;i<14;i++)addPart(src.x,src.y,src.z,(Math.random()-.5)*2,1+Math.random(),(ours?-1:1)*(2+Math.random()*3),.9+Math.random()*.5,i<4?0xffd25a:0xdedede,1.6,true);
 if(ours)return;
 if(hit){const p=new THREE.Vector3(-4+Math.random()*3,.3,-1.5);us!.g.localToWorld(p);debris(p,22)}
 else{const x=SHIP.x+(Math.random()-.5)*14,z=SHIP.z-SHIP.hw-1.5-Math.random()*2;splash(x,z,26);sfx('p_water',.9,.7)}}
function debris(p: THREE.Vector3,n: number){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=2+Math.random()*4;addPart(p.x,p.y+.3,p.z,Math.cos(a)*s,3+Math.random()*4,Math.sin(a)*s,.9+Math.random()*.4,i%3?0x8a5a32:0xffb347,1.3)}sfx('crack',.9,1)}

function takeBlade(){const P=game.P,k=S.wk;
 if(!P.inv.includes(k)){const j=(P.packInv||[]).indexOf(k);if(j>=0)P.packInv![j]=null;const i=freeSlot();if(i>=0)P.inv[i]=k}
 if(P.eq!==k)equip(k);renderEq();sfx('swish',.8,.8);toast(`You grabbed a ${(INAME[k]||'blade').toLowerCase()}!`);
 go('fight');objective(null);S.wave=0;cat!.to=W(-7.4,-1.2);say(cat,S.bow?'A bow! Good choice. Here they come!':'Here they come! Show them what you\'ve got!');at(1.6,()=>wave())}

/** The boarders: one, then two, then three. Each wave teaches one thing. */
function wave(){S.wave++;const n=S.wave,from={x:SHIP.x,z:SHIP.z-SHIP.hw-4};
 for(let i=0;i<n;i++){const x=SHIP.x-1.5+(i-(n-1)/2)*3.2+(Math.random()-.5),z=SHIP.z-SHIP.hw+.5;setTimeout(()=>{if(S.ph!=='fight'||!SHIP.on)return;const f=spawnPirate(x,z,from);hat(f.c,'#22202a','#d9213b');S.mine.push(f);sfx('flip',.6)},i*450)}
 const T=touch(),act=T?'<b>Tap</b> the right side of the screen':'<b>Click</b> or press <b>E</b>';
 if(n===1){objective('Fight off the pirate!');tip(S.bow?`${T?'<b>Hold</b> the right side':'<b>Hold</b> the mouse or <b>E</b>'} to draw your bow, <b>let go</b> to shoot. ${T?'Drag':'Arrow keys or the mouse'} to aim.`:`${act} to swing. Keep going for a three-hit combo!`,12)}
 if(n===2){objective('Two more are coming aboard!');if(!S.bow){S.guardTip=true;tip(`<b>Hold</b> ${T?'your finger down':'the mouse button or <b>E</b>'} to raise your guard. Blocked hits do no harm.`,12)}else tip('Keep your distance and shoot. They\'re faster than they look!',8)}
 if(n===3){objective('Three at once! Hold the deck!');tip('Keep moving, take them one at a time, and guard when they wind up.',9);say(capt,'Hold the line! Don\'t let them take the ship!')}}
function fightTick(){const alive=S.mine.filter(f=>f.st!=='dead').length,spawned=S.mine.length;
 if(!S.enTip&&S.wave>0&&combat.ME.en<45){S.enTip=true;tip('Every swing costs <b>energy</b>, the bar over your head. Run dry and you\'re worn out for a while, so pace yourself!',9);say(cat,'Easy! Catch your breath!')}
 if(S.wave>0&&spawned>=S.wave*(S.wave+1)/2&&alive===0&&!S.steps.length){
  if(S.wave<3){say(cat,S.wave===1?'You got him! More are coming!':'Nice! Watch out, here comes a whole bunch!');at(2.4,()=>wave())}
  else{go('sink');sinkStart()}}}

function sinkStart(){tip(null);objective(null);say(cat,'We did it! They\'re...');
 at(1.4,()=>{/* the powder store goes up */const p=new THREE.Vector3(.6,.4,-1.6);us!.g.localToWorld(p);debris(p,40);sfx('boom',1,.6);view.camShake=Math.max(view.camShake,.9);WX.force='storm';
  S.fires.push(new THREE.Vector3(1.2,0,-1.8),new THREE.Vector3(-3.2,0,-2),new THREE.Vector3(6.4,0,-1.4));for(const f of foes)if(f.st!=='dead')f.hp=1;
  say(cat,'FIRE!');for(const c of crew){c.to=W(-9.6+Math.random(),2.4);c.sp=4.5}});
 at(2.6,()=>{S.fall=.001;say(look,'The mast! LOOK OUT!')});
 at(4.4,()=>{for(const c of crew)overboard(c)});
 at(3.6,()=>{if(look){look.c.g.parent?.remove(look.c.g)}/* he jumped clear */const c=capt!;c.c.emote={k:'ko',t:0};sfx('hurt',.7,.8);say(c,'Argh... my leg...')});
 at(5.6,()=>{const p=new THREE.Vector3(4.3,.5,SHIP.hw);us!.g.localToWorld(p);debris(p,18);us!.gap.visible=false;view.camShake=Math.max(view.camShake,.4);cannon(false)});
 at(6.4,()=>say(capt,'Listen to me. This ship is done for. Get off this vessel.'));
 at(9.8,()=>{say(capt,'Live to see another sunrise. GO!')});
 at(12,()=>{SHIP.open=true;cat!.to={x:GAP.x+1,z:GAP.z-.6};say(cat,'The rail\'s broken over there! We have to JUMP!');objective('Jump overboard!',GAP)})}
function overboard(n: Npc){n.onDeck=false;const x0=n.pos.x,z0=n.pos.z,y0=n.pos.y;let t=0;const id=setInterval(()=>{t+=.03;const u=Math.min(1,t/.9);n.c.g.position.set(x0,y0+Math.sin(u*Math.PI)*1.6-u*(y0+.8),z0+u*3.5);if(u>=1){clearInterval(id);splash(x0,z0+3.5,14);scene.remove(n.c.g)}},30)}

function leap(){go('leap');SHIP.lock=true;objective(null);tip(null);const me=game.me!;S.lx=me.pos.x;S.lz=me.pos.z;S.ly=me.pos.y;me.yaw=0;me.c.g.rotation.y=0;me.c.jst='flip';me.c.air=0;sfx('jump',1);S.catJ=0}
function leapTick(dt: number){const me=game.me!,t=S.t,u=Math.min(1,t/1.05);
 if(u<1){me.pos.set(S.lx,S.ly+Math.sin(u*Math.PI)*1.9-u*(S.ly+1.3),S.lz+u*4.2);me.c.g.position.copy(me.pos);me.c.g.rotation.x=u*.9;animChar(me.c,dt,false)}
 else if(!S.catJ){S.catJ=1;splash(me.pos.x,me.pos.z,30);sfx('p_water',1,.8);me.c.g.visible=false;$('#shipFade').className='under';
  if(cat)overboard(cat)}
 if(t>1.2&&t<3.2&&Math.random()<dt*30)addPart(me.pos.x+(Math.random()-.5)*1.4,-.6,me.pos.z+(Math.random()-.5)*1.4,0,1.5+Math.random(),0,.9,0xcdeeff,.8,true);/* bubbles */
 if(t>2.4&&S.catJ===1){S.catJ=2;$('#shipFade').className='black';$('#shipFadeT').textContent='Several hours later…'}
 if(t>5.6&&S.catJ===2){S.catJ=3;endShip()}}

/** Off the ship and onto the beach: everything the scene made goes away, then the usual wake-up on the sand. */
function endShip(){go('done');const me=game.me!;SHIP.on=false;SHIP.lock=false;SHIP.open=false;SHIP.survived=!S.skipped;WX.force=null;TOD.shift=S.tod;
 for(const o of[us!.g,us!.wake,them!.g,them!.wake])scene.remove(o);us!.main.rotation.set(0,0,0);us!.gap.visible=true;
 for(const n of[capt,cat,...crew])if(n)scene.remove(n.c.g);if(look)look.c.g.parent?.remove(look.c.g);capt=cat=look=null;crew=[];S.fires=[];S.fall=0;
 for(const c of cols){const i=game.colliders.indexOf(c);if(i>=0)game.colliders.splice(i,1)}cols=[];
 objective(null);tip(null);document.documentElement.classList.remove('onShip');
 me.c.g.visible=true;me.c.g.rotation.set(0,0,0);me.c.jst=null;me.c.air=-1;if(game.P.eq)equip(game.P.eq);fullHP();
 intro();/* the eyes start closed: the black can go */setTimeout(()=>{$('#shipFade').className=''},60)}
$('#skip').addEventListener('click',()=>{if(!SHIP.on||S.ph==='done')return;S.skipped=true;$('#shipFade').className='black';$('#shipFadeT').textContent='';setTimeout(()=>{if(SHIP.on)endShip()},450)});
/* exported for tests and screenshots */
export const shipDebug={S,go:(ph: string)=>{if(ph==='fight'){go('rack');takeBlade()}else if(ph==='sink'){go('sink');sinkStart()}else if(ph==='captain')captainTalk()}};
void lerp;
if(location.search.includes('debug'))(window as any).thShip={S,go:shipDebug.go,SHIP};
