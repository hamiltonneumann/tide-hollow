/* Island roles (phase 2 split from main.ts, code moved verbatim): mayor, co-mayors and residents. */
import { kept, theirs, unpay } from './costs';
import { roomSent } from '../world/homelayout';
import { game } from '../core/state';
import { setFlag } from '../world/flag';
import { renderGround, saveLocalCivic, plantKind, plantTree, treeAt, dropTree } from '../world/permits';
import { HOME_COL, PENCIL, houseMesh, decoMailbox, removeHouse, addHouse, placeMyMailbox, houseKey, vacantHome } from '../world/houses';
import { groundY } from '../world/terrain';
import { $, esc, hash } from '../core/util';
import { placeSound } from '../audio/sound';
import { isIslander } from '../world/townhall';
import { store } from '../save/store';
import { localSrv } from '../net/offline';
import { onFarm } from '../entities/farm';
import { DB } from '../save/db';
import { islandG } from '../world/island';
import { renderHUD } from '../net/party';
import { onFolk } from './villagers';
import { shopBuilding, shopPaint } from './village';
import { signFor } from '../area/shops';
import { homeLook } from '../core/homelooks';
import { shopLook, shopOwner, shopTrade } from '../core/villagers';
import { equip, bagOpen, renderBag } from '../ui/inventory';
import { catPath } from '../entities/thomas';
import { puff, toast } from '../entities/critters';
import { hpick, renderPick, renderHallBar, hallMsg } from './meeting';
import { syncCivicItem, setCivic, renderFence } from '../world/fence';
import { NET } from '../net/room';
import { bankMesh, bankUI } from '../world/bank';
import { shelterMesh } from '../world/shelter';
import { museumMesh } from '../world/museum';
import { onMuseum } from '../ui/museum';
import { leaveHome, renderBoard } from '../world/rooms';

/* ---------- island roles: mayor, co-mayors, residents ---------- */
export const ROLE_NAME: Record<string, string>={mayor:'Mayor',co_mayor:'Co-Mayor',islander:'Islander',visitor:'Visitor',banned:'Banned'};
export let roles: {owner: string|null, members: Record<string, any>}={owner:null,members:{}};
game.houses={};
game.hall=null;
game.hp=null;
game.npcHouses={};
/* NPC homes (hamilton 2026-12-06): the mayor builds them from the construction permit's list for NPCs on the island, Thomas first. Stored in the island's civic data */
export const NPCS: Record<string, any>={thomas:{name:'Thomas',roof:'#2ec4b6',wall:'#ffe1a0',mail:'#f4a04f',what:'Thomas\'s house'},/* not people: the bank and the animal shelter stand with the homes (world/bank.ts, world/shelter.ts). `sign` is what marks them, and what's over your head outside */bank:{name:'Bank',roof:'#3f9d6b',wall:'#fff6e2',what:'the bank',sign:'Bank',mesh:(ghost?: boolean)=>bankMesh(ghost)},shelter:{name:'Animal shelter',roof:'#e8705b',wall:'#fff6e2',what:'the animal shelter',sign:'Animal Shelter',mesh:(ghost?: boolean)=>shelterMesh(ghost)},museum:{name:'Museum',roof:'#4f78c9',wall:'#f3e6d0',what:'the museum',sign:'Museum',mesh:(ghost?: boolean)=>museumMesh(ghost)}};
/** Is this one of the buildings the mayor puts up for everyone, by its id? */
export const isPublic=(id: unknown): id is string=>typeof id==='string'&&Object.hasOwn(NPCS,id)&&!!NPCS[id].sign;
/** Whoever an NPC home is for: Thomas, or a villager (town/villagers.ts). */
export function npcInfo(id: string): any{if(NPCS[id])return NPCS[id];const own=shopOwner(id);if(own){const v=(game.civic.folk||{})[own];const t=shopTrade(game.civic.folk,id);if(!t)return null;return{name:v?.name||'',what:signFor(t,v?.name)/* just the trade while it's empty */,shop:own,trade:t,...shopPaint(t,shopLook((game.civic.npc||{})[id]?.v))}}const v=(game.civic.folk||{})[id];if(!v)return null;const h=hash('home'+id),C=HOME_COL;return{name:v.name,roof:C.roof[h%C.roof.length],wall:C.wall[(h>>4)%7],what:v.name+'\'s house',mail:C.mail[(h>>8)%C.mail.length]}}
export const allHomes=()=>[...Object.values(game.houses),...Object.values(game.npcHouses)];
/* the camera asks these (camera/camera.ts) */
export function addNpcHome(id: string,h: any,pop: any){const n=npcInfo(id);if(!n||game.npcHouses[id])return;game.mapV++;const g=n.shop?shopBuilding(n.trade,shopLook(h.v),n.what):n.sign?n.mesh():houseMesh(n.roof,false,n.wall,homeLook(h.v));g.position.set(h.x,groundY(h.x,h.z),h.z);g.rotation.y=h.rot||0;islandG.add(g);
 const lab=document.createElement('div');lab.className='htag hide';if(n.shop||n.sign)lab.textContent=n.sign||n.what;else lab.innerHTML=esc(n.what)+`<button type="button" data-nedit="${esc(id)}" aria-label="Change how this house looks">${PENCIL}</button>`;/* the pencil is for the mayor and co-mayors (updateHouses) */$('#app').appendChild(lab);(lab as any).y=g.position.y+4.55;
 const col={x:h.x,z:h.z,r:1.95,house:'npc:'+id};game.colliders.push(col);const mb=n.shop||n.sign?null:decoMailbox(h,n.mail);
 game.npcHouses[id]={g,lab,col,mb,x:h.x,z:h.z,rot:h.rot||0,roof:n.roof,wall:n.wall,npc:id,sig:npcSig(id),...(n.shop?{shop:n.shop,trade:n.trade,v:shopLook(h.v)}:n.sign?{}:{look:homeLook(h.v)})};if(pop){placeSound('build');puff(h.x,h.z,'#ffc93c',22);puff(h.x+1,h.z+1,'#ffffff',12)}
 if(id==='bank')bankUI.dot();
 if(id==='thomas'&&game.thomas&&game.island)setTimeout(()=>{if(game.thomas&&game.island)game.thomas.path=catPath(game.island.seed)},400)}
