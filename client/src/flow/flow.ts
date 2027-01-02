/* Game flow (phase 2 split from main.ts, code moved verbatim): title screen, starting, joining and leaving islands. */
import { tGhost } from '../world/permits';
import { ISLE, TEST, endTest, handBack, isleOf, putOn, wholeOf } from '../core/onekit';
import { $, hash, esc, $$ } from '../core/util';
import { sticks } from '../core/input';
import { game } from '../core/state';
import { checkMail } from '../world/rooms';
import { loadTitleTown, loadIsland, enter } from './titletown';
import { showCrew } from '../world/crew';
import { openChart, closeChart } from '../ui/seachart';
import { knownFace } from '../ui/customizer';
import { store } from '../save/store';
import { islandName } from '../world/names';
import { INV_ALL, WORLD_EPOCH, giveSword, toldMoved } from '../save/profile';
import { tidyCarry } from '../core/tools';
import { refreshHPMax } from '../ui/traits';
import { DB } from '../save/db';
import { toggleEmotes } from '../entities/emotes';
import { renderHUD } from '../net/party';
import { cancelPlacing, startPlacing } from '../world/signs';
import { WEAR_DEF, closet } from '../entities/appearance';
import { freeSlot, toggleBag, renderEq, renderBag, renderBagIcon, clearBagDrag } from '../ui/inventory';
import { says } from '../ui/chat';
import { toast } from '../entities/critters';
import { closeMap } from '../ui/islandmap';
import { openModal, closeModals } from '../ui/modals';
import { NET, joinOnline } from '../net/room';
import { ISLES, askIsles, forgetIsles, mainIsle, myCodes, whoIs } from '../net/isles';
import type { Kit } from '../core/types';
import { titleShown } from '../area/explore';
import { haptic } from '../ui/tactile';
import { clearIntro } from './intro';
import { beforeSignIn, cloudBye, cloudSync } from '../save/cloud';

/* ---------- flow ---------- */
export function hideGameUI(){cancelPlacing();clearBagDrag();if(typeof tGhost!=='undefined'&&tGhost)tGhost.g.visible=false;$('#bRot').classList.add('hide');closeMap();toggleBag(false);toggleEmotes(false);['#hud','#side','#act','#tools','#eqChip','#clock','#bubble','#chatBar'].forEach(s=>$(s).classList.add('hide'));for(const s of says)s.d.remove();says.length=0;sticks.L=null;$('#stickL').classList.add('hide')}
export function startPlay(){game.mode='play';toldMoved(n=>setTimeout(()=>toast('Your things from all your islands are together now. '+(n>1?n+' of them are':'One of them is')+' in the chest in your house.'),2500));checkMail();['#hud','#side','#tools','#clock'].forEach(s=>$(s).classList.remove('hide'));renderHUD();renderEq();if(game.P.eq==='sign')startPlacing(true)}
export const signedIn=()=>NET.on?!!(NET.token&&game.P.username):!!game.P.username;
/* an old page left open on a phone (hamilton's playtest: a friend had no bridges and an empty Thomas home) checks for a newer version:
   on the title screen it reloads at once, during play it says so once */
export const MY_VER=(()=>{const e=document.getElementById('ver');return e?e.textContent.trim():''})();
export let verTold=false;
export function verCheck(){if(!NET.on||!MY_VER)return;fetch('/?vc='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{const m=/<div id="ver">([^<]*)/.exec(t||'');if(!m||m[1].trim()===MY_VER)return;
 if(game.mode==='title'&&!rowing)location.reload();else if(!verTold){verTold=true;toast('A new version of Tidehollow is ready. Leave the island to update.')}}).catch(()=>{})}
