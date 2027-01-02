/* Your player profile (phase 2 split from main.ts, code moved verbatim): loading and fixing the saved profile, pockets, the world reset, levels and saving. */
import { tidyStalls } from '../core/wild';
import { tidyChest } from '../core/chest';
import { tidyHaul } from '../core/haul';
import { tidyHome } from '../core/homewares';
import { ARROWS, tidyShot } from '../core/arrows';
import { tidyFinds } from '../core/finds';
import { startLife } from '../core/deeds';
import { tidyWon } from '../core/bankrewards';
import { tidyStripes } from '../core/stripes';
import { isPack, slotsOf, PACK_MAX } from '../core/packs';
import { poleOf, tidyBasket } from '../core/fish';
import { tidyWear } from '../core/wear';
import { isPermit, tidyPapers } from '../core/papers';
import { tidyRunes } from '../core/runes';
import { classOf } from '../core/classes';
import { game } from '../core/state';
import type { Profile } from '../core/types';
import { endTest, oneKit } from '../core/onekit';
import { tidyCarry } from '../core/tools';
import { ROOM } from '../world/terrain';
import { store } from './store';
import { uid } from '../core/util';
import { randomApp, fixApp } from '../entities/appearance';
import { NET } from '../net/room';
import { DB } from './db';

/* ---------- player profile ---------- */
game.roomG=null;
game.indoor=null;
/* the town hall's own room (hamilton 2026-12-07): bigger, taller, with a permit desk inside. RM is whichever room you're in */
game.hallCols=[];
game.hallG=null;
game.RM=ROOM;
/* inside a home: see the room code below */
game.P=store.get('th_player',null as unknown as Profile);
/* fresh start (hamilton 2026-12-30): every account begins again, with nothing from before: name, looks, level, money, things, islands and
   friends. Your settings and photos stay, and what the world maker hadn't saved yet (th_mk). It comes before everything else here, so
   nothing further down can bring old progress back. The server has the same number (EPOCH in server/src/lib.js): raise both together */
export const WORLD_EPOCH=3;
if((store.get('th_world',1) as number)!==WORLD_EPOCH){const was=game.P,set=was&&was.set,isles=store.get('th_islands',null);
 for(const k of['th_sess','th_islands','th_town','th_towns','th_late','th_log','th_face','th_flag','th_kits_old','th_cloud','th_aside'])store.drop(k);
 game.P={id:uid(),username:'',app:randomApp(),level:1,xp:0,visited:{},created:Date.now(),invV:4,...(set?{set}:{})} as Profile;store.set('th_player',game.P);
 if(was&&was.app)store.trySet('th_before',{epoch:WORLD_EPOCH,player:was,islands:isles});/* set aside, never read by the game: only there so a fresh start can be taken back. What it replaces is already gone, so there's room for it */
 store.set('th_world',WORLD_EPOCH)}
if(!game.P||!game.P.app){game.P={id:uid(),username:'',app:randomApp(),level:1,xp:0,visited:{},created:Date.now()} as Profile;store.set('th_player',game.P)}
delete game.P.bag;
game.P.visited=game.P.visited||{};
fixApp(game.P.app);
game.P.ward=game.P.ward||{shirt:['tee'],pants:['pants'],shoes:['sneakers'],hat:['none']};
game.P.wNew=game.P.wNew||[];
/* 2 pockets you always have, plus 4 backpack slots once you wear a backpack (P.pack). null = empty */
export const POCKETS=2,INV_N=POCKETS+PACK_MAX,INV_ALL=INV_N+PACK_MAX;/* 2 pockets, then the slots of the biggest backpack, then those of the bag your pet carries */
/** Things that can be in your pockets, your backpack or your chest for good. */
export const isItem=(k: string)=>k==='camera'||k==='map'||isPack(k)||k==='sword'||k==='katana'||k==='greatsword'||k==='cutlass'||k==='fruit'||!!poleOf(k)||k==='dual'||k==='bow'||k==='dagger'||k==='spade'||k===ARROWS;
{const ok=(k: string)=>isItem(k)||isPermit(k);/* a permit stays with you too, but it can't go in the chest */let inv=Array.isArray(game.P.inv)?tidyPapers(game.P.inv.slice(0,INV_ALL)).map((k: string|null)=>k&&ok(k)?k:null):[];while(inv.length<INV_ALL)inv.push(null);
 if((game.P.invV|0)<4){/* 2026-12-06: everyone starts over with empty pockets and gets the starter backpack from Thomas */inv=inv.map(()=>null);game.P.pack=null;game.P.metThomas=false;game.P.gotKit=false;game.P.tipN=0;game.P.thomasQ=[];game.P.gotSword=false;game.P.invV=4}game.P.inv=inv}
