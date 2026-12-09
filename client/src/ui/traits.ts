// Player traits: HP, STR, DEX, ACCURACY and LUCK, raised with skill points (one per level gained). Opened from the
// passport, next to Customize character; the passport's details make way for the traits while it's open. Points are
// staged first (+1, or take them back), then spent for good after a confirm. Closing with points staged asks first.
import { game } from '../core/state';
import { $ } from '../core/util';
import { save } from '../save/profile';
import { renderHUD } from '../net/party';
import { tapSound } from '../audio/sound';
import { toast } from '../entities/critters';

export const HP_PER=10;
export const TRAITS: {k:string;name:string;what:string;icon:string}[]=[
 {k:'hp',name:'HP',what:'+'+HP_PER+' max health',icon:'<svg viewBox="0 0 32 32"><path d="M16 27C9 22 4 17.5 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 5.5-5 10-12 15z" fill="#ff4d5e" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 11a3 3 0 0 1 3-3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>'},
 {k:'str',name:'STR',what:'+2 sword damage',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round"><path d="M11 11a5 5 0 0 1 10 0" fill="none"/><path d="M7 14h18l-2 13H9z" fill="#5b6b8c"/><circle cx="16" cy="20" r="2.2" fill="#dfe6f3" stroke="none"/></svg>'},
 {k:'dex',name:'DEX',what:'swings use less energy',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="M5 22C9 10 18 6 28 6c-3 4-6 6-10 7 3 0 6-1 8-2-3 5-8 8-14 9 2 0 4 0 6-1-4 3-9 4-13 3z" fill="#4fb6ff"/><path d="M5 22l7-7" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/></svg>'},
 {k:'acc',name:'ACCURACY',what:'+3% crits, fewer dodges',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3"><circle cx="16" cy="16" r="11" fill="#fff7e8"/><circle cx="16" cy="16" r="7" fill="#ff8fa8"/><circle cx="16" cy="16" r="3" fill="#e8505b"/></svg>'},
 {k:'luck',name:'LUCK',what:'+10% XP, more fruit',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round"><circle cx="11.5" cy="11.5" r="5" fill="#6bd968"/><circle cx="20.5" cy="11.5" r="5" fill="#6bd968"/><circle cx="11.5" cy="20.5" r="5" fill="#6bd968"/><circle cx="20.5" cy="20.5" r="5" fill="#6bd968"/><path d="M16 16l5 11" fill="none" stroke-linecap="round"/></svg>'}];

/** Points spent on a trait, for good. */
export const tr=(k: string)=>((game.P.tr||{})[k]|0);
const spent=()=>TRAITS.reduce((s,t)=>s+tr(t.k),0);
/** Skill points earned and not yet spent: one per level past the first. */
export const spFree=()=>Math.max(0,(game.P.level|0)-1-spent());
export const hpMaxOf=()=>100+HP_PER*tr('hp');
game.P.tr=game.P.tr||{};game.P.hpMax=hpMaxOf();

const stage: Record<string,number>={};
const staged=()=>TRAITS.reduce((s,t)=>s+(stage[t.k]|0),0);
let mode: 'edit'|'confirm'|'guard'='edit',open=false;
const ARROW='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2 3 8h3v6h4V8h3z" fill="#2ec4b6" stroke="#3a2342" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const UNDO='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5H4v4"/><path d="M4.5 9A8 8 0 1 1 6 17"/></svg>';
function render(){const el=$('#pTr'),free=spFree()-staged(),n=staged();
 el.innerHTML=`<div class="trHead">${ARROW}<span>Points</span><b>${free}</b></div>`+TRAITS.map(t=>{const v=tr(t.k),s=stage[t.k]|0;
  return`<div class="trRow"><div class="trIc">${t.icon}</div><div class="trBar" title="${t.what}"><span class="trN">${t.name}</span><b>${v+s}${s?`<em>+${s}</em>`:''}</b><small>${t.what}</small></div>`+
   `<button class="trAdd" type="button" data-add="${t.k}" ${free>0?'':'disabled'} aria-label="Add a point to ${t.name}">+1</button><button class="trUndo" type="button" data-undo="${t.k}" ${s?'':'disabled'} aria-label="Take back the points added to ${t.name}">${UNDO}</button></div>`}).join('')+
  `<div class="trFoot">${mode==='edit'?`<button class="btn ghost" type="button" data-tr="back">Back</button><button class="btn sun" type="button" data-tr="ask" ${n?'':'disabled'}>Spend ${n||''} point${n===1?'':'s'}</button>`:
   `<p>${mode==='guard'?`You have ${n} point${n===1?'':'s'} ready to spend.`:`Spend ${n} point${n===1?'':'s'}?`} This can't be undone.</p><button class="btn ghost" type="button" data-tr="${mode==='guard'?'discard':'cancel'}">${mode==='guard'?'Discard':'Not yet'}</button><button class="btn sun" type="button" data-tr="spend">Spend</button>`}</div>`;
 renderTraitDot()}
/** The new-points dot on the Player traits button (the HUD's passport card gets one in renderHUD). */
export function renderTraitDot(){const b=$('#pTraits');if(!b)return;let d=b.querySelector('.nb');if(spFree()>0&&!d){d=document.createElement('i');d.className='nb';b.append(d)}else if(spFree()<=0&&d)d.remove()}
function show(on: boolean){open=on;mode='edit';$('#pTraits').classList.toggle('on',on);$('.pinfo').classList.toggle('tron',on);for(const k in stage)stage[k]=0;$('#pTr').classList.toggle('hide',!on);$('.pinfo dl').classList.toggle('hide',on);$('#pActs').classList.toggle('hide',on);$('#pFriend').classList.toggle('hide',on);if(on)render()}
/** Called whenever the passport opens: it always starts on the details. */
export function resetTraits(){if(open)show(false);renderTraitDot()}
function spend(){const n=staged();if(!n)return;if(n>spFree()){toast('Not enough points');return}const P=game.P;P.tr=P.tr||{};let addHP=0;
 for(const t of TRAITS){const s=stage[t.k]|0;if(s){P.tr[t.k]=(P.tr[t.k]|0)+s;if(t.k==='hp')addHP+=s*HP_PER}stage[t.k]=0}
 const was=P.hpMax||100;P.hpMax=hpMaxOf();P.hp=Math.min(P.hpMax,(P.hp??was)+addHP);save('traits',true);renderHUD();tapSound();toast(n===1?'Point spent':n+' points spent');mode='edit';render()}
$('#pTraits').addEventListener('click',()=>show(!open));
$('#pTr').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLButtonElement>('button');if(!b||b.disabled)return;
 if(b.dataset.add){if(spFree()-staged()>0){stage[b.dataset.add]=(stage[b.dataset.add]|0)+1;tapSound();mode='edit';render()}return}
 if(b.dataset.undo){stage[b.dataset.undo]=0;mode='edit';render();return}
 const a=b.dataset.tr;if(a==='back'){if(staged()){mode='guard';render()}else show(false)}else if(a==='ask'){mode='confirm';render()}else if(a==='cancel'){mode='edit';render()}
 else if(a==='discard'){show(false)}else if(a==='spend'){spend()}});
/* closing the passport (a tap outside it, or leaving for another screen) with points staged: confirm first */
const blocked=(e: Event)=>{if(!open||!staged()||$('#mPass').classList.contains('hide'))return false;const t=e.target as Element;
 return !t.closest('.card.pass')||!!t.closest('#pCustom,#bSet,#bAdmin')};
for(const ev of ['pointerdown','click'])document.addEventListener(ev,e=>{if(blocked(e)){e.stopImmediatePropagation();e.preventDefault();if(mode!=='guard'){mode='guard';render()}}},true);
