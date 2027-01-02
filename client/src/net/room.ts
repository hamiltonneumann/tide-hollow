/* The room server connection (phase 2 split from main.ts, code moved verbatim): messages in and out. */
import { tellHome } from '../world/homelayout';
import * as THREE from 'three';
import { checkHealth, apiCall, ApiError, roomUrl } from './http';
import { store } from '../save/store';
import { game } from '../core/state';
import { WEAR, randomApp } from '../entities/appearance';
import { showTitle, startPlay } from '../flow/flow';
import { canUnzip, encodeFoes, encodeFx, encodeMove, decodeBinary, isDoc, parseMessage, readDoc, closeReasonText } from './protocol';
import { $, clamp } from '../core/util';
import { buildChar, setHeld, startAct } from '../entities/character';
import { netSword, onFoeMsg, onFoeRows } from '../entities/combat';
import { onFolkMsg } from '../area/folk';
import { onDummyMsg } from '../entities/dummies';
import { roomOf, mailbox, checkMail, botRoomVis } from '../world/rooms';
import { groundY } from '../world/terrain';
import { scene } from '../render/scene';
import { leaveIsland, loadIsland } from '../flow/titletown';
import { setRoles, onWorld } from '../town/roles';
import { intro } from '../flow/intro';
import { V2 } from '../camera/camera';
import { need } from '../save/profile';
import { DB } from '../save/db';
import { react } from '../entities/emotes';
import { askFolk, onAlong, tellAlong } from '../town/villagers';
import { toSpawn, spawnPt } from '../world/grid';
import { hostOf, renderHUD } from './party';
import { makeMe, shakeTree } from '../entities/player';
import { SIGNS_ON, signs, addSign, retextSign, dropSign } from '../world/signs';
import { addDrop, dropName, gotDrop, removeDrop, spawnDrop, takeCoins } from '../ui/inventory';
import { onGave, onGive } from '../ui/money';
import { sayOver, wantsFollow, startFollow, thomasHear } from '../ui/chat';
import { myHome } from '../ui/passport';
import { toast, spark } from '../entities/critters';
import { setCivic } from '../world/fence';
import { tellWins } from '../town/unlocks';
import { ITEM_ID, ID_ITEM, EMOTES, REACTS } from '../entities/actions';
import type { Member } from '../core/types';
import { showLoad } from '../ui/loading';
import { AREA } from '../area/state';
import { arrived, greet } from '../area/explore';
import { boatMsg, hopSeen, passenger, netStand } from '../area/boats';
import { flagKept } from '../world/flag';
import { sailIn } from '../world/ship';
import { delveMsg, stepOut } from '../world/cave';
import { isleNews, justSailed, sailMsg, voyageReset } from '../world/voyage';
import { netDown } from '../entities/revive';
import { netFish } from '../entities/fishing';
import { KEY_FX, netKey } from '../entities/keyget';
import { dropChar, slimChar } from '../entities/slim';
import { AWAY_MS, LATE_MS, Outbox, PING_MS, QUIET_MS, retryIn, sameMap } from './steady';
import { unpackGround } from '../world/ground';
import { heldOf } from '../entities/character';
import { roomKey } from '../world/rooms';
import { endHallLocal } from '../town/meeting';
import { roles, upsertMember } from '../town/roles';
import { boatsAlone, boatBack } from '../area/boats';
import { CHAT_MS } from '../ui/chatdots';

