/* Rooms (phase 2 split from main.ts, code moved verbatim): going inside a home, room layouts, the town hall's inside, photos and mail. */
import { inTalk } from '../camera/talkcam';
import { homeRoom, openUp, placeProp } from '../town/village';
import { homeSeat } from '../town/villagers';
import * as THREE from 'three';
import { mulberry, $, esc, clamp, hash, lerp } from '../core/util';
import { tm, mesh, addOutline } from '../render/materials';
import { FB, FC, fGrain, placeFurn, furnTexture, fPut, fCanvas } from '../render/furniture';
import { game } from '../core/state';
import { ROOM, HALLR, MUSR, SHOPR, groundY } from './terrain';
import { AREA } from '../area/state';
import { scene, cam, R } from '../render/scene';
import { tapSound, placeSound, doorSound, shutterSound } from '../audio/sound';
import { saveLocalCivic } from './permits';
import { myId, roleOf, srv, allHomes, npcInfo, roles } from '../town/roles';
import { vacantHome } from './houses';
import { camF, V3, V4 } from '../camera/camera';
import { view } from '../camera/view';
import { haptic } from '../ui/tactile';
import { cover, covered, READ_MS } from '../ui/loading';
import { store } from '../save/store';
import { fixApp } from '../entities/appearance';
import { save } from '../save/profile';
import { islandG } from './island';
import { gp } from '../core/keys';
import { flagCloth, flagMat } from './flag';
import { BANK_ROOM } from './bank';
import { homeIn, homeLayout } from './homelayout';
import { paper } from './papers';
import { SHELTER_ROOM } from './shelter';
import { openMuseum } from './museumroom';
import { equip, toggleBag } from '../ui/inventory';
import { friends, fmtSeen } from '../ui/passport';
import { toast } from '../entities/critters';
import { mapBase, closeMap } from '../ui/islandmap';
import { openModal, closeModals } from '../ui/modals';
import { hue, nothing, PICS } from '../ui/cards';
import { headPic } from '../ui/customizer';
import { NET } from '../net/room';
import { setSmile } from '../render/ripples';
import type { TownHall, Member, Building } from '../core/types';

/* ---------- inside a home (hamilton 2026-12-06): action at a door -> Enter home / Close; a default 10 by 10 room with walls and a floor, to be made editable later ----------
   The room is built once, far off to the east and below sea level, so nothing on the island shows through. Walk out through the doorway to leave. */
export function roomTex(kind: string){const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d')!,r=mulberry(kind==='floor'?11:23);
 if(kind==='floor'){for(let i=0;i<8;i++){const c=['#b88552','#b07e4c','#bd8a57','#b5814f'][i%4];x.fillStyle=c;x.fillRect(0,i*32,256,32);x.fillStyle='rgba(90,55,30,.35)';x.fillRect(0,i*32,256,2);const j=(i%2?96:200);x.fillRect(j,i*32,2,32);
  for(let k=0;k<14;k++){x.fillStyle=`rgba(${r()<.5?'90,55,30':'255,235,200'},${.06+r()*.08})`;x.fillRect(r()*256,i*32+3+r()*26,10+r()*40,1.5)}}}
 else{x.fillStyle='#e6d2b0';x.fillRect(0,0,256,256);for(let k=0;k<26;k++){const px=(k%5)*52+(Math.floor(k/5)%2?26:0)+6,py=Math.floor(k/5)*52+10;x.fillStyle='rgba(214,150,140,.45)';x.beginPath();x.arc(px,py,5,0,7);x.fill();x.fillStyle='rgba(150,190,140,.45)';x.fillRect(px-1,py+5,2,8)}
  for(let k=0;k<400;k++){x.fillStyle=`rgba(120,90,60,${.03+r()*.04})`;x.fillRect(r()*256,r()*256,2,2)}}
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
/* the cut-away front + open top, closed for the camera (hamilton): a front wall with the doorway, a lintel over it, and a ceiling */
export function roomShut(g: THREE.Group,wall: any,W: any,D: number,H: number,door: number,ceil: string | number | THREE.Color | undefined){const sh=new THREE.Group();g.add(sh);const sw=W/2-door;
 for(const sd of[-1,1])sh.add(wall(sw+.12,sd*(door+sw/2+.06),D/2+.12,Math.PI));
 const li=wall(door*2,0,D/2+.12,Math.PI);li.scale.y=(H-2.5)/H;li.position.y=2.5;for(const c of li.children)if(c.position.y<1.3)c.visible=false;sh.add(li);
 {const dw=door*2,dz=D/2+.2,dm=tm('#8b5a3c'),pm=tm('#a8703f');const d=new THREE.Mesh(FB(dw,2.5,.08),dm);d.position.set(0,1.25,dz);sh.add(d);/* the door, shut, so the lens never looks out into nothing */
  for(const sd of(dw>2.4?[-1,1]:[0])){const pw=dw>2.4?dw/2-.3:dw-.5;for(const[py,ph]of[[.75,.9],[1.85,.7]]){const pn=new THREE.Mesh(FB(pw,ph,.04),pm);pn.position.set(sd*dw/4,py,dz-.05);sh.add(pn)}const kb=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),tm('#e8c35a'));kb.position.set(sd?sd*.18:dw/2-.25,1.15,dz-.09);sh.add(kb)}}
 const cm=new THREE.MeshToonMaterial({color:new THREE.Color(ceil)});const c=new THREE.Mesh(new THREE.BoxGeometry(W+.48,.12,D+.48),cm);c.position.y=H+.06;sh.add(c);
 for(const z of[-D/4,D/4]){const b=new THREE.Mesh(new THREE.BoxGeometry(W,.16,.22),tm('#c9a27a'));b.position.set(0,H-.08,z);sh.add(b)}return sh}
