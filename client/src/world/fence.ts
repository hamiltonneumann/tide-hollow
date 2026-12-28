/* Wooden fences (phase 2 split from main.ts, code moved verbatim): a permit you paint one 1 m cell at a time, in a colour from the bar. */
import { restyle, shopFor } from '../town/village';
import { shopKey, shopLook } from '../core/villagers';
import { everBuilt, tidyWins } from '../core/unlocks';
import { closed } from '../town/unlocks';
import { THEMES } from '../area/plans';
import { inFront, onPlot } from '../core/plot';
import * as THREE from 'three';
import { game } from '../core/state';
import { olMat, tm } from '../render/materials';
import { isSwim, landY, onDock, onRamp, bridgeY, groundY, dockW, DOCK_L } from './terrain';
import { allHomes, myId, roleOf, srv, renderNpcHomes, houseOk, isPublic } from '../town/roles';
import { $ } from '../core/util';
import { store } from '../save/store';
import { tapSound, placeSound } from '../audio/sound';
import { ICON } from '../ui/icons';
import { renderBoard, leaveHome } from './rooms';
import { unpackGround } from './ground';
import { renderGround, applyTrees, saveLocalCivic, PERMITS, pmOn, pmMove, twView, renderPermits, renderCons, PERMIT } from './permits';
import { isIslander, townhallMesh } from './townhall';
import { makePlot } from '../render/plot';
import { scene, cv } from '../render/scene';
import { islandG, setDockPose } from './island';
import { walkable, buildDock } from './grid';
import { placeShip } from './ship';
import { setFlag } from './flag';
import { houseFor, renderVillagers, syncVillagers } from '../town/villagers';
import { bagOpen, renderBag, freeSlot, equip, renderEq, grantItem } from '../ui/inventory';
import { AREA } from '../area/state';
import { puff, toast } from '../entities/critters';
import { objAt, OBJ_MAX, objWhy, OBJ_COL, objPlaceUpdate, renderObjs, OBJ_OF } from './objects';

/* ---------- wooden fence (hamilton 2026-12-08): a building permit you paint like a path, one 1 m cell at a time, in a colour from the bar.
   Each cell has a post; rails reach toward every neighbour that has a fence too, so lines, corners, T's and crosses form on their own.
   A lone piece runs side to side, or front to back after the turn button. fenceMap "x,z" -> colour*2 + lone direction; server civic.fence */
export const FENCE_COL=['#a8703f','#c98d5a','#6b4229','#fffaf0','#d9443b','#ff9f43','#ffc93c','#7bd389','#2ec4b6','#5b8def','#9b6bd6','#3a2342'];
game.fenceMap=new Map();
game.fenceG=null;
game.fenceCols=[];
export const olMatI=olMat.clone();
olMatI.uniforms=olMat.uniforms;
olMatI.vertexShader='uniform float w;uniform float asp;void main(){vec4 p=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);vec2 o=n.xy*w;o.x/=asp;p.xy+=o*p.w;gl_Position=w>0.?p:vec4(2.,2.,2.,1.);}';
export function fenceWhy(c: any){const px=c.x+.5,pz=c.z+.5;if(game.fenceMap.has(c.k))return{has:true};
 if(!walkable(px,pz)||isSwim(px,pz)||landY(px,pz)<-.05||game.gOv.get(c.k)==='water')return{why:'Fences go on dry land'};if(onDock(px,pz)||onRamp(px,pz)||bridgeY(px,pz)!=null)return{why:'Not on the dock'};
 if(allHomes().some(h=>Math.abs(h.x-px)<2.2&&Math.abs(h.z-pz)<2.2)||(game.civic.th&&onPlot(game.civic.th,px,pz,4.5,2.5)))return{why:'A building is here'};
 if(game.trees.some(t=>Math.hypot(t.x-px,t.z-pz)<.8))return{why:'A tree is in the way'};if(objAt(px,pz))return{why:'Something is in the way'};
 if(game.me&&Math.abs(game.me.pos.x-px)<.75&&Math.abs(game.me.pos.z-pz)<.75)return{why:'You\'re standing there'};if(game.fenceMap.size>=1500)return{why:'The island has all the fence it can hold'};return{}}