/* ---------- network (room server) ---------- */
/** Changes to the island that the server isn't known to have yet. */
const out=new Outbox();
/** The island's own reasons for closing: trying again won't help. */
const FINAL=['auth','kicked','banned','deleted','no_island','not_live'];
/** Closed on purpose, or never let in: not a lost connection. */
const NOT_LOST=['replaced','leave','full','harbor_full','host_away','load_failed','no_area'];
export const NET: any={on:false,pid:null,token:null,gcid:'',ws:null,code:null,last:{x:0,z:0,yaw:0,t:0},statT:0,
 async init(){const h=await checkHealth(2500);if(!h.on){this.on=false;return}
  this.on=true;this.gcid=h.googleClientId;const ss=store.get<any>('th_sess',null);
  if(ss&&ss.token&&(!!this.gcid===!!ss.google)){this.pid=ss.pid;this.token=ss.token;game.P.username=ss.username||''}else game.P.username=''},
 // a signed-in account: from Google (/api/auth) or a username-only account (/api/login)
 startSession(d: any){this.pid=d.player_id;this.token=d.token;game.P.username=d.username||'';if(d.app&&d.app.head){const keep: Record<string, any>={};for(const k of Object.keys(WEAR))if(game.P.app&&game.P.app[k])keep[k]=game.P.app[k];game.P.app={...d.app,...keep}}if(d.level>game.P.level){/* you've played further on another device */game.P.level=d.level;game.P.xp=d.xp||0}this.saveSess();store.set('th_player',game.P)},
 saveSess(){if(this.token)store.set('th_sess',{pid:this.pid,token:this.token,username:game.P.username,google:!!this.gcid})},
 signOut(){store.set('th_sess',null);this.pid=this.token=null;game.P.username='';store.set('th_player',game.P);try{window.google&&google.accounts.id.disableAutoSelect()}catch(e: any){}},
 async api(path: string,body: unknown){try{return await apiCall(path,body)}catch(e: any){if(e instanceof ApiError&&e.signedOut){this.signOut();setTimeout(showTitle,0)}throw e}},
 fx(k: number,arg=0){if(this.on&&this.ws&&this.ws.readyState===1)this.ws.send(encodeFx(k,arg))},/* 6 bytes */
 foes(rows: number[][]){if(this.on&&this.ws&&this.ws.readyState===1)this.ws.send(encodeFoes(rows))},
 send(o: any){if(!this.on)return;const up=this.live&&this.ws&&this.ws.readyState===1,kept=(up||this.away)&&!AREA.on&&out.keep(o);if(up)this.ws.send(JSON.stringify(o));else if(kept)this.saveLate()},
 stats(){if(!this.on)return;const n=Date.now();if(n-this.statT<10000&&game.P.level===this.lvSent)return;this.lvSent=game.P.level;this.statT=n;this.send({t:'stats',level:game.P.level,xp:game.P.xp})},
 tick(){if(!this.on||(game.mode!=='play'&&game.mode!=='film')||!game.me||!this.ws||this.ws.readyState!==1)return;if(passenger())return;/* whoever steers the boat says where it is */const n=performance.now(),L=this.last,dt=(n-L.t)/1000;
  const mvd=Math.hypot(game.me.pos.x-L.x,game.me.pos.z-L.z)>.005,turned=Math.abs(game.me.yaw-L.yaw)>.03;
  const vx=mvd&&dt<.5?(game.me.pos.x-L.x)/dt:0,vz=mvd&&dt<.5?(game.me.pos.z-L.z)/dt:0;
  if(L.t){if(!mvd&&!turned&&!L.moving)return;/* standing still: nothing to send */
   if(mvd&&L.moving){if(dt<.05)return;if(Math.hypot(vx-L.vx,vz-L.vz)<.6&&Math.abs(game.me.yaw-L.yaw)<.2&&dt<.25)return}/* a steady run needs 4 a second, a turn gets sent at once (up to 20) */
   if(!mvd&&!L.moving&&dt<.1)return}
  const ox=game.indoor?game.RM!.x:0,oz=game.indoor?game.RM!.z:0;this.ws.send(encodeMove(game.me.pos.x-ox,game.me.pos.z-oz,game.me.yaw,vx,vz));/* 12 bytes */Object.assign(L,{x:game.me.pos.x,z:game.me.pos.z,yaw:game.me.yaw,t:n,moving:mvd,vx,vz})},
 close(){const w=this.ws;this.ws=null;this.live=false;if(w)try{w.close(1000,'leave')}catch(e: any){}this.endAway();out.clear()},

 /* ----- the host's connection drops: they stay in the world, and it comes back by itself (steady.ts) ----- */
 away:false,live:false,trial:null,picked:new Set<string>(),
 /** Every few seconds: are we still being heard? A phone that loses its signal often never gets told that the socket is dead. */
 beat(){const n=performance.now(),late=n-this.beatT>PING_MS*2;this.beatT=n;if(!this.live||!this.ws||this.ws.readyState!==1)return;
  if(late||document.hidden)this.heard=n;/* the game itself was asleep: give it a moment */
  if(this.ponged&&n-this.heard>QUIET_MS&&this.hosting()){this.dropLine();return}
  this.ping()},
 ping(){if(this.live&&this.ws&&this.ws.readyState===1)this.ws.send(JSON.stringify({t:'ping',n:out.ping(),...(document.hidden?{h:1}:{})}))},
 hosting(){return!!game.island&&game.mode!=='title'&&!AREA.test&&game.hostId===this.pid},
 dropLine(){const w=this.ws;this.ws=null;if(w)try{w.close(4002,'lost')}catch(e: any){}this.goAway()},
 goAway(){if(this.away)return;this.away=true;this.live=false;this.awayAt=Date.now();this.tries=0;this.area=AREA.on?AREA.id:'';this.picked.clear();
  endHallLocal(true);for(const b of game.bots)dropChar(b.c);game.bots=[];game.party=game.party.filter(p=>p.you);voyageReset();boatsAlone();renderHUD();this.saveLate();
  $('#offl').classList.remove('hide');toast('Connection lost. Keep playing while we get it back!');this.again(300)},
 again(ms: number){clearTimeout(this.againT);this.againT=setTimeout(()=>this.retry(),ms)},
 /** What hasn't reached the island yet, kept on this device too, in case the game is closed before it's back. */
 saveLate(){if(!this.code||!out.all.length)return;const l=store.get<any>('th_late',{});l[this.code]={at:Date.now(),q:out.all};store.set('th_late',l)},
 lateFor(code: string): any[]{const l=store.get<any>('th_late',{})[code];return l&&Date.now()-l.at<LATE_MS&&Array.isArray(l.q)?l.q:[]},
 dropLate(code: string){const l=store.get<any>('th_late',{});if(l[code]){delete l[code];store.set('th_late',l)}},
 endAway(){this.away=false;clearTimeout(this.againT);const t=this.trial;this.trial=null;if(t)try{t.close(1000,'leave')}catch(e: any){}$('#offl').classList.add('hide')},
 retry(){if(!this.away||this.trial)return;if(this.tries>0&&Date.now()-this.awayAt>AWAY_MS){leaveIsland();toast('Still no connection. What you built is kept, and gets sent the next time you visit.');return}
  let ws: WebSocket;try{ws=new WebSocket(roomUrl(this.code,this.area))}catch(e: any){this.again(retryIn(this.tries++));return}
  ws.binaryType='arraybuffer';this.trial=ws;const slow=setTimeout(()=>{try{ws.close(4002,'slow')}catch(e: any){}over('')},9000);
  const over=(why: string)=>{clearTimeout(slow);if(ws===this.ws){this.lost(why);return}if(ws!==this.trial)return;this.trial=null;
   if(why==='no_area'){const n=game.island!.name;toast('That area isn\'t open any more');this.connect(this.code,n);return}
   if(FINAL.includes(why)){this.endAway();this.lost(why);return}
   this.again(retryIn(this.tries++))};
  ws.onopen=()=>{const me=game.me,R0=game.indoor?game.RM:null;ws.send(this.hello({resume:1,lead:1,...(me?{x:me.pos.x-(R0?R0.x:0),z:me.pos.z-(R0?R0.z:0)}:{})}))};
  ws.onmessage=e=>{const m=typeof e.data==='string'?parseMessage(e.data):null;if(ws===this.trial){if(!m)return;if(m.t==='welcome'){clearTimeout(slow);this.back(ws,m)}else if(m.t==='error'&&FINAL.includes(m.error))this.on_(m)}else if(ws===this.ws)this.take(e.data)};
  ws.onclose=ev=>over(ev.reason)},
 /** Back in the room we never left: the world stays as it is, and the two sides catch up with each other. */
 back(ws: WebSocket,m: any){this.trial=null;this.ws=ws;this.live=true;this.heard=performance.now();this.ponged=false;const since=this.awayAt;this.endAway();
  if(m.tzo!=null)this.tzo=m.tzo;if(m.now)this.skew=m.now-Date.now();game.hostId=m.host;voyageReset(m.sail||null);
  for(const p of m.players){if(p.id===this.pid)this.slot=p.s;else netAdd(p,true)}
  this.last={x:0,z:0,yaw:0,t:0,vx:0,vz:0};this.fx(7,ITEM_ID[heldOf(game.P.eq)!]||0);if(game.indoor)this.fx(11,roomKey(game.indoor.h));
  for(const q of m.boats||[])boatMsg(q);boatBack();
  /* things on the ground: what we picked up is gone for everyone, and what we dropped is there for everyone */
  const there=new Set((m.drops||[]).map((d: any)=>d.id)),alone=m.players.length===1,T=performance.now()-(Date.now()-since);
  for(const id of this.picked)if(there.has(id))ws.send(JSON.stringify({t:'pick',id,had:1}));
  for(const d of game.drops)if(!there.has(d.id)&&(alone||(d.mine&&d.born>=T-QUIET_MS)))ws.send(JSON.stringify({t:'drop',id:d.id,k:d.k,x:d.x,z:d.z,...(d.u?{u:d.u}:{}),...(d.lv?{lv:d.lv}:{}),...(d.rn?{rn:d.rn}:{}),...(d.n?{n:d.n}:{})}));
  this.sendLate(AREA.on?[]:out.all);tellAlong();this.statT=0;this.stats();renderHUD();toast('You\'re back online!')},
 sendLate(q: any[]){for(const o of q)this.ws.send(JSON.stringify(o));if(!AREA.on)this.dropLate(this.code);this.ws.send(JSON.stringify({t:'sync'}));this.ping()},
 /** How the island stands on the server, once it has everything from us. Only what's different is drawn again. */
 sync(m: any){const have=new Set((m.drops||[]).map((d: any)=>d.id));for(const d of[...game.drops])if(!have.has(d.id))removeDrop(d.id);for(const d of m.drops||[])addDrop(d);
  if(AREA.on||!m.civic)return;
  if(m.owner!==roles.owner)setRoles(m.owner,m.members);else for(const q of m.members){const o=roles.members[q.id];if(!o||JSON.stringify([o.role,o.ready,o.house,o.style,o.name])!==JSON.stringify([q.role,q.ready,q.house,q.style,q.name]))upsertMember(q)}
  const{gp,trees,fence,...c}=m.civic,tr=(t: any)=>Object.fromEntries([...(t.rm||[]).map((k: string)=>['-'+k,1]),...(t.add||[]).map((a: any)=>[a[0]+','+a[1],[a[2],+a[3]||0]])]);
  if(!sameMap(unpackGround(gp),Object.fromEntries(game.gOv)))c.gp=gp;if(!sameMap(tr(trees),tr(game.treeEd)))c.trees=trees;if(!sameMap(fence,Object.fromEntries(game.fenceMap)))c.fence=fence;
  setCivic(c)},
 /** The socket closed on the host for no reason of the island's: true if they're staying in the world. */
 stay(why: string){if(FINAL.includes(why)||NOT_LOST.includes(why)||!this.hosting())return false;this.goAway();return true},

 /* ----- a guest, or someone at the door, while the host is away: wait, and go in as soon as they're back ----- */
 wait(w: any){this.waiting=w;showLoad((w.host||'The host')+' lost connection. Waiting for them to come back…');$('#loadX').classList.remove('hide');clearTimeout(this.waitT);this.waitT=setTimeout(()=>{if(this.waiting===w)this.connect(w.code,w.name,w.area)},3000)},
 endWait(){this.waiting=null;clearTimeout(this.waitT);$('#loadX').classList.add('hide')},
 hello(more: any={}){return JSON.stringify({t:'hello',...(canUnzip?{gz:1}:{}),home:myHome(),tzo:-new Date().getTimezoneOffset(),eq:game.P.eq?ITEM_ID[game.P.eq]:0,token:this.token,name:game.P.username||'New islander',app:game.P.app,level:game.P.level,xp:game.P.xp,...more})},
 connect(code: string,name: string,area=''){const lead=code===this.code&&this.hosting();/* sailing out or home again: the host stays the host (hostId in server/src/index.js) */this.close();this.code=code;this.area=area;this.last={x:0,z:0,yaw:0,t:0,vx:0,vz:0};$('#title').classList.add('hide');name=name||(DB.islands()[code]||{}).name;if(this.waiting){}/* its screen is up already */else if(!area&&!AREA.bySea&&!AREA.fromCave/* sailing home: the loading screen says so */){const say='Rowing to '+(name||'the island')+'…';if(game.mode==='title')showLoad(say);else toast(say)}
  const ws=new WebSocket(roomUrl(code,area));ws.binaryType='arraybuffer';this.ws=ws;
  if(game.mode==='title')setTimeout(()=>{if(ws!==this.ws||game.mode!=='title')return;this.close();this.endWait();toast('The island is taking too long to answer. Try again.');showTitle()},30000);/* never stuck on the loading screen */
  const late=area?[]:this.lateFor(code);/* built the last time, while the connection was gone */
  ws.onopen=()=>ws.send(this.hello({...(late.length?{late:1}:{}),...(lead?{lead:1}:{})}));
  let hold: any[]|null=null,doc: any=null;/* while an area unpacks, whatever arrives after it waits its turn */
  const got=(d: any)=>{if(ws!==this.ws)return;if(hold){hold.push(d);return}
   if(typeof d!=='string'&&isDoc(d)){hold=[];readDoc(d).catch(()=>null).then(o=>{doc=o;const q=hold!;hold=null;if(!o){toast('That area could not load. Try again.');ws.close(4000,'load_failed');return}for(const x of q)got(x)});return}
   if(typeof d!=='string'){this.take(d);return}
   const m=parseMessage(d);if(!m)return;if(m.t==='welcome'&&m.area&&!m.area.doc)m.area.doc=doc;this.heard=performance.now();
   if(m.t==='welcome'){this.live=true;this.ponged=false;this.endWait();this.on_(m);if(ws!==this.ws)return;if(late.length)this.sendLate(late);else this.ping();/* straight away: silence only counts as a lost connection once one of these has been answered */return}
   if(m.t==='error'&&m.error==='host_away')away={code,name,area,host:m.name};this.on_(m)};
  let away: any=null;
  ws.onmessage=e=>got(e.data);
  ws.onclose=ev=>{if(ws!==this.ws)return;this.ws=null;
   if(away){this.live=false;if(game.island&&game.mode!=='title'&&!AREA.test)leaveIsland();this.wait(away);return}
   this.lost(ev.reason)}},
 /** One message from the room we're in. */
 take(d: any){this.heard=performance.now();if(typeof d==='string'){const m=parseMessage(d);if(m)this.on_(m);return}
  const a=decodeBinary(d);if(!a)return;if(a.kind==='foes'){onFoeRows(a.rows);return}const b=game.bots.find(q=>q.net&&q.slot===a.slot);if(!b)return;/* binary: [kind, slot, ...] */
    if(a.kind==='move'){const R0=b.inside?roomOf(b.room):null;b.tx=a.x+(R0?R0.x:0);b.tz=a.z+(R0?R0.z:0);if(b.snap){b.snap=false;b.pos.set(b.tx,groundY(b.tx,b.tz),b.tz);b.c.g.position.copy(b.pos)}b.tyaw=a.yaw;b.vx=a.vx;b.vz=a.vz;b.t0=performance.now()}
    else netFx(b,a.k,a.arg)},
 /** The room is gone, for this reason ('' when the connection just dropped). */
 lost(why: string){this.ws=null;this.live=false;this.endWait();if(this.area&&why==='no_area'&&game.island){/* it was taken down a moment ago: home instead */toast('That area isn\'t open any more');return this.connect(this.code,game.island.name)}if(this.stay(why))return;if(why==='auth'){this.signOut();toast('Please sign in again');game.island=null;if(game.me){scene.remove(game.me.c.g);game.me=null}return showTitle()}if(game.island&&game.mode!=='title'){toast(closeReasonText(why));leaveIsland()}else showTitle()},
 on_(m: any){
  if(m.t==='error'){if(m.error==='auth'||m.error==='no_area'||m.error==='host_away')return;if(m.error==='banned'){toast('You\'re banned from this island.');return}if(m.error==='not_live'||m.error==='harbor_full'){if(!game.island||game.mode==='title')toast(closeReasonText(m.error));return}if(m.error==='full')toast('That island is full (4 of 4)');else if(m.error==='no_island'||m.error==='deleted'){const n=(DB.islands()[NET.code]||{}).name;DB.dropIsland(NET.code);toast(m.error==='deleted'&&n?n+' was deleted by its mayor':(n||'That island')+' isn\'t there any more')}else toast('The island could not load. Try again.');return}
  if(m.t==='welcome'){if(m.tzo!=null)this.tzo=m.tzo;if(m.now)this.skew=m.now-Date.now();const is={...m.island,items:m.items};DB.putIsland({...is,owner:is.owner,last:Date.now(),items:[]});loadIsland(is,false,m.area);this.statT=0;this.stats();/* the others see the rank you have here */voyageReset(m.sail||null);game.hostId=m.host;
   for(const p of m.players){if(p.id===this.pid){game.party.push({id:p.id,you:true});this.slot=p.s}else netAdd(p,true)}
   for(const it of m.drops||[])addDrop(it);
   for(const q of m.boats||[])boatMsg(q);
   if(m.area){flagKept();makeMe();toSpawn();if(!sailIn(startPlay))startPlay();arrived();greet();return}/* an area: no town, no Thomas, straight in */
   setRoles(m.owner,m.members);setCivic(m.civic||{});onAlong(m.along||{});tellWins();tellHome();
   makeMe();if(m.intro_needed&&AREA.bySea&&game.P.username){/* here on the ship, with a face already: no waking up on the beach */m.intro_needed=false;game.P.visited[is.code]=true;this.send({t:'look',app:game.P.app,name:game.P.username});this.send({t:'intro_done'})}
   if(m.intro_needed||!game.P.username){AREA.bySea=false;intro()}else{const back=()=>{toast((m.owner===this.pid?'Back on ':'Welcome to ')+is.name);startPlay()};toSpawn();stepOut();if(!sailIn(back))back()}/* home from an adventure, you come in on the ship */arrived();
   const h=hostOf();if(h&&!h.you)setTimeout(()=>toast(h.name+' is hosting. Say hi!'),600);return}
  if(m.t==='pong'){this.ponged=true;out.answered(m.n);return}
  if(!game.island)return;
  if(m.t==='sync'){this.sync(m);return}
  const who=(id: string)=>game.party.find(p=>p.id===id&&!p.you);
  if(m.t==='join'){netAdd(m.player);toast(m.player.name+' hopped off the boat!');renderHUD()}
  if(m.t==='leave'){const b=who(m.id);if(b){dropChar(b.c);game.bots.splice(game.bots.indexOf(b),1);game.party.splice(game.party.indexOf(b),1);if(!justSailed(b.id))toast(b.name+' sailed home');renderHUD()}}
  if(m.t==='host'){game.hostId=m.host;if(m.tzo!=null)this.tzo=m.tzo;const h=hostOf();if(h)renderHUD()}
  if(m.t==='drop'){if(m.op==='add')addDrop(m.item);if(m.op==='remove'){const d=removeDrop(m.id);if(d&&d.mine&&m.name)toast(m.name+' picked up your '+dropName(d))}}
  if(m.t==='drop_no'){const d=removeDrop(m.id);if(d&&d.mine){if(d.k==='coins')takeCoins(d);else if(!gotDrop(d))toast('Couldn\'t drop that here')}return}/* the server refused it: back into your bag, never lost */
  if(m.t==='pick'){const d=removeDrop(m.id);if(m.ok){if(m.k==='coins')takeCoins({n:m.n,x:d?.x,z:d?.z});else if(!gotDrop(m))spawnDrop(m.k,{...(m.u?{u:m.u}:{}),...(m.lv?{lv:m.lv}:{}),...(m.rn?{rn:m.rn}:{})})/* no room after all: back on the ground, where you see it too */}else if(d)toast('Someone grabbed it first')}
  if(m.t==='delve')delveMsg(m);
  if(m.t==='give')onGive(m);
  if(m.t==='gave')onGave(m);
  if(m.t==='sign'&&SIGNS_ON){if(m.op==='add'&&!signs.some(s=>s.id===m.item.id))addSign(m.item,true);const s=signs.find(q=>q.id===m.id);if(s&&m.op==='edit')retextSign(s,m.text);if(s&&m.op==='remove')dropSign(s)}
  if(m.t==='look'){const b=who(m.id);if(b){b.app=m.app;b.name=m.name;dropChar(b.c);const hk=b.c.heldK;b.c=slimChar(buildChar(b.app,b.name));setHeld(b.c,hk);b.c.g.position.copy(b.pos);scene.add(b.c.g);renderHUD()}}
  if(m.t==='chat'){const b=who(m.id);if(b){sayOver(b,m.text);if(!askFolk(b,m.text,false)&&wantsFollow(b,m.text)&&game.thomas&&!(game.thomas.talk>0))startFollow(b)}}
  if(m.t==='along')onAlong(m.along||{});
  if(m.t==='thomas')thomasHear(m);
  if(m.t==='thsay'&&game.thomas&&m.text){const q=game.party.find(p=>p.id===m.id&&!p.you);if(!(game.thomas.talk>0)){sayOver(game.thomas,m.text,170);game.thomas.listen=Math.min(9,2.5+m.text.length*.06);if(q)game.thomas.listenTo=q}}/* his lines to another player: a bubble over his head, he looks at them (your own close-up chat wins) */
  if(m.t==='island_name'&&game.island){game.island.name=m.name;const d=DB.islands()[game.island.code];if(d){d.name=m.name;DB.putIsland(d)}renderHUD();toast('The island is now called '+m.name)}
  if(m.t==='mail'){toast((m.from||'A friend')+' sent you mail!'+(mailbox&&!mailbox.off?' Check your mailbox.':' It\'ll be waiting in your mailbox once you have a house.'));checkMail()}
  if(m.t==='lv'){const b=who(m.id);if(b){b.level=m.level;b.xp=0;renderHUD()}}
  if(m.t==='foe'){onFoeMsg(m);if(m.p){onFolkMsg(m);onDummyMsg(m)}}
  if(m.t==='boat')boatMsg(m);
  if(m.t==='sail')sailMsg(m);
  if(m.t==='isle')isleNews(m);
  onWorld(m)}
};
setInterval(()=>NET.beat(),PING_MS);
document.addEventListener('visibilitychange',()=>{NET.heard=Math.max(NET.heard||0,performance.now()-QUIET_MS/2);NET.ping();if(!document.hidden&&NET.away){NET.tries=0;NET.again(100)}});/* a phone that puts the game aside isn't one that lost its connection: the server is told which */
addEventListener('online',()=>{if(NET.away){NET.tries=0;NET.again(100)}});
addEventListener('offline',()=>{if(NET.live&&NET.ws&&NET.hosting())NET.dropLine()});
$('#loadX').onclick=()=>{NET.endWait();NET.close();showTitle()};
export function netAdd(p: any,quiet?: boolean){if(game.party.some(q=>q.id===p.id))return;const b: any={id:p.id,slot:p.s,vx:0,vz:0,t0:performance.now(),name:p.name,home:p.home||'',app:p.app&&p.app.skin?p.app:randomApp(),level:p.level||1,xp:Math.min(100,(p.xp||0)/need(p.level||1)*100),net:true};
 b.c=slimChar(buildChar(b.app,b.name));setHeld(b.c,ID_ITEM[p.eq|0]);{const sp=spawnPt();b.pos=new THREE.Vector3(p.x||sp.x,sp.y,p.z||sp.z)}b.tx=b.pos.x;b.tz=b.pos.z;b.tyaw=p.yaw||0;b.c.g.position.copy(b.pos);scene.add(b.c.g);if(p.in){b.inside=true;b.room=p.in;const R0=roomOf(p.in);b.pos.set((p.x||0)+R0.x,R0.y,(p.z||0)+R0.z);b.tx=b.pos.x;b.tz=b.pos.z;b.c.g.position.copy(b.pos);botRoomVis(b)}game.bots.push(b);game.party.push(b)}