export function buildRoom(){if(game.roomG)return game.roomG;const g=new THREE.Group();g.position.set(ROOM.x,ROOM.y,ROOM.z);const W=ROOM.W,D=ROOM.D,H=3.1;
 const ft=roomTex('floor');ft.repeat.set(2.5,2.5);const fl=mesh(new THREE.BoxGeometry(W,.3,D),new THREE.MeshToonMaterial({map:ft,color:0xffffff}));fl.position.y=-.15;fl.receiveShadow=true;g.add(fl);
 const wt=roomTex('wall');wt.repeat.set(3,1);const wm=new THREE.MeshToonMaterial({map:wt,color:0xffffff}),wain=tm('#a8c6a0').clone(),trim=tm('#f7efe0'),base=tm('#8b5a3c');
 const wall=(w: number | undefined,x: number,z: number,ry: number)=>{const q=new THREE.Group();q.position.set(x,0,z);q.rotation.y=ry;const p=mesh(new THREE.BoxGeometry(w,H,.24),wm);p.position.y=H/2;q.add(p);
  const lo=mesh(new THREE.BoxGeometry(w,1,.06),wain);lo.position.set(0,.5,.15);q.add(lo);const rail=mesh(new THREE.BoxGeometry(w,.09,.12),trim);rail.position.set(0,1.02,.18);q.add(rail);
  const bb=mesh(new THREE.BoxGeometry(w,.14,.1),base);bb.position.set(0,.07,.19);q.add(bb);g.add(q);return q};
 wall(W+.24,0,-D/2-.12,0);wall(D,-W/2-.12,0,Math.PI/2);wall(D,W/2+.12,0,-Math.PI/2);
 /* the front is cut away so you can see in; a low skirting and a doormat mark the way out */
 for(const s of[-1,1]){const k=mesh(new THREE.BoxGeometry(W/2-1.2,.35,.24),base);k.position.set(s*(W/4+.6),.17,D/2+.12);g.add(k)}
 const mat=mesh(new THREE.BoxGeometry(2,.04,1),tm('#d9644f'));mat.position.set(0,.02,D/2-.6);g.add(mat);const mt=mesh(new THREE.BoxGeometry(1.6,.045,.12),tm('#f7efe0'));mt.position.set(0,.03,D/2-.6);g.add(mt);
 const pl=new THREE.PointLight(0xffe2b0,.45,16,1.6);pl.position.set(0,2.8,0);g.add(pl);
 const voidM=new THREE.MeshBasicMaterial({color:0x1d1320});const v=new THREE.Mesh(new THREE.PlaneGeometry(200,200),voidM);v.rotation.x=-Math.PI/2;v.position.y=-.32;g.add(v);
 g.userData.shut=roomShut(g,wall,W,D,H,1.1,'#f3e6cf');addOutline(g);g.userData.shut.visible=false;g.userData.dress={fl:fl.material,wm,wain};scene.add(g);game.roomG=g;return g}
/** Puts wallpaper up and a floor down. Every house shares the one room, so everybody else's goes back to how it was. */
export function dressRoom(wall='cottage',floor='oak'){const d=game.roomG?.userData.dress;if(!d)return;const w=paper('wall',wall),f=paper('floor',floor);d.wm.map=w.t;d.wain.color.set(w.wain!);d.fl.map=f.t;d.wm.needsUpdate=d.fl.needsUpdate=true}
/* ---------- furniture assets (hamilton 2026-12-07: every piece used in a room is an asset we'll reuse to build homes later) ----------
   FURN[id] = {name, cat, wall?, make(opts) -> THREE.Group with its origin on the floor (or the wall face for wall pieces), foot: [[x,z,r],...] colliders in its own space}.
   placeFurn(room, id, x, z, ry, opts) drops one into a room group and returns its world colliders. Rooms are just a list of placements. */

/* texture on everything (hamilton: break up how vibrant it is): painted canvases get a soft wash, speckle and fibres; plain pieces get felt + muted colour */

/* hip pivot sits this far above the seat top */
export function seatNear(){if(!game.me)return null;let b: any=null,bd=1.35;for(const p of game.seatSpots){if(!p.room.parent)continue;const d=Math.hypot(p.x-game.me.pos.x,p.z-game.me.pos.z);if(d<bd&&!seatTaken(p)){bd=d;b=p}}return b}
export function seatTaken(p: any){return game.bots.some(b=>b.sit===p)||(game.thomas&&game.thomas.sit===p)||homeSeat()===p}
export function sitAt(p: any){if(!game.me||game.me.c.act)return;if(game.P.eq)equip(null);game.me.sit=p;game.me.sc={a:0,p:0};game.me.pos.set(p.x,game.me.pos.y,p.z);game.me.yaw=p.yaw;game.me.wx=game.me.wz=0;game.me.c.emote={k:'sit',t:0,seat:p.y,lie:!!p.lie};NET.fx(6,0);tapSound()}
export function standUp(){if(!game.me||!game.me.sit)return;const p=game.me.sit;game.me.sit=null;game.me.pos.x=p.x+Math.sin(p.yaw)*.62;game.me.pos.z=p.z+Math.cos(p.yaw)*.62;if(game.me.c.emote&&game.me.c.emote.k==='sit')game.me.c.emote=null;game.me.by=undefined}
/* ---------- the town hall inside: just a layout of FURN pieces ----------
   back wall: stage + lectern, the island's own map framed between two banners. right: the permit desk (walk up to it for the town hall menu).
   left: notice board, bookshelf. middle: a round rug and benches facing the stage. Pendant lamps, tall windows, plants. */
export const HALL_DESK={x:4.9,z:-1.4};
/* the easel with the island's flag on it: walk up to paint (hamilton 2026-12-24) */
export const HALL_EASEL={x:5.9,z:3.3};
function hallFlags(g: THREE.Group,D: number,cols: any[]){
 for(const s of[-1,1]){const q=new THREE.Group();q.position.set(s*3.15-.95,3.8,-D/2+.22);g.add(q);const f=flagCloth(1.9,1.27);f.position.y=-.02;q.add(f);fPut(q,FC(.04,.04,2.2,8),'#8b5a3c',.95,.02,0,{rz:Math.PI/2});for(const e of[-.18,2.08])fPut(q,new THREE.SphereGeometry(.07,8,6),'#ffc93c',e,.02,0)}
 const e=new THREE.Group(),wd='#a8703f';e.position.set(HALL_EASEL.x,0,HALL_EASEL.z);e.rotation.y=-Math.PI/2;g.add(e);
 for(const s of[-1,1])fPut(e,FB(.09,2.5,.09),wd,s*.62,1.22,-.12,{rx:-.14});fPut(e,FB(.09,2.3,.09),wd,0,1.1,-.62,{rx:.28});fPut(e,FB(1.9,.09,.24),wd,0,.86,.12);
 const b=new THREE.Group();b.position.set(0,1.52,.08);b.rotation.x=-.14;e.add(b);fPut(b,FB(1.92,1.32,.06),'#fffaf0',0,0,0);const p=new THREE.Mesh(new THREE.PlaneGeometry(1.74,1.16),flagMat());p.position.z=.04;p.userData.noFelt=true;p.castShadow=false;b.add(p);
 ['#d9443b','#ffc93c','#5b8def','#2ec4b6'].forEach((c,i)=>{const x=-.72+i*.2;fPut(e,FC(.07,.06,.12,10),'#fffaf0',x,.96,.14);fPut(e,FC(.055,.055,.02,10),c,x,1.02,.14,{cast:false})});
 for(const z of[-.6,0,.6])cols.push({x:HALLR.x+HALL_EASEL.x+.15,z:HALLR.z+HALL_EASEL.z+z,r:.42})}
