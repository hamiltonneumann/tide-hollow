/* Houses (phase 2 split from main.ts, code moved verbatim): house meshes, mailboxes, placing a house and the building plot. */
import { onPlot, sideways } from '../core/plot';
import * as THREE from 'three';
import { tm, mesh, addOutline } from '../render/materials';
import { game } from '../core/state';
import { groundY, DOCK_L, gCell, isSwim, G, G_SEA, landY, SWIM_AT, shapeF } from './terrain';
import { esc, $ } from '../core/util';
import { placeSound, tapSound } from '../audio/sound';
import { gW, gH } from '../core/screen';
import { cam, scene, cv } from '../render/scene';
import { makePlot } from '../render/plot';
import { brush } from './permits';
import { isPermit } from '../core/papers';
import { builtOne } from '../ui/buildlist';
import { view } from '../camera/view';
import { store } from '../save/store';
import { townhallMesh } from './townhall';
import { islandG } from './island';
import { dockMesh, walkable, nearDock } from './grid';
import { feltify } from '../render/felt';
import { join } from '../entities/slim';
import { detailed, nightMat, LAMPLIGHT } from '../render/night';
import { gp } from '../core/keys';
import { HOUSE_CELLS } from '../entities/player';
import { toggleBag, equip, renderBag } from '../ui/inventory';
import { puff, flushToasts, V, toast } from '../entities/critters';
import { OBJ_OF, OBJS, objPlaceStart, objPlaceUpdate, objModal } from './objects';
import { fenceBarShow } from './fence';
import { costOf, keyOf, pay, purseHas, short, shortSays } from '../town/costs';
import { COIN } from '../ui/icons';
import { houseFor } from '../town/villagers';
import { shopBuilding, shopFor } from '../town/village';
import { shopKey, shopLook } from '../core/villagers';
import { HOME_LOOKS, homeLook, isLook, likesLook, type HomeLook } from '../core/homelooks';
import { styledHouse } from './housestyles';
import { closeModals, openModal } from '../ui/modals';
import { TRASH_SVG, openDelBox } from '../flow/flow';
import { mailbox } from './rooms';
import { portraitOf } from '../maker/thumbs';
import { roleOf, myId, allHomes, npcInfo, isPublic, isAdminMe, myMember, nameOfId, srv, upsertMember } from '../town/roles';
import type { TownHall } from '../core/types';

/* ---------- houses ---------- */
/* A village of 30 has as many houses, so the little plain pieces of each are joined into one, with their colours in the points:
   half as much to draw, and it looks the same. The same pieces in the same colours are only made once. */
const trimMat=new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true}),trims=new Map<string, THREE.BufferGeometry>();
function trim(key: string,pieces: ()=>[THREE.BufferGeometry,string,number,number,number][]){let g=trims.get(key);
 if(!g)trims.set(key,g=join(pieces().map(([g,c,x,y,z])=>({g,c:new THREE.Color(c),M:new THREE.Matrix4().makeTranslation(x,y,z)}))));return mesh(g,trimMat)}
