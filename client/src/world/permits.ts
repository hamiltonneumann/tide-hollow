/* The building permit (phase 2 split from main.ts, code moved verbatim): painting the ground, planting and clearing trees, the shovel, permit mode and the town hall's permit counter. Painted cells and tree edits live on game (gOv, treeEd); the two highlight meshes (pathHL, pathX) are built in main.ts once the scene exists. */
import * as THREE from 'three';
import { deskName, deskSays, deskOpen } from '../ui/desk';
import { isPermit } from '../core/papers';
import type { Thing } from '../ui/buildlist';
import { tradeOf, JOB_NAME } from '../core/villagers';
import { lockOn } from '../town/unlocks';
import { kept, keptHome, pay, short, shortSays } from '../town/costs';
import { emptyToBuild, shopsToBuild } from '../town/village';
import { signFor, SHOPS } from '../area/shops';
import { onPlot } from '../core/plot';
import { game } from '../core/state';
import { G, isSwim, landY, gCell, G_SEA, G_PATH, G_COBBLE, G_GRASS, G_SAND, onDock, onRamp, SWIM_AT, shapeF, isPond, groundY, dockUV, dockW, DOCK_L } from './terrain';
import { GN } from './ground';
import { mulberry, hash, clamp, $ } from '../core/util';
import { placeSound, doorSound } from '../audio/sound';
import { gW, gH } from '../core/screen';
import { sticks } from '../core/input';
import { DB } from '../save/db';
import { islandG } from './island';
import { gSet, gReshape, gPaint, palm, tree, treeKindAt, walkable, gType } from './grid';
import { feltify } from '../render/felt';
import { bushAt } from '../flora/bushes';
import { rockFor } from '../flora/paint';
import { rockOn, rocks } from './nearby';
import { gp } from '../core/keys';
import { freeSlot } from '../ui/inventory';
import { catPath } from '../entities/thomas';
import { homeless, renderVillagers } from '../town/villagers';
import { puff, toast } from '../entities/critters';
import { mapTapAt } from '../ui/islandmap';
import { objAt, OBJS, OBJ_COL, OBJ_IDS } from './objects';
import { hasReward } from '../core/rewards';
import { bestLv } from '../save/profile';
import { fenceWhy, lampWhy, fenceSet, pathHL, pathX } from './fence';
import { ICON } from '../ui/icons';
import { openModal } from '../ui/modals';
import { NET } from '../net/room';
import { openDelBox } from '../flow/flow';
import { mailbox } from './rooms';
import { srv, allHomes, myId, roleOf, nameOfId, npcInfo, myMember } from '../town/roles';
import { vacantHome, hpNdc, hpRay, hpPlane, hpHit } from './houses';
import { isIslander } from './townhall';
import { scene, cam, cv } from '../render/scene';
import type { Building } from '../core/types';

/* ---------- building permits (hamilton 2026-12-06): paint the ground, plant or clear trees ----------
   gOv = painted cells, "x,z" -> path | cobble | grass | sand. pathSet = the walkable paths (sand + cobble), which Thomas follows.
   treeEd = {rm: seed trees, bushes and rocks cleared (cell keys), add: [x, z, 'tree'|'palm'|'rock'] planted or placed}. Both live in civic and on the server. */