/* the island's name, woven into the welcome mat (hamilton: put the island name inside) */
export let hallMat: any=null;
export function matText(x: CanvasRenderingContext2D,w: number,h: number){x.clearRect(0,0,w,h);const nm=((game.island&&game.island.name)||'Our island').toUpperCase();x.fillStyle='#fffaf0';x.textAlign='center';x.textBaseline='middle';
 x.font='800 34px Fredoka, system-ui, sans-serif';x.fillText('WELCOME TO',w/2,h*.3);let fs=76;x.font=`800 ${fs}px Fredoka, system-ui, sans-serif`;while(x.measureText(nm).width>w*.9&&fs>30){fs-=4;x.font=`800 ${fs}px Fredoka, system-ui, sans-serif`}x.fillText(nm,w/2,h*.66);
 x.strokeStyle='rgba(255,250,240,.8)';x.lineWidth=5;x.setLineDash([14,10]);x.strokeRect(10,10,w-20,h-20);x.setLineDash([]);const r=mulberry(3);for(let i=0;i<900;i++){x.fillStyle=`rgba(40,90,85,${.08+r()*.1})`;x.fillRect(r()*w,r()*h,2,2)}}
/* the notice board (hamilton 2026-12-07): anyone on the island pins a note (120 characters, 3 each, 12 on the board); you take down your own, the mayor and co-mayors any */
export const NOTE_C=['#fff2a8','#ffd0dd','#c9f0e6','#ffe0b0','#d8e6ff'];
/* offline islands: Thomas pins a note now and then, same lines and rules as the server */
export const NPC_NOTES={thomas:["Lost: one sunny nap spot. Last seen by the dock. Reward: a purr.", "Reminder: the palms on {island}'s beach are best for napping between 2 and 4.", "Fish of the week: whoever catches it, please share. I'm not asking for me. (I am.)", "Please do not move my favourite rock. You know which one.", "Town meeting idea: more benches in the sun.", "Found: one shiny shell. It is mine now. Finders keepers.", "Paths are nice, but have you tried walking on warm sand? Highly recommend.", "If you hear singing at night, it's the crickets. Not me. Definitely not me.", "Welcome to all new islanders! Say hi to the cat. I am the cat.", "The tide comes in and out every day and nobody asks how it's doing. How are you, tide?", "Pond rules: no splashing the cat.", "Trees make shade. Shade makes naps. Plant more trees. Thank you.", "To whoever left a fish by the town hall: I know nothing about where it went.", "Today's weather report: warm, breezy, perfect for doing nothing.", "Help wanted: someone to throw a stick. I will not fetch it.", "{island} is the best island. I have checked all of them. (I have checked one.)", "Look at the stars tonight. I'll be up on a roof somewhere, judging them.", "Please wave when you pass me. I will pretend not to notice. I notice.", "Beach cleanup sign-up: ____ ____ ____ (Thomas will supervise)", "The mayor is doing a great job. This note was not written in exchange for a snack."]};
export function localNpcNote(){if(NET.on||!game.island||game.island.remote)return;const now=Date.now();if(now-(game.civic.npcNoteAt||0)<6*36e5)return;if(Math.random()<.5){game.civic.npcNoteAt=now-3*36e5;saveLocalCivic();return}game.civic.npcNoteAt=now;const N=(game.civic.notes||[]).slice(),mine=N.filter((n)=>n.by==='npc:thomas');if(mine.length>=2)N.splice(N.indexOf(mine[0]),1);if(N.length<12){const used=game.civic.npcUsed=game.civic.npcUsed||[],pool=NPC_NOTES.thomas.map((t,i)=>i).filter(i=>!used.includes(i)),i=pool[Math.floor(Math.random()*pool.length)];used.push(i);if(used.length>12)used.shift();
 N.push({id:'n'+now.toString(36)+'th',by:'npc:thomas',npc:'thomas',name:'Thomas',text:NPC_NOTES.thomas[i].replace('{island}',game.island.name||'our island').slice(0,120),c:Math.floor(Math.random()*5),at:now})}game.civic.notes=N;renderBoard();saveLocalCivic()}
