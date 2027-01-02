/* Town hall meetings (phase 2 split from main.ts, code moved verbatim): called from your passport, run from the meeting room. */
import { inFront } from '../core/plot';
import { $, esc } from '../core/util';
import { isAdminMe, srv, myId, upsertMember, nameOfId, roleOf, roles, ROLE_NAME } from './roles';
import { game } from '../core/state';
import { closeModals, openModal } from '../ui/modals';
import { buildHall, leaveHome, enterNow } from '../world/rooms';
import { cover, READ_MS } from '../ui/loading';
import { HALLR, dockW, isSwim, groundY } from '../world/terrain';
import { store } from '../save/store';
import { cancelHousePlace } from '../world/houses';
import { camT, hallCam } from '../camera/camera';
import { cam } from '../render/scene';
import { animChar } from '../entities/character';
import { NET } from '../net/room';
import { tapSound } from '../audio/sound';
import { joinIn } from '../entities/joinin';
import { toggleEmotes, stopEmote, doReact, react } from '../entities/emotes';
import { walkable } from '../world/grid';
import { baseY } from '../entities/player';
import { toggleBag, equip, renderEq } from '../ui/inventory';
import { toast, puff } from '../entities/critters';
import { closeMap } from '../ui/islandmap';
import { REACTS, REACT_NAME } from '../entities/actions';
import { hasShop, JOB_NAME, known, shopKey, skillBox, skillOf, type Villager } from '../core/villagers';
import { lockOn } from './unlocks';
import { postsOpen } from './village';
import { folkOf, villagerChar } from './villagers';
import { JOBS } from '../area/jobs';
import type { Member, ThomasState } from '../core/types';

/* ---------- town hall: called from your passport, run from the meeting ---------- */
/* a gavel, one solid shape like the paw on your picture (hamilton 2026-12-26) */
$('#bAdmin').innerHTML='<svg viewBox="0.500 0.200 31 31" fill="currentColor" aria-hidden="true"><g transform="rotate(-45 13 12)"><rect x="8.600" y="6" width="8.800" height="12"/><rect x="4" y="4.300" width="3.700" height="15.400" rx="1.850"/><rect x="18.300" y="4.300" width="3.700" height="15.400" rx="1.850"/><rect x="10.900" y="19" width="4.200" height="14.500" rx="2.100"/></g><rect x="2.500" y="25.800" width="14.500" height="4.200" rx="2.100"/></svg>';
$('#bAdmin').onclick=()=>{if(game.hall||!isAdminMe())return;closeModals();openModal('mAdmin')};
$('#adNo').onclick=()=>closeModals();
$('#adHall').onclick=()=>{if(game.hall)return;closeModals();srv({t:'hall',op:'call'})};
export const HALL_COUNT=5;
export function hallSpot(){if(game.civic.th&&game.townhall){buildHall();const D=HALLR.D;return{in:true,x:HALLR.x,z:HALLR.z-D/2+.85,y:.41,a:Math.PI/2,step:{x:HALLR.x+1.25,z:HALLR.z-D/2+1.75}}}/* the meeting is held inside the town hall (hamilton) */
 if(game.civic.th)return{...inFront(game.civic.th,3.3),a:Math.PI/2-(game.civic.th.rot||0)};/* out front of the town hall, the crowd facing it */if(game.dock){const p=dockW(3.4,0);return{x:p.x,z:p.z,a:Math.atan2(game.dock.s,-game.dock.c)}}return{x:0,z:0,a:Math.PI/2}}