export const PERMITS=[{k:'shovel',name:'Dig up',sh:true},{k:'path',name:'Dirt path',g:'path'},{k:'cobble',name:'Cobblestone path',g:'cobble'},{k:'grass',name:'Grass',g:'grass'},{k:'sand',name:'Sand',g:'sand'},{k:'water',name:'Water',g:'water'},{k:'tree',name:'Tree',tr:'tree'},{k:'palm',name:'Palm tree',tr:'palm'},{k:'rock',name:'Rock',tr:'rock'},{k:'fence',name:'Wooden fence',fe:true},{k:'lamp',name:'Lamp post',lp:true}];
export const PERMIT=Object.fromEntries(PERMITS.map(q=>[q.k,q]));
/** What the permit in your hand is set to: one of PERMITS, once you've picked it from the list. The construction permit only has Dig up of these. */
export const brush=(): any=>isPermit(game.P.eq)&&game.pick?PERMIT[game.pick]:undefined;
export function renderPaths(){renderGround()}
export function renderGround(){game.mapV++;if(!game.island||!G.splat)return;game.pathSet=new Set([...game.gOv].filter(([k,v])=>{if(v!=='path'&&v!=='cobble')return false;const[x,z]=k.split(',').map(Number),cx=x+.5,cz=z+.5;return!isSwim(cx,cz)&&landY(cx,cz)>-.15}).map(([k])=>k));/* paths that ended up under water aren't walkways (hamilton): NPCs skip them */
 clearTimeout((renderGround as any).th);(renderGround as any).th=setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},2500);/* Thomas re-plans his walks to use the paths */
 for(let k=0;k<GN*GN;k++){G.t[k]=G.base[k];G.gs[k]=G.gs0?G.gs0[k]:G.gs[k];if(G.y0){G.ss[k]=G.ss0[k];G.y[k]=G.y0[k];G.lv[k]=G.lv0[k]}}
 const wk=[];for(const[key,v]of game.gOv){const[x,z]=key.split(',').map(Number),k=gCell(x+.5,z+.5);if(k<0||G.base[k]===G_SEA)continue;
  if(v==='path')G.t[k]=G_PATH;else if(v==='cobble')G.t[k]=G_COBBLE;else if(v==='grass'){G.t[k]=G_GRASS;G.gs[k]=1}else if(v==='sand'){G.t[k]=G_SAND;G.gs[k]=0}else if(v==='water'){gSet(k,G_SEA,-1);wk.push(k)}}
 const key=wk.join(',');if(key!==G.wKey){G.wKey=key;gReshape()}gPaint()}
export function civicGround(){return Object.fromEntries(game.gOv)}
/* painted cells go out in batches (efficiency pass): a drag of 20 cells is one small message, not 20 */
export const GQ: {c:any[],t:any}={c:[],t:0};
export function groundOut(x: number,z: number,g: any){GQ.c.push([x,z,g]);if(GQ.c.length>=64)groundFlush();else if(!GQ.t)GQ.t=setTimeout(groundFlush,150)}
export function groundFlush(){clearTimeout(GQ.t);GQ.t=0;if(!GQ.c.length)return;const cells=GQ.c.splice(0);srv({t:'ground',cells})}
export function saveLocalCivic(){if(!NET.on&&game.island&&!game.island.remote&&!game.island.title){game.island.civic={...game.civic,ground:civicGround(),trees:game.treeEd};delete game.island.civic.paths;if(game.civic.dock===undefined)delete game.island.civic.dock;DB.putIsland(game.island)}}
/* trees: seed trees are known by their cell, planted ones are rebuilt from treeEd */
export const tKey=(t: any)=>Math.floor(t.x)+','+Math.floor(t.z);
export function dropTree(t: any){game.mapV++;islandG.remove(t.g);let i=game.trees.indexOf(t);if(i>=0)game.trees.splice(i,1);i=game.colliders.indexOf(t);if(i>=0)game.colliders.splice(i,1)}
export function plantTree(x: number,z: number,kind: string,pop: boolean,rot?: number){game.mapV++;const cx=x+.5,cz=z+.5,r=mulberry(hash(x+','+z+kind)),t=kind==='palm'?palm(cx,cz,r):tree(cx,cz,r);t.planted=true;if(rot!=null&&isFinite(rot))t.g.rotation.y=rot;feltify(t.g);game.trees.push(t);game.colliders.push(t);if(pop)puff(cx,cz,'#7bd389',10);return t}
export function applyTrees(){for(const t of game.trees.slice()){if(t.planted)dropTree(t);else if(game.treeEd.rm.includes(tKey(t)))dropTree(t)}for(const[x,z,k,ro]of game.treeEd.add)if(k!=='rock')plantTree(x,z,k,false,ro);game.mapV++/* flora/paint.ts puts the rocks there */}
/** What the building permit can plant or place on a square, as sent between players. */
export const plantKind=(k: any)=>k==='palm'||k==='rock'?k:'tree';
export const rockPut=(x: number,z: number)=>game.treeEd.add.some(a=>a[0]===x&&a[1]===z&&a[2]==='rock');
export function treeAt(c: any){return game.trees.find(t=>Math.floor(t.x)===c.x&&Math.floor(t.z)===c.z)}
export function pathCell(){const fx=Math.sin(game.me!.yaw),fz=Math.cos(game.me!.yaw),x=Math.floor(game.me!.pos.x+fx*1.1),z=Math.floor(game.me!.pos.z+fz*1.1);return{x,z,k:x+','+z}}
/* rocks (hamilton 2027-01-02): one to a square, side by side if you like. The island's own can be taken away too */
function rockWhy(c: any): any{const px=c.x+.5,pz=c.z+.5,own=rockOn(c.x,c.z);if(rockPut(c.x,c.z)||own)return{has:true,kind:'rock'};
 if(!walkable(px,pz)||isSwim(px,pz)||onDock(px,pz)||onRamp(px,pz)||gType(px,pz)===G_SEA||landY(px,pz)<-.05)return{why:'Rocks need dry land'};
 if(allHomes().some(h=>Math.abs(h.x-px)<3&&Math.abs(h.z-pz)<3)||(game.civic.th&&onPlot(game.civic.th,px,pz,5,3.5)))return{why:'Too close to a building'};
 if(treeAt(c))return{why:'A tree is in the way'};if(bushAt(c.x,c.z))return{why:'A bush is in the way'};
 if(objAt(px,pz)||game.fenceMap.has(c.k)||game.colliders.some(o=>!o.cat&&Math.hypot(o.x-px,o.z-pz)<(o.r||0)+.5))return{why:'Too close to something'};
 if(game.gOv.get(c.k)==='path'||game.gOv.get(c.k)==='cobble')return{why:'Not on a path'};
 if(game.me&&Math.hypot(game.me.pos.x-px,game.me.pos.z-pz)<.8)return{why:'You\'re standing there'};
 if(game.treeEd.add.length>=400)return{why:'The island can\'t hold any more rocks or trees'};return{}}