/** A house from outside. look: its style (core/homelooks.ts); this is the cottage, and the others are in housestyles.ts. */
export function houseMesh(col: string,ghost?: boolean,wallC?: string,look?: HomeLook){if(look&&look!=='cottage')return styledHouse(look,col||'#ff7a6b',wallC||'#fff1d0',ghost);const g=new THREE.Group(),M=(c: string | number | THREE.Color)=>{const m=tm(c);if(!ghost)return m;const q=m.clone();q.transparent=true;q.opacity=.55;q.depthWrite=false;return q};
 /* sized to the islanders (about 1.8 m tall): the door clears the tallest one, the house still fits its 4 x 4 plot */
 const W=3.4,D=2.8,H=2.6;
 const wall=mesh(new THREE.BoxGeometry(W,H,D),ghost?M(wallC||'#fff1d0'):detailed(wallC||'#fff1d0','planks',1.5,2));wall.position.y=H/2;g.add(wall);
 const roof=mesh(new THREE.ConeGeometry(2.75,1.75,4),ghost?M(col||'#ff7a6b'):detailed(col||'#ff7a6b','tiles',8,1.5));roof.rotation.y=Math.PI/4;roof.scale.set(1,1,.88);roof.position.y=H+.86;g.add(roof);
 const door=mesh(new THREE.BoxGeometry(.95,2.15,.06),M('#8b5a3c'));door.position.set(0,1.075,D/2+.01);door.name='leaf';g.add(door);
 const knob=mesh(new THREE.SphereGeometry(.065,8,6),M('#ffc93c'),false);knob.position.set(.3,1.05,D/2+.06);knob.name='leaf';g.add(knob);
 for(const sx of[-1.12,1.12]){const w=mesh(new THREE.BoxGeometry(.7,.7,.06),ghost?M('#7fd3e6'):nightMat('#7fd3e6',LAMPLIGHT),!!ghost);w.position.set(sx,1.5,D/2+.01);g.add(w)}
 if(ghost){const ch=mesh(new THREE.BoxGeometry(.4,1,.4),M('#c98d5a'));ch.position.set(.85,H+1.15,-.4);g.add(ch);const step=mesh(new THREE.BoxGeometry(1.3,.14,.5),M('#d9b779'));step.position.set(0,.07,D/2+.25);g.add(step)}
 else g.add(trim('house',()=>[...[-1.12,1.12].flatMap(sx=>[[.05,.7],[.7,.05]].map(([a,b]): [THREE.BufferGeometry,string,number,number,number]=>[new THREE.BoxGeometry(a,b,.03),'#fffaf0',sx,1.5,D/2+.045])),[new THREE.BoxGeometry(.4,1,.4),'#c98d5a',.85,H+1.15,-.4],[new THREE.BoxGeometry(1.3,.14,.5),'#d9b779',0,.07,D/2+.25]]));/* window bars, chimney, step */
 if(!ghost){feltify(g);addOutline(g)}return g}
export const vacantHome=(id: string)=>!['mayor','co_mayor','islander'].includes(roleOf(id));
/* its owner isn't an islander any more: locked until they are again */
export function houseKey(m: any){return JSON.stringify([m.house||null,m.style||null,vacantHome(m.id)])}
export function addHouse(m: any,pop?: boolean){game.mapV++;if(!m.house||game.houses[m.id])return;const h=m.house,st=m.style||{},isMe=m.id===myId(),p=game.party.find(q=>q.id===m.id),col=st.roof||(isMe?game.P.app.topC:p&&p.app&&p.app.topC)||'#ff7a6b';
 const g=houseMesh(col,false,st.wall,homeLook(st.k));g.position.set(h.x,groundY(h.x,h.z),h.z);g.rotation.y=h.rot||0;islandG.add(g);
 const nm=m.name||'Someone',vac=vacantHome(m.id),lab=document.createElement('div');lab.className='htag hide'+(isMe&&!vac?' mine':'')+(vac?' vacant':'');
 lab.innerHTML=vac?'Islander\'s Home'+(roleOf(myId())==='mayor'?`<button type="button" class="hdel" data-hdel="${esc(m.id)}" aria-label="Remove this empty home">${TRASH_SVG}</button>`:''):esc(isMe?'Your house':nm+'\'s house')+(isMe?'<button type="button" data-hedit aria-label="Edit your house">'+PENCIL+'</button>':'');$('#app').appendChild(lab);(lab as any).y=g.position.y+4.55;
 const col_={x:h.x,z:h.z,r:1.95,house:m.id};game.colliders.push(col_);
 let mb=null;if(!isMe||vac){mb=decoMailbox(h,st.mail);}
 game.houses[m.id]={g,lab,col:col_,mb,x:h.x,z:h.z,rot:h.rot||0,roof:col,wall:st.wall,hk:houseKey(m),mail:st.mail||''};if(pop){placeSound('build');puff(h.x,h.z,'#ffc93c',22);puff(h.x+1,h.z+1,'#ffffff',12)}if(isMe)placeMyMailbox()}