export function lampWhy(c: any){const px=c.x+.5,pz=c.z+.5,me_=myId();const o=(game.civic.objs||[]).find((q)=>q.k==='lamp'&&Math.hypot(q.x-px,q.z-pz)<.6);
 if(o)return(o.by===me_||roleOf(me_)==='mayor'||roleOf(me_)==='co_mayor')?{has:true,o}:{why:'Only whoever put it up, or the mayor, can take that down'};
 if((game.civic.objs||[]).some((q)=>q.k==='lamp'&&Math.hypot(q.x-px,q.z-pz)<2.5))return{why:'Too close to another lamp',same:true};if(game.fenceMap.has(c.k))return{why:'A fence is here'};
 if((game.civic.objs||[]).length>=OBJ_MAX)return{why:'The island has all the decorations it can hold'};const w=objWhy('lamp',px,pz,0);return w?{why:w}:{}}
export const FQ: {c: any[], t: any}={c:[],t:0};
export function fenceSet(x: number,z: number,v: number | null){const k=x+','+z;if(v==null)game.fenceMap.delete(k);else game.fenceMap.set(k,v);game.civic.fence=Object.fromEntries(game.fenceMap);renderFence();FQ.c.push([x,z,v]);if(FQ.c.length>=64)fenceFlush();else if(!FQ.t)FQ.t=setTimeout(fenceFlush,150)}
export function fenceFlush(){clearTimeout(FQ.t);FQ.t=0;if(!FQ.c.length)return;srv({t:'fence',cells:FQ.c.splice(0)})}
export function renderFence(){if(game.fenceG){islandG.remove(game.fenceG);game.fenceG.traverse((o: any)=>{if(o.isInstancedMesh)o.dispose()})}for(const c of game.fenceCols){const i=game.colliders.indexOf(c);if(i>=0)game.colliders.splice(i,1)}game.fenceG=null;game.fenceCols=[];game.mapV++;if(!game.fenceMap.size)return;
 const posts=[],rails=[],M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(1,1,1),Pv=new THREE.Vector3();
 for(const[k,v]of game.fenceMap){const[x,z]=k.split(',').map(Number),cx=x+.5,cz=z+.5,y=groundY(cx,cz),col=FENCE_COL[(v>>1)%FENCE_COL.length];posts.push([cx,y,cz,col]);game.fenceCols.push({x:cx,z:cz,r:.32,fence:true});
  const nb=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>game.fenceMap.has((x+a)+','+(z+b)));const dirs=nb.length?nb:(v&1?[[0,1],[0,-1]]:[[1,0],[-1,0]]);
  for(const[a,b]of dirs){const ex=cx+a*.5,ez=cz+b*.5,ey=nb.length?(y+groundY(cx+a,cz+b))/2:groundY(ex,ez);for(const h of[.32,.62])rails.push([(cx+ex)/2,(y+ey)/2+h,(cz+ez)/2,a?0:Math.PI/2,Math.atan2(ey-y,.5),col]);if(nb.length)game.fenceCols.push({x:ex,z:ez,r:.22,fence:true})}}
 const g=new THREE.Group(),C=new THREE.Color();
 const mk=(geo: THREE.BoxGeometry,list: any[],set: any)=>{const mat=tm('#ffffff');const im=new THREE.InstancedMesh(geo,mat,list.length),ol=new THREE.InstancedMesh(geo,olMatI,list.length);im.castShadow=true;im.receiveShadow=true;ol.castShadow=false;
  list.forEach((q: string | any[],i: number)=>{set(q);M.compose(Pv,Q,S);im.setMatrixAt(i,M);ol.setMatrixAt(i,M);im.setColorAt(i,C.set(q[q.length-1]))});im.instanceMatrix.needsUpdate=ol.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;g.add(ol,im)};
 const pg=new THREE.BoxGeometry(.14,.9,.14);pg.translate(0,.45,0);mk(pg,posts,(q: number[])=>{Pv.set(q[0],q[1]-.02,q[2]);Q.identity()});
 const tg=new THREE.BoxGeometry(.18,.06,.18);tg.translate(0,.93,0);mk(tg,posts,(q: number[])=>{Pv.set(q[0],q[1]-.02,q[2]);Q.identity()});
 const rg=new THREE.BoxGeometry(.52,.08,.06);const E=new THREE.Euler();mk(rg,rails,(q: number[])=>{Pv.set(q[0],q[1],q[2]);Q.setFromEuler(E.set(0,q[3],q[4],'YXZ'))});
 game.fenceG=g;islandG.add(g);game.colliders.push(...game.fenceCols)}
