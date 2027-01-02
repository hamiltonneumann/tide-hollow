/* The island map (phase 2 split from main.ts, code moved verbatim). */
import { hasTool } from '../core/tools';
import * as THREE from 'three';
import { game } from '../core/state';
import { MW, MK, MH, MAPW, MAPH, mapLook } from './map';
import { tm, mesh } from '../render/materials';
import { $, mulberry, clamp } from '../core/util';
import { NET } from '../net/room';
import { AREA, areaEdge, waterAt } from '../area/state';
import { GN, GO } from '../world/ground';
import { gType as gKind } from '../world/grid';
import { shapeF, SWIM_MAX, landY, DOCK_L, groundY } from '../world/terrain';
import { allPainted, coverMap } from './unpainted';
import { vacantHome } from '../world/houses';
import { gW, gH } from '../core/screen';
import { cam } from '../render/scene';
import { tapSound } from '../audio/sound';
import { haptic } from './tactile';
import { toggleEmotes, stopEmote } from '../entities/emotes';
import { signs } from '../world/signs';
import { equip, toggleBag, renderEq } from './inventory';
import { toast, V } from '../entities/critters';

/* ---------- island map ---------- */
// Pull out a paper map: the camera moves in over your shoulder and the map shows the island, signs, Thomas and everyone here. Walking puts it away.
export let mapBaseCv: any=null,mapBaseKey='',mapT=0;
game.mapV=0;
game.mapOpen=false;
/* mapV: bumped whenever ground, trees or buildings change, so the paper map redraws */
export const mapCv=document.createElement('canvas');
mapCv.width=MW*MK;
mapCv.height=MH*MK;
export const mapTex=new THREE.CanvasTexture(mapCv);
mapTex.anisotropy=8;
export function mapMesh(c: any){const g=new THREE.Group(),piv=new THREE.Group();piv.rotation.y=Math.PI;g.add(piv);const tilt=new THREE.Group();tilt.rotation.x=-.55;piv.add(tilt);
 const paper=new THREE.Group();tilt.add(paper);
 const f=new THREE.Mesh(new THREE.PlaneGeometry(MAPW,MAPH),new THREE.MeshBasicMaterial({map:mapTex}));paper.add(f);
 const b=new THREE.Mesh(new THREE.PlaneGeometry(MAPW,MAPH),tm('#e3c98f'));b.rotation.y=Math.PI;b.position.z=-.002;paper.add(b);
 const rolls=[-1,1].map(s=>{const r=mesh(new THREE.CylinderGeometry(.035,.035,MAPH+.04,10),tm('#d9b779'));r.position.x=s*MAPW/2;tilt.add(r);return r});
 g.userData={paper,rolls,face:f};g.visible=false;c.g.add(g);return g}
export function mapTool(){if(game.mode!=='play'||!game.me||game.paused)return;if(game.indoor){toast('Your map only works outdoors');return}if(!game.mapOpen&&!hasTool(game.P,'map')){toast('You don\'t have a map yet');return}game.mapOpen?closeMap():openMap()}
export function openMap(){if(game.mapOpen||game.mode!=='play'||!game.me||game.me.c.swim||game.me.jy>0)return;if(game.P.eq==='camera')equip(null);toggleBag(false);toggleEmotes(false);stopEmote();if(game.P.eq==='sign')equip(null);
 if(game.thomas&&game.thomas.talk>0){game.thomas.talk=0;$('#bubble').classList.add('hide')}game.mapOpen=true;game.me.c.map=true;mapT=0;renderEq();mapLook.x=mapLook.y=0;mapLook.on=false;mapLook.k=0;drawMap();NET.fx(8,1)}
export function closeMap(){if(!game.mapOpen)return;game.mapOpen=false;renderEq();if(game.me){game.me.c.map=false;game.me.c.head.visible=true}NET.fx(8,0)}
addEventListener('keydown',e=>{if((e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).tagName==='TEXTAREA'||game.mode!=='play'||game.paused)return;
 if(e.code==='KeyM'){e.stopImmediatePropagation();mapTool()}else if(e.code==='Escape'&&game.mapOpen){e.stopImmediatePropagation();closeMap()}},true);