/** Takes a rock away: one that was placed, or the island's own, which is remembered by its square like a cleared tree. */
function liftRock(c: any){const i=game.treeEd.add.findIndex(a=>a[0]===c.x&&a[1]===c.z&&a[2]==='rock');let x=c.x,z=c.z;
 if(i>=0){game.treeEd.add.splice(i,1);kept('rock')}else{const o=rockOn(x,z);if(!o)return;rocks.splice(rocks.indexOf(o),1);x=Math.floor(o.x);z=Math.floor(o.z);const k=x+','+z;if(!game.treeEd.rm.includes(k))game.treeEd.rm.push(k)}
 game.mapV++;puff(x+.5,z+.5,'#a89c92',8);srv({t:'tree',op:'remove',x,z})}
/* what holding permit q does at cell c: {has} = something to X out, {why} = can't put it there */
export function permitAt(q: any,c: any): any{const px=c.x+.5,pz=c.z+.5;
 if(q.sh)return shovelAt(c);
 if(q.tr==='rock')return rockWhy(c);
 if(q.g!=='grass'&&q.g!=='sand'&&rockPut(c.x,c.z))return{why:'A rock is in the way'};
 if(q.fe)return fenceWhy(c);
 if(q.lp)return lampWhy(c);
 if(q.tr){const t=treeAt(c);if(t)return(t.palm?'palm':'tree')===q.tr?{has:true,t}:{why:t.palm?'That\'s a palm tree':'That\'s a tree'};
  if(!walkable(px,pz)||isSwim(px,pz)||onDock(px,pz)||onRamp(px,pz)||gType(px,pz)===G_SEA||landY(px,pz)<-.05)return{why:'Trees need dry land'};
  if(allHomes().some(h=>Math.abs(h.x-px)<3&&Math.abs(h.z-pz)<3)||(game.civic.th&&onPlot(game.civic.th,px,pz,5,3.5)))return{why:'Too close to a building'};
  if(game.colliders.some(o=>!o.cat&&Math.hypot(o.x-px,o.z-pz)<(o.r||0)+1.1))return{why:'Too close to something'};
  if(game.gOv.get(c.k)==='path'||game.gOv.get(c.k)==='cobble')return{why:'Not on a path'};
  if(game.treeEd.add.length>=400)return{why:'The island has all the new trees it can hold'};return{}}
 const cur=game.gOv.get(c.k);if(cur===q.g)return{has:true};
 if(cur==='water')return{why:'That\'s water. Pick Dig up to fill it in'};
 if(onDock(px,pz)||onRamp(px,pz))return{why:'Not on the dock'};
 {const k0=gCell(px,pz);if(k0<0||G.base[k0]===G_SEA||Math.hypot(px,pz)>SWIM_AT*shapeF(Math.atan2(pz,px)))return{why:q.g==='water'?'Already water':'Not in the water'}}/* right up to the water's edge (hamilton 2026-12-07): any cell that is land, even the wet sand */
 if(allHomes().some(h=>Math.abs(h.x-px)<2&&Math.abs(h.z-pz)<2)||(game.civic.th&&onPlot(game.civic.th,px,pz,4,2)))return{why:'A building is here'};
 if((q.g==='path'||q.g==='cobble'||q.g==='water')&&game.trees.some(t=>Math.hypot(t.x-px,t.z-pz)<.75))return{why:'A tree is in the way'};
 if(q.g==='water'&&(game.colliders.some(o=>o===mailbox?!mailbox.off&&Math.hypot(o.x-px,o.z-pz)<1.3:false)||(game.me&&Math.abs(game.me.pos.x-px)<.9&&Math.abs(game.me.pos.z-pz)<.9&&!isPond(game.me.pos.x,game.me.pos.z))))return{why:game.me&&Math.abs(game.me.pos.x-px)<.9&&Math.abs(game.me.pos.z-pz)<.9?'You\'re standing there':'Something is in the way'};
 const k=gCell(px,pz),base=k<0?G_SEA:G.base[k];if(!cur&&((q.g==='grass'&&base===G_GRASS&&G.gs[k]>.6)||(q.g==='sand'&&base===G_SAND&&G.gs[k]<.4)))return{why:q.g==='grass'?'Already grass':'Already sand',same:true};
 if(game.gOv.size>=6000)return{why:'The island can\'t hold more changes'};return{}}
