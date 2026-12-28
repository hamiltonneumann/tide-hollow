// Player traits: Health, Strength, Dexterity, Accuracy and Luck, raised with skill points (one per level gained). Five cards in a
// window of their own (hamilton 2026-12-27), opened from the passport and from the level-up moment. + and - on each card stage
// points, tapping a card shows what it gives you and what it will earn you along the bottom, and holding the Spend button down
// until it fills spends them for good. Closing with points staged asks first. Every fifth point unlocks a perk (core/perks.ts).
import { game } from '../core/state';
import { classOf } from '../core/classes';
import { $ } from '../core/util';
import { save } from '../save/profile';
import { renderHUD } from '../net/party';
import { tapSound } from '../audio/sound';
import { toast } from '../entities/critters';
import { HOLD_MS } from './hold';
import { roomFor } from './room';
import { nextPerk, perkOf, PERK_EVERY, rankAt } from '../core/perks';
import { swordStats } from '../entities/combat';
import { need, shownLv } from '../save/profile';
import { headPic } from './customizer';
import { openModal, closeModals } from './modals';
import { openMine } from './passport';
import { openRewards, rewardsNew } from './rewards';

export const HP_PER=10;
const HITS=['sword','katana','greatsword','cutlass','dual','dagger','bow'];
/** c: the card's colour. now: what this many points give, d more than you have spent. */
export const TRAITS: {k:string;name:string;c:string;now:(n:number,d:number)=>string;icon:string}[]=[
 {k:'hp',name:'Health',c:'#ff7a86',now:n=>`${100+HP_PER*n} max health`,icon:'<svg viewBox="0 0 32 32"><path d="M16 27C9 22 4 17.5 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 5.5-5 10-12 15z" fill="#ff4d5e" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 11a3 3 0 0 1 3-3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>'},
 {k:'str',name:'Strength',c:'#ffab5c',now:(_n,d)=>{const h=swordStats(HITS.includes(game.P.eq||'')?game.P.eq!:'sword').dmg;return`Hits for ${h[0]+2*d} to ${h[1]+2*d}`},icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M27 5l-1 7-11 11-5-5L21 7z" fill="#e6edf7"/><path d="M8 16l8 8M11 21l-6 6" stroke-width="4"/></svg>'},
 {k:'dex',name:'Dexterity',c:'#6cc4ff',now:n=>n?`Swings cost ${Math.min(50,4*n)}% less energy, which refills ${6*n}% faster`:'Usual energy',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="M5 22C9 10 18 6 28 6c-3 4-6 6-10 7 3 0 6-1 8-2-3 5-8 8-14 9 2 0 4 0 6-1-4 3-9 4-13 3z" fill="#4fb6ff"/><path d="M5 22l7-7" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/></svg>'},
 {k:'acc',name:'Accuracy',c:'#c79bff',now:n=>`${Math.min(60,3*n)}% critical hits${n?`, enemies dodge ${Math.min(70,5*n)}% less`:''}`,icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3"><circle cx="16" cy="16" r="11" fill="#fff7e8"/><circle cx="16" cy="16" r="7" fill="#ff8fa8"/><circle cx="16" cy="16" r="3" fill="#e8505b"/></svg>'},
 {k:'luck',name:'Luck',c:'#7fdc74',now:n=>n?`${10*n}% more XP, ${Math.min(100,8*n)}% chance of extra fruit`:'Usual XP and fruit',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round"><circle cx="11.5" cy="11.5" r="5" fill="#6bd968"/><circle cx="20.5" cy="11.5" r="5" fill="#6bd968"/><circle cx="11.5" cy="20.5" r="5" fill="#6bd968"/><circle cx="20.5" cy="20.5" r="5" fill="#6bd968"/><path d="M16 16l5 11" fill="none" stroke-linecap="round"/></svg>'}];

/** Points spent on a trait, for good. */
const spentOn=(k: string)=>((game.P.tr||{})[k]|0);
/** The head start this island's class gives a trait. */
export const clsBonus=(k: string)=>{const c=classOf(game.P.cls);return c?c.bonus[k]|0:0};
/** A trait's level: points spent plus the class's head start. */
export const tr=(k: string)=>spentOn(k)+clsBonus(k);
const spent=()=>TRAITS.reduce((s,t)=>s+spentOn(t.k),0);
/** Skill points earned and not yet spent: one per level past the first. */
export const spFree=()=>Math.max(0,(game.P.level|0)-1-spent());
export const hpMaxOf=()=>100+HP_PER*tr('hp');
game.P.tr=game.P.tr||{};game.P.hpMax=hpMaxOf();
/** Max health follows the traits (and the class, which changes from island to island). */
export function refreshHPMax(){const P=game.P,was=P.hpMax||100;P.hpMax=hpMaxOf();P.hp=Math.min(P.hpMax,(P.hp??was)+Math.max(0,P.hpMax-was))}

/** Each perk's picture. */
const PERK_PIC: Record<string,string>={hp:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M16 26C9 21 6 17 6 13a5 5 0 0 1 10-1.500A5 5 0 0 1 26 13c0 4-3 8-10 13z" fill="#ff4d5e"/><path d="M16 21v-7M12.500 17l3.500-3.500 3.500 3.500" stroke="#fff" stroke-width="2.6"/></svg>',
 str:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M27 5L15 17" stroke-width="5.500"/><path d="M27 5L15 17" stroke="#c98d5a" stroke-width="2"/><path d="M12 9l10 10-5 5L7 14z" fill="#ff9f43"/><path d="M4 20l3 1M6 27l3-3M13 29v-3" stroke-width="2.600"/></svg>',
 dex:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M25 11A10 10 0 1 0 26 18" stroke-width="6.500"/><path d="M25 11A10 10 0 1 0 26 18" stroke="#4fb6ff" stroke-width="3"/><path d="M27 4v8h-8z" fill="#4fb6ff"/></svg>',
 acc:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M18 3L7 18h7l-2 11 13-16h-8z" fill="#c58bff"/></svg>',
 luck:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M9 6h14l5 7-12 14L4 13z" fill="#6bd968"/><path d="M4 13h24M12 13l4 14 4-14-4-7z"/></svg>'};
const stage: Record<string,number>={};
const staged=()=>TRAITS.reduce((s,t)=>s+(stage[t.k]|0),0);
let mode: 'edit'|'guard'='edit',open=false,sel='hp';
const sign=(d: string)=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/></svg>`,MINUS=sign('M6 12h12'),PLUS=sign('M6 12h12M12 6v12');
const GIFT='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M6 15h20v12H6z" fill="#ff8fa8"/><path d="M4 10h24v6H4z" fill="#ff5d6c"/><path d="M16 10v17" stroke="#ffd84a" stroke-width="4"/><path d="M16 10c-7 0-8-6-4-6 3 0 4 6 4 6s1-6 4-6c4 0 3 6-4 6z" fill="#ffd84a"/></svg>';
const pts=(n: number)=>`${n} point${n===1?'':'s'}`;
/** The bar toward the next perk: points spent, then the ones you're adding, in fifths. */
function toward(v: number,s: number){const nx=nextPerk(v);if(!nx)return'<i style="width:100%"></i>';const w=100/PERK_EVERY;return`<i style="width:${nx.have*w}%"></i><i class="new" style="width:${Math.min(s,PERK_EVERY-nx.have)*w}%"></i>`}
function cardOf(t: typeof TRAITS[number],free: number){const v=tr(t.k),s=stage[t.k]|0;
 return`<div class="trCard${sel===t.k?' on':''}${s?' up':''}" data-card="${t.k}" style="--c:${t.c}"><button class="trSel" type="button" aria-pressed="${sel===t.k}" aria-label="${t.name}, ${pts(v+s)}"><span class="trIc">${t.icon}</span><b>${t.name}</b><span class="trBar">${toward(v,s)}</span></button>`+
  `<div class="trPm"><button class="trSub" type="button" data-sub="${t.k}" ${s?'':'disabled'} aria-label="Take a point back from ${t.name}">${MINUS}</button><u>${v+s}</u><button class="trAdd" type="button" data-add="${t.k}" ${free>0?'':'disabled'} aria-label="Add a point to ${t.name}">${PLUS}</button></div></div>`}
/** Points at which a trait has the most to say: with no perk yet, and with each rank of it. */
const LONGEST=[4,9,14,15];
/** What every trait could say in the two columns along the bottom. Out of sight, it keeps the window one size whichever card you pick. */
const stripRoom=()=>TRAITS.map(t=>{const p=perkOf(t.k),b=clsBonus(t.k),em=b?`<em>+${b} from your ${classOf(game.P.cls)!.name} class</em>`:'',gh=(cls: string,h: string)=>`<div class="${cls} trRoom" aria-hidden="true">${h}</div>`;
 return LONGEST.map(n=>{const r=rankAt(n),nx=nextPerk(n);return gh('trL',`<small>You have</small><b>${t.now(n,n)}</b>${r?`<p>${PERK_PIC[t.k]}<span><b>${p.n} ${r}:</b> ${p.d[r-1]}</span></p>`:''}${em}`)+
  gh('trR',`<small>Next point</small><b>${t.now(n+1,n+1)}</b>${nx?`<p>${PERK_PIC[t.k]}<span><b>${p.n} ${nx.rank} at ${nx.at}:</b> ${p.d[nx.rank-1]}</span></p>`:''}`)}).join('')}).join('');
/** Along the bottom, for the card you picked: what you have, and what more points will earn you. */
function strip(){const t=TRAITS.find(q=>q.k===sel)!,v=tr(t.k),s=stage[t.k]|0,p=perkOf(t.k),r=rankAt(v+s),nx=nextPerk(v+s),b=clsBonus(t.k);
 return`<div class="trHave trL"><small>${s?`With ${pts(s)} more`:'You have'}</small><b>${t.now(v+s,s)}</b>${r?`<p class="${r>rankAt(v)?'new':''}">${PERK_PIC[t.k]}<span><b>${p.n}${r>1?' '+r:''}:</b> ${p.d[r-1]}</span></p>`:''}${b?`<em>+${b} from your ${classOf(game.P.cls)!.name} class</em>`:''}</div>`+
  `<div class="trNext trR"><small>Next point</small><b>${t.now(v+s+1,s+1)}</b>${nx?`<p>${PERK_PIC[t.k]}<span><b>${nx.rank>1?`${p.n} ${nx.rank}`:p.n} at ${nx.at}:</b> ${p.d[nx.rank-1]}</span></p>`:''}</div>`}
function render(){const el=$('#pTr'),n=staged(),free=spFree()-n,P=game.P,xp=Math.max(0,Math.min(100,P.xp/need(P.level)*100)),go=mode==='guard',most=String(Math.max(1,P.level-1)).replace(/\d/g,'0');/* as wide as all your points would be */
 el.innerHTML=`<div class="trHead"><img alt="" src="${headPic(P.app)}"><h2>Level ${shownLv(P.level)}</h2><span class="trXp" role="img" aria-label="${Math.floor(xp)}% of the way to the next level"><i style="width:${xp}%"></i></span><button class="trRw" type="button" data-tr="rewards">${GIFT}<span>Rewards</span>${rewardsNew()?'<i class="nb"></i>':''}</button><span class="trLeft room${free>0?'':' none'}"><span><b>${free}</b> ${free===1?'point':'points'} left</span>${roomFor([most+' points left'])}</span></div>`+
  `<div class="trCards">${TRAITS.map(t=>cardOf(t,free)).join('')}</div>`+
  `<div class="trFoot">${stripRoom()}${strip()}<div class="trDo"><button class="btn ${go?'trGo':'sun'} trHold" type="button" data-tr="spend" ${n?'':'disabled'} aria-label="Hold to spend ${pts(n)}"><span class="room"><span>${n?'Hold to spend '+n:'Spend'}</span>${roomFor(['Hold to spend '+most])}</span></button><button class="btn ghost" type="button" data-tr="${go?'discard':'back'}">${go?'Discard':'Back'}</button></div></div>`;
 holdStop();renderTraitDot()}
/* Hold to confirm: the Spend button fills left to right while it's held, and spends when full. Letting go early (or
   sliding off it) empties it again. Space or Enter held down works the same on a keyboard. */
let holdB: HTMLElement|null=null,holdT0=0,holdTimer=0,holdKey='';
function holdStop(){clearTimeout(holdTimer);if(holdB&&holdB.isConnected)holdB.classList.remove('held');holdB=null;holdKey=''}
function holdStart(b: HTMLElement){holdStop();holdB=b;holdT0=performance.now();b.style.setProperty('--holdms',HOLD_MS+'ms');b.classList.add('held');
 holdTimer=window.setTimeout(()=>{const ok=!!holdB&&holdB.isConnected;holdB=null;holdKey='';if(ok)spend()},HOLD_MS)}
/** The new-points dot on the Player traits button (the HUD's passport card gets one in renderHUD). */
export function renderTraitDot(){const b=$('#pTraits');if(!b)return;let d=b.querySelector('.nb');const on=spFree()>0||rewardsNew();if(on&&!d){d=document.createElement('i');d.className='nb';b.append(d)}else if(!on&&d)d.remove()}
function show(on: boolean){open=on;mode='edit';for(const k in stage)stage[k]=0;if(on){render();openModal('mTraits')}}
/** The traits window, over whatever was open. */
export function openTraits(){if(game.mode==='play')show(true)}
/** Back where it came from: your passport. */
function leave(){show(false);closeModals();openMine()}
function spend(){const n=staged();if(!n)return;if(n>spFree()){toast('Not enough points');return}const P=game.P;P.tr=P.tr||{};let addHP=0;
 for(const t of TRAITS){const s=stage[t.k]|0;if(s){P.tr[t.k]=spentOn(t.k)+s;if(t.k==='hp')addHP+=s*HP_PER}stage[t.k]=0}
 const was=P.hpMax||100;P.hpMax=hpMaxOf();P.hp=Math.min(P.hpMax,(P.hp??was)+addHP);save('traits',true);renderHUD();tapSound();toast(n===1?'Point spent':n+' points spent');mode='edit';render();burst()}
/** Burst & Shine (hamilton): the window flashes white, a shine sweeps across in 0.33 s and 14 sparks fly out. */
export function burst(){const card=document.querySelector<HTMLElement>('.modal:not(.hide) .card.pass');if(!card)return;card.classList.remove('burst');void card.offsetWidth;card.classList.add('burst');setTimeout(()=>card.classList.remove('burst'),700);
 const r=card.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;for(let i=0;i<14;i++){const sp=document.createElement('i');sp.className='pspark';const a=i/14*Math.PI*2+Math.random()*.3,d=Math.min(r.width,r.height)*.45+Math.random()*90;
  sp.style.left=cx+'px';sp.style.top=cy+'px';sp.style.setProperty('--dx',Math.cos(a)*d+'px');sp.style.setProperty('--dy',Math.sin(a)*d+'px');sp.style.background=['#fff','#ffd84a','#7cc0ff'][i%3];document.body.appendChild(sp);setTimeout(()=>sp.remove(),750)}}
$('#pTraits').addEventListener('click',()=>openTraits());
$('#pTr').addEventListener('click',e=>{const t=e.target as Element,card=t.closest<HTMLElement>('[data-card]'),b=t.closest<HTMLButtonElement>('button');
 if(card){const k=card.dataset.card!,was=sel;sel=k;/* any tap on a card picks it, so the bottom always shows the one you're changing */
  if(b&&!b.disabled&&b.dataset.add&&spFree()-staged()>0)stage[k]=(stage[k]|0)+1;else if(b&&!b.disabled&&b.dataset.sub)stage[k]=Math.max(0,(stage[k]|0)-1);else if(was===k)return;
  tapSound();mode='edit';render();return}
 if(!b||b.disabled)return;const a=b.dataset.tr;if(a==='back'){if(staged()){mode='guard';render()}else leave()}else if(a==='discard')leave();else if(a==='rewards'){if(staged()){mode='guard';render()}else{show(false);openRewards()}}});
const holdBtn=(e: Event)=>{const b=(e.target as Element).closest<HTMLButtonElement>('[data-tr=spend]');return b&&!b.disabled?b:null};
$('#pTr').addEventListener('pointerdown',e=>{const b=holdBtn(e);if(!b||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();holdStart(b)});
document.addEventListener('pointerup',()=>{if(!holdB||holdKey)return;const quick=performance.now()-holdT0<300;holdStop();if(quick)toast('Hold it down to spend')});
document.addEventListener('pointercancel',()=>{if(holdB&&!holdKey)holdStop()});
document.addEventListener('pointermove',e=>{if(!holdB||holdKey)return;const r=holdB.getBoundingClientRect(),m=12;
 if(e.clientX<r.left-m||e.clientX>r.right+m||e.clientY<r.top-m||e.clientY>r.bottom+m)holdStop()});
$('#pTr').addEventListener('contextmenu',e=>{if(holdBtn(e))e.preventDefault()});
$('#pTr').addEventListener('keydown',e=>{const b=holdBtn(e);if(!b||(e.key!==' '&&e.key!=='Enter'))return;e.preventDefault();if(!e.repeat&&!holdB){holdStart(b);holdKey=e.key}});
document.addEventListener('keyup',e=>{if(holdKey&&e.key===holdKey)holdStop()});
/* a tap outside with points staged: confirm first */
const blocked=(e: Event)=>open&&staged()>0&&!$('#mTraits').classList.contains('hide')&&!(e.target as Element).closest('.card.pass');
for(const ev of ['pointerdown','click'])document.addEventListener(ev,e=>{if(blocked(e)){e.stopImmediatePropagation();e.preventDefault();if(mode!=='guard'){mode='guard';render()}}},true);