/* a shop is built again when its keeper changes trade, or somebody picks it up and gives it another look */
const npcSig=(id: string)=>{const n=npcInfo(id),h=(game.civic.npc||{})[id];return n&&n.shop?[n.trade,n.what,h&&h.v,h&&h.x,h&&h.z,h&&h.rot].join():''};
/* he starts dropping by his new home on his walks */
export function removeNpcHome(id: string){const h=game.npcHouses[id];if(!h)return;if(game.indoor&&game.indoor.h===h)leaveHome(true);game.mapV++;islandG.remove(h.g);h.lab.remove();if(h.mb)islandG.remove(h.mb);const i=game.colliders.indexOf(h.col);if(i>=0)game.colliders.splice(i,1);delete game.npcHouses[id]}
/** A house gets another style where it stands. Nobody inside has to leave. */
function relook(id: string){const h=game.npcHouses[id],k=homeLook(game.civic.npc![id].v);if(!h.look||h.look===k)return;const g=houseMesh(h.roof,false,h.wall,k);g.position.copy(h.g.position);g.rotation.copy(h.g.rotation);islandG.remove(h.g);islandG.add(g);h.g=g;h.look=k;puff(h.x,h.z,'#ffc93c',16);puff(h.x+1,h.z+1,'#ffffff',10);placeSound('build')}
export function renderNpcHomes(pop: boolean){for(const id in game.npcHouses)if(!(game.civic.npc||{})[id]||game.npcHouses[id].sig!==npcSig(id))removeNpcHome(id);for(const id in game.civic.npc||{}){if(game.npcHouses[id])relook(id);else addNpcHome(id,game.civic.npc![id],pop)}}
export function myId(){return NET.on?NET.pid:game.P.id}
export function roleOf(id: string){if(!id)return'visitor';if(id===roles.owner)return'mayor';const m=roles.members[id];return m?m.role:'visitor'}
export const isAdminMe=()=>{const r=roleOf(myId());return r==='mayor'||r==='co_mayor'};
export function myMember(){return roles.members[myId()]||{role:roleOf(myId())}}
export function nameOfId(id: string){if(id===myId())return game.P.username||'You';const p=game.party.find(q=>q.id===id);if(p)return p.name;const m=roles.members[id];return(m&&m.name)||'Someone'}
export function setRoles(owner: string,list: any[]){roles={owner:owner||null,members:{}};for(const m of list||[])roles.members[m.id]=m;for(const id in game.houses)removeHouse(id);for(const m of list||[])if(m.house)addHouse(m);syncHouseItem();placeMyMailbox();renderHUD()}
export function upsertMember(m0: any){const{t,kicked,by,demoted,...m}=m0;const was=roles.members[m.id],mm=roles.members[m.id]={...(was||{}),...m};
 const hk=houseKey(mm);if(!mm.house&&game.houses[m.id]&&game.indoor&&game.indoor.h===game.houses[m.id])leaveHome(true);if(game.houses[m.id]&&game.houses[m.id].hk!==hk)removeHouse(m.id);if(mm.house&&!game.houses[m.id])addHouse(mm,!(was&&was.house));syncHouseItem();placeMyMailbox();renderHUD();if(hpick&&!$('#mPick').classList.contains('hide'))renderPick();if(game.hall)renderHallBar();
 if(!NET.on&&game.island&&!game.island.remote){game.island.members=roles.members;DB.putIsland(game.island)}}