/* the shovel (hamilton 2026-12-07): digs up whatever was placed on a cell. Trees and painted ground go at once; buildings ask first */
export const onHome=(h: Building,px: number,pz: number)=>Math.abs(h.x-px)<2&&Math.abs(h.z-pz)<2;
export function shovelAt(c: any){const px=c.x+.5,pz=c.z+.5,me_=myId(),may=roleOf(me_)==='mayor';
 const t=treeAt(c);if(t)return{has:true,kind:'tree',t};if(bushAt(c.x,c.z))return{has:true,kind:'bush'};if(rockPut(c.x,c.z))return{has:true,kind:'rock'};
 for(const id in game.houses){const h=game.houses[id];if(!onHome(h,px,pz))continue;if(id===me_)return{has:true,kind:'house',id,h};if(vacantHome(id))return may?{has:true,kind:'vacant',id,h}:{why:'Only the mayor can clear an empty home'};return{why:'That\'s '+nameOfId(id)+'\'s home'}}
 for(const id in game.npcHouses){const h=game.npcHouses[id];if(onHome(h,px,pz))return may?{has:true,kind:'npc',id,h}:{why:'Only the mayor can move '+npcInfo(id).what}}
 if(game.civic.th&&onPlot(game.civic.th,px,pz,4,2))return may?{has:true,kind:'th',h:game.civic.th}:{why:'Only the mayor can move the town hall'};
 if(game.dock&&[[0,0],[.35,.35],[-.35,.35],[.35,-.35],[-.35,-.35]].some(([a,b])=>onDock(px+a,pz+b)||onRamp(px+a,pz+b)))return may?{has:true,kind:'dock'}:{why:'Only the mayor can move the dock'};
 if(game.fenceMap.has(c.k))return{has:true,kind:'fence'};
 {const o=objAt(px,pz);if(o)return(o.by===me_||may||roleOf(me_)==='co_mayor')?{has:true,kind:'obj',o}:{why:'Only whoever built it, or the mayor, can move that'}}
 if(rockOn(c.x,c.z))return{has:true,kind:'rock'};
 const cur=game.gOv.get(c.k);if(cur)return{has:true,kind:'ground',g:cur};
 return{why:'Nothing here',hush:true}}/* the red square says it: no words (hamilton 2027-01-02) */