export let hallBoard: any=null;
game.nbColor=0;
export function boardDraw(x: CanvasRenderingContext2D,w: number,h: number){x.fillStyle='#c98f5a';x.fillRect(0,0,w,h);const r=mulberry(5);for(let k=0;k<700;k++){x.fillStyle=`rgba(${r()<.5?'90,55,30':'240,200,150'},.18)`;x.fillRect(r()*w,r()*h,2,2)}
 const N=(game.civic.notes||[]).slice(-12);if(!N.length){x.save();x.translate(w/2,h/2);x.rotate(-.04);x.fillStyle='#fffaf0';x.fillRect(-90,-38,180,76);x.fillStyle='#3a2342';x.font='800 24px Fredoka, system-ui, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('Pin a note!',0,2);x.fillStyle='#e8505b';x.beginPath();x.arc(0,-32,6,0,7);x.fill();x.restore();return}
 const cols=4,cw=w/cols,rows=Math.ceil(N.length/cols)>2?3:2,rh=h/rows;N.forEach((n,i: number)=>{const cx=(i%cols+.5)*cw,cy=(Math.floor(i/cols)+.5)*rh,rr=((n.id.charCodeAt(2)||0)%7-3)*.025;x.save();x.translate(cx,cy);x.rotate(rr);const nw=cw*.82,nh=rh*.82;
  x.fillStyle='rgba(0,0,0,.16)';x.fillRect(-nw/2+3,-nh/2+4,nw,nh);x.fillStyle=NOTE_C[n.c]||NOTE_C[0];x.fillRect(-nw/2,-nh/2,nw,nh);x.fillStyle='#3a2342';x.font='700 15px Fredoka, system-ui, sans-serif';x.textAlign='left';x.textBaseline='top';
  const words=n.text.split(' ');let line='',ly=-nh/2+12,lines=0;for(const wd of words){const t=line?line+' '+wd:wd;if(x.measureText(t).width>nw-14&&line){x.fillText(line,-nw/2+7,ly);ly+=17;line=wd;if(++lines>=Math.floor((nh-24)/17))break}else line=t}if(lines<Math.floor((nh-24)/17))x.fillText(line,-nw/2+7,ly);
  x.fillStyle='#e8505b';x.beginPath();x.arc(0,-nh/2+4,5,0,7);x.fill();x.restore()})}
export function renderBoard(){if(hallBoard){boardDraw(hallBoard.image.getContext('2d')!,hallBoard.image.width,hallBoard.image.height);hallBoard.needsUpdate=true}if(!$('#mBoard').classList.contains('hide'))renderBoardModal()}
export function canDelNote(n: any){return n.by===myId()||['mayor','co_mayor'].includes(roleOf(myId()))}
export function renderBoardModal(){const N=game.civic.notes||[];$('#nbCount').textContent=N.length+' / 12';
 $('#nbList').innerHTML=N.length?N.map((n)=>`<div class="nbNote" style="background:${NOTE_C[n.c]||NOTE_C[0]};--r:${((n.id.charCodeAt(2)||0)%7-3)*.6}deg">${esc(n.text)}<span class="by"${n.npc?' style="color:#c0662a;opacity:.9"':''}>${esc(n.name||'Someone')}</span>${canDelNote(n)?`<button class="del" data-ndel="${esc(n.id)}" aria-label="Take down">×</button>`:''}</div>`).join(''):'<div class="nbEmpty">Nothing pinned yet. Be the first!</div>';
 $('#nbCols').innerHTML=NOTE_C.map((c,i)=>`<button type="button" data-nc="${i}" class="${i===game.nbColor?'on':''}" style="background:${c}" aria-label="Note colour ${i+1}"></button>`).join('')}
export function openBoard(){renderBoardModal();openModal('mBoard');tapSound()}
$('#mBoard').addEventListener('click',e=>{const d=(e.target as Element).closest<HTMLElement>('[data-ndel]');if(d){srv({t:'note',op:'del',id:d.dataset.ndel});placeSound('lift');return}const c=(e.target as Element).closest<HTMLElement>('[data-nc]');if(c){game.nbColor=+c.dataset.nc!;renderBoardModal()}});
$('#nbPin').onclick=()=>{const t=$<HTMLInputElement>('#nbText').value.trim();if(!t){toast('Write something first');return}srv({t:'note',op:'add',text:t,c:game.nbColor});$<HTMLInputElement>('#nbText').value='';placeSound('build')};
$('#nbText').addEventListener('keydown',e=>e.stopPropagation());
export let hallMap: any=null;
export function hallMapRefresh(){if(hallMat){matText(hallMat.image.getContext('2d')!,hallMat.image.width,hallMat.image.height);hallMat.needsUpdate=true}if(!hallMap)return;try{const src=mapBase(),x=hallMap.image.getContext('2d')!;x.drawImage(src,0,0,hallMap.image.width,hallMap.image.height);fGrain(x,hallMap.image.width,hallMap.image.height,.7);hallMap.needsUpdate=true}catch(e: any){}}
export const HALL_BOARD_Z=-.3;
/* between the two windows on the left wall */
export const HALL_LAYOUT=(W: number,D: number,H: number): any[][]=>[
 ['column',-W/2+.45,-D/2+.45],['column',W/2-.45,-D/2+.45],['column',-W/2+.45,D/2-.6],['column',W/2-.45,D/2-.6],
 ['window',-W/2+.02,-3.7,Math.PI/2,{y:2.3}],['window',-W/2+.02,3.1,Math.PI/2,{y:2.3}],['window',W/2-.02,-2.6,-Math.PI/2,{y:2.3}],['window',W/2-.02,1.6,-Math.PI/2,{y:2.3}],
 ['stage',0,-D/2+1.3],['lectern',0,-D/2+1.6,0,{y:.4,s:.7}],
 ['frame',0,-D/2+.02,0,{y:2.75,map:'hallMap'}],/* the island's flags hang either side (buildHall) */
 ['permitDesk',HALL_DESK.x,HALL_DESK.z],['noticeBoard',-W/2+.03,HALL_BOARD_Z,Math.PI/2,{y:2.05,tex:'hallBoard'}],['bookshelf',-5.4,-D/2+.45],['tallClock',5.6,-D/2+.4],
 ['roundRug',-.3,1.3],...[-.6,1.2,3].flatMap(z=>[['bench',-2.9,z],['bench',2.1,z]]),
 ['plant',-7.1,4.9],['plant',7.1,4.9],['plant',-3.9,-D/2+.7,0,{s:.9}],['plant',3.9,-D/2+.7,0,{s:.9}],['plant',7.05,-.1,0,{s:.85}],
 ['pendantLamp',-3.2,0,0,{y:H}],['pendantLamp',3.2,0,0,{y:H}],['pendantLamp',0,2.6,0,{y:H}],['doormat',0,D/2-.65,0,{tex:'hallMat'}]];
/* Thomas's home: his room is the plain home shell plus these pieces (all reusable FURN items) */
export const NPC_ROOMS: Record<string, any>={thomas:[['bed',-2.9,-3.6,0,{quilt:'#7cc7c0',accent:'#fffaf0'}],['nightstand',-1.55,-4.4],['tableLamp',-1.55,-4.4,0,{y:.65}],['teacup',-1.4,-4.25,0,{y:.65}],
 ['fishPainting',-2.9,-4.98,0,{y:2.05}],['window',1.1,-4.98,0,{y:2.1}],['bookshelf',3.6,-4.55,0],['dresser',-4.6,.4,Math.PI/2],['plant',-4.3,3.6,0,{s:.8}],
 ['armchair',2.9,-.6,-.7,{color:'#e8705b'}],['sideTable',3.95,-1.7],['teacup',3.95,-1.7,0,{y:.65,color:'#bfe9a8'}],['floorLamp',4.3,.7],['rugRect',-2.9,-1.4,0,{w:2.6,d:1.7}],['roundRug',1.2,.8,0,{r:1.7,c1:'#f4a04f',c2:'#7cc7c0',c3:'#fffaf0'}]]};
export let decorG: any=null,decorCols: any[]=[];
/** The pieces in the room you're in, in the order of its layout. */
export let decorObjs: THREE.Object3D[]=[];
export const decorRoom=(): THREE.Group|null=>decorG;
export function roomDecor(h: any){if(decorG){scene.remove(decorG);for(const c of decorCols){const i=game.colliders.indexOf(c);if(i>=0)game.colliders.splice(i,1)}game.seatSpots=game.seatSpots.filter(p=>p.room!==decorG);decorG=null;decorCols=[];decorObjs=[]}
 const v=h&&h.npc&&(game.civic.folk||{})[h.npc],L=h&&h.npc&&(h.npc==='bank'?BANK_ROOM:h.npc==='shelter'?SHELTER_ROOM:NPC_ROOMS[h.npc]||v&&homeRoom(v.id,v.pers))||h&&!h.npc&&!h.townhall&&!h.shop&&homeLayout(h);if(h&&!h.townhall&&!h.shop){const own=h.npc?null:homeIn(h);dressRoom(own?.wall,own?.floor)}if(!L)return;const g=new THREE.Group();g.position.set(ROOM.x,ROOM.y,ROOM.z);
 for(const[id,x,z,ry,o]of L){const op={...(o||{})};const p=id.startsWith('p:')?placeProp(g,id.slice(2),x,z,ry||0,op):placeFurn(g,id,x,z,ry||0,op);if(op.s){p.obj.scale.setScalar(op.s);for(const c of p.cols)c.r*=op.s}decorCols.push(...p.cols);decorObjs.push(p.obj)}
 furnTexture(g);addOutline(g);scene.add(g);decorG=g;game.colliders.push(...decorCols)}
export function buildHall(){if(game.hallG)return game.hallG;const g=new THREE.Group(),R0=HALLR;g.position.set(R0.x,R0.y,R0.z);const W=R0.W,D=R0.D,H=4.2,cols: any[]=[];
 /* the shell: floor, striped walls over a teal wainscot (a room, not furniture) */
 const ft=roomTex('floor');ft.repeat.set(4,3);fPut(g,FB(W,.3,D),new THREE.MeshToonMaterial({map:ft,color:0xe6d2bc}),0,-.15,0,{cast:false});
 for(const[w,d,x,z]of[[W-.6,.08,0,-D/2+.3],[.08,D-.6,-W/2+.3,0],[.08,D-.6,W/2-.3,0]])fPut(g,FB(w,.012,d),'#8b5a3c',x,.006,z,{cast:false});
 const wt=fCanvas(256,256,(x: CanvasRenderingContext2D,w: number,h: number)=>{x.fillStyle='#fbf0dc';x.fillRect(0,0,w,h);for(let i=0;i<w;i+=32){x.fillStyle='rgba(240,190,150,.28)';x.fillRect(i,0,12,h)}});wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.repeat.set(4,1);const wm=new THREE.MeshToonMaterial({map:wt,color:0xffffff});
 const wall=(w: number | undefined,x: number,z: number,ry: number)=>{const q=new THREE.Group();q.position.set(x,0,z);q.rotation.y=ry;fPut(q,FB(w,H,.24),wm,0,H/2,0);fPut(q,FB(w,1.15,.06),'#7cc7c0',0,.58,.15);fPut(q,FB(w,.1,.13),'#fffaf0',0,1.18,.18);fPut(q,FB(w,.16,.1),'#5f8f8a',0,.08,.19);fPut(q,FB(w,.18,.16),'#fffaf0',0,H-.09,.16);g.add(q);return q};
 wall(W+.24,0,-D/2-.12,0);wall(D,-W/2-.12,0,Math.PI/2);wall(D,W/2+.12,0,-Math.PI/2);g.userData.shut=roomShut(g,wall,W,D,H,R0.door,'#f6ead4');for(const s of[-1,1])fPut(g,FB(W/2-R0.door-.2,.4,.24),'#5f8f8a',s*(W/4+R0.door/2+.1),.2,D/2+.12,{cast:false});
 hallMap=fCanvas(512,366,(x: CanvasRenderingContext2D,w: number,h: number)=>{x.fillStyle='#f3e2b8';x.fillRect(0,0,w,h)},0);hallMat=fCanvas(640,250,matText,0);hallBoard=fCanvas(416,288,boardDraw,0);
 for(const[id,x,z,ry,o]of HALL_LAYOUT(W,D,H)){const op={...(o||{})};if(op.map==='hallMap')op.map=hallMap;if(op.tex==='hallMat')op.tex=hallMat;if(op.tex==='hallBoard')op.tex=hallBoard;const p=placeFurn(g,id,x,z,ry||0,op);if(op.s){p.obj.scale.setScalar(op.s);for(const c of p.cols)c.r*=op.s}cols.push(...p.cols)}
 hallFlags(g,D,cols);
 for(const[x,z]of[[-3,0],[3,0]]){const pl=new THREE.PointLight(0xffe2b0,.42,18,1.5);pl.position.set(x,H-1.3,z);g.add(pl)}
 furnTexture(g);const v=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshBasicMaterial({color:0x1d1320}));v.rotation.x=-Math.PI/2;v.position.y=-.32;v.userData.noFelt=true;g.add(v);
 addOutline(g);g.userData.shut.visible=false;scene.add(g);game.hallG=g;game.hallCols=cols;return g}
