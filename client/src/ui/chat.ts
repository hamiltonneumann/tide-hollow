/* Chat (phase 2 split from main.ts, code moved verbatim): what you say floats above your head. */
import * as THREE from 'three';
import { game } from '../core/state';
import { gibberish } from '../audio/sound';
import { myId } from '../town/roles';
import { thHL, catStep, turnTo, islandFact, smallTalk } from '../entities/thomas';
import { $ } from '../core/util';
import { V2 } from '../camera/camera';
import { V } from '../entities/critters';
import { cam, cv } from '../render/scene';
import { gW, gH } from '../core/screen';
import { gp } from '../core/keys';
import { NET } from '../net/room';
import { renderEmotes } from '../entities/emotes';
import { target } from '../entities/player';
import { askFolk } from '../town/villagers';
import { bagOpen, toggleBag } from './inventory';
import { place, type Screen } from './sayplace';
import type { LocalPlayer, Member, ThomasState } from '../core/types';

/* ---------- jump style ---------- */

/* ---------- chat: what you say floats above your head ---------- */
export const says: any[]=[];
/* the speaker's name sits on a pill at the bubble's top-left corner, in the colour of their top */
export function namePill(name: string,col: string){const b=document.createElement('b');b.className='snm';b.textContent=name;col=col||'#ffc93c';b.style.background=col;
 const c=new THREE.Color(col),l=.2126*c.r+.7152*c.g+.0722*c.b;b.style.color=l>.45?'#3a2342':'#fff';return b}
export function speakerName(who: any){return String((who===game.me?game.P.username:who.name||who.c.name)||'').trim()}
/* one text box each (hamilton 2026-12-26): a conversation has the big bubble (#bubble), everything else floats over a head, and nobody has both at once */
let big: {c: any;end?: () => void}|null=null;
/** Takes away what's floating over somebody's head. */
export function hushOver(c: any){for(let i=says.length-1;i>=0;i--)if(says[i].who.c===c){says[i].d.remove();says.splice(i,1)}}
/** Whoever this is has the big bubble now. end closes that conversation if they say something else; without it, what they're telling you comes first and the something else is dropped. */
export function bigTalk(c: any,end?: () => void){$('#bubble').classList.remove('pick');hushOver(c);big={c,end}}
/** Words with the ones between _ and _ lit up. */
export function hlWords(text: string){const f=document.createDocumentFragment();text.split('_').forEach((t,i)=>{if(i%2){const e=document.createElement('span');e.className='hlW';e.textContent=t;f.append(e)}else f.append(t)});return f}
/** lit: the text has words to light up (hlWords). Never for what players type. */
export function sayOver(who: any,text: any,max?: number,lit=false){text=String(text||'').replace(/\s+/g,' ').trim().slice(0,max||80);if(!text||!who||!who.c)return;if(big&&big.c===who.c&&!$('#bubble').classList.contains('hide')){if(!big.end)return;big.end()}if(who===game.thomas&&text!=='...')gibberish(text,who.pos.x,who.pos.z);
 hushOver(who.c);
 if(game.hall&&game.hall.phase==='meet'&&(who===game.me?myId():who.id)===game.hall.floor)game.hall.talk=Math.min(6,2+text.length*.06);/* everyone nods along */
 const d=document.createElement('div');d.className='say';const nm=speakerName(who);if(nm){d.classList.add('named');const pill=namePill(nm,who===game.me?game.P.app.topC:(who.app&&who.app.topC)||who.c.shirt);if((who===game.me?game.P.app:who.app)?.plate)pill.classList.add('gold');d.append(pill)}const tx=document.createElement('span');if(who===game.thomas)tx.append(thHL(text));else if(lit)tx.append(hlWords(text));else tx.textContent=text;d.append(tx);$('#says').appendChild(d);says.push({who,d,life:Math.min(9,3.5+text.length*.08),n:0})}