export function liftTree(c: any,t: any){const key=tKey(t),i=game.treeEd.add.findIndex((a)=>a[0]===c.x&&a[1]===c.z);if(i>=0)kept(game.treeEd.add.splice(i,1)[0][2]);else if(!game.treeEd.rm.includes(key))game.treeEd.rm.push(key);dropTree(t);puff(c.x+.5,c.z+.5,'#7bd389',8);srv({t:'tree',op:'remove',x:c.x,z:c.z,base:i<0})}
export function shovelAct(c: any,st: any,quiet?: boolean){const k=st.kind;
 if(k==='tree'){liftTree(c,st.t);replanThomas()}
 else if(k==='bush'){game.treeEd.rm.push(c.k);puff(c.x+.5,c.z+.5,'#7bd389',8);srv({t:'tree',op:'remove',x:c.x,z:c.z})}/* remembered like a cleared tree, by its cell */
 else if(k==='rock')liftRock(c);
 else if(k==='fence'){fenceSet(c.x,c.z,null);kept('fence');puff(c.x+.5,c.z+.5,'#c98d5a',6)}
 else if(k==='ground'){game.gOv.delete(c.k);kept(st.g);renderGround();puff(c.x+.5,c.z+.5,st.g==='water'?'#ffffff':'#c9a070',6);groundOut(c.x,c.z,null)}
 else{if(quiet)return false;/* buildings only on a single tap, and only after a yes */
  if(k==='vacant'){openDelBox({title:'Remove this empty home?',warn:`It belongs to ${nameOfId(st.id)}, who isn't an islander any more. If you remove it and they're voted back in, they get a brand new house to place.`,go:'Remove home',fn:()=>{srv({t:'house_del',id:st.id});placeSound('lift');return true}});return false}
  if(k==='house')openDelBox({title:'Pick up your home?',warn:'It goes back on your construction permit\'s list, so you can build it somewhere else. Your mailbox comes with it, and what\'s inside stays the way it is.',go:'Pick it up',fn:()=>{srv({t:'house_lift'});placeSound('lift');return true}});
  if(k==='npc')openDelBox({title:'Pick up '+npcInfo(st.id).what+'?',warn:'It goes back on your construction permit\'s list, so you can build it somewhere else for free.'+(st.id==='shelter'?' The animals boarded there are safe, and will be back in their stalls when it stands again.':st.id==='museum'?' Everything that was donated is safe, and will be back on show when it stands again.':''),go:'Pick it up',fn:()=>{keptHome(st.id);srv({t:'npc_home',op:'lift',npc:st.id});placeSound('lift');return true}});
  if(k==='th'){if(freeSlot()<0){toast('Make room in your pockets first: the town hall goes there');return false}
   openDelBox({title:'Pick up the town hall?',warn:'It goes into your pockets. Nobody can get permits until you build it again. Hold it and pick a new spot.',go:'Pick it up',fn:()=>{srv({t:'townhall',op:'lift'});placeSound('lift');return true}})}
  if(k==='obj'){const q=OBJS[st.o.k];openDelBox({title:'Pick up the '+q.name.toLowerCase()+'?',warn:q.boat?'The boat stand keeps it, and ties it up at a fishing dock again for free when '+(st.o.by===myId()?'you ask':'its owner asks')+'.':'It goes back on your construction permit\'s list, and is free to put up again.'+(st.o.crop?' What\'s growing in it is lost.':st.o.k==='cave'?' What\'s in its chest is safe.':''),go:'Pick it up',fn:()=>{kept(st.o.k);srv({t:'obj',op:'lift',id:st.o.id});placeSound('lift');return true}});return false}
  if(k==='dock')openDelBox({title:'Pick up the dock?',warn:'It goes back on your construction permit\'s list. Until you build it again, everyone arrives at the town hall.',go:'Pick it up',fn:()=>{srv({t:'dock',op:'lift'});placeSound('lift');return true}});
  return false}
 return true}
