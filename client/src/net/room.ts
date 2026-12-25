/* The room server connection (phase 2 split from main.ts, code moved verbatim): messages in and out. */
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
import { toSpawn, spawnPt } from '../world/grid';
import { hostOf, renderHUD } from './party';
import { makeMe, shakeTree } from '../entities/player';
import { SIGNS_ON, signs, addSign, retextSign, dropSign } from '../world/signs';
import { addDrop, removeDrop, takeItem } from '../ui/inventory';
import { sayOver, wantsFollow, startFollow, thomasHear } from '../ui/chat';
import { myHome } from '../ui/passport';
import { toast, spark } from '../entities/critters';
import { setCivic } from '../world/fence';
import { INAME } from '../ui/icons';
import { ITEM_ID, ID_ITEM, EMOTES, REACTS } from '../entities/actions';
import type { Member } from '../core/types';
import { showLoad } from '../ui/loading';
import { AREA } from '../area/state';
import { arrived, greet } from '../area/explore';
import { boatMsg, passenger } from '../area/boats';
import { flagKept } from '../world/flag';
import { sailIn } from '../world/ship';
import { justSailed, sailMsg, voyageReset } from '../world/voyage';
import { netFish } from '../entities/fishing';
import { dropChar, slimChar } from '../entities/slim';