export const spotYaw=(S: any)=>Math.atan2(Math.cos(S.a),Math.sin(S.a)),stepTo=(S: any)=>S.step||({x:S.x+Math.cos(S.a)*1.15,z:S.z+Math.sin(S.a)*1.15});
/* no bench left: behind them, then down both sides, clear of the desk and the notice board. 18 sit and 17 stand, which is a full village, Thomas and three friends */
const STANDING=[[-.65,4.3],[.65,4.3],[-1.95,4.3],[1.95,4.3],[-3.25,4.3],[3.25,4.3],[-4.55,4.3],[4.55,4.3],...[3,1.8,.6].flatMap(z=>[[-5.3,z],[5.3,z]]),[-6.4,2.4],[6.4,2.4],[-5.3,-.6]];
export function hallSeats(n: number){const S=hallSpot(),out=[];
 if(S.in){const sp=game.seatSpots.filter(p=>p.room===game.hallG).sort((a,b)=>a.z-b.z||Math.abs(a.x-HALLR.x)-Math.abs(b.x-HALLR.x));/* front rows first, middle first */
  for(let i=0;i<n;i++){const p=sp[i];if(p)out.push({x:p.x,z:p.z,yaw:p.yaw,seat:p.y});else{const[x,z]=STANDING[(i-sp.length)%STANDING.length];out.push({x:HALLR.x+x,z:HALLR.z+z,yaw:Math.atan2(-x,-HALLR.D/2+.85-z),stand:true})}}return out}let row=0,left=n,i=0;while(left>0){const cap=row===0?5:7,k=Math.min(cap,left),R=5.2+row*2;
  for(let j=0;j<k;j++){const a=S.a+(k===1?0:(j/(k-1)-.5)*(row===0?1.25:1.45));let x=S.x+Math.cos(a)*R,z=S.z+Math.sin(a)*R;
   for(let t=0;t<12&&(!walkable(x,z)||isSwim(x,z));t++){x*=.97;z*=.97}out.push({x,z,yaw:Math.atan2(S.x-x,S.z-z)});i++}left-=k;row++}return out}
export function hallMsg(m: any){
 if(m.op==='call'){startHall(m);return}
 if(!game.hall)return;
 if(m.op==='seat'){if(!game.hall.seats.includes(m.id))game.hall.seats.push(m.id);if(game.hall.phase==='meet')layoutHall();renderHallBar();return}
 if(m.op==='vote'){game.hall.vote={id:m.id,name:m.name,until:performance.now()+(m.secs||20)*1000,voted:m.by===myId(),yes:m.yes|0,no:m.no|0};closePick();showVote();renderHallBar();return}
 if(m.op==='tally'&&game.hall.vote){game.hall.vote.yes=m.yes;game.hall.vote.no=m.no;showVote();return}
 if(m.op==='result'){$('#voteCard').classList.add('hide');game.hall.vote=null;if(m.member)upsertMember(m.member);
  if(!m.pass){banner('The island voted no ('+m.yes+' to '+m.no+')','');setTimeout(()=>{if(game.hall&&!game.hall.welcome)hideBanner()},2600);renderHallBar();return}
  cheer(m.id,m.name,m.name+' joins the island!');return}
 if(m.op==='cheer'){cheer(m.id,m.name,m.text);return}
 if(m.op==='floor'){game.hall.floor=m.id;if(game.hall.phase==='meet')applyFloor();renderHallBar();
  if(m.id!==game.hall.by)toast(m.id===myId()?'You have the floor! Everyone can hear you':m.name+' has the floor');else if(game.hall.by!==myId())toast(nameOfId(game.hall.by)+' has the floor again');return}
 if(m.op==='end'){endHallLocal();toast(m.why==='left'?'The mayor left, so the meeting is over':'The meeting is over')}}
export function cheer(id: string,name: string,text: string){if(!game.hall||game.hall.phase!=='meet'||!game.hall.at[id]){toast(text);return}game.hall.welcome={id,name,text,t:0};closePick();renderHallBar()}
export function banner(t: string | null,n: string | null){$('#hallTxt').textContent=t;$('#hallN').textContent=n;$('#hallBan').classList.remove('hide')}
export function hideBanner(){$('#hallBan').classList.add('hide')}
export function startHall(m: any){if(!game.P.hallTried){game.P.hallTried=true;store.set('th_player',game.P)}if(game.indoor&&!(game.indoor.h===game.townhall&&hallSpot().in))leaveHome(true);if(game.me)game.me.sit=null;closeModals();toggleBag(false);closeMap();toggleEmotes(false);stopEmote();if(game.P.eq)equip(null);cancelHousePlace();if(game.thomas&&game.thomas.talk>0){game.thomas.talk=0;game.thomas.pages=null;$('#bubble').classList.add('hide')}
 game.hall={by:m.by,name:m.name,role:m.role,seats:m.seats||[],phase:'count',t:0,t0:performance.now(),talk:0,orbit:0,floor:m.floor||m.by};renderEq();
 if(m.now){enterMeeting();toast((m.role==='co_mayor'?'Co-Mayor ':'Mayor ')+m.name+' is holding a town meeting. Take a seat!');return}
 const title=(m.role==='co_mayor'?'Co-Mayor ':'Mayor ')+(m.by===myId()?'You':m.name);banner((m.by===myId()?'You have':title+' has')+' called for a town meeting in…',String(HALL_COUNT))}