/** Pays for what this permit is about to put down. Says so once when the coins run out, not for every square of a drag. */
let brokeT=-1e4;
function payFor(q: any): boolean{const key=q.k,n=short(key);if(!n)return pay(key);const now=performance.now();if(now-brokeT>1800){brokeT=now;toast(shortSays(n))}return false}
export function replanThomas(){if(game.thomas&&game.island){clearTimeout((renderGround as any).th);(renderGround as any).th=setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},2500)}}
export function permitAct(q: any,c: any,op: string,quiet?: boolean){if(!isIslander()){if(!quiet)toast('Only islanders can use permits');return}const st=permitAt(q,c);
 if(op==='remove'&&!st.has||op==='add'&&st.has)return;if(!st.has&&st.why){if(!quiet&&!st.same&&!st.hush)toast(st.why);return}
 if(!q.sh&&!st.has&&!payFor(q))return;
 if(q.sh){if(!shovelAct(c,st,quiet))return}
 else if(q.lp){if(st.has){kept('lamp');srv({t:'obj',op:'lift',id:st.o.id})}else srv({t:'obj',op:'add',k:'lamp',x:c.x+.5,z:c.z+.5,rot:0,c:OBJ_COL[(game.P.lampC??11)%OBJ_COL.length]});puff(c.x+.5,c.z+.5,'#ffd98a',6)}
 else if(q.fe){if(st.has)kept('fence');fenceSet(c.x,c.z,st.has?null:(game.P.fenceC|0)*2+(game.P.fenceRot?1:0));puff(c.x+.5,c.z+.5,'#c98d5a',5)}
 else if(q.tr==='rock'){if(st.has)liftRock(c);else{const ro=Math.round((game.P.treeRot||0)*100)/100;game.treeEd.add.push([c.x,c.z,'rock',ro]);game.mapV++;puff(c.x+.5,c.z+.5,'#a89c92',8);srv({t:'tree',op:'add',x:c.x,z:c.z,k:'rock',rot:ro})}}
 else if(q.tr){if(st.has)liftTree(c,st.t);
  else{const ro=Math.round((game.P.treeRot||0)*100)/100;game.treeEd.add.push([c.x,c.z,q.tr,ro]);plantTree(c.x,c.z,q.tr,true,ro);srv({t:'tree',op:'add',x:c.x,z:c.z,k:q.tr,rot:ro})}
  replanThomas()}
 else{const was=game.gOv.get(c.k);if(was)kept(was);/* taken up, or laid over */if(st.has)game.gOv.delete(c.k);else game.gOv.set(c.k,q.g);renderGround();puff(c.x+.5,c.z+.5,q.g==='grass'?'#7bd389':q.g==='cobble'?'#bdb6a8':q.g==='water'?'#ffffff':'#ecd39a',5);groundOut(c.x,c.z,st.has?null:q.g)}
 placeSound(q.sh?'shovel':q.fe||q.lp?'tree':q.tr||q.g,!!st.has&&!q.sh);saveLocalCivic()}
export function updatePathHL(){const q=brush();pathHL.visible=!!game.me&&!!q&&game.mode==='play'&&!game.hall&&!game.paused&&!game.list;pathX.visible=false;if(tGhost)tGhost.g.visible=false;if(!pathHL.visible)return;
 const c=pm.aim&&performance.now()-pm.aimT<2500?pm.aim:pathCell(),st=permitAt(q,c),bad=!st.has&&!!st.why,y=groundY(c.x+.5,c.z+.5);pathHL.position.set(c.x+.5,y+.08,c.z+.5);
 const col=bad||st.has?0xd63a2c:0x111111;pathHL.children.slice(0,4).forEach(b=>(b as THREE.Mesh<any, any>).material.color.set(col));pathHL.userData.fill.material.color.set(col);
 pathX.scale.setScalar(1);pathX.rotation.y=0;
 if(st.has){pathX.visible=true;pathX.position.set(c.x+.5,y+(q.tr||st.kind==='tree'||st.kind==='bush'||st.kind==='rock'?.6:.1),c.z+.5);
  if(st.kind==='house'||st.kind==='npc'||st.kind==='vacant'){pathX.position.set(st.h.x,groundY(st.h.x,st.h.z)+4.7,st.h.z);pathX.scale.setScalar(4)}
  else if(st.kind==='th'){pathX.position.set(st.h.x,groundY(st.h.x,st.h.z)+5.4,st.h.z);pathX.scale.setScalar(6)}
  else if(st.kind==='obj'){pathX.position.set(st.o.x,groundY(st.o.x,st.o.z)+.6,st.o.z);pathX.scale.setScalar(st.o.k==='bridge'||st.o.k==='fishdock'||st.o.k==='cave'?3.4:st.o.k==='fountain'?2.6:1.2);pathX.rotation.y=st.o.rot||0}
  else if(st.kind==='dock'){const d=dockUV(c.x+.5,c.z+.5),p=dockW(clamp(d!.u,1.5,DOCK_L-1.5),0);pathX.position.set(p.x,.6,p.z);pathX.scale.setScalar(3.4);pathX.rotation.y=game.dock!.rot}}
 treeGhost(q.tr&&!st.has&&!st.why?q.tr:null,c.x+.5,y,c.z+.5)}
/* a red X over what you'd remove */
export let tGhost: any=null;
export function treeGhost(kind: string|null,x: number,y: number,z: number){const sp: any=kind==='tree'?treeKindAt(x,z):kind==='rock'?Math.floor(x)+','+Math.floor(z):0;/* the see-through tree is the kind that will grow there */if(tGhost&&(tGhost.k!==kind||tGhost.sp!==sp)){scene.remove(tGhost.g);tGhost=null}if(!kind)return;
 if(!tGhost){const t: any=kind==='rock'?{g:new THREE.Group().add(rockFor(Math.floor(x),Math.floor(z)))}:kind==='palm'?palm(0,0,mulberry(7)):tree(0,0,mulberry(7),sp);islandG.remove(t.g);t.g.traverse((o: any)=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.5;o.material.depthWrite=!!o.material.userData.dither}});scene.add(t.g);tGhost={k:kind,sp,g:t.g}}
 tGhost.g.visible=true;tGhost.g.position.set(x,y,z);tGhost.g.rotation.y=game.P.treeRot||0}