/* one small colour strip for anything you're placing (hamilton: small, beside the bag, slides left and right) */
/* the colour strip sits left of whatever round buttons are showing (bag, red X, turn), never under them (hamilton) */
export function placeFenceBar(){const b=$('#fenceBar');if(!b||b.classList.contains('hide'))return;let left=innerWidth;for(const id of['#bBag','#eqChip','#bRot']){const e=$(id);if(!e||e.classList.contains('hide')||getComputedStyle(e).display==='none')continue;const r=e.getBoundingClientRect();if(r.width&&r.bottom>innerHeight-140)left=Math.min(left,r.left)}if(left<innerWidth)b.style.right=(innerWidth-left+8)+'px';/* and it stretches left to the clock (hamilton) */const ck=$('#clock');let l0=12;if(ck&&!ck.classList.contains('hide')){const r=ck.getBoundingClientRect();if(r.width)l0=r.right+12}b.style.left=l0+'px'}
setInterval(placeFenceBar,300);
export function fenceBarShow(){const b=$('#fenceBar');if(!b)return;const ob=game.hp&&game.hp.obj,lp=game.P.eq==='lamp'&&!game.hp,sh=!!game.hp&&game.hp.kind==='vilshop',on=((game.P.eq==='fence'||lp)&&!game.hp||!!ob||sh)&&game.mode==='play'&&!game.indoor&&!game.hall;b.classList.toggle('hide',!on);if(!on)return;requestAnimationFrame(placeFenceBar);
 if(sh){const L=$('#cbList'),cur=shopLook(game.P.shopV);if(L.dataset.k!=='s'+cur){L.dataset.k='s'+cur;L.innerHTML=THEMES.map((t,i)=>`<button class="cbLook ${t.k===cur?'on':''}" data-fc="${i}" type="button">${t.n}</button>`).join('')}placeFenceBar();return}
 const L=$('#cbList'),list=ob||lp?OBJ_COL:FENCE_COL,cur=ob?OBJ_COL.indexOf(game.hp.c):lp?(game.P.lampC??11):(game.P.fenceC|0),key=(ob?'o':lp?'l':'f')+cur;if(L.dataset.k!==key){L.dataset.k=key;L.innerHTML=list.map((c,i)=>`<button class="sw ${cur===i?'on':''}" style="background:${c}" data-fc="${i}" type="button" aria-label="Colour ${c}"></button>`).join('')}
 placeFenceBar()}
$('#fenceBar').addEventListener('click',e=>{const a=(e.target as Element).closest<HTMLElement>('[data-cs]');if(a){$('#cbList').scrollBy({left:+a.dataset.cs!*140});return}const b=(e.target as Element).closest<HTMLElement>('[data-fc]');if(!b)return;const i=+b.dataset.fc!;if(game.hp&&game.hp.kind==='vilshop'){game.P.shopV=THEMES[i].k;store.set('th_player',game.P);restyle()}else if(game.hp&&game.hp.obj){game.hp.c=OBJ_COL[i];game.P.objC=game.P.objC||{};game.P.objC[game.hp.obj]=game.hp.c;store.set('th_player',game.P);objPlaceUpdate()}else if(game.P.eq==='lamp'){game.P.lampC=i;store.set('th_player',game.P)}else{game.P.fenceC=i;store.set('th_player',game.P)}$('#cbList').dataset.k='';fenceBarShow();tapSound()});
$('#cbList').addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();$('#cbList').scrollBy({left:e.deltaY})}},{passive:false});
ICON.fence='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2" stroke-linejoin="round"><path d="M3 12h26v3H3zM3 20h26v3H3z" fill="#c98d5a"/><path d="M6 27V8l2-3 2 3v19zM15 27V8l2-3 2 3v19zM24 27V8l2-3 2 3v19z" fill="#e0a86e"/></svg>';
export function setCivic(c: any){c=c||{};const was=game.civic.th,npc0=game.civic.npc,dk0=game.civic.dock;const ob0=game.civic.objs,had0=game.civic.had;game.civic={objs:Array.isArray(c.objs)?c.objs:(ob0||[]),th:c.th||null,thReady:!!c.thReady,npc:c.npc!==undefined?(c.npc||{}):(npc0||{}),dock:'dock' in c?c.dock:dk0,notes:Array.isArray(c.notes)?c.notes:(game.civic.notes||[]),npcNoteAt:c.npcNoteAt!==undefined?c.npcNoteAt:game.civic.npcNoteAt,npcUsed:c.npcUsed||game.civic.npcUsed,folk:c.folk!==undefined?(c.folk||{}):(game.civic.folk||{}),folkDay:c.folkDay??game.civic.folkDay,wins:tidyWins(c.wins??game.civic.wins),flag:c.flag??game.civic.flag??''};game.civic.had=everBuilt(c.had??had0,game.civic);setFlag(game.civic.flag);syncVillagers();if(c.notes)renderBoard();renderNpcHomes(!!c.live);
 {const want=game.civic.dock===null?null:game.civic.dock||game.DOCK0;if(JSON.stringify(want&&[want.x,want.z,want.rot||0])!==JSON.stringify(game.dock&&[game.dock.x,game.dock.z,game.dock.rot])){setDockPose(want);buildDock();if(want&&c.live)placeSound('build');if(want&&c.live)puff(dockW(DOCK_L/2,0).x,dockW(DOCK_L/2,0).z,'#c98d5a',18)}placeShip(!!c.live)}
 if(c.gp!=null){game.gOv=new Map(Object.entries(unpackGround(c.gp)));renderGround()}
 else if(c.ground||c.paths){game.gOv=new Map(Object.entries(c.ground||{}));if(c.paths)for(const q of c.paths)game.gOv.set(q[0]+','+q[1],'path');renderGround()}
 if(c.trees){game.treeEd={rm:(c.trees.rm||[]).slice(),add:(c.trees.add||[]).map((a: string | any[])=>a.slice())};applyTrees()}
 if(JSON.stringify(was)!==JSON.stringify(game.civic.th)){removeTownhall();if(game.civic.th)addTownhall(game.civic.th,!was&&!!c.live)}
 if(c.fence&&typeof c.fence==='object'){game.fenceMap=new Map(Object.entries(c.fence).map(([k,v])=>[k,+(v as number)]));renderFence()}game.civic.fence=Object.fromEntries(game.fenceMap);renderObjs(!!c.live);saveLocalCivic();
 if(!game.island?.title&&!AREA.on)game.P.shelter=!!game.civic.npc?.shelter;
 syncCivicItem();if(bagOpen)renderBag()}