/* the house sits in your backpack while it's yours to build on this island */
/* houses come from the town hall's construction permit (hamilton 2026-12-06): one per islander, mayor included; nothing lands in your pockets by itself */
export const houseOk=()=>!!game.island&&isIslander()&&!myMember().house;
export function syncHouseItem(){if(!game.island||game.island.title)return;const want=houseOk(),i=game.P.inv.indexOf('house');
 if(!want&&i>=0){game.P.inv[i]=null;if(game.P.eq==='house')equip(null)}store.set('th_player',game.P);if(bagOpen)renderBag()}
/* hamilton: the suit waits until the mayor has built the town hall and a home and has tried a town hall meeting */
export function mayorSuit(){return!!game.island&&!(game.P.ward.shirt||[]).includes('buttonup')&&roleOf(myId())==='mayor'&&!!game.P.gotKit&&!!game.townhall&&!!game.houses[myId()]&&!vacantHome(myId())&&!!game.P.hallTried}
export function mayorNeedsHouse(){if(!game.island||roleOf(myId())!=='mayor'||!game.civic.th)return false;const m=myMember();return!m.house&&!m.ready}
export function mayorNeedsTH(){return!!game.island&&roleOf(myId())==='mayor'&&!game.civic.th&&!game.civic.thReady}
/* then the dock (hamilton 2026-12-24: the town hall and learning to build come before it): no dock, no ship, no exploring */
export function mayorNeedsDock(){return!!game.island&&roleOf(myId())==='mayor'&&!!game.civic.th&&game.civic.dock===null}
/* has anything been built here yet besides the town hall? Any permit counts, so does a home or a decoration */
export function hasBuilt(){return game.gOv.size>0||game.treeEd.add.length>0||game.treeEd.rm.length>0||game.fenceMap.size>0||(game.civic.objs||[]).length>0||!!myMember().house}
/* one place for messages to the island: the live server, or a stand-in for the offline demo */
/* named: told the id an object got, before it's sent */
export function srv(o: any,named?: (id: string)=>void){if(o.op==='add'&&(o.t==='obj'||o.t==='note'))o.id=(o.t==='obj'?'o':'n')+Date.now().toString(36)+Math.random().toString(36).slice(2,5).padEnd(3,'0');/* named here, so it's the same thing on both sides after a lost connection */if(o.id)named?.(o.id);
 if(NET.away){/* the host, offline for a moment: it happens here now, and on the island once they're back */if(o.t==='hall'){toast('Town meetings have to wait until you\'re back online');return}NET.send(o);if(o.t==='folk'){if(o.op!=='chat')toast('They\'ll get back to you once you\'re online again')}else localSrv(o);return}
 if(NET.on&&NET.ws&&NET.ws.readyState===1)NET.send(o);else if(!NET.on)localSrv(o)}