/* permit mode (hamilton 2026-12-06): holding a permit, the camera rises like placing a house; tap or click a spot to place, tap what's there to X it out, no confirm; keep the finger down to paint a run.
   Phones: a drag that starts on the left half is still the walk stick */
export const pm={aim:null as any,aimT:0,drag:null as any},PLACE_WALK=.28;
/* while placing, the walk stick only takes the left 28% of the screen (hamilton): the right hand does the placing */
export function pmOn(){return!!game.me&&!!brush()&&!game.list&&game.mode==='play'&&!game.hall&&!game.paused&&!game.hp}
export function pmCell(g: any){hpNdc.set(g.x/gW()*2-1,-(g.y/gH())*2+1);hpRay.setFromCamera(hpNdc,cam);if(!hpRay.ray.intersectPlane(hpPlane,hpHit))return null;
 if(Math.hypot(hpHit.x-game.me!.pos.x,hpHit.z-game.me!.pos.z)>24)return null;const x=Math.floor(hpHit.x),z=Math.floor(hpHit.z);return{x,z,k:x+','+z}}
export function pmPaint(c: any,op: string,quiet: boolean){if(!c)return;pm.aim=c;pm.aimT=performance.now();permitAct(brush(),c,op,quiet)}
export function pmStart(d: any,g: any){const c=pmCell(g);if(!c){d.op='none';return}d.op=permitAt(brush(),c).has?'remove':'add';d.k=c.k;pmPaint(c,d.op,false)}
export function pmDown(e: PointerEvent){const g=gp(e),mouse=e.pointerType==='mouse';if(mouse&&e.button!==0)return false;if(game.mapOpen&&mapTapAt(g))return true;
 if(!mouse){game.touchMode=true;document.documentElement.classList.add('touch')}try{cv.setPointerCapture(e.pointerId)}catch(x){}
 const d=pm.drag={id:e.pointerId,x:g.x,y:g.y,t:performance.now(),op:null,k:null,left:!mouse&&g.x<gW()*PLACE_WALK&&!sticks.L};
 if(!d.left)pmStart(d,g);return true}
/* the left half waits a moment: a drag there walks you instead */
export function pmMove(e: PointerEvent){const g=gp(e);if(e.pointerType==='mouse'&&!e.buttons){const c=pmCell(g);if(c){pm.aim=c;pm.aimT=performance.now()}return}
 const d=pm.drag;if(!d||d.id!==e.pointerId)return;
 if(!d.op){if(Math.hypot(g.x-d.x,g.y-d.y)<12)return;if(d.left){pm.drag=null;sticks.L={id:e.pointerId,x0:d.x,y0:d.y,dx:0,dy:0,t0:d.t};const el=$('#stickL');el.style.left=d.x+'px';el.style.top=d.y+'px';el.classList.remove('hide');return}pmStart(d,g);return}
 if(d.op==='none')return;const c=pmCell(g);if(c&&c.k!==d.k){const[x0,z0]=d.k.split(',').map(Number),n=Math.max(Math.abs(c.x-x0),Math.abs(c.z-z0));/* fill every cell between, so a quick swipe leaves no gaps */
  let px=x0,pz=z0;for(let i=1;i<=n;i++){const x=Math.round(x0+(c.x-x0)*i/n),z=Math.round(z0+(c.z-z0)*i/n);if(x!==px&&z!==pz)pmPaint({x,z:pz,k:x+','+pz},d.op,true);/* no corner-only joins */pmPaint({x,z,k:x+','+z},d.op,true);px=x;pz=z}d.k=c.k}}