export function removeHouse(id: string){game.mapV++;const h=game.houses[id];if(!h)return;islandG.remove(h.g);h.lab.remove();if(h.mb)islandG.remove(h.mb);const i=game.colliders.indexOf(h.col);if(i>=0)game.colliders.splice(i,1);delete game.houses[id]}
export function mailSpot(h: any){const r=h.rot||0,c=Math.cos(r),s=Math.sin(r),lx=2.3,lz=1.9;return{x:h.x+lx*c+lz*s,z:h.z-lx*s+lz*c}}
export function decoMailbox(h: any,mc: any){const p=mailSpot(h),g=new THREE.Group();g.position.set(p.x,groundY(p.x,p.z),p.z);g.rotation.y=h.rot||0;g.scale.setScalar(1);/* door faces the camera; the box sits about chest high on an islander */
 const c=mc||'#2ec4b6';g.add(trim('mail'+c,()=>[[new THREE.CylinderGeometry(.07,.09,1,8),'#8b5a3c',0,.5,0],[new THREE.BoxGeometry(.4,.36,.6),c,0,1.12,0],[new THREE.BoxGeometry(.32,.28,.04),'#fff1d0',0,1.12,.31]]));islandG.add(g);return g}
/* your own mailbox moves to the front of your house */
export function placeMyMailbox(){if(!mailbox)return;const h=vacantHome(myId())?null:game.houses[myId()];/* no house (or locked out of it): no mailbox until you have one */
 mailbox.off=!h;mailbox.g.visible=!!h;{const i=game.colliders.indexOf(mailbox);if(h&&i<0)game.colliders.push(mailbox);if(!h&&i>=0)game.colliders.splice(i,1)}if(!h)return;const p=mailSpot(h);
 if(mailbox.homeX===undefined){mailbox.homeX=mailbox.x;mailbox.homeZ=mailbox.z}mailbox.x=p.x;mailbox.z=p.z;mailbox.g.position.set(p.x,groundY(p.x,p.z),p.z);mailbox.g.rotation.y=h?(h.rot||0):Math.PI/2;/* at a house the door faces the camera */
 const mc=(h&&h.mail)||'#2ec4b6';for(const k of[1,2]){const o=mailbox.g.children[k];if(o&&o.material&&o.material.color)o.material.color.set(mc)}}
/* an element's box in game coordinates (the game is turned sideways on portrait phones) */
export function appRect(el: any){const r=el.getBoundingClientRect(),a=$('#app').getBoundingClientRect();if(Math.abs(a.width-gW())<2)return{left:r.left-a.left,top:r.top-a.top,right:r.right-a.left,bottom:r.bottom-a.top};return{left:el.offsetLeft,top:el.offsetTop,right:el.offsetLeft+el.offsetWidth,bottom:el.offsetTop+el.offsetHeight}}
/* while you're placing something, small words under it all say what a tap does, or why it can't go there (hamilton 2026-12-24) */
let hintNow='';
function placeHint(){const h=game.hp,n=h?costOf(hpKey()):0,t=h&&game.mode==='play'&&!game.paused&&!game.hall?h.ok?(game.touchMode?'Tap':'Click')+' to confirm'+(n?` (${n.toLocaleString()} coins)`:''):h.why||'':'';if(t===hintNow)return;hintNow=t;const e=$('#placeHint');if(t)e.textContent=t;e.classList.toggle('no',!!h&&!h.ok);e.classList.toggle('hide',!t)}
let hbs: ReturnType<typeof appRect>[]|null=null,hbAge=0;
export function updateHouses(dt: number){flushToasts();placeHint();if(!game.me)return;const fresh=(hbAge-=dt)<=0;if(fresh){hbAge=.25;hbs=null}/* measured only when a label is about to show, and a few times a second: asking makes the browser lay the page out */
 /* walking up to a house (hamilton 2026-12-06): its owner's name pops up above YOUR head; only the closest house, within a few steps */
 let nearH=null,nd=6.2;for(const h of allHomes()){const d=Math.hypot(h.x-game.me.pos.x,h.z-game.me.pos.z);if(d<nd){nd=d;nearH=h}}
 for(const h of[...allHomes(),...(game.townhall?[game.townhall]:[])]){if(h.npc&&h===nearH&&!h.shop&&!isPublic(h.npc))h.lab.classList.toggle('mine',isAdminMe());const free=!(game.P.eq==='camera')&&!game.hall&&game.mode==='play'&&!game.paused,on=free&&(h.townhall?Math.hypot(h.x-game.me.pos.x,h.z-game.me.pos.z)<12:h===nearH);
  let ok=false;if(on){if(h.townhall)V.set(h.x,(h as TownHall).lab.y,h.z);else V.set(game.me.pos.x,game.me.pos.y+2.55,game.me.pos.z);V.project(cam);const y=(-V.y*.5+.5)*gH(),x=(V.x*.5+.5)*gW(),seen=fresh||!h.lw?h.lab.offsetWidth:0,w=seen||h.lw||170,hh=seen?h.lab.offsetHeight:h.lh||42;if(seen){h.lw=w;h.lh=hh}/* sizes kept from when it was showing, so it doesn't flicker */const hit=(x: number,y: number)=>y-hh<4||(hbs||(hbs=[...$('#hud').children].map(appRect))).some(hb=>y>hb.top&&y-hh<hb.bottom&&x+w/2>hb.left&&x-w/2<hb.right);let lx=x,ly=y;ok=V.z<1&&!hit(lx,ly);
   if(!ok&&V.z<1&&!h.townhall){V.set(game.me.pos.x,game.me.pos.y+1.55,game.me.pos.z).project(cam);lx=(V.x*.5+.5)*gW()+w/2+34;ly=(-V.y*.5+.5)*gH()+hh/2;ok=!hit(lx,ly)}/* under the name boxes: it sits beside your head instead */
   if(ok){h.lab.style.left=lx+'px';h.lab.style.top=ly+'px'}}/* sits over its house; if that's under the name boxes it just hides */
  h.lab.classList.toggle('hide',!ok)}
 if(game.hp)updateHousePlace()}