export function enterMeeting(){game.hall!.phase='meet';hideBanner();document.documentElement.classList.add('hallon');
 closeModals();toggleBag(false);closeMap();toggleEmotes(false);if(game.P.eq)equip(null);cancelHousePlace();if(game.me){game.me.c.act=null;if(game.me.c.emote&&game.me.c.emote.k!=='sit')stopEmote()}
 if(hallSpot().in&&game.me){if(game.indoor&&game.indoor.h!==game.townhall)leaveHome(true,true);if(!game.indoor)enterNow(game.townhall);game.me.sit=null;cover(true,'Gathering in the town hall…');setTimeout(()=>cover(false),READ_MS)}
 layoutHall();for(const b of game.bots)if(!b.net)b.tgt=null;renderHallBar();
 camT.set(game.hall!.spot.x-14,6,game.hall!.spot.z);if(game.hall!.spot.in)hallCam(0,true);cam.position.copy(camT)}
/* everyone who lives here comes: players first, then Thomas, then the villagers (hamilton 2026-12-27) */
export function layoutHall(){const S=hallSpot(),list=[...game.hall!.seats.filter((id: string)=>id!==game.hall!.by&&game.party.some(p=>p.id===id)),...(game.thomas?['thomas']:[]),...Object.keys(folkOf())],seats=hallSeats(list.length);
 game.hall!.spot=S;game.hall!.base={};list.forEach((id,i)=>game.hall!.base[id]=seats[i]);game.hall!.base[game.hall!.by]={x:S.x,z:S.z,y:S.y,yaw:spotYaw(S),stand:true};applyFloor()}
/* whoever has the floor stands on the dock; the one who called the meeting takes their seat */
export function applyFloor(){const S=game.hall!.spot,f=game.hall!.base[game.hall!.floor]?game.hall!.floor:game.hall!.by;game.hall!.floor=f;game.hall!.at={...game.hall!.base};
 if(f!==game.hall!.by){game.hall!.at[game.hall!.by]={...game.hall!.base[f]};game.hall!.at[f]={x:S.x,z:S.z,y:S.y,yaw:spotYaw(S),stand:true}}
 for(const id in game.hall!.at){const c=seatedC(id);if(c&&game.hall!.at[id].stand&&c.emote&&c.emote.k==='sit')c.emote=null}}
export function renderReactBar(){const on=!!game.hall&&game.hall.phase==='meet'&&!!game.hall.at[myId()]&&!game.hall.vote;$('#reactBar').classList.toggle('hide',!on);document.documentElement.classList.toggle('hallrun',!!game.hall&&game.hall.by===myId())}
$('#reactBar').innerHTML=REACTS.map(k=>`<button class="btn ghost" data-react="${k}" type="button">${REACT_NAME[k]}</button>`).join('');
$('#reactBar').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-react]');if(b)doReact(b.dataset.react!)});
export function renderHallBar(){renderReactBar();const bar=$('#hallBar'),show=!!game.hall&&game.hall.phase==='meet'&&game.hall.by===myId()&&!game.hall.welcome;bar.classList.toggle('hide',!show);if(!show)return;
 const busy=!!game.hall!.vote,mayor=roleOf(myId())==='mayor',given=game.hall!.floor!==game.hall!.by;
 $('#hbDemote').classList.toggle('hide',!mayor);$('#hbJob').classList.toggle('hide',!Object.keys(game.civic.folk||{}).length);$('#hbFloor').textContent=given?'Retake the floor':'Give the Floor';
 for(const q of['#hbPromote','#hbDemote','#hbKick','#hbFloor','#hbJob'])$<HTMLButtonElement>(q).disabled=busy}