export function updateSays(dt: number){for(let i=says.length-1;i>=0;i--){const s=says[i];s.life-=dt;const c=s.who.c;
 if(s.life<=0||!c||!c.g.parent){s.d.remove();says.splice(i,1);continue}
 s.d.style.opacity=Math.min(1,s.life*2);c.head.getWorldPosition(V2);const ppm=gH()/2/Math.tan(cam.fov*Math.PI/360)/Math.max(1,V2.distanceTo(cam.position)),up=(y: number)=>{V.set(V2.x,V2.y+y,V2.z).project(cam);return(-V.y*.5+.5)*gH()},over=up(1.05),y=up(.17);s.d.style.display=V.z>1?'none':'';if(V.z>1)continue;
 if(!s.w||!(s.n=(s.n+1)%30)){s.w=s.d.offsetWidth;s.h=s.d.offsetHeight;s.scr=corners()}/* reading sizes is slow: now and then will do */
 const q=place({x:(V.x*.5+.5)*gW(),y,over:over-8,r:.5*ppm*c.g.scale.y},s.w,s.h,s.scr,s.tail);s.tail=q.tail;s.d.classList.toggle('byL',q.tail==='left');s.d.classList.toggle('byR',q.tail==='right');s.d.style.setProperty('--at',q.at+'px');s.d.style.left=q.x+'px';s.d.style.top=q.y+'px'}}
/** The boxes in the top corners, which nobody's words cover: everyone's names, and the round buttons. */
function corners(): Screen{const hud=$('#hud'),me=hud.lastElementChild as HTMLElement|null,side=$('#side');let down=0;for(const e of hud.children as any)down=Math.max(down,e.offsetHeight);return{w:gW(),h:gH(),left:me?hud.offsetLeft+me.offsetLeft+me.offsetWidth:0,leftDown:me?hud.offsetTop+down:0,right:side.offsetWidth?side.offsetLeft:gW(),rightDown:side.offsetTop+side.offsetHeight}}
export function openChat(noKeys?: boolean){if(game.mode!=='play')return;if(bagOpen)toggleBag(false);renderEmotes();$('#chatBar').classList.remove('hide');corner(true);
 if(!noKeys&&!(game.touchMode||matchMedia('(pointer:coarse)').matches))setTimeout(()=>$('#chatIn').focus(),30)}
/* on phones the keyboard waits for a tap on the text box, so the emotes stay in view */
export function closeChat(){$('#chatIn').blur();$('#chatBar').classList.add('hide');corner(false)}
/* while the chat is open, the settings take its button's place in the corner (hamilton 2026-12-28) */
function corner(open: boolean){$('#bChat').classList.toggle('hide',open);$('#bChatSet').classList.toggle('hide',!open)}
$('#bChatSet').onclick=()=>{closeChat();$('#bSettings').click()};/* the passport's button: other files fill in their part of the settings when it's pressed */
$('#bChat').onclick=()=>openChat();
/* there's no X: a tap anywhere outside closes it. On the island that tap does nothing else (no swing, nothing picked up), except that a thumb on the left still starts you walking; a button outside does its job as well */
document.addEventListener('pointerdown',e=>{const t=e.target as Element;if($('#chatBar').classList.contains('hide')||t.closest('#chatBar,#bChatSet'))return;closeChat();if(t===cv&&(e.pointerType==='mouse'||gp(e).x>=gW()*.5)){e.stopImmediatePropagation();e.preventDefault()}},true);
$('#chatBar').addEventListener('submit',e=>{e.preventDefault();const t=$<HTMLInputElement>('#chatIn').value.replace(/\s+/g,' ').trim().slice(0,80);$<HTMLInputElement>('#chatIn').value='';if(t&&game.me){sayOver(game.me,t);NET.send({t:'chat',text:t});if(!askFolk(game.me,t))askThomas(t)}closeChat()});
/* talking to Thomas: say something near him and he answers (an AI on the server writes his lines); with other players close by, start with "Thomas" */
export const TH_EAR=5.5;
/* "follow me": Thomas tags along behind whoever asked for about 15 s, then goes back to his day. Every client sees the chat, so each one runs the same follow. */
export const FOLLOW_RX=/\bfollow me\b/i,FOL_YES=['Lead the way!','Right behind you!','Ooh, an adventure! Go on, go on!','Okay! But no running into the sea.','Where are we going? I love surprises!'],FOL_BYE=['Okay, I have cat things to do now!','That was fun! Back to my rounds.','My paws are tired. See you later!'];
export function wantsFollow(q: LocalPlayer | Member,t: any){const th=game.thomas;if(!th||!q||!q.pos||!FOLLOW_RX.test(t)||th.flee>0)return false;const dd=(o: LocalPlayer | Member)=>Math.hypot(o.pos.x-th.pos.x,o.pos.z-th.pos.z);if(dd(q)>TH_EAR)return false;
 const others=[game.me,...game.bots].filter(o=>o&&o!==q&&o.pos&&o.c&&o.c.g.parent&&dd(o)<TH_EAR+1.5);return !others.length||/^\s*thomas\b/i.test(t)}