export const hl3=makePlot(4,4),hl8=makePlot(8,4,18),hlDock=makePlot(DOCK_L+1.4,3.2,0);
/* the dock goes on the beach and reaches out over the water */
export function dockWhy(x: number,z: number,rot: number){const c=Math.cos(rot),s=Math.sin(rot),W=(u: number,v: number)=>[x+u*c+v*s,z-u*s+v*c];
 const[ax,az]=W(-1.4,0),k=gCell(ax,az);if(k<0||isSwim(ax,az)||G.base[k]===G_SEA||game.gOv.get(Math.floor(ax)+','+Math.floor(az))==='water'||landY(ax,az)<-.25)return'Start the dock on the beach';
 if(landY(ax,az)>.2)return'Start the dock on the beach, not the grass';
 const[fx,fz]=W(DOCK_L,0);if(Math.hypot(fx,fz)<SWIM_AT*shapeF(Math.atan2(fz,fx)))return'The dock needs to reach out over the sea';
 for(let u=-1.6;u<=DOCK_L;u+=.5)for(const v of[-1.6,0,1.6]){const[px,pz]=W(u,v);
  if(allHomes().some(h=>Math.abs(h.x-px)<2.3&&Math.abs(h.z-pz)<2.3)||(game.civic.th&&onPlot(game.civic.th,px,pz,4.3,2.8)))return'A building is in the way';
  if(game.trees.some(t=>Math.hypot(t.x-px,t.z-pz)<t.r+.3))return'A tree is in the way'}
 return''}