// Effects from other players: 1 jump (style), 3 shake tree, 4 hand whack, 5 axe swing (1-3), 6 emote (0 stops), 7 hold item (0 none, 1 sign, 2 axe, 3 camera), 8 map, 9 photo flash, 10 town hall reaction, 11 inside a home, 12 sword (1 draw, 2 put away, 3-5 swings, 6 hit), 15 up on their feet in a boat (0 sits down), 17 chatting with someone (0 done), 18 knocked out, or helping someone up (core/revive.ts)
export function netFx(b: Member,k: number,a: number){const c=b.c;
 if(k===1&&(!(b.jy>0)||a===1)){b.vy=a===1?8.2:8.5;b.jy=Math.max(b.jy||0,.001);c.air=0;c.jst=a===1?'flip':'kick';c.emote=null}
 if(k===3&&game.trees[a])shakeTree(game.trees[a]);
 if(k===4)startAct(c,'whack');
 if(k===5)startAct(c,'axe'+clamp(a,1,3),null);
 if(k===6)c.emote=a>0&&EMOTES[a-1]?{k:EMOTES[a-1],t:0}:null;
 if(k===7)setHeld(c,ID_ITEM[a]||null);
 if(k===8)c.map=a===1;
 if(k===9){c.head.getWorldPosition(V2);for(let i=0;i<4;i++)spark(V2)}
 if(k===10&&REACTS[a-1])react(c,REACTS[a-1]);
 if(k===12)netSword(c,a);
 if(k===18)netDown(b,a);
 if(k===13){if(a>=KEY_FX)netKey(b,a);else netFish(b,a)}
 if(k===17)b.chatting=a>0?performance.now()+CHAT_MS:0;
 if(k===16)hopSeen(b.id,a/10);/* the boat they steer leaps onto land, or is shoved off it */
 if(k===15)netStand(b,a);
 if(k===14){c.climb=a>0;c.climbM=a>0;c.climbS=2}
 if(k===11){const was=b.room|0;b.room=a>0?a:0;b.inside=b.room>0;if(was!==b.room)b.snap=true;botRoomVis(b)}}
/** From the Islands menu. */
export async function joinOnline(code: string){try{const is=await NET.api('/api/island/'+encodeURIComponent(code));if(!is){const n=(DB.islands()[code]||{}).name||'That island';DB.dropIsland(code);toast(n+' isn\'t there any more');return showTitle()}NET.connect(is.code,is.name)}
 catch(e: any){toast('Could not reach the island: '+e.message)}}