export function endHallLocal(silent?: boolean){if(!game.hall)return;const H=game.hall;game.hall=null;document.documentElement.classList.remove('hallon');hideBanner();closePick();$('#hallTag').classList.add('hide');$('#reactBar').classList.add('hide');$('#hallBar').classList.add('hide');$('#voteCard').classList.add('hide');
 if(game.me){if(game.me.c.emote&&game.me.c.emote.k==='sit')game.me.c.emote=null;game.me.c.hand=0}
 for(const b of game.bots){if(b.c.emote&&b.c.emote.k==='sit')b.c.emote=null;b.c.hand=0;b.wait=1+Math.random()*2}
 if(game.thomas){game.thomas.c.emote=null;game.thomas.c.hand=0}
 if(H.spot&&H.spot.in){const t=game.townhall||{x:0,z:0};if(game.indoor&&game.indoor.h===game.townhall&&game.me)leaveHome();/* everyone files back out onto the steps */setTimeout(getOut,READ_MS+150);
  for(const b of game.bots){if(b.pos.x>900){const a=Math.random()*Math.PI,r=3.6+Math.random()*2.5;b.pos.set(t.x+Math.cos(a)*r,0,t.z+Math.sin(a)*r);b.pos.y=groundY(b.pos.x,b.pos.z);b.tx=b.pos.x;b.tz=b.pos.z;b.c.g.position.copy(b.pos)}b.c.g.visible=!b.inside}
  if(game.thomas&&game.thomas.pos.x>900){game.thomas.pos.set(t.x+1.5,0,t.z+3.8);game.thomas.pos.y=groundY(game.thomas.pos.x,game.thomas.pos.z)}}
 renderEq()}
/** Whoever is still in the hall's space once a meeting is over, without being in the hall, would be stuck in the dark around it with no door to
 *  walk out of; and whoever had the floor can't get down past the lectern. So anyone who didn't make it out the usual way is put on the steps. */
function getOut(){const me=game.me,t=game.townhall;if(!me||!t||game.hall||me.pos.x<HALLR.x-100)return;if(game.indoor&&game.indoor.h!==t)return;if(!game.indoor)game.indoor={h:t,back:{x:t.x,z:t.z}};leaveHome(true)}
export function seatedC(id: string){if(id===myId())return game.me&&game.me.c;if(id==='thomas')return game.thomas&&game.thomas.c;const p=game.bots.find(b=>b.id===id);return p?p.c:villagerChar(id)}
export function hallStepY(){return game.hall&&game.hall.spot&&game.hall.spot.in?.41:0}
/* the walk-up ends on the stage */
export function walksUp(id: string){const w=game.hall!.welcome;return!!w&&w.id===id&&id!==game.hall!.floor}
/* the honoured player walks up to shake hands */
export function hallMe(dt: number){const a=game.hall!.at[myId()];let moving=false;
 if(walksUp(myId())&&a){const S=game.hall!.spot,{x:tx,z:tz}=stepTo(S);const dx=tx-game.me!.pos.x,dz=tz-game.me!.pos.z,d=Math.hypot(dx,dz);
  if(d>.08){const sp=Math.min(d,3.2*dt);game.me!.pos.x+=dx/d*sp;game.me!.pos.z+=dz/d*sp;game.me!.yaw=Math.atan2(dx,dz);moving=true;game.me!.c.emote=null}else game.me!.yaw=Math.atan2(S.x-game.me!.pos.x,S.z-game.me!.pos.z)}
 else if(a){game.me!.pos.x=a.x;game.me!.pos.z=a.z;game.me!.yaw=a.yaw;if(!a.stand&&(!game.me!.c.emote||game.me!.c.emote.k!=='sit'))game.me!.c.emote={k:'sit',t:0,seat:a.seat}}
 game.me!.c.swim=false;game.me!.pos.y=baseY(game.me,dt)+(walksUp(myId())?hallStepY():(a&&a.y)||0);game.me!.c.g.position.copy(game.me!.pos);game.me!.c.g.rotation.y=game.me!.yaw;animChar(game.me!.c,dt,moving,1)}