/* turning (hamilton 2026-12-07): homes and docks while placing, trees before planting. Not paths, not the town hall */
export function canRot(){return game.mode==='play'&&!game.hall&&(game.hp||(!game.list&&(!!brush()?.tr||!!brush()?.fe)))}
export function renderRot(){const b=$('#bRot');if(b)b.classList.toggle('hide',!canRot());fenceBarShow()}
export function rotateBuild(){if(!canRot())return;tapSound();if(!game.hp&&brush()?.fe){game.P.fenceRot=game.P.fenceRot?0:1;store.set('th_player',game.P);toast(game.P.fenceRot?'A lone fence now runs front to back':'A lone fence now runs side to side');return}if(game.hp){game.hp.rot=(game.hp.rot+(game.hp.kind==='dock'||game.hp.obj==='bridge'||game.hp.obj==='fishdock'||OBJS[game.hp.obj]?.boat?Math.PI/4:Math.PI/2))%(Math.PI*2);updateHousePlace();return}game.P.treeRot=((game.P.treeRot||0)+Math.PI/4)%(Math.PI*2)}
/** The turn, in quarters, that has a door or a face looking at the camera, whichever way the camera is looking (hamilton 2026-12-29: placing keeps your angle). */
export const faceCam=()=>{const q=Math.PI/2;return((Math.round(-view.yaw/q)%4+4)%4)*q};
export function startHousePlace(kind='house',quiet=false){if(game.hp||!game.me)return;if(kind==='vilhome'&&!houseFor()||kind==='vilshop'&&!shopFor())return;if(OBJ_OF(kind)){objPlaceStart(OBJ_OF(kind),quiet);return}const th=kind==='townhall',who=kind==='npchome'?'thomas':kind==='vilhome'?houseFor():kind==='vilshop'?shopKey(shopFor()):isPublic(kind)?kind:'',npc=!!who,inf=npc?npcInfo(who):null,dk=kind==='dock',look=styled(kind)?firstLook(who):undefined,g=dk?dockMesh(true):th?townhallMesh(true):inf&&inf.shop?shopBuilding(inf.trade,shopLook(game.P.shopV),inf.what,true):inf&&inf.sign?inf.mesh(true):npc?houseMesh(inf.roof,true,inf.wall,look):houseMesh(myStyle().roof,true,myStyle().wall,look);scene.add(g);const fx=Math.sin(game.me.yaw),fz=Math.cos(game.me.yaw),far=th?7:4.5;
 const out=Math.round(-Math.atan2(game.me.pos.z,game.me.pos.x)/(Math.PI/4))*(Math.PI/4);/* a new dock points out to sea from where you stand */
 game.hp={kind,who,v:look,W:th?8:HOUSE_CELLS,D:th?4:HOUSE_CELLS,hl:dk?hlDock:th?hl8:hl3,g,x:0,z:0,rot:dk?out:faceCam()/* its door faces the camera until you turn it */,ok:false,tx:game.me.pos.x+fx*far,tz:game.me.pos.z+fz*far};game.hp.hl.visible=true;toggleBag(false);renderRot();
 $('#mHouse h2').textContent=dk?'Build the dock here?':th?'Build the town hall here?':npc?'Build '+inf.what+' here?':'Put your house here?';$('#hsYes').textContent=th?'Build the town hall':'Build it here';
 const what=dk?'the dock':th?'the town hall':npc?inf.what:'the house';toast(game.touchMode?`Drag ${what} where you want it, then tap it to build`:`Move ${what} with your mouse, then click to build`)}