export const MS=5.15,MCX=MW/2,MCY=MH/2+16,/** Map pixels per metre: a bigger area is drawn smaller, so it all fits on the paper. */
mapK=()=>AREA.on?MS*96/GN:MS,mX=(x: number)=>MCX+x*mapK(),mY=(z: number)=>MCY+z*mapK();
export function mapFont(px: number,w: number){return(w||700)+' '+px+'px '+getComputedStyle(document.body).fontFamily}
export function islandPath(x: CanvasRenderingContext2D,r: number){x.beginPath();for(let i=0;i<=120;i++){const a=i/120*Math.PI*2,R=r*shapeF(a);i?x.lineTo(mX(Math.cos(a)*R),mY(Math.sin(a)*R)):x.moveTo(mX(Math.cos(a)*R),mY(Math.sin(a)*R))}x.closePath()}
/** An area's map: its real ground, shaded by the hills, with its trees, doors and people. */
function areaMap(cv: HTMLCanvasElement,x: CanvasRenderingContext2D){const N=192,s=document.createElement('canvas');s.width=s.height=N;const q=s.getContext('2d')!,im=q.createImageData(N,N),C=new THREE.Color(),W=[[143,216,226],[181,233,238]],col: Record<number,string>={1:'#ffe1a0',2:'#7fd86a',3:'#b98a5e',4:'#b9b3ab',5:'#94877f',6:'#f4f8ff',7:'#7a5640'};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const X=((i+.5)/N-.5)*GN,Z=((j+.5)/N-.5)*GN,y=landY(X,Z),w=waterAt(X,Z),o=(j*N+i)*4;if(w>y){const c=W[w-y>1?0:1];im.data.set([c[0],c[1],c[2],255],o);continue}
  C.set(col[gKind(X,Z)]||'#7fd86a');const k=1+clamp((y-landY(X+.6,Z+.6))*.35,-.45,.3);im.data.set([C.r*255*k,C.g*255*k,C.b*255*k,255],o)}q.putImageData(im,0,0);
 x.fillStyle='#f3e2b8';x.fillRect(0,0,MW,MH);x.save();x.beginPath();x.rect(22,22,MW-44,MH-44);x.clip();x.fillStyle=AREA.doc&&AREA.doc.sea?'#8fd8e2':'#9fce7c';x.fillRect(0,0,MW,MH);x.drawImage(s,mX(-GO),mY(-GO),96*MS,96*MS);
 for(const t of game.trees){x.fillStyle='#2e9e5b';x.strokeStyle='#3a2342';x.lineWidth=1.5;x.beginPath();x.arc(mX(t.x),mY(t.z),Math.max(2,5*96/GN),0,7);x.fill();x.stroke()}
 if(AREA.doc)for(const d of AREA.doc.doors){if(d.look==='none')continue;x.fillStyle=d.col;x.strokeStyle='#3a2342';x.lineWidth=2;x.beginPath();x.arc(mX(d.x),mY(d.z),8,0,7);x.fill();x.stroke()}
 x.restore();x.strokeStyle='#3a2342';x.lineWidth=2.5;x.strokeRect(22,22,MW-44,MH-44)}