export function syncCivicItem(){if(!game.island||game.island.title)return;const want=game.civic.thReady&&!game.civic.th&&roleOf(myId())==='mayor',i=game.P.inv.indexOf('townhall');
 if(want&&i<0){const j=freeSlot();if(j>=0){game.P.inv[j]='townhall'}}
 if(!want&&i>=0){game.P.inv[i]=null;if(game.P.eq==='townhall')equip(null)}
 {const d=game.P.inv.indexOf('dock');if(d>=0&&(game.civic.dock!==null||roleOf(myId())!=='mayor')){game.P.inv[d]=null;if(game.P.eq==='dock')equip(null)}}
 {const i=game.P.inv.indexOf('vilhome');if(i>=0&&(!isIslander()||!houseFor())){game.P.inv[i]=null;if(game.P.eq==='vilhome')equip(null)}}/* everyone who lives here has a house */
 {const i=game.P.inv.indexOf('vilshop');if(i>=0&&(!isIslander()||!shopFor())){game.P.inv[i]=null;if(game.P.eq==='vilshop')equip(null)}}
 for(const b of['bank','shelter']){const i=game.P.inv.indexOf(b);if(i>=0&&((game.civic.npc&&game.civic.npc[b])||roleOf(myId())!=='mayor')){game.P.inv[i]=null;if(game.P.eq===b)equip(null)}}
 if(!isIslander())for(const q of PERMITS){const k=game.P.inv.indexOf(q.k);if(k>=0){game.P.inv[k]=null;if(game.P.eq===q.k)equip(null)}}/* permits are for islanders */
 store.set('th_player',game.P)}
export function addTownhall(t: any,pop: boolean){game.mapV++;const g=townhallMesh(false);g.position.set(t.x,groundY(t.x,t.z),t.z);g.rotation.y=t.rot||0;islandG.add(g);
 const lab=document.createElement('div') as HTMLDivElement & { y: number };lab.className='htag hide townhall';lab.textContent='Town Hall';$('#app').appendChild(lab);lab.y=g.position.y+5.9;
 const cols=[];for(let dx=-3.1;dx<=3.11;dx+=.62){cols.push({...inFront(t,.35,dx),r:.95,townhall:true},{...inFront(t,-.75,dx),r:.95,townhall:true})}for(let dx=-3.3;dx<=3.31;dx+=.6)cols.push({...inFront(t,1.6,dx),r:.4,townhall:true});/* walls and the whole porch: you stand on the steps, never inside a pillar */game.colliders.push(...cols);
 game.townhall={townhall:true,nohit:true,g,lab,cols,x:t.x,z:t.z,rot:t.rot||0};if(pop){placeSound('build');const a=inFront(t,2),b=inFront(t,2,2);puff(a.x,a.z,'#ffc93c',26);puff(b.x,b.z,'#ffffff',14)}}