export function startFollow(q: LocalPlayer | Member){const th=game.thomas!;th.fol={q,until:performance.now()/1000+15};th.c.emote=null;sayOver(th,FOL_YES[Math.floor(Math.random()*FOL_YES.length)]);th.listen=2.5}
export function followStep(th: ThomasState,dt: number){const f=th.fol;if(!f)return false;const q=f.q;if(performance.now()/1000>f.until||!q||!q.c||!q.c.g.parent||Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z)>25){th.fol=null;if(q&&q.c&&q.c.g.parent)sayOver(th,FOL_BYE[Math.floor(Math.random()*FOL_BYE.length)]);return false}
 if(th.talk>0)return false;const dx=q.pos.x-th.pos.x,dz=q.pos.z-th.pos.z,d=Math.hypot(dx,dz);th.c.emote=null;th.folMv=false;th.folSp=.6;
 if(d>1.8){catStep(th,q.pos.x-dx/d*1.4,q.pos.z-dz/d*1.4,d>4?7.6:Math.max(2.2,d*1.9),dt);th.folMv=true;th.folSp=d>4?1.2:.7}th.yaw=turnTo(th.yaw,Math.atan2(dx,dz),dt*(th.folMv?10:6));return true}
export function askThomas(t: string){const th=game.thomas;if(!th||!game.me||game.mode!=='play'||(game.hall&&game.hall.phase==='meet')||th.talk>0||th.flee>0)return;const dd=(q: LocalPlayer | Member)=>Math.hypot(q.pos.x-th.pos.x,q.pos.z-th.pos.z);if(dd(game.me)>TH_EAR)return;
 const crowd=game.bots.some(b=>b.pos&&b.c&&b.c.g.parent&&dd(b)<TH_EAR+1.5);if(crowd&&!/^\s*thomas\b/i.test(t))return;
 if(FOLLOW_RX.test(t)){if(wantsFollow(game.me,t))startFollow(game.me);return}/* handled on every client, no AI needed */
 if(NET.on&&!NET.away){if(NET.ws&&NET.ws.readyState===1)NET.send({t:'thomas',text:t,ctx:thomasCtx()});return}
 thomasHear({op:'think',id:myId()});setTimeout(()=>thomasHear({op:'say',id:myId(),text:/\?/.test(t)&&Math.random()<.5?islandFact():smallTalk((game.P.username||'').trim()||'friend')}),1200)}
/* offline demo: no AI, so he answers with his usual lines */
export function thomasCtx(){const nT=game.trees.filter(t=>Math.hypot(t.x,t.z)<29).length;return{time:($('#clock .t')||{}).textContent||'',trees:nT,palms:game.trees.length-nT,players:[game.P.username,...game.bots.map(b=>b.name||(b.c&&b.c.name))].filter(Boolean).slice(0,6)}}
export function thomasHear(m: any){const th=game.thomas;if(!th)return;const q=m.id===myId()?game.me:game.party.find(p=>p.id===m.id&&!p.you);th.listenTo=q||th.listenTo;
 if(m.op==='think'){th.listen=15;th.c.emote=null;sayOver(th,'...');const sy=says[says.length-1];if(sy&&sy.who===th){sy.life=15;sy.d.classList.add('think')}return}
 if(m.op==='say'&&m.text){sayOver(th,m.text,170);th.listen=Math.min(9,2.5+m.text.length*.06)}}
$('#chatIn').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeChat()}});
addEventListener('keydown',e=>{if((e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).tagName==='TEXTAREA'||game.paused)return;if(e.code==='Enter'&&game.mode==='play'&&!game.placing&&!target){e.preventDefault();e.stopImmediatePropagation();openChat()}},true);