export function mapBase(){const key=(game.island&&game.island.seed)+'|'+game.mapV+'|'+signs.length+'|'+signs.map(g=>g.x.toFixed(1)).join();if(mapBaseCv&&key===mapBaseKey)return mapBaseCv;mapBaseKey=key;
 const cv=mapBaseCv||document.createElement('canvas');cv.width=MW;cv.height=MH;const x=cv.getContext('2d')!,rr=mulberry(7);if(AREA.on){areaMap(cv,x);return mapBaseCv=cv}
 x.fillStyle='#f3e2b8';x.fillRect(0,0,MW,MH);for(let i=0;i<900;i++){x.fillStyle=`rgba(${rr()<.5?'120,80,30':'255,255,255'},${.03+rr()*.06})`;x.fillRect(rr()*MW,rr()*MH,1+rr()*3,1+rr()*3)}
 // sea, with the swimmable shallows a paler band
 x.save();x.beginPath();x.roundRect?x.roundRect(22,22,MW-44,MH-44,18):x.rect(22,22,MW-44,MH-44);x.clip();x.fillStyle='#8fd8e2';x.fillRect(0,0,MW,MH);
 x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=2;for(let i=0;i<46;i++){const px=40+rr()*(MW-80),py=40+rr()*(MH-80);if(Math.hypot(px-MCX,py-MCY)<SWIM_MAX*MS*1.18)continue;x.beginPath();x.arc(px,py,7,Math.PI*1.15,Math.PI*1.85);x.arc(px+12,py,7,Math.PI*1.15,Math.PI*1.85);x.stroke()}
 islandPath(x,SWIM_MAX);x.fillStyle='#b5e9ee';x.fill();x.setLineDash([6,6]);x.strokeStyle='rgba(58,35,66,.35)';x.lineWidth=1.5;x.stroke();x.setLineDash([]);
 islandPath(x,37);x.fillStyle='#ffe1a0';x.fill();x.strokeStyle='#3a2342';x.lineWidth=2.5;x.stroke();
 islandPath(x,28.6);x.fillStyle='#d9b779';x.fill();islandPath(x,28);x.fillStyle='#7fd86a';x.fill();
 // painted ground: paths, cobbles and re-turfed grass or sand, cell by cell
 const GC: Record<string, string>={path:'#b98a5e',cobble:'#b9b3ab',grass:'#7fd86a',sand:'#ffe1a0',water:'#b5e9ee'};
 for(const[key,v]of game.gOv){const c=GC[v];if(!c||v==='water')continue;const[gx,gz]=key.split(',').map(Number);x.fillStyle=c;x.fillRect(Math.floor(mX(gx)),Math.floor(mY(gz)),Math.ceil(MS)+1,Math.ceil(MS)+1)}
 /* ponds: sample the carved ground, so the map shows the real rounded shoreline */
 {const seen=new Set();x.fillStyle=GC.water;for(const[key,v]of game.gOv){if(v!=='water')continue;const[gx,gz]=key.split(',').map(Number);for(let qz=gz-2;qz<gz+3;qz+=.25)for(let qx=gx-2;qx<gx+3;qx+=.25){const sk=qx+','+qz;if(seen.has(sk))continue;seen.add(sk);if(landY(qx+.125,qz+.125)<-.45)x.fillRect(mX(qx),mY(qz),MS/4+.6,MS/4+.6)}}}
 for(const[key,v]of game.gOv){if(v!=='cobble')continue;const[gx,gz]=key.split(',').map(Number);x.fillStyle='rgba(58,35,66,.28)';x.fillRect(mX(gx+.2),mY(gz+.25),1.6,1.6);x.fillRect(mX(gx+.65),mY(gz+.6),1.6,1.6)}
 // dock
 if(game.dock){x.save();x.translate(mX(game.dock.x),mY(game.dock.z));x.rotate(-game.dock.rot);x.fillStyle='#c98d5a';x.strokeStyle='#3a2342';x.lineWidth=2;x.fillRect(0,-1.5*MS,DOCK_L*MS,3*MS);x.strokeRect(0,-1.5*MS,DOCK_L*MS,3*MS);
  for(let u=1.1;u<DOCK_L;u+=1.1){x.beginPath();x.moveTo(u*MS,-1.5*MS);x.lineTo(u*MS,1.5*MS);x.lineWidth=1;x.stroke()}x.restore()}
 // the town hall and everyone's homes, in their own colours
 const bld=(cx: number,cz: number,rot: number,w: number,d: number,fill: string,roof: string,ridge: boolean)=>{x.save();x.translate(mX(cx),mY(cz));x.rotate(-rot);x.scale(1.5,1.5);x.strokeStyle='#3a2342';x.lineWidth=2;
  x.fillStyle=fill;x.fillRect(-w/2*MS,-d/2*MS,w*MS,d*MS);x.strokeRect(-w/2*MS,-d/2*MS,w*MS,d*MS);
  const rw=(w-.5)*MS/2,rd=(d-.5)*MS/2;x.fillStyle=roof;x.fillRect(-rw,-rd,rw*2,rd*2);x.lineWidth=1.5;x.strokeRect(-rw,-rd,rw*2,rd*2);x.beginPath();
  if(ridge){x.moveTo(-rw,0);x.lineTo(rw,0)}else{x.moveTo(-rw,-rd);x.lineTo(rw,rd);x.moveTo(rw,-rd);x.lineTo(-rw,rd)}x.stroke();
  x.fillStyle='#8b5a3c';x.fillRect(-2.5,d/2*MS-1,5,3.5);x.restore()};
 if(game.civic.th)bld(game.civic.th.x,game.civic.th.z,game.civic.th.rot||0,7,3.2,'#ffffff','#5b8def',true);
 for(const id in game.npcHouses){const h=game.npcHouses[id];bld(h.x,h.z,h.rot||0,3.4,2.8,h.wall,h.roof,false)}
 for(const id in game.houses){const h=game.houses[id];bld(h.x,h.z,h.rot||0,3.4,2.8,vacantHome(id)?'#d9d2c4':(h.wall||'#fff1d0'),vacantHome(id)?'#a59c8c':h.roof||'#ff7a6b',false)}
 // trees and palms
 for(const t of game.trees){const px=mX(t.x),py=mY(t.z),palm=!!t.palm;x.lineWidth=2;x.strokeStyle='#3a2342';
  if(palm){x.fillStyle='#4cc46a';x.beginPath();for(let i=0;i<10;i++){const a=i/10*Math.PI*2,r=i%2?3:8;x.lineTo(px+Math.cos(a)*r,py+Math.sin(a)*r)}x.closePath();x.fill();x.stroke()}
  else{x.fillStyle='#2e9e5b';x.beginPath();x.arc(px,py,7,0,7);x.fill();x.stroke();x.fillStyle='rgba(255,255,255,.35)';x.beginPath();x.arc(px-2,py-2,2.5,0,7);x.fill()}}
 // signs
 for(const g of signs){const px=mX(g.x),py=mY(g.z);x.fillStyle='#e9c48a';x.strokeStyle='#3a2342';x.lineWidth=2;x.fillRect(px-6,py-5,12,8);x.strokeRect(px-6,py-5,12,8);x.beginPath();x.moveTo(px,py+3);x.lineTo(px,py+8);x.stroke()}
 x.restore();
 // frame, title ribbon and compass
 x.strokeStyle='#3a2342';x.lineWidth=3;x.beginPath();x.roundRect?x.roundRect(22,22,MW-44,MH-44,18):x.rect(22,22,MW-44,MH-44);x.stroke();
 x.strokeStyle='rgba(58,35,66,.35)';x.lineWidth=1.5;x.strokeRect(12,12,MW-24,MH-24);
 const nm=(game.island&&game.island.name)||'Your island';x.font=mapFont(24,800);const tw=x.measureText(nm).width+48;x.fillStyle='#fff7e6';x.strokeStyle='#3a2342';x.lineWidth=3;
 x.beginPath();x.moveTo(MCX-tw/2,8);x.lineTo(MCX+tw/2,8);x.lineTo(MCX+tw/2-10,26);x.lineTo(MCX+tw/2,44);x.lineTo(MCX-tw/2,44);x.lineTo(MCX-tw/2+10,26);x.closePath();x.fill();x.stroke();
 x.fillStyle='#3a2342';x.textAlign='center';x.textBaseline='middle';x.fillText(nm,MCX,27);
 const cx=MW-72,cy=86;x.fillStyle='#fff7e6';x.beginPath();x.arc(cx,cy,26,0,7);x.fill();x.stroke();x.fillStyle='#e8505b';x.beginPath();x.moveTo(cx,cy-20);x.lineTo(cx+7,cy);x.lineTo(cx-7,cy);x.closePath();x.fill();
 x.fillStyle='#3a2342';x.beginPath();x.moveTo(cx,cy+20);x.lineTo(cx+7,cy);x.lineTo(cx-7,cy);x.closePath();x.fill();x.font=mapFont(14,800);x.fillText('N',cx,cy-34+4);
 return cv}