export function roomClamp(x: number,z: number){let rx=x-game.RM!.x,rz=z-game.RM!.z;const m=game.RM!.W/2-.45,door=Math.abs(rx)<(game.RM!.door||1.1);rx=clamp(rx,-m,m);rz=clamp(rz,-game.RM!.D/2+.45,door?game.RM!.D/2+.3:game.RM!.D/2-.45);return[game.RM!.x+rx,game.RM!.z+rz]}
export function homeDoorNear(){if(!game.me||game.indoor)return null;for(const h of allHomes()){const id=Object.keys(game.houses).find(k=>game.houses[k]===h);if(id&&vacantHome(id))continue;const r=h.rot||0,dx=h.x+Math.sin(r)*2.1,dz=h.z+Math.cos(r)*2.1;if(Math.hypot(dx-game.me.pos.x,dz-game.me.pos.z)<1.5)return h}return null}
export function homeName(h: Building){if(h.npc)return npcInfo(h.npc)?.what||'House';const id=Object.keys(game.houses).find(k=>game.houses[k]===h);if(id===myId())return'Your house';const m=roles.members[id!];return((m&&m.name)||'Someone')+'\'s house'}
export let enterH: any=null;
export function askEnter(h: any){enterH=h;$('#enT').textContent=homeName(h);$('#enP').textContent='Step inside? Walk back out through the door to leave.';openModal('mEnter')}
$('#enGo').onclick=()=>{closeModals();if(enterH)enterHome(enterH)};
/** Through a door: the cover goes up, says where you're going, and comes off again on the other side. You spend the time it
    takes to read indoors, where nothing can hurt you: going in changes places early, going out (out) late. */
export function fadeSwap(fn: () => void,text: string,out=false){cover(true,text);setTimeout(fn,out?READ_MS-60:300);setTimeout(()=>cover(false),READ_MS)}
const intoName=(h: Building)=>{const n=h.townhall?'the town hall':homeName(h);return'Stepping into '+(n==='Your house'?'your house':n)+'…'};
export function enterHome(h: TownHall | null){if(!h||game.indoor||!game.me||covered())return;if(game.P.eq&&game.P.eq!=='camera')equip(null);closeMap();toggleBag(false);
 doorSound();fadeSwap(()=>enterNow(h),intoName(h as Building))}
/* players see each other indoors (hamilton): each room has a small key (town hall 1, a home = its owner's id hashed), sent with fx 11.
   Indoors, moves go out room-local (Int16 can't hold x 1000); receivers put them back in that room's space and show the player only if they're in the same room */