/** Is it a house somebody lives in? Those come in styles. */
export const styled=(kind: unknown)=>kind==='house'||kind==='vilhome'||kind==='npchome';
/** The style a house starts out in while you place it: the one it had, or what suits whoever will live there. who: a villager or Thomas, or '' for yours. */
const firstLook=(who: string): HomeLook=>{const k=who?game.P.homeV?.[who]:myMember().style?.k;return isLook(k)?k:who?who==='thomas'?'cottage':likesLook(who):'cottage'};
/** Another style picked while placing it. */
export function placeLook(k: unknown){const h=game.hp;if(!h||!styled(h.kind)||!isLook(k)||k===h.v)return;h.v=k;const inf=h.who?npcInfo(h.who):myStyle(),g=houseMesh(inf.roof,true,inf.wall,k);g.position.copy(h.g.position);g.rotation.copy(h.g.rotation);scene.remove(h.g);scene.add(g);h.g=g}
export function cancelHousePlace(){if(!game.hp)return;if(game.hp.g)scene.remove(game.hp.g);game.hp.hl.visible=false;game.hp=null;renderRot();if($('#mHouse')&&!$('#mHouse').classList.contains('hide'))closeModals()}
export function updateHousePlace(){if(game.hp.obj){objPlaceUpdate();return}const x=Math.round(game.hp.tx),z=Math.round(game.hp.tz),TH=game.hp.kind==='townhall',side=TH&&sideways(game.hp.rot),H=(side?game.hp.D:game.hp.W)/2,HD=(side?game.hp.W:game.hp.D)/2;/* snaps to the grid: a house plot is 4 by 4 cells, the town hall 8 by 4 */
 if(game.hp.kind==='dock'){const why=dockWhy(x,z,game.hp.rot);game.hp.x=x;game.hp.z=z;game.hp.ok=!why;game.hp.why=why;game.hp.g.position.set(x,0,z);game.hp.g.rotation.y=game.hp.rot;
  const c=Math.cos(game.hp.rot),s=Math.sin(game.hp.rot),u=(DOCK_L-1.4)/2;game.hp.hl.position.set(x+u*c,.48,z-u*s);game.hp.hl.rotation.y=game.hp.rot;game.hp.hl.children.slice(0,4).forEach((b: any)=>b.material.color.set(game.hp.ok?0x111111:0xd63a2c));game.hp.hl.userData.fill.material.color.set(game.hp.ok?0x111111:0xd63a2c);return}
 let why='';
 for(let cx=x-H;cx<x+H&&!why;cx++)for(let cz=z-HD;cz<z+HD&&!why;cz++){const px=cx+.5,pz=cz+.5;if(!walkable(px,pz)||isSwim(px,pz)||Math.hypot(px,pz)>32*shapeF(Math.atan2(pz,px)))why=TH?'The town hall needs to be on dry land':'Houses need to be on dry land'}
 if(!why&&nearDock(x,z,H+2,HD+2))why='Too close to the dock';
 if(!why&&allHomes().some(h=>Math.abs(h.x-x)<H+2&&Math.abs(h.z-z)<HD+2))why='That spot is taken by a house';
 if(!why&&game.civic.th&&!TH&&onPlot(game.civic.th,x,z,H+4,HD+2))why='That spot is taken by the town hall';
 if(!why){for(let cx=x-H;cx<x+H&&!why;cx++)for(let cz=z-HD;cz<z+HD&&!why;cz++)if(game.gOv.get(cx+','+cz)==='water')why='Not on the water'}
 if(!why&&game.colliders.some(c=>!c.house&&!c.townhall&&c!==mailbox&&Math.abs(c.x-x)<H+(c.r||0)*.7&&Math.abs(c.z-z)<HD+(c.r||0)*.7))why='Something is in the way';
 if(!why&&game.thomas&&Math.abs(game.thomas.pos.x-x)<H+.4&&Math.abs(game.thomas.pos.z-z)<HD+.4)why='Thomas is in the way';
 game.hp.x=x;game.hp.z=z;game.hp.ok=!why;game.hp.why=why;const y=groundY(x,z);game.hp.g.position.set(x,y,z);game.hp.g.rotation.y=game.hp.rot;
 game.hp.hl.position.set(x,y+.04,z);game.hp.hl.rotation.y=game.hp.rot;game.hp.hl.children.slice(0,4).forEach((b: any)=>b.material.color.set(game.hp.ok?0x111111:0xd63a2c));game.hp.hl.userData.fill.material.color.set(game.hp.ok?0x111111:0xd63a2c)}
/* point at the ground to move the plot: drag with a finger, or just move the mouse; tap or click the house to build */
export const hpRay=new THREE.Raycaster(),hpNdc=new THREE.Vector2(),hpPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-.4),hpHit=new THREE.Vector3();
export function hpAim(g: any){hpNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);hpRay.setFromCamera(hpNdc,cam);if(!hpRay.ray.intersectPlane(hpPlane,hpHit))return false;
 const d=Math.hypot(hpHit.x-game.me!.pos.x,hpHit.z-game.me!.pos.z);if(d>22){hpHit.x=game.me!.pos.x+(hpHit.x-game.me!.pos.x)*22/d;hpHit.z=game.me!.pos.z+(hpHit.z-game.me!.pos.z)*22/d}game.hp.tx=hpHit.x;game.hp.tz=hpHit.z;return true}
export function hpOnHouse(g: any){hpNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);hpRay.setFromCamera(hpNdc,cam);if(game.hp.g&&hpRay.intersectObject(game.hp.g,true).length)return true;/* on the see-through house, or on its plot */
 if(!hpRay.ray.intersectPlane(hpPlane,hpHit))return false;return onPlot(game.hp,hpHit.x,hpHit.z,game.hp.W/2+.2,game.hp.D/2+.2)}