export function removeTownhall(){game.mapV++;if(!game.townhall)return;if(game.indoor&&game.indoor.h===game.townhall)leaveHome(true);islandG.remove(game.townhall.g);game.townhall.lab.remove();for(const c of game.townhall.cols){const i=game.colliders.indexOf(c);if(i>=0)game.colliders.splice(i,1)}game.townhall=null}
game.gOv=new Map();
game.treeEd={rm:[],add:[]};
export const pathHL=(()=>{const g=makePlot(1,1,0);g.children.forEach((b: any)=>{if(b.material)b.material=b.material.clone()});return g})();
export const pathX=(()=>{const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0xd63a2c});for(const a of[1,-1]){const b=new THREE.Mesh(new THREE.BoxGeometry(.8,.03,.12),m);b.rotation.y=a*Math.PI/4;g.add(b)}g.visible=false;scene.add(g);return g})();
/* a quick tap on the left half */
cv.addEventListener('pointermove',e=>{if(pmOn()&&game.mode==='play')pmMove(e)});
$('#twPermits').onclick=()=>twView('twPerm');
$('#twNew').onclick=()=>twView('twCons');
$('#twFolk').onclick=()=>twView('twVil');
$('#mTown').addEventListener('click',e=>{{const p=(e.target as Element).closest<HTMLElement>('[data-pick]');if(p){const page=p.closest<HTMLElement>('.twlist')!;page.dataset.at=p.dataset.pick;if(page.id==='twPerm')renderPermits();else renderCons();return}}
 if((e.target as Element).closest<HTMLElement>('[data-twback]'))twView('twMain');
 const bk=(e.target as Element).closest<HTMLElement>('[data-back]');if(bk){const k=bk.dataset.back!.startsWith('shop:')?'vilshop':bk.dataset.back!,i=game.P.inv.indexOf(k);if(i>=0){if(game.P.eq===k)equip(null);game.P.inv[i]=null;game.P.newI=(game.P.newI||[]).filter((x)=>x!==k);store.set('th_player',game.P);renderBag();renderEq();tapSound()}renderPermits();renderCons();renderVillagers();return}/* tapping "In your pockets" hands it back */
 {const b=(e.target as Element).closest<HTMLElement>('[data-take]');if(b&&b.dataset.take==='dock'){if(roleOf(myId())!=='mayor'||game.civic.dock!==null||game.P.inv.includes('dock'))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]='dock';grantItem(null,j);renderCons();return}}
 const b=(e.target as Element).closest<HTMLElement>('[data-take]');if(b&&b.dataset.take==='npchome'){if(roleOf(myId())!=='mayor'||(game.civic.npc&&game.civic.npc.thomas)||game.P.inv.includes('npchome'))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]='npchome';grantItem(null,j);renderCons();return}
 if(b&&b.dataset.take!.startsWith('shop:')){const id=b.dataset.take!.slice(5);if(closed(shopKey(id)))return;game.P.shopFor=id;if(game.P.inv.includes('vilshop')){store.set('th_player',game.P);renderCons();return}const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]='vilshop';grantItem(null,j);renderCons();return}
 if(b&&isPublic(b.dataset.take)){const q=b.dataset.take;if(roleOf(myId())!=='mayor'||closed(q)||(game.civic.npc&&game.civic.npc[q])||game.P.inv.includes(q))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]=q;grantItem(null,j);renderCons();return}
 if(b&&OBJ_OF(b.dataset.take)){const k=b.dataset.take!;if(game.P.inv.includes(k))return;if((game.civic.objs||[]).length>=OBJ_MAX){toast('This island has all the decorations it can hold');return}const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]=k;grantItem(null,j);renderCons();return}
 if(b&&b.dataset.take==='house'){if(!houseOk()||game.P.inv.includes('house'))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}
  game.P.inv[j]='house';srv({t:'house_take'});grantItem(null,j);renderCons();return}/* one house each: the server holds you to it */
 if(b){const k=b.dataset.take!,q=PERMIT[k];if(!q||game.P.inv.includes(k))return;const j=freeSlot();if(j<0){toast('Your pockets are full');return}game.P.inv[j]=k;grantItem(null,j);renderPermits();return}});
