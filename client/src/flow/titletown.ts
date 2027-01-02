/* The town on the title screen (phase 2 split from main.ts, code moved verbatim). */
import { view } from '../camera/view';
import { game } from '../core/state';
import { store } from '../save/store';
import { roles, setRoles } from '../town/roles';
import { tellWins } from '../town/unlocks';
import { leaveHome } from '../world/rooms';
import { scene } from '../render/scene';
import { $, mulberry, hash, pick } from '../core/util';
import { randomApp } from '../entities/appearance';
import { intro } from './intro';
import { FRIENDS } from '../world/names';
import { save } from '../save/profile';
import { DB } from '../save/db';
import { toSpawn } from '../world/grid';
import { buildIsland } from '../render/felt';
import { addBot } from '../net/party';
import { makeMe } from '../entities/player';
import { cancelPlacing, loadSigns } from '../world/signs';
import { clearCrew } from '../world/crew';
import { closeChart } from '../ui/seachart';
import { makeThomas } from '../entities/thomas';
import { toast } from '../entities/critters';
import { endHallLocal } from '../town/meeting';
import { setCivic } from '../world/fence';
import { NET } from '../net/room';
import { switchKit, startPlay, showTitle } from './flow';
import { AREA } from '../area/state';
import { clearArea } from '../area/build';
import { setArea } from '../area/explore';
import { civicGround } from '../world/permits';
import { isPermit } from '../core/papers';

/* ---------- the town on the title screen (hamilton 2026-12-08) ----------
   The last island you played is kept on this phone (th_town: seed, homes, town hall, dock, ground, trees, fence, objects),
   so the menu shows YOUR town straight away, with no network. */
export function cacheTown(){if(!game.island||AREA.on||game.island.title||game.island.code==='DEMO'||game.mode==='title'||game.indoor)return;
 try{const tw={v:1,code:game.island.code,name:game.island.name,seed:game.island.seed,owner:roles.owner,members:Object.values(roles.members||{}),civic:{...game.civic,notes:[],ground:civicGround(),trees:game.treeEd,fence:Object.fromEntries(game.fenceMap)},at:Date.now()};store.set('th_town',tw);
  /* and the last few, for their pictures on the sea chart */const all=store.get<Record<string,any>>('th_towns',{})||{};all[tw.code]=tw;const keep=Object.values(all).sort((a,b)=>b.at-a.at).slice(0,4);store.trySet('th_towns',Object.fromEntries(keep.map(t=>[t.code,t])))}catch(e){}}
setInterval(()=>{if(game.mode==='play')cacheTown()},20000);
export function loadTitleTown(){const tw=store.get<any>('th_town',null);if(!tw||tw.seed==null)return false;
 try{loadIsland({code:tw.code,name:tw.name,seed:tw.seed,items:[],title:true},true);setRoles(tw.owner,tw.members||[]);setCivic(tw.civic||{});return true}catch(e){console.warn('title town',e);return false}}
export function loadIsland(is: any,demo?: boolean,area?: {id:string;doc:any;test?:boolean}|null){if(!demo)closeChart();/* somewhere real: the chart stops drawing the others */clearCrew();if(AREA.on)clearArea();view.yaw=view.inYaw=0;view.inS=null;view.tilt=0;/* a new island starts in the usual view */if(game.indoor)leaveHome(true,true);if(!demo)switchKit(is.code);game.island=is;cancelPlacing();if(area)setArea(area.id,area.doc,!!area.test);buildIsland(is.seed);if(area){/* Thomas stays home, and so do building permits */if(game.thomas){scene.remove(game.thomas.c.g);game.thomas=null}$('#thBub').classList.add('hide');if(isPermit(game.P.eq)||game.P.eq==='sign'||game.P.eq==='house')game.P.eq=null}else makeThomas(is.seed);loadSigns(area?[]:is.items);for(const b of game.bots)scene.remove(b.c.g);game.bots=[];game.party=[]}
export function enter(is: any,joining?: boolean){$('#title').classList.add('hide');is.last=Date.now();DB.putIsland(is);loadIsland(is);
 if(joining){const r=mulberry(hash(is.code)+1);addBot(pick(r,FRIENDS),randomApp(r),true);game.party[0].joined!-=99999}
 game.party.push({id:game.P.id,you:true,joined:Date.now()});DB.session(is.code,'join',game.P.username||'new player');
 setRoles(is.owner==='remote'?'remote':is.owner||game.P.id,is.members?Object.values(is.members):[]);setCivic(is.civic||{});tellWins();
 if(joining)setTimeout(()=>toast(game.party[0].name+' is hosting. Say hi!'),400);
 makeMe();
 if(!game.P.visited[is.code]||!game.P.username)intro();else{toSpawn();toast('Back on '+is.name);startPlay()}}
/** What stays behind when you leave an island, however you go. */
export function packUp(){cacheTown();endHallLocal(true);for(const k of['house','townhall']){const i=game.P.inv.indexOf(k);if(i>=0)game.P.inv[i]=null}if(game.P.eq)game.P.eq=null;store.set('th_player',game.P)}
export function leaveIsland(){if(AREA.test&&AREA.leave){AREA.leave();return}packUp();if(NET.on){NET.statT=0;NET.stats();NET.close();game.island!.last=Date.now();DB.putIsland({...game.island,items:[]});game.island=null;game.hostId=null;if(game.me){scene.remove(game.me.c.g);game.me=null}for(const b of game.bots)scene.remove(b.c.g);game.bots=[];game.party=[];return showTitle()}const others=game.party.filter(p=>!p.you);DB.session(game.island!.code,'leave',game.P.username);
 if(!others.length)DB.op('Islands','snapshot',{island_code:game.island!.code,players_online:0});
 save('leave',true);game.island!.last=Date.now();DB.putIsland(game.island);game.island=null;if(game.me){scene.remove(game.me.c.g);game.me=null}showTitle()}