export function hpConfirm(){if(!game.hp)return;if(!game.hp.ok){toast(game.hp.why||'You can\'t build there');return}objModal();showCost();openModal('mHouse')}
/** What the thing being placed goes by in the price list. */
const hpKey=(): string=>{const h=game.hp;return keyOf(h.obj?'o_'+h.obj:h.kind==='vilshop'?'shop:'+shopFor():h.kind==='vilhome'?'vil:'+h.who:h.kind)};
/** The price, on the card that asks if you want it here. */
function showCost(){const n=costOf(hpKey()),lack=short(hpKey()),b=$('#hsYes') as HTMLButtonElement;if(n){$('#hsSub').textContent=lack?shortSays(lack)+'.':`You have ${purseHas().toLocaleString()} coins. If you dig it up later, putting it up again is free.`;b.innerHTML=`<span>Build it here</span><span class="shp">${COIN}${n.toLocaleString()}</span>`}b.disabled=lack>0}
export function hpDown(e: PointerEvent){const g=gp(e);game.hp.drag={id:e.pointerId,x:g.x,y:g.y,t:performance.now(),moved:false,on:hpOnHouse(g)};if(e.pointerType==='mouse'){if(hpAim(g)){updateHousePlace();hpConfirm()}game.hp.drag=null}}
cv.addEventListener('pointermove',e=>{if(!game.hp||game.mode!=='play')return;const g=gp(e);
 if(e.pointerType==='mouse'&&!e.buttons){hpAim(g);return}/* the plot follows the mouse */
 const d=game.hp.drag;if(!d||d.id!==e.pointerId)return;if(Math.hypot(g.x-d.x,g.y-d.y)>10)d.moved=true;if(d.moved)hpAim(g)});
export function hpUp(e: any){const d=game.hp&&game.hp.drag;if(!d||d.id!==e.pointerId)return;game.hp.drag=null;if(e.type==='pointercancel')return;const g=gp(e);
 if(!d.moved){if(d.on){game.fastT=performance.now();game.fastXY=[e.clientX,e.clientY];hpConfirm()}else hpAim(g)}}
/* the late click is swallowed so it can't close the pop-up *//* tap the house to build, tap elsewhere to move it there */
$('#hsNo').onclick=()=>closeModals();
export const HOME_COL: Record<string, string[]>={roof:['#ff7a6b','#ff9f43','#ffc93c','#7bd389','#2ec4b6','#5b8def','#9b6bd6','#ff8fc7','#8b5a3c','#3a2342'],
 wall:['#fff1d0','#ffffff','#ffe1e8','#e3f4ff','#e6f7d9','#f2e2c4','#d9c2a3','#c9b8e8','#b8b8b8','#6b5a4a'],
 mail:['#2ec4b6','#ff5b6b','#ffc93c','#5b8def','#7bd389','#9b6bd6','#ff9f43','#ffffff','#3a2342','#8b5a3c']};
export const PENCIL='<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M4 20l1-4L16 5l3 3L8 19z" fill="#ffc93c"/><path d="M14 7l3 3"/></svg>';
export function myStyle(): Record<string, string>{const m=myMember(),st=m.style||{};return{roof:st.roof||game.P.app.topC||'#ff7a6b',wall:st.wall||'#fff1d0',mail:st.mail||'#2ec4b6',k:homeLook(st.k)}}
/** Remembers a villager's style on your side, for when their house is picked up and put down somewhere else. */
const keepLook=(who: string,k: HomeLook)=>{game.P.homeV={...game.P.homeV,[who]:k};store.set('th_player',game.P)};
/** Whose house the window is about: '' for yours, or a villager's or Thomas's, whose style the mayor and co-mayors can change. */
let about='';
export function renderHome(who=''){about=who;const n=who?npcInfo(who):null,h=who?game.npcHouses[who]:null;if(who&&(!n||!h)){closeModals();return}const st=n?{roof:n.roof,wall:n.wall,k:homeLook(h!.look)} as Record<string, string>:myStyle();
 $('#mHome h2').textContent=n?n.what:'Your house';$('#mHome').classList.toggle('theirs',!!n);$('#hmLook').innerHTML=HOME_LOOKS.map(q=>`<button class="dtile${q.k===st.k?' on':''}" data-look="${q.k}" type="button" aria-pressed="${q.k===st.k}"><img alt=""><b>${q.n}</b></button>`).join('');
 for(const b of $('#hmLook').querySelectorAll<HTMLElement>('[data-look]'))portraitOf(['home',b.dataset.look,st.roof,st.wall].join(':'),u=>{b.querySelector('img')!.src=u});
 if(!n)for(const[k,el]of[['roof','#hmRoof'],['wall','#hmWall'],['mail','#hmMail']])
 $(el).innerHTML=HOME_COL[k].map((c)=>`<button class="sw ${st[k]===c?'on':''}" style="background:${c}" data-hk="${k}" data-v="${c}" type="button" aria-label="${k} ${c}"></button>`).join('')}