export function pmUp(e: any){const d=pm.drag;pm.drag=null;if(e.type==='pointercancel'||d.op)return;pmStart(d,gp(e))}
/* the town hall menu */
export function openTown(){if(!isIslander()){toast('Only islanders can use the town hall. Ask the mayor at a town meeting!');return}twView('twMain');deskOpen();openModal('mTown');doorSound()}
export function twView(v: string){for(const id of['twMain','twVil'])$('#'+id).classList.toggle('hide',id!==v);$('#twTitle').textContent=deskName(v==='twVil'?'Villagers':'Town Hall');if(v==='twMain'){deskSays('What can I do for you?');deskPapers()}if(v==='twVil')renderVillagers()}
/** The two permits on the desk: one tap checks one out, another hands it back. */
export function deskPapers(){for(const b of document.querySelectorAll<HTMLElement>('#twMain [data-paper]')){const held=game.P.inv.includes(b.dataset.paper!);b.classList.toggle('have',held);b.querySelector('small')!.textContent=held?'You have it. Tap to hand it back':b.dataset.say!}}
/** What a construction permit can build right now: ui/buildlist.ts shows it. */
export function consThings(): Thing[]{const mayor=roleOf(myId())==='mayor',npc=game.civic.npc||{};
 return([digUp(),...homeless().map(v=>({k:'vil:'+v.id,pic:ICON.vilhome,name:v.name+'\'s house',about:'A home for '+v.name+'.'})),...shopsToBuild().map(v=>({k:'shop:'+v.id,pic:ICON.vilshop,name:signFor(tradeOf(v.job)!,v.name),about:`${v.name}'s shop. Pick a style as you place it.`,lock:lockOn(tradeOf(v.job)!)})),
  {k:'house',pic:ICON.house,name:'Home',about:'One for each islander.',done:!!myMember().house},
  ...(mayor&&game.civic.dock===null?[{k:'dock',pic:ICON.dock,name:'Dock',about:'Where everyone arrives. Only the mayor can place it.'}]:[]),
  ...OBJ_IDS.filter(k=>k!=='lamp'&&!OBJS[k].boat/* the boat stand sells those */&&(k!=='statue'||hasReward('statue',bestLv()))).map(k=>({k:'o_'+k,pic:ICON['o_'+k],name:OBJS[k].name,about:OBJS[k].sub+'.',done:(k==='statue'||k==='cave')&&(game.civic.objs||[]).some((o: any)=>o.k===k&&(k==='cave'||o.by===myId()))})),
  ...(mayor?[{k:'npchome',pic:ICON.npchome,name:'Thomas\'s home',about:'Only the mayor can place it.',done:!!npc.thomas},{k:'bank',pic:ICON.bank,name:'Bank',about:'For everyone\'s lifetime achievements. It opens once a villager is the banker.',done:!!npc.bank,lock:lockOn('bank')},{k:'shelter',pic:ICON.shelter,name:'Animal shelter',about:'Boards 4 animals for each of you. Only the mayor can place it.',done:!!npc.shelter,lock:lockOn('shelter')},{k:'museum',pic:ICON.museum,name:'Museum',about:'Donate fish and treasure, and watch the rooms fill up. Only the mayor can place it.',done:!!npc.museum,lock:lockOn('museum')}]:[]),
  /* a shop can go up before anybody works there */...emptyToBuild().map(t=>({k:'shop:'+t,pic:ICON.vilshop,name:t==='smith'?'Blacksmith':SHOPS[t].n,about:`It opens once a villager is the ${JOB_NAME[t].toLowerCase()}.`,lock:lockOn(t)}))] as (Thing&{done?: boolean})[]).filter(t=>!t.done)/* what there's only one of leaves the list once it stands */}
/** And a building permit. */
export function buildThings(): Thing[]{return PERMITS.map(thingOf)}
const digUp=()=>thingOf(PERMIT.shovel);
const thingOf=(q: any): Thing=>({k:q.k,pic:ICON[q.k],name:q.name,about:q.sh?'Digs up anything that was placed.':q.tr==='rock'?'Place one, or take one away.':q.tr?'Plant one, or clear one away.':q.fe||q.lp?'Place as many as you like.':'Lay it on the ground, or take it up again.'});
/* first time you pick something from the building permit, a one-line how-to */
export function permitHint(k: any){const q=PERMIT[k];if(!q)return;game.P.hint=game.P.hint||{};if(game.P.hint[k])return;game.P.hint[k]=1;
  const v='Tap';toast(q.sh?`${v} anything that was placed to dig it up.`:q.tr==='rock'?`${v} a spot to place a rock. ${v} one to take it away.`:q.tr?`${v} a spot to plant a ${q.name.toLowerCase()}. ${v} one to clear it.`:`${v} the ground to lay ${q.name.toLowerCase()}. ${v} it again to remove it.`)}