export function onWorld(m: any){
 if(m.t==='owner'){setRoles(m.owner,m.members);if(!NET.on&&game.island&&!game.island.remote){game.island.owner=m.owner;game.island.members=roles.members;DB.putIsland(game.island)}if(game.hall)renderHallBar();return}
 if(m.t==='member'){const before=roleOf(m.id);upsertMember(m);const you=m.id===myId();if(you)syncCivicItem();
  if(m.demoted)toast(m.role==='islander'?(you?'You\'re an Islander now':m.name+' is an Islander now'):(you?'You\'re a visitor on this island now':m.name+' is a visitor now'));
  if(m.kicked){toast(m.name+(m.role==='banned'?' was banned from the island':' was asked to leave'))}
  else if(m.role!==before&&!game.hall){if(m.role==='co_mayor')toast(you?'You\'re now a Co-Mayor!':m.name+' is now a Co-Mayor')}}
 if(m.t==='obj_no'){unpay(m.id);return}
 if(m.t==='house_no'){unpay();toast(m.what==='gone'?'That can\'t go up there any more':m.what==='townhall'?'That\'s too close to the town hall':'That\'s too close to another house');if(m.what==='townhall'&&roleOf(myId())==='mayor'&&!game.civic.th){game.civic.thReady=true;syncCivicItem()}}
 if(m.t==='folk'||m.t==='folk_no')onFolk(m);
 if(m.t==='civic'){setCivic({...m,live:true})}
 if(m.t==='path'){if(m.op==='add')game.gOv.set(m.x+','+m.z,'path');else game.gOv.delete(m.x+','+m.z);renderGround()}
 if(m.t==='notes'){game.civic.notes=m.notes||[];renderBoard();saveLocalCivic()}
 if(m.t==='flag'){game.civic.flag=m.flag||'';setFlag(m.flag);saveLocalCivic();if(m.by!==myId()&&m.name)toast(m.name+' painted a new flag for the island!')}
 if(m.t==='room')roomSent(m.id,m.h);
 if(m.t==='farm')onFarm(m);
 if(m.t==='museum')onMuseum(m);
 if(m.t==='note_no'){toast((<Record<string, string>>{kind:'Let\'s keep notes kind',slow:'Wait a moment before pinning another',full:'The board is full. Take a note down first',mine:'You can pin 3 notes at a time',empty:'Write something first'})[m.why]||'That note didn\'t stick')}
 if(m.t==='fence'){for(const[x,z,v]of m.cells||[]){const k=x+','+z,was=game.fenceMap.has(k);if(v==null&&was)kept('fence');else if(v!=null&&!was)theirs('fence');if(v==null)game.fenceMap.delete(k);else game.fenceMap.set(k,v)}game.civic.fence=Object.fromEntries(game.fenceMap);renderFence()}
 if(m.t==='ground'){for(const[x,z,g]of m.cells||[[m.x,m.z,m.g]]){const k=x+','+z,was=game.gOv.get(k);if(was!==g){if(was)kept(was);if(g)theirs(g)}if(g)game.gOv.set(k,g);else game.gOv.delete(k)}renderGround()}
 if(m.t==='tree'){const c={x:m.x,z:m.z};if(m.op==='add'){if(!game.treeEd.add.some((a)=>a[0]===m.x&&a[1]===m.z)){const ro=+m.rot||0;const k=plantKind(m.k);theirs(k);game.treeEd.add.push([m.x,m.z,k,ro]);game.mapV++;if(k==='rock')puff(m.x+.5,m.z+.5,'#a89c92',8);else plantTree(m.x,m.z,k,true,ro)}}
  else{const t=treeAt(c),i=game.treeEd.add.findIndex((a)=>a[0]===m.x&&a[1]===m.z);if(i>=0)kept(game.treeEd.add.splice(i,1)[0][2]);else if(!game.treeEd.rm.includes(m.x+','+m.z))game.treeEd.rm.push(m.x+','+m.z);/* a tree, a bush or a rock */game.mapV++;if(t){dropTree(t);puff(m.x+.5,m.z+.5,'#7bd389',8)}}}
 if(m.t==='hall')hallMsg(m)}