setInterval(verCheck,5*60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')verCheck()});
export function showTitle(){game.mode='title';clearIntro();titleShown();setTimeout(verCheck,300);rowFree();hideGameUI();$('#title').classList.remove('hide');$('#gid').textContent=NET.on?'':'(offline demo)';
 closeChart();townUp();
 const inn=signedIn();$('#signs').classList.toggle('out',!inn);chart=false;panel(null);
 if(!inn){showAcct();return showCrew()}
 forgetIsles(); void cloudSync();
 $('#acctName').textContent=$('#meName').textContent=game.P.username;const face=knownFace(game.P.app);$('#bMe').classList.toggle('noface',!face);if(face)$<HTMLImageElement>('#meFace').src=face;
 renderIsles();void freshIsles();showCrew()}
/** The menu's own town: the last one you played. */
function townUp(){if(!game.island&&!loadTitleTown())loadIsland({code:'DEMO',name:'',seed:hash('demo'+Date.now()%7),items:[],title:true},true)}
/* the menu's buttons, or one card in their place. The sea chart (recentWrap) fills the screen, and cards opened from it lie on top */
let chart=false;const PLAY_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>';
const PANELS=['tNew','tAcct','tMe'];
export function panel(id: string|null){for(const p of PANELS)$('#'+p).classList.toggle('hide',p!==id);const was=chart;if(id==='recentWrap')chart=true;const card=!!id&&id!=='recentWrap';$('#tcard').classList.toggle('hide',!card);$('#signs').classList.toggle('hide',!!id||chart);
 $('#recentWrap').classList.toggle('hide',!chart);$('#title').classList.toggle('charted',chart);$('#title').classList.toggle('carded',card);if(chart&&!was)void openChart(()=>rowing,chartHome)}
/** Closes a card: back to the chart if it was opened there, or to the menu. */
const cardBack=()=>panel(chart?'recentWrap':null);
function chartBack(){chart=false;const put=closeChart();panel(null);if(put){townUp();showCrew()}}
/** After an island leaves the list: back to the list, if there's any of it left. */
function showIsles(){showTitle();if(signedIn())panel('recentWrap')}
export const TRASH_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/></svg>';
/* The Islands menu (hamilton 2027-01-02): your own island, and every other one somebody is on right now. Nothing to type in, and nothing to keep. */
let drawn='';
function renderIsles(){if(rowing)return;const mine=mainIsle(),live=ISLES.live,there=mine&&live.find(i=>i.code===mine.code),rest=live.filter(i=>i.code!==mine?.code),all=[...(mine?[{...mine,n:0,who:[],...there,own:true}]:[]),...rest];
 const say=(i: any)=>!NET.on||!ISLES.asked?'Your island':i.own&&!there?ISLES.open?'Your island':'All 4 spots taken':i.n+'/'+ISLES.max+' · '+whoIs(i);
 const shut=(i: any)=>i.own&&!there?NET.on&&ISLES.asked&&!ISLES.open:i.n>=ISLES.max,sig=all.map(i=>i.code+i.name).join('|');
 if(sig!==drawn||!$('#recent').childElementCount){drawn=sig;
  $('#recent').innerHTML=all.map((i,n)=>`<div class="isle${n?'':' big'}" data-isle="${esc(i.code)}" data-seed="${+i.seed||0}"><canvas aria-hidden="true"></canvas><div class="itag"><button data-code="${esc(i.code)}">${n?'':PLAY_SVG}<span>${esc(i.name)}</span><small class="live"></small></button>${i.own?`<button class="idel" data-del="${esc(i.code)}" aria-label="Delete ${esc(i.name)}" title="Delete">${TRASH_SVG}</button>`:''}</div></div>`).join('');
  if(chart)void openChart(()=>rowing,chartHome)}
 for(const i of all){const b=document.querySelector<HTMLElement>(`#recent [data-code="${i.code}"]`);if(!b)continue;const l=b.querySelector<HTMLElement>('.live')!;l.textContent=say(i);l.classList.toggle('on',i.n>0);b.classList.toggle('shut',shut(i))}
 $('#cNew').classList.toggle('hide',!!mine||(NET.on&&!ISLES.asked));
 $('#cNone').classList.toggle('hide',!!all.length);$('#cNone').textContent=NET.on&&!ISLES.asked?'Looking for islands…':'No islands are open right now. Start your own!';$('#cShip').classList.toggle('hide',!all.length);$('#cRoute').classList.toggle('hide',!all.length);
 const k=live.length;$('#islesInfo').textContent=!NET.on?'Play your island':!ISLES.asked?'Looking for islands…':k?k+(k>1?' islands are':' island is')+' open now':mine?'Play '+mine.name:'Start your own';}
/** Asks the server again, and shows it if the menu is still up. */
async function freshIsles(){if(NET.on&&signedIn())try{await askIsles()}catch(e: any){}if(game.mode==='title')renderIsles()}
setInterval(()=>{if(chart&&game.mode==='title'&&!rowing&&!document.hidden)void freshIsles()},6000);
const chartHome=()=>{townUp();showCrew()};
/* trash: your own island is deleted for everyone (kept in an admin-only archive); someone else's just leaves your list */
game.delCode=null;
game.delFn=null;
export function openDelBox(o: any){game.delCode=null;game.delFn=o.fn;$('#dTitle').textContent=o.title;$('#dWarn').classList.remove('hide');$('#dWarn').textContent=o.warn;$('#dTxt').classList.add('hide');$('#dGo').textContent=o.go;$('#dErr').textContent='';$<HTMLButtonElement>('#dGo').disabled=false;openModal('mDel')}
export function askDelete(code: string){const i=DB.islands()[code];if(!i)return;game.delCode=code;game.delFn=null;$('#dWarn').innerHTML='<b>This can\'t be undone.</b> <span id="dWarnName"></span> will be deleted for everyone: every house, and everything built or left there, goes with it. Anyone on the island right now is sent home, and nobody can visit it again.';const own=i.owner&&(i.owner===NET.pid||i.owner===game.P.id);$('#dTitle').textContent=(own?'Delete ':'Remove ')+i.name+'?';
 $('#dWarn').classList.toggle('hide',!own);$('#dTxt').classList.toggle('hide',own);$('#dTxt').textContent=own?'':'It disappears from your list, but the island stays.';$('#dWarnName').textContent=i.name;$('#dGo').textContent=own?'Delete forever':'Remove';$('#dErr').textContent='';$<HTMLButtonElement>('#dGo').disabled=false;openModal('mDel')}
$('#dKeep').onclick=()=>{game.delCode=null;game.delFn=null;closeModals()};
/* the server takes a few seconds to delete an island: say so the moment it's asked, and hold the box shut until it answers (hamilton) */
let deleting=false;
function delBusy(name: string|null){deleting=!!name;const m=$('#mDel');m.classList.toggle('busy',deleting);m.classList.toggle('keep',deleting);$('#dBusy').classList.toggle('hide',!deleting);$('#dBusy span').textContent=name?'Deleting '+name+'. This can take a few seconds…':'';
 $<HTMLButtonElement>('#dGo').disabled=$<HTMLButtonElement>('#dKeep').disabled=deleting;if(deleting)$('#dGo').textContent='Deleting…'}
$('#dGo').onclick=async()=>{if(deleting)return;if(game.delFn){const f=game.delFn;game.delFn=null;closeModals();f();return}const code=game.delCode,i=code&&DB.islands()[code];if(!i)return closeModals();const own=i.owner&&(i.owner===NET.pid||i.owner===game.P.id);
 if(own&&NET.on){$('#dErr').textContent='';delBusy(i.name);const seen=new Promise(r=>setTimeout(r,600));/* long enough to read, however quick the answer */
  try{await NET.api('/api/island/'+encodeURIComponent(code)+'/delete',{token:NET.token});await seen;delBusy(null)}catch(e: any){await seen;delBusy(null);$('#dGo').textContent='Try again';haptic();
  if(!signedIn())return closeModals();
  if(e.message==='not_mayor'){DB.dropIsland(code);forgetIsles();closeModals();toast('Only the mayor can delete '+i.name+'. It\'s off your list.');return showIsles()}
  $('#dErr').textContent=e.message==='sheet_update_needed'?'Deleting islands isn\'t switched on yet. Try again later.':'Could not delete it: '+e.message;return}}
 DB.dropIsland(code);game.delCode=null;closeModals();haptic();toast(own?i.name+' was deleted':i.name+' is off your list');showIsles()};
// Account first: nobody reaches the island menu without one.
export function showAcct(){panel('tAcct');$('#aErr').textContent='';
 const google=NET.on&&NET.gcid&&!NET.token;
 $('#gWrap').classList.toggle('hide',!google);$('#aNameWrap').classList.toggle('hide',!!google);
 $('#aTitle').textContent=NET.token?'Pick a username':'Create your account';
 $('#aTxt').textContent=google?'Sign in with Google to keep your character and islands safe. You pick a username next.':'Pick a username. Friends see it above your head, and you can change it later from your passport.';
 $<HTMLButtonElement>('#bAcct').textContent=NET.token?'Continue':'Create account';$<HTMLInputElement>('#aName').value=game.P.username&&game.P.username.trim()?game.P.username:'';
 if(google)loadGoogle()}
export function loadGoogle(){if(window.google&&google.accounts&&google.accounts.id)return renderGoogle();if((loadGoogle as any).busy)return;(loadGoogle as any).busy=true;
 const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=()=>{(loadGoogle as any).busy=false;renderGoogle()};
 sc.onerror=()=>{(loadGoogle as any).busy=false;$('#aErr').textContent='Google sign-in could not load. Check your connection and try again.'};document.head.appendChild(sc)}
export function renderGoogle(){google.accounts.id.initialize({client_id:NET.gcid,callback:async (r: any)=>{$('#aErr').textContent='Signing in…';
  try{const d=await NET.api('/api/auth',{credential:r.credential,epoch:WORLD_EPOCH});beforeSignIn();NET.startSession(d);await cloudSync(10000);$('#aErr').textContent='';showTitle()}catch(e: any){$('#aErr').textContent='Sign-in did not work: '+e.message}}});
 $('#gBtn').innerHTML='';google.accounts.id.renderButton($('#gBtn'),{theme:'filled_blue',size:'large',shape:'pill',text:'continue_with',width:260})}
$('#aName').addEventListener('input',e=>{const v=(e.target as HTMLInputElement).value.replace(/[^\w ]/g,'').slice(0,14);if(v!==(e.target as HTMLInputElement).value)(e.target as HTMLInputElement).value=v});
$('#aName').addEventListener('keydown',e=>{if(e.key==='Enter')$<HTMLButtonElement>('#bAcct').click()});
$<HTMLButtonElement>('#bAcct').onclick=async()=>{const u=$<HTMLInputElement>('#aName').value.trim();if(u.length<2){$('#aErr').textContent='Usernames need at least 2 letters or numbers.';return}
 const b=$<HTMLButtonElement>('#bAcct');b.disabled=true;$('#aErr').textContent='';
 try{if(NET.on){if(!NET.token)NET.startSession(await NET.api('/api/login',{guest_id:game.P.id,epoch:WORLD_EPOCH}));await NET.api('/api/profile',{token:NET.token,username:u,app:game.P.app})}
  game.P.username=u;NET.saveSess();DB.savePlayer(game.P,'account');$('#aName').blur();showTitle()}
 catch(e: any){$('#aErr').textContent='Could not create the account: '+e.message}finally{b.disabled=false}};
$('#bMeSet').onclick=()=>$('#bSettings').click();/* the same settings as in your passport */
$('#bOut').onclick=async()=>{const b=$<HTMLButtonElement>('#bOut');b.disabled=true;await cloudBye();b.disabled=false;NET.signOut();showTitle()};
/* loading an island: one tap only, and the button says Rowing… until you're there (hamilton) */
export let rowing=false;
export function rowLock(b: any){rowing=true;b.dataset.txt=b.dataset.txt||b.innerHTML;b.classList.add('rowing');b.innerHTML='<span>Rowing…</span>';$$<HTMLButtonElement>('#recentWrap button,#signs button').forEach(x=>x.disabled=true)}
export function rowFree(){rowing=false;$$<HTMLButtonElement>('#recentWrap button,#signs button').forEach(x=>{x.disabled=false;x.classList.remove('rowing');if(x.dataset.txt){x.innerHTML=x.dataset.txt;x.removeAttribute('data-txt')}})}
export function rowGo(b: HTMLElement,fn: ((value: void) => void | PromiseLike<void>) | null | undefined){if(rowing)return;rowLock(b);Promise.resolve().then(fn).catch(()=>{}).finally(()=>{if(game.mode==='title'&&!NET.ws)rowFree();else setTimeout(()=>{if(game.mode==='title')rowFree()},6000)})}
const row=(b: HTMLElement)=>{const c=b.dataset.code!;rowGo(b,()=>NET.on?joinOnline(c):enter(DB.getIsland(c),false))};
$('#bIsles').onclick=()=>{panel('recentWrap');void freshIsles()};
$('#bMe').onclick=()=>$('#tMe').classList.contains('hide')?panel('tMe'):cardBack();
$('#recent').addEventListener('click',e=>{if(rowing)return;const d=(e.target as Element).closest<HTMLElement>('[data-del]');if(d){askDelete(d.dataset.del!);return}const b=(e.target as Element).closest('.isle')?.querySelector<HTMLElement>('[data-code]');/* the island itself is a button too */if(!b)return;
 if(b.classList.contains('shut')){haptic();toast(b.dataset.code===mainIsle()?.code?'Four islands are open already. Yours can open as soon as one of them closes. Until then, hop over to one of those!':'That island is full right now');return}row(b)});
$('#cNew').onclick=()=>{panel('tNew');$<HTMLInputElement>('#iName').value=islandName(Math.random)};$('#cMaker').onclick=()=>{chartBack();$('#bMaker').click()};$('#cBack').onclick=chartBack;
$('#bDice').onclick=()=>{$<HTMLInputElement>('#iName').value=islandName(Math.random)};
$$('#tcard [data-back]').forEach(b=>b.onclick=cardBack);
/* a tap outside a card closes it and does nothing else. Not the account card (there's nothing behind it yet), nor while an island is loading */
$('#title').addEventListener('click',e=>{if($('#tcard').classList.contains('hide')||!$('#tAcct').classList.contains('hide')||(e.target as Element).closest('#tcard,#bMe'))return;e.stopPropagation();e.preventDefault();if(!rowing&&!$<HTMLButtonElement>('#bCreate').disabled)cardBack()},true);
$<HTMLButtonElement>('#bCreate').onclick=async()=>{const n=$<HTMLInputElement>('#iName').value.trim().slice(0,20)||islandName(Math.random);
 if(!NET.on)return enter(DB.createIsland(n,game.P.id),false);
 const b=$<HTMLButtonElement>('#bCreate');b.disabled=true;b.textContent='Setting sail…';
 try{const r=await NET.api('/api/island',{name:n,token:NET.token,mine:myCodes()});DB.putIsland({code:r.island_code,name:r.name,seed:r.seed,owner:NET.pid,created:Date.now(),items:[]});store.set('th_main',r.island_code);NET.connect(r.island_code,r.name)}
 catch(e: any){if(e.message==='have_island'){toast('You already have an island');showIsles()}else toast('Could not create the island: '+e.message)}finally{b.disabled=false;b.textContent='Set sail'}};
/* you keep your level, things, clothes and unlocks wherever you go, and what you earn comes home with you (hamilton 2026-12-30). Only what
   belongs to an island is swapped as you land: core/onekit.ts has the list. Permits go back in your pockets on the island they're from */
export function switchKit(code: string){const P=game.P;if(!code||P.kitCode===code)return;P.kits=P.kits||{};
 endTest(P,INV_ALL);
 if(code===TEST){P.mine={kit:wholeOf(P),at:P.kitCode||null};putOn(P,P.kits[TEST],INV_ALL);P.kitCode=TEST}
 else if(P.kitCode!==code){
  if(P.kitCode){const b=handBack(P.inv);P.kits[P.kitCode]={...isleOf(P),papers:b.papers};P.inv=b.inv}
  const k=P.kits[code];if(k||P.kitCode)for(const n of ISLE)(P as Record<keyof Kit, unknown>)[n]=k?.[n]??null;
  for(const q of P.papers||[]){const i=freeSlot();if(i>=0&&!P.inv.includes(q))P.inv[i]=q}P.papers=null;P.kitCode=code}
 tidyCarry(P);if(P.eq&&!P.inv.includes(P.eq))P.eq=null;P.app.pack=P.pack||null;
 for(const sl of Object.keys(WEAR_DEF)){const own=closet(game.P,sl);if(game.P.app[sl]&&!own.includes(game.P.app[sl]))game.P.app[sl]=WEAR_DEF[sl]}/* take off anything you don't own */game.P.newI=game.P.newI||[];game.invSnap=null;refreshHPMax();store.set('th_player',game.P);giveSword();renderBag();renderBagIcon()}
