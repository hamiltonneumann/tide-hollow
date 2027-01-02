/* Offline demo (phase 2 split from main.ts, code moved verbatim): plays the server's part, with the test friends voting. */
import { statueLook } from '../core/rewards';
import { game } from '../core/state';
import { saveLocalCivic } from '../world/permits';
import { isIslander } from '../world/townhall';
import { removeBot } from './party';
import { applyFloor } from '../town/meeting';
import { OBJS, OBJ_MAX } from '../world/objects';
import { isFlag } from '../core/flag';
import { farmAct, PLOT_MAX } from '../core/farm';
import { donate } from '../core/museum';
import { NET } from './room';
import { tidyWins } from '../core/unlocks';
import { boatWare, takeBoat, withBoat } from '../core/boatshop';
import { shownLv } from '../save/profile';
import { folkAct, folkDay, mayBuild, moveIntoShops, shopLook, shopOwner } from '../core/villagers';
import { homeLook } from '../core/homelooks';
import { myId, onWorld, roles, nameOfId, roleOf, npcInfo, isAdminMe, isPublic } from '../town/roles';

/* ---------- offline demo: plays the server's part, with the test friends voting ---------- */
export function localSrv(o: any){if(!game.island)return;const me_=myId(),bc=(m: any)=>setTimeout(()=>{NET.on_?NET.on_(m):onWorld(m)},30),mem=(id: string)=>roles.members[id]||{id,name:nameOfId(id),role:'visitor',kicks:0,ready:false,house:null};
 const pub=(id: string)=>({...mem(id),id,name:nameOfId(id),role:roleOf(id)}),L: any=localSrv;
 if(o.t==='folk'){const h=JSON.parse(JSON.stringify({folk:game.civic.folk||{},folkDay:game.civic.folkDay,npc:game.civic.npc||{},spare:game.civic.spare||{}})),now=Date.now(),civic=()=>bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,npc:h.npc,spare:h.spare});
  if(o.op==='day'){const r=folkDay(h,now,game.island.code);if(!r.changed)return;game.civic.folkDay=h.folkDay;bc({t:'folk',folk:h.folk});if(r.left.length)civic();for(const q of r.left)bc({t:'folk',op:'out',id:q.id,name:q.name,folk:h.folk});return}
  const r=folkAct(h,o,{pid:me_,islander:isIslander(),admin:isAdminMe(),now,hall:!!game.hall,isle:game.island.code});if(!r)return;if(!r.all)game.civic.folk=h.folk;if(r.all)bc(r.all);if(r.me)bc(r.me);if(r.home)civic();setTimeout(saveLocalCivic,80);return}
 if(o.t==='room'){bc({t:'room',id:me_,h:o.h});return}
 if(o.t==='wins'){bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,wins:tidyWins([...(game.civic.wins||[]),...(o.k||[])])});setTimeout(saveLocalCivic,80);return}
 if(o.t==='npc_home'&&o.op==='look'){const h=(game.civic.npc||{})[o.npc];if(h&&isAdminMe()&&!shopOwner(o.npc)&&!isPublic(o.npc)){bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,npc:{...game.civic.npc,[o.npc]:{...h,v:homeLook(o.v)}}});setTimeout(saveLocalCivic,80)}return}
 if(o.t==='npc_home'&&o.op!=='lift'&&(o.npc==='thomas'||isPublic(o.npc)&&!!game.civic.th?roleOf(me_)==='mayor':isIslander()&&mayBuild(game.civic.folk,o.npc,game.civic.npc))&&npcInfo(o.npc)&&!(game.civic.npc||{})[o.npc]){const npc: Record<string, any>={...(game.civic.npc||{}),[o.npc]:{x:Math.round(o.x),z:Math.round(o.z),rot:o.rot||0,...(shopOwner(o.npc)?{v:shopLook(o.v)}:isPublic(o.npc)?{}:{v:homeLook(o.v)})}};moveIntoShops({folk:game.civic.folk,npc});bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,npc});setTimeout(saveLocalCivic,80);return}
 if(o.t==='npc_home'&&o.op==='lift'&&roleOf(me_)==='mayor'&&(game.civic.npc||{})[o.npc]){const n={...game.civic.npc};delete n[o.npc];bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,npc:n});setTimeout(saveLocalCivic,80);return}
 if(o.t==='townhall'&&o.op==='lift'){if(roleOf(me_)==='mayor'&&game.civic.th)bc({t:'civic',th:null,thReady:true});setTimeout(saveLocalCivic,80);return}
 if(o.t==='flag'){if(isIslander()&&isFlag(o.flag))bc({t:'flag',flag:o.flag,by:me_});return}
 if(o.t==='fence'){setTimeout(saveLocalCivic,80);return}
 if(o.t==='obj'){const ob=(game.civic.objs||[]).slice();let own=game.civic.own;if(o.op==='add'&&boatWare(o.k)){own=takeBoat(own,ob,me_,o.k,shownLv(game.P.level),!!o.buy)||undefined;if(!own)return}if(o.op==='add'&&OBJS[o.k]&&ob.length<OBJ_MAX&&(o.k!=='plot'||ob.filter(q=>q.k==='plot').length<PLOT_MAX)&&(o.k!=='cave'||!ob.some(q=>q.k==='cave'))&&isIslander())ob.push({id:o.id,k:o.k,x:Math.round(o.x*2)/2,z:Math.round(o.z*2)/2,rot:o.rot||0,c:o.c,by:me_,...(o.k==='statue'?{look:statueLook(game.P.app),who:game.P.username}:{})});else if(o.op==='lift'){const i=ob.findIndex((q)=>q.id===o.id);if(i<0)return;if(boatWare(ob[i].k))own=withBoat(own,ob[i].by!,ob[i].k);ob.splice(i,1)}else return;bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,objs:ob,own});setTimeout(saveLocalCivic,80);return}
 if(o.t==='farm'){const r=farmAct(JSON.parse(JSON.stringify(game.civic.objs||[])),o,{pid:me_,islander:isIslander(),now:Date.now()});if(r)bc(r);return}
 if(o.t==='museum'){const r=(game.civic.npc||{}).museum&&donate({...game.civic.museum},o.k,{pid:me_,name:game.P.username||'You'});if(r)bc(r);return}
 if(o.t==='dock'&&roleOf(me_)==='mayor'){if(o.op==='lift'&&game.civic.dock!==null)bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,dock:null});if(o.op==='place'&&game.civic.dock===null)bc({t:'civic',th:game.civic.th,thReady:game.civic.thReady,dock:{x:o.x,z:o.z,rot:o.rot||0}});setTimeout(saveLocalCivic,80);return}
 if(o.t==='house_lift'){const m=pub(me_);if(m.house)bc({t:'member',...m,ready:false,house:null});return}
 if(o.t==='thomas_th'&&roleOf(me_)==='mayor'&&!game.civic.th&&!game.civic.thReady)bc({t:'civic',th:null,thReady:true});
 if(o.t==='townhall'&&o.op!=='lift'&&roleOf(me_)==='mayor'&&!game.civic.th)bc({t:'civic',th:{x:o.x,z:o.z,rot:o.rot||0},thReady:false});
 if(o.t==='note'){const N=(game.civic.notes||[]).slice();if(o.op==='add'){const text=String(o.text||'').replace(/\s+/g,' ').trim().slice(0,120);if(!text)return;if(N.length>=12){bc({t:'note_no',why:'full'});return}if(N.filter((n)=>n.by===me_).length>=3){bc({t:'note_no',why:'mine'});return}
  N.push({id:o.id,by:me_,name:game.P.username||'You',text,c:Math.max(0,Math.min(4,o.c|0)),at:Date.now()})}else{const i=N.findIndex((n)=>n.id===o.id);if(i<0)return;N.splice(i,1)}bc({t:'notes',notes:N});return}
 if(o.t==='path'||o.t==='ground'||o.t==='tree'){}/* already drawn locally */
 if((o.t==='thomas_house'&&roleOf(me_)==='mayor')||(o.t==='house_take'&&isIslander())){const m=pub(me_);if(!m.house)bc({t:'member',...m,ready:true})}
 if(o.t==='house'){const m=pub(me_);if(m.ready&&!m.house)bc({t:'member',...m,ready:false,house:{x:o.x,z:o.z,rot:o.rot||0},style:{...m.style,k:homeLook(o.v)}})}
 if(o.t==='house_style'){const m=pub(me_);if(m.house)bc({t:'member',...m,style:{roof:o.roof,wall:o.wall,mail:o.mail,k:homeLook(o.k)}})}
 if(o.t!=='hall')return;const H=game.hall,admin=isAdminMe();
 if(o.op==='call'){if(admin&&!H)bc({t:'hall',op:'call',by:me_,name:game.P.username,role:roleOf(me_),seats:game.party.filter(p=>!p.you).map(p=>p.id)});return}
 if(!H)return;
 if(o.op==='vote'){if(L.v){o.yes?L.v.yes++:L.v.no++;bc({t:'hall',op:'tally',yes:L.v.yes,no:L.v.no});L.done()}return}
 if(H.by!==me_||!admin)return;
 if(o.op==='end'){L.v=null;bc({t:'hall',op:'end',why:'mayor'});return}
 if(L.v)return;const id=o.id,r=roleOf(id),nm=nameOfId(id);
 if(o.op==='floor'){bc({t:'hall',op:'floor',id,name:nm});return}
 if(!id||id===me_)return;
 if(o.op==='promote'){
  if(o.to==='islander'&&r==='visitor'){const v: any={id,name:nm,yes:1,no:0};L.v=v;bc({t:'hall',op:'vote',id,name:nm,secs:20,yes:1,no:0,by:me_});/* proposing is a yes */
   const voters=game.bots.filter(b=>b.id!==id&&H.at&&H.at[b.id]);v.need=voters.length+1;if(!voters.length)setTimeout(()=>L.done(),400);
   voters.forEach(b=>setTimeout(()=>{if(L.v!==v)return;Math.random()<.8?v.yes++:v.no++;bc({t:'hall',op:'tally',yes:v.yes,no:v.no});L.done()},1200+Math.random()*2500));
   L.done=(force: boolean)=>{if(L.v!==v)return;if(!force&&v.yes+v.no<v.need)return;L.v=null;const pass=v.yes>v.no;bc({t:'hall',op:'result',id,name:nm,pass,yes:v.yes,no:v.no,member:pass?{...pub(id),role:'islander',ready:!mem(id).house}:null})};
   setTimeout(()=>L.done(true),20000)}
  if(o.to==='co_mayor'&&(r==='visitor'||r==='islander')){bc({t:'member',...pub(id),role:'co_mayor',ready:!mem(id).house});bc({t:'hall',op:'cheer',id,name:nm,text:nm+' is now a Co-Mayor!'})}
  if(o.to==='mayor'&&roleOf(me_)==='mayor'){const ms=Object.values(roles.members).filter(m=>m.id!==id&&m.id!==me_);ms.push({...pub(me_),role:'co_mayor'},{...pub(id),role:'visitor',ready:!mem(id).house});
   bc({t:'owner',owner:id,members:ms});bc({t:'hall',op:'cheer',id,name:nm,text:nm+' is the new Mayor!'})}
  return}
 if(o.op==='demote'&&roleOf(me_)==='mayor'){if(r==='co_mayor')bc({t:'member',...pub(id),role:'islander',demoted:true,by:game.P.username});else if(r==='islander')bc({t:'member',...pub(id),role:'visitor',house:null,ready:false,demoted:true,by:game.P.username})}
 if(o.op==='kick'&&r!=='mayor'){const m=pub(id),k=(m.kicks|0)+1;bc({t:'member',...m,kicks:k,role:k>=3?'banned':m.role,kicked:true});setTimeout(()=>{const b=game.bots.find(x=>x.id===id);if(b){removeBot(b.id);if(game.hall&&game.hall.base){delete game.hall.base[id];if(game.hall.floor===id)game.hall.floor=game.hall.by;applyFloor()}}},60)}}