export function hallBot(b: Member,dt: number){const a=game.hall!.at[b.id];if(!a)return false;let moving=false;
 if(walksUp(b.id)){const S=game.hall!.spot,{x:tx,z:tz}=stepTo(S),dx=tx-b.pos.x,dz=tz-b.pos.z,d=Math.hypot(dx,dz);if(d>.08){const sp=Math.min(d,3.2*dt);b.pos.x+=dx/d*sp;b.pos.z+=dz/d*sp;b.c.g.rotation.y=Math.atan2(dx,dz);moving=true;b.c.emote=null}else b.c.g.rotation.y=Math.atan2(S.x-b.pos.x,S.z-b.pos.z)}
 else{b.pos.x=a.x;b.pos.z=a.z;b.c.g.rotation.y=a.yaw;if(!a.stand&&(!b.c.emote||b.c.emote.k!=='sit'))b.c.emote={k:'sit',t:0,seat:a.seat}}
 b.c.g.visible=true;b.c.swim=false;b.pos.y=groundY(b.pos.x,b.pos.z)+(walksUp(b.id)?hallStepY():a.y||0);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving,.8);return true}
export function hallThomas(th: ThomasState,dt: number){const a=game.hall!.at.thomas;if(!a)return false;th.pos.x=a.x;th.pos.z=a.z;th.yaw=a.yaw;th.talk=0;th.mim=false;
 if(!th.c.emote||th.c.emote.k!=='sit')th.c.emote={k:'sit',t:0,seat:a.seat};th.pos.y=groundY(a.x,a.z);th.c.g.position.copy(th.pos);th.c.g.rotation.y=a.yaw;joinIn('thomas',th.c,th.pos,true);animChar(th.c,dt,false,.5);return true}
export function updateHall(dt: number){if(!game.hall)return;game.hall.t+=dt;
 if(game.hall.phase==='count'){const n=Math.ceil(HALL_COUNT-(performance.now()-game.hall.t0)/1000);/* wall clock, so slow phones keep in step */if(n>0)$('#hallN').textContent=String(n);else enterMeeting();return}
 game.hall.talk=Math.max(0,game.hall.talk-dt);const k=Math.min(1,game.hall.talk*2);let i=0;/* heads bob while the speaker talks */
 for(const id in game.hall.at){const c=seatedC(id);i++;if(!c||id===game.hall.floor)continue;c.head.rotation.x=(c.head.rotation.x||0)*.6+Math.sin(game.T*9+i*1.7)*.16*k;c.head.rotation.z=Math.sin(game.T*4.5+i)*.07*k}
 if(!NET.on)for(const b of game.bots){if(!game.hall.at[b.id]||b.id===game.hall.floor||b.c.react)continue;b.rT=(b.rT??3+Math.random()*6)-dt*(game.hall.talk>0?2.5:1);if(b.rT<=0){b.rT=5+Math.random()*9;react(b.c,REACTS[Math.floor(Math.random()*REACTS.length)])}}/* offline test friends react too */
 if(game.hall.vote&&!$('#voteCard').classList.contains('hide'))showVote();
 const w=game.hall.welcome;if(w){w.t+=dt;const S=game.hall.spot,solo=w.id===game.hall.floor,a=seatedC(w.id),b=solo?null:seatedC(game.hall.floor);
  const pos=w.id===myId()?game.me!.pos:(game.bots.find(x=>x.id===w.id)||({} as Member)).pos,there=solo||(pos&&Math.hypot(pos.x-stepTo(S).x,pos.z-stepTo(S).z)<.3);
  if(there||w.t>4.5){w.shake=(w.shake||0)+dt;if(!solo){const s=Math.sin(game.T*14)*.25;for(const c of[a,b])if(c){c.arms[1].rotation.x=-1.35+s;c.arms[1].rotation.z=.15}}
   if(!w.said){w.said=true;banner(w.text,'🎉');puff(S.x-.6,S.z,'#ffc93c',18);tapSound()}
   if(w.shake>3.2){hideBanner();game.hall.welcome=null;for(const c of[a,b])if(c){c.arms[1].rotation.x=0;c.arms[1].rotation.z=0}renderHallBar()}}}}