export function roomKey(h: any){if(!h)return 0;if(h.townhall)return 1;if(h.shop)return 2+(hash('shop:'+h.shop)%30000);let id=Object.keys(game.houses).find(k=>game.houses[k]===h);if(!id){const n=Object.keys(game.npcHouses).find(k=>game.npcHouses[k]===h);id=n?'npc:'+n:'x'}return 2+(hash('room:'+id)%30000)}
export const roomOf=(k: number)=>k===1?HALLR:!AREA.on&&k===2+(hash('room:npc:museum')%30000)?MUSR:AREA.on||Object.values(game.npcHouses).some(h=>h.shop&&roomKey(h)===k)?SHOPR:ROOM;
export function botRoomVis(b: Member){b.c.g.visible=(b.room|0)===(game.indoor?roomKey(game.indoor.h):0)}
/* same room (or both outside) */
export function botsRoomVis(){for(const b of game.bots)if(b.net)botRoomVis(b)}
export function enterNow(h: any){if(h.shop){openUp(h);moveIn(h,SHOPR);return}if(h.npc==='museum'){openMuseum(h);moveIn(h,MUSR);return}game.RM=h.townhall?HALLR:ROOM;if(h.townhall){buildHall();localNpcNote();hallMapRefresh();for(const c of game.hallCols)if(!game.colliders.includes(c))game.colliders.push(c)}else buildRoom();roomDecor(h.townhall?null:h);moveIn(h,game.RM)}
/* you're in: just inside the door, looking at the room */
export function moveIn(h: any,R0: any){game.RM=R0;game.indoor={h,back:{x:game.me!.pos.x,z:game.me!.pos.z}};game.me!.pos.set(R0.x,R0.y,R0.z+R0.D/2-1.6);game.me!.yaw=Math.PI;game.me!.wx=game.me!.wz=0;game.me!.by=undefined;game.me!.sit=null;camF.on=false;view.camSnap=true;
  document.documentElement.classList.add('indoor');NET.fx(11,roomKey(h));NET.last.t=0;botsRoomVis()}
export function leaveHome(now?: boolean,quiet?: boolean){if(!game.indoor||(!now&&covered()))return;/* already on the way through a door */if(game.me)game.me.sit=null;if(!now)doorSound();const h=game.indoor.h as any,go=()=>{if(!game.indoor||game.indoor.h!==h)return;if(!now&&h.townhall&&game.hall?.phase==='meet'){game.indoor.leaving=false;return}/* a meeting began as you were on your way out: you have a seat in there */const r=h.rot||0;game.indoor=null;if(h.left)h.left();roomDecor(null);document.documentElement.classList.remove('indoor');for(const c of game.hallCols){const i=game.colliders.indexOf(c);if(i>=0)game.colliders.splice(i,1)}game.RM=ROOM;
  if(game.me){const od=h.out??(h.townhall?3.6:2.6);game.me.pos.set(h.x+Math.sin(r)*od,0,h.z+Math.cos(r)*od);game.me.pos.y=groundY(game.me.pos.x,game.me.pos.z);game.me.yaw=r;game.me.wx=game.me.wz=0;game.me.by=undefined;camF.on=false;view.camSnap=true}if(!quiet)NET.fx(11,0);NET.last.t=0;botsRoomVis()};now?go():fadeSwap(go,'Heading back outside…',true)}
export function roomTick(){if(game.indoor&&game.me&&game.mode==='play'&&game.me.pos.z-game.RM!.z>game.RM!.D/2+.15&&!game.indoor.leaving&&!covered()){game.indoor.leaving=true;leaveHome()}}
/* seated: over the right shoulder, swung around by the walk keys / stick (me.sc), kept inside the room */

/* standing still by a door or on the dock (hamilton): stop for a moment, not just pass by, and the play camera eases in.
   Door: in and lower, from in front of the door looking past you at it. Dock: low behind you, looking out to sea for the view. */

export function updateCamera(dt: number){const out=game.P.eq==='camera'&&game.mode==='play'&&!!game.me,on=out&&game.me!.c.camT>2.1;
 // whoever is in the viewfinder smiles for the photo; Thomas sometimes waves
 if(on){cam.getWorldDirection(V3);for(const o of[...game.bots,game.thomas]){if(!o||!o.c||!o.c.g.parent)continue;V4.set(o.pos.x-cam.position.x,o.pos.y+1-cam.position.y,o.pos.z-cam.position.z);const d=V4.length();
  if(d<16&&V4.normalize().dot(V3)>.93){o.c.smileT=.5;if(o===game.thomas&&!o.mim&&!(o.talk>0)&&!(o.flee>0)&&!o.c.emote&&(o.waveCD||0)<=0){o.waveCD=7;if(Math.random()<.45)o.c.emote={k:'wave',t:0}}}}}
 for(const o of[...game.bots,game.thomas]){if(!o||!o.c)continue;o.c.smileT=Math.max(0,(o.c.smileT||0)-dt);setSmile(o.c,o.c.smileT>0);if(o.waveCD!>0)o.waveCD!-=dt}if(game.me)game.me.c.g.visible=!(out&&game.me.c.camT>1.35)||(cam.position.distanceTo(game.me.pos)>2.2);// you're behind the lens
 $('#vf').classList.toggle('hide',!on);$('#zoomBox').classList.toggle('hide',!on||game.paused);if(on)$('#vfZ').textContent=Math.round(35*view.camZoom)+'mm';
 /* a clean frame: no name tags or speech bubbles while you look through the lens (only for you) */
 for(const o of[...game.bots,game.thomas])if(o&&o.c&&o.c.tag)o.c.tag.visible=!on&&!(o===game.thomas&&o.talk>0);$('#says').style.visibility=on?'hidden':'';if(on)$('#bubble').classList.add('hide');if(on)$('#vfN').textContent=String(Math.max(0,PH_MAX-game.photos.length)).padStart(2,'0');$('#clock').style.visibility=on?'hidden':'';$('#shutter').classList.add('hide');/* no on-screen shutter: a right-side tap (or E / click) takes the photo */if(game.snapCD>0)game.snapCD-=dt}
export function snap(){if(game.snapCD>0||!game.me||(game.me.c.camT||0)<2.1)return;game.snapCD=.6;game.snapQ=true;const f=$('#flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');shutterSound();haptic();NET.fx(9)}
export function capturePhoto(){try{const src=R.domElement,W=src.width,H=src.height,ar=16/9;let sw=W,sh=W/ar;if(sh>H){sh=H;sw=H*ar}
 const c=document.createElement('canvas');c.width=640;c.height=360;c.getContext('2d')!.drawImage(src,(W-sw)/2,(H-sh)/2,sw,sh,0,0,640,360);
 const url=c.toDataURL('image/jpeg',.75);addPhoto({src:url});flyPhoto(url)}catch(e: any){toast('Could not take that photo')}}