/** Everyone starts with nothing (hamilton 2026-12-21): no weapon and no backpack, on every new world. Islands that were
    started with a class before that still get its kit, once. Waits for a free slot if they're all full. */
export function giveSword(){const P=game.P,cl=classOf(P.cls);if(P.gotSword)return;if(!cl){P.gotSword=true;store.set('th_player',P);return}
 /* everyone starts wearing their class's backpack (hamilton): a Bandit's big one, a plain one for the rest */
 if(!P.pack){const loose=P.inv.findIndex((k,n)=>n<POCKETS&&isPack(k));if(loose>=0)P.inv[loose]=null;P.pack=cl.pack;if(P.app)P.app.pack=P.pack}
 else if(P.pack==='brown'&&cl.pack==='big'){P.pack='big';if(P.app)P.app.pack='big';const i=P.inv.findIndex((k,n)=>!k&&n<INV_N);if(i>=0)P.inv[i]='backpack'}/* trade up, keeping the old one */
 const size=slotsOf(P.pack);
 for(const w of [cl.weapon,cl.extra].filter(Boolean)){const all=[...P.inv,...(P.packInv||[])];if(all.includes(w))continue;
  const i=P.inv.findIndex((k,n)=>!k&&n<POCKETS+size);if(i>=0)P.inv[i]=w;else{const j=P.packInv?P.packInv.indexOf(null):-1;if(j<0)return;P.packInv![j]=w}}
 P.gotSword=true;store.set('th_player',P)}
giveSword();
if(!game.P.inv.includes('fruit'))game.P.fruit=0;
game.P.shot=[...game.P.inv,...(game.P.packInv||[])].includes(ARROWS)?tidyShot(game.P.shot):0;
game.P.fish=tidyBasket(game.P.fish);game.P.finds=tidyFinds(game.P.finds);game.P.wear=tidyWear(game.P.wear);game.P.rune=tidyRunes(game.P.rune);if(game.P.chest)game.P.chest=tidyChest(game.P.chest,isItem);if(game.P.haul)game.P.haul=tidyHaul(game.P.haul,isItem);
game.P.life=startLife(game.P.life,game.P,game.P.kits,game.P.kitCode);/* lifetime totals: never part of an island's kit */game.P.won=tidyWon(game.P.won);game.P.stripes=tidyStripes(game.P.stripes);game.P.boarded=tidyStalls(game.P.boarded);if(game.P.home)game.P.home=tidyHome(game.P.home);/* nor what the bank gave for them */
/* one kit for all your islands (hamilton 2026-12-30): everything you had on each is put together, once. The old kits are kept aside in case something's missed */
let moved=0;
/** Says, once, that things from other islands went into the chest. */
export function toldMoved(say: (n: number)=>void){if(moved)say(moved);moved=0}
if(!game.P.oneKit){if(game.P.kitCode||Object.keys(game.P.kits||{}).length){store.trySet('th_kits_old',game.P);const{extra,...all}=oneKit(game.P);moved=extra;Object.assign(game.P,all);while(game.P.inv.length<INV_ALL)game.P.inv.push(null);game.P.inv=game.P.inv.slice(0,INV_ALL).map(k=>k&&isItem(k)?k:null);game.P.chest=tidyChest(game.P.chest,isItem)}game.P.oneKit=true;store.set('th_player',game.P)}
endTest(game.P,INV_ALL);tidyCarry(game.P);store.set('th_player',game.P);
if(game.P.app)game.P.app.pack=game.P.pack||null;
game.P.eq=null;
/* settings (moved here from the passport so they exist before any module reads them) */
game.P.set=Object.assign({sound:true,keepBag:false,autoLock:true},game.P.set||{});
/* you always arrive on an island empty-handed */
/** Levels are counted from 0 on screen (a fresh world starts you at 0); inside, the first level is still 1. */
export const shownLv=(l: any)=>Math.max(0,(l|0)-1);
/** The highest level you've ever reached (as shown), on any island. Your level is the same everywhere now, but a best from before that still counts. */
export function bestLv(){const P=game.P,b=Math.max(P.best||0,shownLv(P.level));if(b>(P.best||0))P.best=b;return b}
export const need=(l: number)=>Math.round(30*Math.pow(l,1.35));
export let lastSave=0;
export function save(why?: string,force?: boolean){NET.stats();const n=Date.now();if(force||n-lastSave>6000){DB.savePlayer(game.P,why);lastSave=n}else store.set('th_player',game.P)}