export function showVote(){const v=game.hall!.vote,left=Math.max(0,Math.ceil((v.until-performance.now())/1000)),c=$('#voteCard');c.classList.remove('hide');
 const mine=v.id===myId();$('#vTxt').textContent=mine?'Everyone is voting on whether you can live on '+game.island!.name+'!':'Should '+v.name+' live on '+game.island!.name+'?';
 $('#vBtns').classList.toggle('hide',mine||v.voted);$('#vInfo').textContent=(v.voted?'Thanks for voting! ':'')+v.yes+' yes · '+v.no+' no · '+left+'s'}
$('#vYes').onclick=()=>{if(!game.hall||!game.hall.vote)return;game.hall.vote.voted=true;srv({t:'hall',op:'vote',yes:true});showVote()};
$('#vNo').onclick=()=>{if(!game.hall||!game.hall.vote)return;game.hall.vote.voted=true;srv({t:'hall',op:'vote',yes:false});showVote()};
/* meeting tools: pick a player, then what to do */
export let hpick: any=null;
export function hallPeople(f: any){return Object.keys((game.hall&&game.hall.base)||{}).filter(id=>id!=='thomas'&&id!==myId()&&game.party.some(p=>p.id===id)&&(!f||f(id)))}
export function openPick(kind: string){if(!game.hall||game.hall.vote||game.hall.welcome)return;hpick={kind,id:null};renderPick();openModal('mPick')}
export function closePick(){if(hpick&&!$('#mPick').classList.contains('hide'))closeModals();hpick=null}
export function renderPick(){if(!hpick||!game.hall)return;const k=hpick.kind,meMayor=roleOf(myId())==='mayor';
 if(k==='promote'&&hpick.id){const id=hpick.id,r=roleOf(id);$('#pkTitle').textContent='Promote '+nameOfId(id);const o=[];
  if(r==='visitor')o.push(['islander','Promote to Islander','Everyone votes. If yes, they get a house.']);
  if(r==='visitor'||r==='islander')o.push(['co_mayor','Promote to Co-Mayor','They can call and run town halls too.']);
  if(meMayor&&r!=='mayor')o.push(['mayor','Promote to Mayor','Give them the island. You become a Co-Mayor.']);
  $('#pkList').innerHTML=o.length?o.map(([v,l,h])=>`<button class="btn ghost frow" data-to="${v}" type="button"><div class="fi"><span class="fn">${l}</span><span class="fh">${h}</span></div></button>`).join(''):'<p class="fempty">There\'s nothing higher to promote them to.</p>';return}
 if(k==='job'){const sk=(q: Villager)=>q.sk||skillOf(q.id,game.island!.code),all: Villager[]=Object.values(game.civic.folk||{}),v=all.find(q=>q.id===hpick.id),r=(d: string,l: string,h: string)=>`<button class="btn ghost frow" ${d} type="button"><div class="fi"><span class="fn">${l}</span><span class="fh">${h}</span></div></button>`;
  $('#pkTitle').textContent=v?'What should '+v.name+' do?':'Give a job';
  $('#pkList').innerHTML=v?(!known(sk(v),v).trade||sk(v).t===v.job?'':r(`data-job="${sk(v).t}"`,skillBox(sk(v),v),JOBS.find(j=>j.k===sk(v).t)!.d+(!hasShop(game.civic,sk(v).t)&&lockOn(sk(v).t)?'. The building is still locked':', in a shop of their own')))+postsOpen().filter(p=>p!==v.job).map(p=>{const o=all.find(q=>q.job===p);return r(`data-job="${p}"`,JOB_NAME[p],(p==='hall'?'Helps with permits at the town hall desk':'Looks after everyone\'s records at the bank')+(o?'. Takes over from '+esc(o.name):'')+((game.civic.npc||{})[shopKey(v.id)]?'. Their shop closes':''))}).join('')+(v.job?r('data-job=""','No job',(game.civic.npc||{})[shopKey(v.id)]?'Their shop closes until someone else has the job':'Free to wander all day'):'')
   :all.length?all.map(q=>r(`data-jobfor="${esc(q.id)}"`,esc(q.name)+skillBox(sk(q),q),q.job?JOB_NAME[q.job]:'No job yet')).join(''):'<p class="fempty">No villagers live here yet.</p>';return}
 const list=hallPeople((id: string)=>{const r=roleOf(id);if(k==='promote')return r!=='mayor'&&r!=='banned'&&(r!=='co_mayor'||meMayor);if(k==='demote')return r==='co_mayor'||r==='islander';if(k==='kick')return r!=='mayor';return true});
 const folk=k==='kick'?Object.values(game.civic.folk||{}):[];/* villagers can be asked to leave from the meeting too */
 $('#pkTitle').textContent=(<Record<string, string>>{promote:'Promote',demote:'Demote',kick:'Kick',floor:'Give the Floor'})[k];
 $('#pkList').innerHTML=list.length||folk.length?list.map(id=>{const r=roleOf(id),kk=(roles.members[id]||{}).kicks|0,hint=k==='kick'?(kk?'Kicked '+kk+' of 3 times':'3 kicks is a ban'):k==='demote'?(r==='co_mayor'?'Back to Islander':'Back to Visitor, and their house comes down'):k==='floor'?'Stands on the dock and talks to everyone':'';
  return`<button class="btn ghost frow" data-pid="${esc(id)}" type="button"><div class="fi"><span class="fn">${esc(nameOfId(id))}</span><span class="fh">${ROLE_NAME[r]}${hint?' · '+hint:''}</span></div></button>`}).join('')+folk.map(v=>`<button class="btn ghost frow" data-vil="${esc(v.id)}" type="button"><div class="fi"><span class="fn">${esc(v.name)}</span><span class="fh">Villager · Moves away, and their house comes down</span></div></button>`).join('')
  :'<p class="fempty">'+(k==='demote'?'Nobody here can be demoted.':'Nobody here for that right now.')+'</p>'}