document.addEventListener('click',e=>{if((e.target as Element).closest<HTMLElement>('[data-hedit]')&&game.houses[myId()]){renderHome();openModal('mHome')}
 const ne=(e.target as Element).closest<HTMLElement>('[data-nedit]');if(ne&&isAdminMe()){renderHome(ne.dataset.nedit);openModal('mHome')}
 const d=(e.target as Element).closest<HTMLElement>('[data-hdel]');if(d&&roleOf(myId())==='mayor'){const id=d.dataset.hdel!;openDelBox({title:'Remove this empty home?',warn:`It belongs to ${nameOfId(id)}, who isn't an islander any more. If you remove it and they're voted back in, they get a brand new house to place.`,go:'Remove home',fn:()=>{srv({t:'house_del',id});return true}})}});
game.homeT=0;
$('#mHome').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-hk]'),l=(e.target as Element).closest<HTMLElement>('[data-look]')?.dataset.look;if(!b&&!isLook(l))return;tapSound();
 if(about){if(isLook(l)){keepLook(about,l);srv({t:'npc_home',op:'look',npc:about,v:l});for(const q of $('#hmLook').children)q.classList.toggle('on',(q as HTMLElement).dataset.look===l)}return}const st={...myStyle(),...(b?{[b.dataset.hk!]:b.dataset.v}:{k:l})};
 upsertMember({id:myId(),style:st});renderHome();clearTimeout(game.homeT);game.homeT=setTimeout(()=>srv({t:'house_style',...st}),500)});
/* shows right away, saves a moment later */
$('#hsYes').onclick=()=>{closeModals();if(!game.hp||!game.hp.ok)return;const key=hpKey();if(short(key)){toast(shortSays(short(key)));return}const held=isPermit(game.P.eq),done=()=>{if(!held){equip(null);return}/* the permit stays in your hand, ready for the next thing */const{kind,tx,tz,rot}=game.hp;cancelHousePlace();setTimeout(()=>builtOne(kind,{tx,tz,rot}),0)};const x=game.hp.x,z=game.hp.z,kind=game.hp.kind,look=game.hp.v,rot=Math.round((game.hp.rot||0)*100)/100;if(game.hp.obj){const k=game.hp.obj,c=game.hp.c;done();const i=game.P.inv.indexOf(kind);if(i>=0)game.P.inv[i]=null;store.set('th_player',game.P);renderBag();{const o: any={t:'obj',op:'add',k,x,z,rot,c};srv(o,id=>pay(key,{id,x,z}))}placeSound('build');return}done();if(kind==='npchome'||kind==='vilhome'||kind==='vilshop'||kind==='dock'||isPublic(kind)){const who=kind==='vilhome'?houseFor():kind==='vilshop'?shopKey(shopFor()):isPublic(kind)?kind:'thomas';const i=game.P.inv.indexOf(kind);if(i>=0)game.P.inv[i]=null;store.set('th_player',game.P);renderBag();if(kind!=='dock')pay(key,{id:who,x,z});if(kind==='dock')toast('The dock is built! Here comes the pirate ship');srv(kind==='dock'?{t:'dock',op:'place',x,z,rot}:{t:'npc_home',npc:who,x,z,rot,...(kind==='vilshop'?{v:shopLook(game.P.shopV)}:look?{v:look}:{})});if(look)keepLook(who,look);return}if(kind==='townhall'){const i=game.P.inv.indexOf('townhall');if(i>=0)game.P.inv[i]=null;game.civic.thReady=false;store.set('th_player',game.P);srv({t:'townhall',x,z,rot})}else srv({t:'house',x,z,rot,v:look})};