// the photo you just took shrinks and flies into the menu button, like putting it in your album
export function flyPhoto(src: string){const g=(r: DOMRect)=>{const cx=r.left+r.width/2,cy=r.top+r.height/2;return game.ROT?{x:cy,y:game.VW-cx,w:r.height,h:r.width}:{x:cx,y:cy,w:r.width,h:r.height}};
 const a=g($('#vf .fr').getBoundingClientRect()),b=g(($('.pb.me')||$('#hud')).getBoundingClientRect()),im=document.createElement('img');im.className='flyph';im.src=src;
 const w=Math.min(a.w*.62,520);im.style.width=w+'px';im.style.height=w*9/16+'px';im.style.left=a.x+'px';im.style.top=a.y+'px';$('#app').appendChild(im);
 const k=Math.max(.06,b.w/w);const an=im.animate([{left:a.x+'px',top:a.y+'px',transform:'translate(-50%,-50%) scale(1) rotate(0deg)',opacity:1,offset:0},
  {left:a.x+'px',top:a.y+'px',transform:'translate(-50%,-50%) scale(.9) rotate(-4deg)',opacity:1,offset:.3},
  {left:b.x+'px',top:b.y+'px',transform:`translate(-50%,-50%) scale(${k}) rotate(-14deg)`,opacity:.6,offset:1}],{duration:1000,easing:'cubic-bezier(.55,0,.35,1)'});
 an.onfinish=()=>{im.remove();const bu=($('.pb.me')||$('#hud'));bu.classList.remove('boing');void bu.offsetWidth;bu.classList.add('boing');setTimeout(()=>bu.classList.remove('boing'),400);tapSound()}}
export function zoom(d: number){view.camZoom=clamp(view.camZoom*(d>0?1.35:1/1.35),1,4);$('#vfZ').textContent=Math.round(35*view.camZoom)+'mm'}
$('#zIn').onclick=()=>zoom(1);
$('#zOut').onclick=()=>zoom(-1);
addEventListener('keydown',e=>{if(game.P.eq!=='camera'||game.mode!=='play'||(e.target as HTMLElement).tagName==='INPUT')return;if(e.code==='Equal'||e.code==='NumpadAdd')zoom(1);if(e.code==='Minus'||e.code==='NumpadSubtract')zoom(-1)});
$('#shutter').addEventListener('click',e=>{e.stopPropagation();snap()});
$('#shutter').addEventListener('pointerdown',e=>e.stopPropagation());
// photos live on this device (newest first), up to 30
export const PH_MAX=30;
game.photos=store.get('th_photos',[])||[];
export function savePhotos(){for(;;){if(store.trySet('th_photos',game.photos))return true;if(game.photos.length<=1)return false;game.photos.pop()}}
export function addPhoto(ph: any){game.photos.unshift({id:'ph'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),t:Date.now(),...ph});if(game.photos.length>PH_MAX)game.photos.length=PH_MAX;savePhotos()}
game.curPhoto=null;
game.delArm=false;
export function openPhotos(){const g=$('#pgrid');g.innerHTML=game.photos.length?game.photos.map((p,i)=>`<button data-ph="${p.id}" style="--c:${hue(i)}" aria-label="Photo${p.from?' from '+esc(p.from):''}"><img src="${p.src}" alt=""></button>`).join(''):nothing(PICS.photos,'No photos yet. Take the camera out of your backpack and tap to snap one.');openModal('mPhotos')}
$('#pgrid').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-ph]');if(b)openPhoto(b.dataset.ph!)});
export function openPhoto(id: string){game.curPhoto=game.photos.find((p)=>p.id===id);if(!game.curPhoto)return;game.delArm=false;$('#phDel').textContent='Delete';$<HTMLImageElement>('#phImg').src=game.curPhoto.src;
 $('#phFrom').classList.toggle('hide',!game.curPhoto.from);$('#phFrom').textContent=game.curPhoto.from?'From '+game.curPhoto.from:'';
 const i=game.photos.indexOf(game.curPhoto),n=game.photos.length;$<HTMLButtonElement>('#phPrev').disabled=n<2;$<HTMLButtonElement>('#phNext').disabled=n<2;$('#phN').textContent=(i+1)+' / '+n;if($('#mPhoto').classList.contains('hide'))openModal('mPhoto')}
/* arrows (and keyboard / swipe) step through the archive, wrapping round at the ends */
export function stepPhoto(d: number){if(!game.curPhoto||game.photos.length<2)return;const i=game.photos.indexOf(game.curPhoto);openPhoto(game.photos[(i+d+game.photos.length)%game.photos.length].id)}
$('#phPrev').onclick=()=>stepPhoto(-1);
$('#phNext').onclick=()=>stepPhoto(1);
addEventListener('keydown',e=>{if($('#mPhoto').classList.contains('hide'))return;if(e.code==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();stepPhoto(-1)}else if(e.code==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();stepPhoto(1)}},true);
{let sx: number|null=null;const im=$('#phImg');im.addEventListener('pointerdown',e=>{sx=gp(e).x});im.addEventListener('pointerup',e=>{if(sx===null)return;const dx=gp(e).x-sx;sx=null;if(Math.abs(dx)>40)stepPhoto(dx<0?1:-1)})}
$('#phBack').onclick=openPhotos;
/* save to the phone/computer: on phones the share sheet offers Save Image (Photos); elsewhere it downloads a .jpg */
$('#phSave').onclick=async()=>{if(!game.curPhoto)return;const d=new Date(game.curPhoto.t||Date.now()),name='tidehollow-'+d.toISOString().slice(0,19).replace(/[T:]/g,'-')+'.jpg';
 let blob=null;try{blob=await(await fetch(game.curPhoto.src)).blob()}catch(e: any){}
 const file=blob&&new File([blob],name,{type:blob.type||'image/jpeg'});
 if(file&&(game.touchMode||matchMedia('(pointer:coarse)').matches)&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return}catch(e: any){if(e.name==='AbortError')return}}
 try{const a=document.createElement('a');a.href=blob?URL.createObjectURL(blob):game.curPhoto.src;a.download=name;document.body.appendChild(a);a.click();a.remove();if(blob)setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Photo saved to your device')}
 catch(e: any){toast('Could not save. Press and hold the photo to save it instead.')}};
$('#phDel').onclick=()=>{if(!game.curPhoto)return;if(!game.delArm){game.delArm=true;$('#phDel').textContent='Tap again to delete';return}game.photos=game.photos.filter((p)=>p!==game.curPhoto);savePhotos();game.curPhoto=null;toast('Photo deleted');openPhotos()};
$('#phSend').onclick=()=>{if(!game.curPhoto)return;const fl=friends();
 $('#sendList').innerHTML=`<button class="frow" style="--c:#ffad5a" data-to="thomas"><div class="av cat"></div><div class="fi"><span class="fn">Thomas</span><span class="fh">The island cat</span></div></button>`+
  (fl.length?fl.map((f,i)=>{const a=fixApp({...(f.app||{})});return`<button class="frow" style="--c:${hue(i+2)}" data-to="${esc(f.id)}"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="fi"><span class="fn">${esc(f.name)}</span><span class="fh">${esc(f.home||'')}</span></div></button>`}).join('')
  :'<p class="fempty">Add friends from their passport to send them photos too.</p>');openModal('mSend')};