export function mapPin(x: CanvasRenderingContext2D,px: number,py: number,col: string,label: string,big: boolean){x.save();x.translate(px,py);const r=big?11:8;
 if(big){const k=(game.T*1.4)%1;x.strokeStyle=`rgba(232,80,91,${1-k})`;x.lineWidth=3;x.beginPath();x.arc(0,0,r+4+k*14,0,7);x.stroke()}
 x.fillStyle=col;x.strokeStyle='#3a2342';x.lineWidth=3;x.beginPath();x.arc(0,0,r,0,7);x.fill();x.stroke();
 x.font=mapFont(big?17:15,800);const w=x.measureText(label).width+14;x.fillStyle='#fff';x.lineWidth=2.5;x.beginPath();x.roundRect?x.roundRect(-w/2,-r-30,w,22,8):x.rect(-w/2,-r-30,w,22);x.fill();x.stroke();
 x.fillStyle='#3a2342';x.textAlign='center';x.textBaseline='middle';x.fillText(label,0,-r-19);x.restore()}
export function drawMap(){const x=mapCv.getContext('2d')!;x.setTransform(MK,0,0,MK,0,0);x.drawImage(mapBase(),0,0);if(AREA.on){/* land nobody has been to yet is blank paper */x.save();x.beginPath();x.rect(23,23,MW-46,MH-46);x.clip();coverMap(x,mX(-GO),mY(-GO),96*MS,!game.mapOpen||!game.me||game.me.c.mapW>.8);x.restore()}
 const cl=(v: number,a: number,b: number)=>clamp(v,a,b),pin=(p: THREE.Vector3,c: string,l: string,b: boolean)=>mapPin(x,cl(mX(p.x),40,MW-40),cl(mY(p.z),56,MH-40),c,l,b);
 if(game.thomas&&game.thomas.pos.x<900){const p=game.thomas.pos,px=mX(p.x),py=mY(p.z);x.fillStyle='#f4a04f';x.strokeStyle='#3a2342';x.lineWidth=2.5;x.beginPath();x.moveTo(px-8,py-4);x.lineTo(px-6,py-14);x.lineTo(px-1,py-7);x.lineTo(px+1,py-7);x.lineTo(px+6,py-14);x.lineTo(px+8,py-4);x.arc(px,py,8.5,0,Math.PI);x.closePath();x.fill();x.stroke();
  x.font=mapFont(13,800);x.fillStyle='#3a2342';x.textAlign='center';x.fillText('Thomas',px,py+22)}
 for(const b of game.bots)if(b.c&&b.c.g.parent)pin(b.pos,(b.app&&b.app.topC)||'#ffc93c',b.name||'Friend',false);
 if(game.mark){const px=mX(game.mark.x),py=mY(game.mark.z);x.save();x.translate(px,py);x.strokeStyle='#3a2342';x.lineWidth=3;x.fillStyle='#e8505b';
  x.beginPath();x.moveTo(0,0);x.lineTo(0,-30);x.stroke();x.beginPath();x.moveTo(0,-30);x.lineTo(18,-24);x.lineTo(0,-17);x.closePath();x.fill();x.stroke();
  x.fillStyle='rgba(232,80,91,.25)';x.beginPath();x.ellipse(0,0,9,4,0,0,7);x.fill();x.restore()}
 {const l=game.P.lost;if(l&&l.at===(AREA.on?'area:'+AREA.id:'home'))pin(l as any,'#ffffff','Your things',false)}
 if(game.me){pin(game.me.pos,game.P.app.topC||'#ffc93c','You',true)}
 x.font=mapFont(14,800);x.fillStyle='rgba(58,35,66,.7)';x.textAlign='center';x.textBaseline='middle';{const tip=game.mark?'Tap your flag to take it away':AREA.on&&!allPainted()?'Explore to paint in the map. Tap it to drop a marker':'Tap the map to drop a marker';/* a paper edge round the letters, as most lands are painted in from the bottom up */x.strokeStyle='rgba(247,232,193,.92)';x.lineWidth=7;x.lineJoin='round';x.strokeText(tip,MCX,MH-36);x.fillText(tip,MCX,MH-36)}
 mapTex.needsUpdate=true}