/* ---------- network (room server) ---------- */
export const NET: any={on:false,pid:null,token:null,gcid:'',ws:null,code:null,last:{x:0,z:0,yaw:0,t:0},statT:0,
 async init(){const h=await checkHealth(2500);if(!h.on){this.on=false;return}
  this.on=true;this.gcid=h.googleClientId;const ss=store.get<any>('th_sess',null);
  if(ss&&ss.token&&(!!this.gcid===!!ss.google)){this.pid=ss.pid;this.token=ss.token;game.P.username=ss.username||''}else game.P.username=''},
 // a signed-in account: from Google (/api/auth) or a username-only account (/api/login)
 startSession(d: any){this.pid=d.player_id;this.token=d.token;game.P.username=d.username||'';if(d.app&&d.app.head){const keep: Record<string, any>={};for(const k of Object.keys(WEAR))if(game.P.app&&game.P.app[k])keep[k]=game.P.app[k];game.P.app={...d.app,...keep}}if(!game.P.kitCode&&d.level>game.P.level){/* a new device; otherwise your rank belongs to the island you're on */game.P.level=d.level;game.P.xp=d.xp||0}this.saveSess();store.set('th_player',game.P)},
 saveSess(){if(this.token)store.set('th_sess',{pid:this.pid,token:this.token,username:game.P.username,google:!!this.gcid})},
 signOut(){store.set('th_sess',null);this.pid=this.token=null;game.P.username='';store.set('th_player',game.P);try{window.google&&google.accounts.id.disableAutoSelect()}catch(e: any){}},
 async api(path: string,body: unknown){try{return await apiCall(path,body)}catch(e: any){if(e instanceof ApiError&&e.signedOut){this.signOut();setTimeout(showTitle,0)}throw e}},
 fx(k: number,arg=0){if(this.on&&this.ws&&this.ws.readyState===1)this.ws.send(encodeFx(k,arg))},/* 6 bytes */
 foes(rows: number[][]){if(this.on&&this.ws&&this.ws.readyState===1)this.ws.send(encodeFoes(rows))},
 send(o: any){if(this.on&&this.ws&&this.ws.readyState===1)this.ws.send(JSON.stringify(o))},
 stats(){if(!this.on)return;const n=Date.now();if(n-this.statT<10000&&game.P.level===this.lvSent)return;this.lvSent=game.P.level;this.statT=n;this.send({t:'stats',level:game.P.level,xp:game.P.xp})},
 tick(){if(!this.on||(game.mode!=='play'&&game.mode!=='film')||!game.me||!this.ws||this.ws.readyState!==1)return;if(passenger())return;/* whoever steers the boat says where it is */const n=performance.now(),L=this.last,dt=(n-L.t)/1000;
  const mvd=Math.hypot(game.me.pos.x-L.x,game.me.pos.z-L.z)>.005,turned=Math.abs(game.me.yaw-L.yaw)>.03;
  const vx=mvd&&dt<.5?(game.me.pos.x-L.x)/dt:0,vz=mvd&&dt<.5?(game.me.pos.z-L.z)/dt:0;
  if(L.t){if(!mvd&&!turned&&!L.moving)return;/* standing still: nothing to send */
   if(mvd&&L.moving){if(dt<.05)return;if(Math.hypot(vx-L.vx,vz-L.vz)<.6&&Math.abs(game.me.yaw-L.yaw)<.2&&dt<.25)return}/* a steady run needs 4 a second, a turn gets sent at once (up to 20) */
   if(!mvd&&!L.moving&&dt<.1)return}
  const ox=game.indoor?game.RM!.x:0,oz=game.indoor?game.RM!.z:0;this.ws.send(encodeMove(game.me.pos.x-ox,game.me.pos.z-oz,game.me.yaw,vx,vz));/* 12 bytes */Object.assign(L,{x:game.me.pos.x,z:game.me.pos.z,yaw:game.me.yaw,t:n,moving:mvd,vx,vz})},
 close(){const w=this.ws;this.ws=null;if(w)try{w.close(1000,'leave')}catch(e: any){}},
 connect(code: string,name: string,area=''){this.close();this.code=code;this.area=area;this.last={x:0,z:0,yaw:0,t:0,vx:0,vz:0};$('#title').classList.add('hide');name=name||(DB.islands()[code]||{}).name;if(!area&&!AREA.bySea/* sailing home: the loading screen says so */){const say='Rowing to '+(name||'the island')+'…';if(game.mode==='title')showLoad(say);else toast(say)}
  const ws=new WebSocket(roomUrl(code,area));ws.binaryType='arraybuffer';this.ws=ws;
  if(game.mode==='title')setTimeout(()=>{if(ws!==this.ws||game.mode!=='title')return;this.close();toast('The island is taking too long to answer. Try again.');showTitle()},30000);/* never stuck on the loading screen */
  ws.onopen=()=>ws.send(JSON.stringify({t:'hello',...(canUnzip?{gz:1}:{}),home:myHome(),tzo:-new Date().getTimezoneOffset(),eq:game.P.eq?ITEM_ID[game.P.eq]:0,token:this.token,name:game.P.username||'New islander',app:game.P.app,level:game.P.level,xp:game.P.xp}));
  let hold: any[]|null=null,doc: any=null;/* while an area unpacks, whatever arrives after it waits its turn */
  const got=(d: any)=>{if(ws!==this.ws)return;if(hold){hold.push(d);return}
   if(typeof d!=='string'&&isDoc(d)){hold=[];readDoc(d).catch(()=>null).then(o=>{doc=o;const q=hold!;hold=null;if(!o){toast('That area could not load. Try again.');ws.close(4000,'load_failed');return}for(const x of q)got(x)});return}
   if(typeof d!=='string'){const a=decodeBinary(d);if(!a)return;if(a.kind==='foes'){onFoeRows(a.rows);return}const b=game.bots.find(q=>q.net&&q.slot===a.slot);if(!b)return;/* binary: [kind, slot, ...] */
    if(a.kind==='move'){const R0=b.inside?roomOf(b.room):null;b.tx=a.x+(R0?R0.x:0);b.tz=a.z+(R0?R0.z:0);if(b.snap){b.snap=false;b.pos.set(b.tx,groundY(b.tx,b.tz),b.tz);b.c.g.position.copy(b.pos)}b.tyaw=a.yaw;b.vx=a.vx;b.vz=a.vz;b.t0=performance.now()}
    else netFx(b,a.k,a.arg);return}
   const m=parseMessage(d);if(!m)return;if(m.t==='welcome'&&m.area&&!m.area.doc)m.area.doc=doc;this.on_(m)};
  ws.onmessage=e=>got(e.data);
  ws.onclose=ev=>{if(ws!==this.ws)return;this.ws=null;if(area&&ev.reason==='no_area'&&game.island){/* it was taken down a moment ago: home instead */toast('That area isn\'t open any more');return AREA.on?this.connect(code,name):this.connect(code,name)}if(ev.reason==='auth'){this.signOut();toast('Please sign in again');game.island=null;if(game.me){scene.remove(game.me.c.g);game.me=null}return showTitle()}if(game.island&&game.mode!=='title'){toast(closeReasonText(ev.reason));leaveIsland()}else showTitle()}},
 on_(m: any){
  if(m.t==='error'){if(m.error==='auth'||m.error==='no_area')return;if(m.error==='banned'){toast('You\'re banned from this island.');return}if(m.error==='full')toast('That island is full (4 of 4)');else if(m.error==='no_island'||m.error==='deleted'){const n=(DB.islands()[NET.code]||{}).name;DB.dropIsland(NET.code);toast(m.error==='deleted'&&n?n+' was deleted by its mayor':n?n+' isn\'t there any more':'No island has that code')}else toast('The island could not load. Try again.');return}
  if(m.t==='welcome'){if(m.tzo!=null)this.tzo=m.tzo;if(m.now)this.skew=m.now-Date.now();const is={...m.island,items:m.items};DB.putIsland({...is,owner:is.owner,last:Date.now(),items:[]});loadIsland(is,false,m.area,!!m.intro_needed&&!m.area);this.statT=0;this.stats();/* the others see the rank you have here */voyageReset(m.sail||null);game.hostId=m.host;
   for(const p of m.players){if(p.id===this.pid){game.party.push({id:p.id,you:true});this.slot=p.s}else netAdd(p,true)}
   for(const it of m.drops||[])addDrop(it);
   for(const q of m.boats||[])boatMsg(q);
   if(m.area){flagKept();makeMe();toSpawn();if(!sailIn(startPlay))startPlay();arrived();greet();return}/* an area: no town, no Thomas, straight in */
   setRoles(m.owner,m.members);setCivic(m.civic||{});
   makeMe();if(m.intro_needed||!game.P.username){AREA.bySea=false;intro()}else{const back=()=>{toast('Back on '+is.name);startPlay()};toSpawn();if(!sailIn(back))back()}/* home from an adventure, you come in on the ship */arrived();
   const h=hostOf();if(h&&!h.you)setTimeout(()=>toast(h.name+' is hosting. Say hi!'),600);return}
  if(!game.island)return;
  const who=(id: string)=>game.party.find(p=>p.id===id&&!p.you);
  if(m.t==='join'){netAdd(m.player);toast(m.player.name+' hopped off the boat!');renderHUD()}
  if(m.t==='leave'){const b=who(m.id);if(b){dropChar(b.c);game.bots.splice(game.bots.indexOf(b),1);game.party.splice(game.party.indexOf(b),1);if(!justSailed(b.id))toast(b.name+' sailed home');renderHUD()}}
  if(m.t==='host'){game.hostId=m.host;if(m.tzo!=null)this.tzo=m.tzo;const h=hostOf();if(h)renderHUD()}
  if(m.t==='drop'){if(m.op==='add')addDrop(m.item);if(m.op==='remove'){const d=removeDrop(m.id);if(d&&d.mine&&m.name)toast(m.name+' picked up your '+INAME[d.k].toLowerCase())}}
  if(m.t==='drop_no'){const d=removeDrop(m.id);if(d&&d.mine){if(!takeItem(d.k,d.u))toast('Couldn\'t drop that here')}return}/* the server refused it: back into your bag, never lost */
  if(m.t==='pick'){const d=removeDrop(m.id);if(m.ok){if(!takeItem(m.k,m.u))NET.send({t:'drop',...{u:m.u||0,id:'d_'+Date.now().toString(36)+'r',k:m.k,x:game.me!.pos.x,z:game.me!.pos.z}})}else if(d)toast('Someone grabbed it first')}
  if(m.t==='sign'&&SIGNS_ON){if(m.op==='add'&&!signs.some(s=>s.id===m.item.id))addSign(m.item,true);const s=signs.find(q=>q.id===m.id);if(s&&m.op==='edit')retextSign(s,m.text);if(s&&m.op==='remove')dropSign(s)}
  if(m.t==='look'){const b=who(m.id);if(b){b.app=m.app;b.name=m.name;dropChar(b.c);const hk=b.c.heldK;b.c=slimChar(buildChar(b.app,b.name));setHeld(b.c,hk);b.c.g.position.copy(b.pos);scene.add(b.c.g);renderHUD()}}
  if(m.t==='chat'){const b=who(m.id);if(b){sayOver(b,m.text);if(wantsFollow(b,m.text)&&game.thomas&&!(game.thomas.talk>0))startFollow(b)}}
  if(m.t==='thomas')thomasHear(m);
  if(m.t==='thsay'&&game.thomas&&m.text){const q=game.party.find(p=>p.id===m.id&&!p.you);if(!(game.thomas.talk>0)){sayOver(game.thomas,m.text,170);game.thomas.listen=Math.min(9,2.5+m.text.length*.06);if(q)game.thomas.listenTo=q}}/* his lines to another player: a bubble over his head, he looks at them (your own close-up chat wins) */
  if(m.t==='island_name'&&game.island){game.island.name=m.name;const d=DB.islands()[game.island.code];if(d){d.name=m.name;DB.putIsland(d)}renderHUD();toast('The island is now called '+m.name)}
  if(m.t==='mail'){toast((m.from||'A friend')+' sent you mail!'+(mailbox&&!mailbox.off?' Check your mailbox.':' It\'ll be waiting in your mailbox once you have a house.'));checkMail()}
  if(m.t==='lv'){const b=who(m.id);if(b){b.level=m.level;b.xp=0;renderHUD()}}
  if(m.t==='foe'){onFoeMsg(m);if(m.p)onFolkMsg(m)}
  if(m.t==='boat')boatMsg(m);
  if(m.t==='sail')sailMsg(m);
  onWorld(m)}
};
export function netAdd(p: any,quiet?: boolean){if(game.party.some(q=>q.id===p.id))return;const b: any={id:p.id,slot:p.s,vx:0,vz:0,t0:performance.now(),name:p.name,home:p.home||'',app:p.app&&p.app.skin?p.app:randomApp(),level:p.level||1,xp:Math.min(100,(p.xp||0)/need(p.level||1)*100),net:true};
 b.c=slimChar(buildChar(b.app,b.name));setHeld(b.c,ID_ITEM[p.eq|0]);{const sp=spawnPt();b.pos=new THREE.Vector3(p.x||sp.x,sp.y,p.z||sp.z)}b.tx=b.pos.x;b.tz=b.pos.z;b.tyaw=p.yaw||0;b.c.g.position.copy(b.pos);scene.add(b.c.g);if(p.in){b.inside=true;b.room=p.in;const R0=roomOf(p.in);b.pos.set((p.x||0)+R0.x,R0.y,(p.z||0)+R0.z);b.tx=b.pos.x;b.tz=b.pos.z;b.c.g.position.copy(b.pos);botRoomVis(b)}game.bots.push(b);game.party.push(b)}
// Effects from other players: 1 jump (style), 3 shake tree, 4 hand whack, 5 axe swing (1-3), 6 emote (0 stops), 7 hold item (0 none, 1 sign, 2 axe, 3 camera), 8 map, 9 photo flash, 10 town hall reaction, 11 inside a home, 12 sword (1 draw, 2 put away, 3-5 swings, 6 hit)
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
 if(k===13)netFish(b,a);
 if(k===14){c.climb=a>0;c.climbM=a>0;c.climbS=2}
 if(k===11){const was=b.room|0;b.room=a>0?a:0;b.inside=b.room>0;if(was!==b.room)b.snap=true;botRoomVis(b)}}
export async function joinOnline(code: string){$('#cErr').textContent='';try{const is=await NET.api('/api/island/'+encodeURIComponent(code));if(!is){if(DB.islands()[code]){const n=DB.islands()[code].name;DB.dropIsland(code);toast(n+' isn\'t there any more');return showTitle()}$('#cErr').textContent='No island has that code. Check it with your friend.';return}NET.connect(is.code,is.name)}
 catch(e: any){$('#cErr').textContent='Could not reach the island: '+e.message}}