$('#sendList').addEventListener('click',async e=>{const b=(e.target as Element).closest<HTMLButtonElement>('[data-to]');if(!b||!game.curPhoto||b.disabled)return;const to=b.dataset.to;
 if(to==='thomas'){game.P.thomasMail=(game.P.thomasMail|0)+1;save('mail thomas',true);closeModals();toast('Sent to Thomas! Say hi to him next time.');return}
 const f=friends().find((x)=>x.id===to);if(!f)return;
 if(!NET.on||!NET.token){closeModals();toast('Sent to '+f.name+'! (Offline demo: real mail needs the live game.)');return}
 b.disabled=true;try{await NET.api('/api/mail/send',{token:NET.token,to,img:game.curPhoto.src,fromName:game.P.username});NET.send({t:'mailping',to});closeModals();toast('Sent to '+f.name+'! It\'s waiting in their mailbox.')}
 catch(err: any){b.disabled=false;toast('Could not send: '+err.message)}});
// mailbox by the dock: everyone's own mail shows here, with a badge when something's waiting
export let mailbox: any=null,mailT=0;
game.mailN=0;
export function buildMailbox(x: number,z: number){const g=new THREE.Group();g.position.set(x,groundY(x,z),z);g.rotation.y=Math.PI/2;g.scale.setScalar(.9);/* door faces the dock path; box about chest high on an islander */
 const post=mesh(new THREE.CylinderGeometry(.08,.1,1.1,8),tm('#8b5a3c'));post.position.y=.55;g.add(post);
 const box=mesh(new THREE.BoxGeometry(.46,.42,.7),tm('#2ec4b6'));box.position.y=1.25;g.add(box);
 const lid=mesh(new THREE.CylinderGeometry(.23,.23,.7,14,1,false,0,Math.PI),tm('#2ec4b6'));lid.rotation.z=Math.PI/2;lid.rotation.y=Math.PI/2;lid.position.y=1.46;g.add(lid);
 const door=mesh(new THREE.BoxGeometry(.4,.36,.04),tm('#fff1d0'));door.position.set(0,1.26,.36);g.add(door);
 const fp=new THREE.Group();fp.position.set(.25,1.3,-.1);g.add(fp);const fs=mesh(new THREE.BoxGeometry(.04,.4,.04),tm('#8b5a3c'));fs.position.y=.2;fp.add(fs);
 const fl=mesh(new THREE.BoxGeometry(.04,.14,.2),tm('#ff5b6b'));fl.position.set(0,.33,.09);fp.add(fl);fp.rotation.x=1.4;
 islandG.add(g);
 const cv=document.createElement('canvas');cv.width=cv.height=128;const x2=cv.getContext('2d')!;x2.fillStyle='#ff5b6b';x2.strokeStyle='#3a2342';x2.lineWidth=8;x2.beginPath();x2.arc(64,64,54,0,7);x2.fill();x2.stroke();
 x2.fillStyle='#fff';x2.lineWidth=6;x2.beginPath();x2.rect(32,44,64,42);x2.fill();x2.stroke();x2.beginPath();x2.moveTo(32,44);x2.lineTo(64,70);x2.lineTo(96,44);x2.stroke();
 const badge=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false}));badge.scale.set(.8,.8,.8);badge.renderOrder=5;badge.visible=false;islandG.add(badge);
 mailbox={x,z,r:.4,rise:1.69,mail:true,g,flag:fp,badge};game.colliders.push(mailbox)}
export function updateMailbox(dt: number){if(!mailbox)return;const on=game.mailN>0&&!mailbox.off&&!inTalk();mailbox.badge.visible=on;if(on)mailbox.badge.position.set(mailbox.x,mailbox.g.position.y+2.75+Math.sin(game.T*3)*.12,mailbox.z);
 mailbox.flag.rotation.x=lerp(mailbox.flag.rotation.x,on?0:1.4,Math.min(1,dt*5));
 if(game.mode==='play'){mailT-=dt;if(mailT<=0)checkMail()}}
export async function checkMail(){mailT=45;if(!NET.on||!NET.token)return;try{const d=await NET.api('/api/mail/count',{token:NET.token});game.mailN=d.n|0;}catch(e: any){}}
export async function openMailbox(){const L: any=$('#mailList');openModal('mMail');
 if(!NET.on||!NET.token){L.innerHTML=nothing(PICS.mail,'No mail right now. (In the offline demo, mail can\'t arrive.)');return}
 L.innerHTML=nothing(PICS.mail,'Opening the mailbox…');
 try{const d=await NET.api('/api/mail/list',{token:NET.token});const items=(d.items||[]).sort((a: any,b: any)=>b.t-a.t);game.mailN=items.length;renderMail(items)}catch(e: any){L.innerHTML=nothing(PICS.mail,'The mailbox is stuck. Try again in a moment.')}}
export function renderMail(items: any[]){const L: any=$('#mailList');L._items=items;
 L.innerHTML=items.length?items.map((m: any,i: number)=>`<div class="mrow" style="--c:${hue(i+2)}"><div class="th"><img src="${m.img}" alt=""></div><div class="mi">From ${esc(m.fromName||'a friend')}<small>${esc(fmtSeen(m.t))}</small></div><div class="mb"><button class="btn ghost" data-drop="${esc(m.id)}">Discard</button><button class="btn leaf" data-keep="${esc(m.id)}">Keep</button></div></div>`).join('')
  :nothing(PICS.mail,'No mail right now. Photos your friends send you will show up here.')}
$('#mailList').addEventListener('click',async e=>{const b=(e.target as Element).closest<HTMLButtonElement>('[data-keep],[data-drop]');if(!b)return;const L: any=$('#mailList'),id=b.dataset.keep||b.dataset.drop,m=(L._items||[]).find((x: any)=>x.id===id);if(!m)return;
 b.disabled=true;try{await NET.api('/api/mail/take',{token:NET.token,id});if(b.dataset.keep){addPhoto({src:m.img,from:m.fromName||'a friend'});toast('Saved to Photos')}else toast('Discarded');
  L._items=L._items.filter((x: any)=>x!==m);game.mailN=L._items.length;renderMail(L._items)}catch(err: any){b.disabled=false;toast('Could not reach the mailbox: '+err.message)}});