/* map marker: tap the paper to plant a flag; an arrow by your feet points the way and it clears when you get there */
game.mark=null;
export const mRay=new THREE.Raycaster(),mNdc=new THREE.Vector2();
export function mapTapAt(g: any){if(!game.mapOpen||!game.me||!game.me.c.mapG||game.me.c.mapW<.8)return false;mNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);mRay.setFromCamera(mNdc,cam);
 const hit=mRay.intersectObject(game.me.c.mapG.userData.face,false)[0];if(!hit||!hit.uv)return false;
 const px=hit.uv.x*MW,py=(1-hit.uv.y)*MH;let x=(px-MCX)/mapK(),z=(py-MCY)/mapK();
 if(game.mark&&Math.hypot(x-game.mark.x,z-game.mark.z)<4){game.mark=null;toast('Marker removed');drawMap();tapSound();return true}
 if(AREA.on){const e=areaEdge();x=clamp(x,-e,e);z=clamp(z,-e,e)}else{const lim=SWIM_MAX*shapeF(Math.atan2(z,x))-.5,d=Math.hypot(x,z);if(d>lim){x*=lim/d;z*=lim/d}}
 game.mark={x,z};drawMap();tapSound();haptic();toast('Marker set! Follow the arrow.');return true}
export function updateMarker(){const el=$('#markArrow');if(!game.mark||!game.me||game.mode!=='play'||game.mapOpen||game.paused||game.P.eq==='camera'){el.classList.add('hide');return}
 const d=Math.hypot(game.mark.x-game.me.pos.x,game.mark.z-game.me.pos.z);if(d<2.2){game.mark=null;el.classList.add('hide');toast('You made it to your marker!');tapSound();return}
 V.set(game.me.pos.x,game.me.pos.y+.6,game.me.pos.z).project(cam);const sx=(V.x*.5+.5)*gW(),sy=(-V.y*.5+.5)*gH();
 V.set(game.mark.x,groundY(game.mark.x,game.mark.z),game.mark.z).project(cam);const tx=(V.x*.5+.5)*gW(),ty=(-V.y*.5+.5)*gH();
 const a=Math.atan2(ty-sy,tx-sx),R=Math.min(86,gH()*.2);el.classList.remove('hide');
 el.style.left=(sx+Math.cos(a)*R)+'px';el.style.top=(sy+Math.sin(a)*R)+'px';(el.firstChild as HTMLElement).style.transform=`rotate(${a}rad)`;el.lastChild!.textContent=Math.round(d)+' m'}
export function updateMap(dt: number){if(!game.me)return;const anyOpen=game.mapOpen||game.bots.some(b=>b.c&&b.c.map);
 if(anyOpen){mapT-=dt;if(mapT<=0){mapT=.12;drawMap()}}
 // over-the-shoulder view: hide your own head and name once the camera is right behind it
 const near=game.mapOpen&&game.me.c.mapW>.6;game.me.c.head.visible=!near;for(const ch of game.me.c.lower.children)if(!game.me.c.arms.includes(ch))ch.visible=!near&&(ch!==game.me.c.swBack||!!game.P.app.sword)&&(ch!==game.me.c.swBack2||!!game.P.app.dual);/* the sheath only while you own a sword */if(game.me.c.tag&&near)game.me.c.tag.visible=false}