export function armRow(b: any,txt: string){b.dataset.arm=1;b.classList.add('arm');const f=b.querySelector('.fh');if(f)f.textContent=txt;setTimeout(()=>{if(b.isConnected&&b.dataset.arm)renderPick()},3000)}
$('#pkList').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('button');if(!b||!hpick||!game.hall)return;
 if(b.dataset.to){const to=b.dataset.to,id=hpick.id;if(to==='mayor'&&!b.dataset.arm){armRow(b,'Tap again to give '+nameOfId(id)+' the island');return}closePick();srv({t:'hall',op:'promote',id,to});return}
 if(b.dataset.vil){const v=(game.civic.folk||{})[b.dataset.vil];if(v&&!b.dataset.arm){armRow(b,'Tap again to ask '+v.name+' to leave');return}closePick();if(v)srv({t:'folk',op:'leave',id:v.id});return}
 if(b.dataset.jobfor){hpick.id=b.dataset.jobfor;renderPick();return}
 if(b.dataset.job!=null){const id=hpick.id;closePick();srv({t:'folk',op:'job',id,job:b.dataset.job});return}
 const id=b.dataset.pid;if(!id)return;
 if(hpick.kind==='promote'){hpick.id=id;renderPick();return}
 if(hpick.kind==='floor'){closePick();srv({t:'hall',op:'floor',id});return}
 if(!b.dataset.arm){const nm=nameOfId(id);armRow(b,hpick.kind==='kick'?(((roles.members[id]||{}).kicks|0)>=2?'Tap again to ban '+nm:'Tap again to kick '+nm):'Tap again to demote '+nm);return}
 const kind=hpick.kind;closePick();srv({t:'hall',op:kind,id})});
$('#hbPromote').onclick=()=>openPick('promote');
$('#hbDemote').onclick=()=>openPick('demote');
$('#hbKick').onclick=()=>openPick('kick');
$('#hbJob').onclick=()=>openPick('job');
$('#hbFloor').onclick=()=>{if(!game.hall)return;if(game.hall.floor!==game.hall.by)srv({t:'hall',op:'floor',id:myId()});else openPick('floor')};
$('#hbEnd').onclick=()=>{if(game.hall&&game.hall.by===myId())srv({t:'hall',op:'end'})};
