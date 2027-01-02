/* Inventory (phase 2 split from main.ts, code moved verbatim): pockets and backpack, equipping, dropping and picking up items, XP. */
import { tally } from '../save/life';
import { isPack, fitPack, packByItem, packByWorn, slotsOf } from '../core/packs';
import { AREA, inPeace } from '../area/state';
import { findCount } from '../area/finds';
import { ring } from '../area/keyring';
import * as THREE from 'three';
import { game } from '../core/state';
import { NET } from '../net/room';
import { toast, puff, flashChar, shimmer } from '../entities/critters';
import { $, $$, energyColor, esc } from '../core/util';
import { ICON, BASKET_ICON, KEY_ICON, POUCH_ICON, runeBadge } from './icons';
import { clash, isRune, runeIn, runeOf, runeOut, RUNES, type Rune } from '../core/runes';
import { auraOn } from '../render/runefx';
import { conditions, putIn, takeOut, wears } from '../core/wear';
import { tintBlade } from '../entities/sword';
import { rankOf, rarityOf, upIn, upOut, upsOf } from '../core/rarity';
import { tapSound } from '../audio/sound';
import { BUILDS, setHeld, heldOf, itemMesh, startAct } from '../entities/character';
import { closeMap, mapTool } from './islandmap';
import { store } from '../save/store';
import { closeChat } from './chat';
import { view } from '../camera/view';
import { isPermit } from '../core/papers';
import { permitHeld } from './buildlist';
import { permitWorn } from './permitget';
import { cancelHousePlace, startHousePlace, renderRot, rotateBuild } from '../world/houses';
import { pathHL } from '../world/fence';
import { bagPick } from './passport';
import { fishCount } from '../entities/fishing';
import { poleOf } from '../core/fish';
import { OBJ_OF, OBJS } from '../world/objects';
import { isSwim, groundY } from '../world/terrain';
import { addOutline } from '../render/materials';
import { DROP_UP, dropLight, dropLightEnd, dropLightStart } from '../render/droplight';
import { rankFor } from '../core/trade';
import { fallenLight } from '../entities/fruit';
import { need, save, POCKETS, INV_N, INV_ALL, bestLv, shownLv } from '../save/profile';
import { rewardsBetween } from '../core/rewards';
import { stopEmote } from '../entities/emotes';
import { islandG } from '../world/island';
import { renderHUD, renderMyBars } from '../net/party';
import { gp } from '../core/keys';
import { gW } from '../core/screen';
import { cv } from '../render/scene';
import { makeMe, jump } from '../entities/player';
import { startPlacing, cancelPlacing } from '../world/signs';
import { INAME } from './icons';
import { coinPile, combat, healMe, purse, spawnCoins } from '../entities/combat';
import { coinsSay } from '../core/money';
import { levelStripes } from '../core/stripes';
import { newStripes } from '../save/stripes';
import { levelBgs } from '../core/passbg';
import { newBgs } from '../save/passbg';
import { levelUpShow, opensBetween } from './levelup';
import { ITEM_ID } from '../entities/actions';
import { digsLeft } from '../entities/fetch';
import { ARROWS, arrowsIn, bundlesIn, pourIn, tidyShot } from '../core/arrows';
import { addTool, hasTool, isTool, toolsOf } from '../core/tools';
import { bagOn, canCarry, CARRY, DIGS, type Pet } from '../core/wild';
import { PAW } from '../entities/wild';
import { dropFruit, fruitFits, gainFruit } from '../entities/fruit';
import { haulFull, haulItem, isLoot } from '../area/hauling';

/* ---------- inventory ---------- */
export function gainXP(n: number){const had=bestLv(),was=shownLv(game.P.level);game.P.xp+=n;let up=0;while(game.P.xp>=need(game.P.level)){game.P.xp-=need(game.P.level);game.P.level++;tally('levels');up++}NET.stats();
 if(up){{const hurt=combat.ME.ko<=0&&(game.P.hp??1e9)<(game.P.hpMax||100);if(hurt)healMe(1e4);levelUpShow(rewardsBetween(had,bestLv()),opensBetween(was,shownLv(game.P.level),had));newStripes(levelStripes(had,bestLv()));newBgs(levelBgs(had,bestLv()))}puff(game.me!.pos.x,game.me!.pos.z,'#ffc93c',20);if(game.me){flashChar(game.me.c,'#4a9bff',3,.09,.09);shimmer(()=>game.me?game.me.pos:null)}save('level up',true);renderHUD()}
 else{renderMyBars();store.set('th_player',game.P)}}
export let bagOpen=false,emOpen=false;
/** Backpacks come in several sizes (core/packs.ts). Worn, P.pack names which one. */
export { isPack };
export const packSize=()=>slotsOf(game.P.pack);
const packItem=()=>packByWorn(game.P.pack)?.item||'backpack';
/** Your pet, if it's one that carries a bag (core/wild.ts, a Packer), and the places in that bag. They come after your own, from INV_N on. */
export const packer=(): Pet|null=>{const p=game.P.pet as Pet|null;return p&&p.j==='packer'?p:null};
export const petSize=()=>packer()?slotsOf(bagOn({j:'packer',b:game.P.petBag||undefined})):0;
export const slotOpen=(i: number)=>i<POCKETS+packSize()||(i>=INV_N&&i<INV_N+petSize());
/** Everything you're carrying: pockets, then backpack. */
export const bagOf=(): (string|null)[]=>[...game.P.inv,...(game.P.packInv||[])];
/** How many more things fit in your bag. */
export const freeSlots=()=>game.P.inv.filter((k,i)=>!k&&slotOpen(i)).length;
export function freeSlot(){for(let i=0;i<INV_ALL;i++)if(slotOpen(i)&&!game.P.inv[i])return i;return-1}
/* the inventory button shows what you're holding, else your backpack, else nothing (an empty dashed box) */
/* new items (hamilton): a dot on the inventory button, and on the item itself while the inventory is open; seen once you close it, tap it or hold it */
game.invSnap=null;
export function invKnown(){const k=new Set([...game.P.inv,...(game.P.packInv||[])].filter(Boolean));if(game.P.pack)k.add(packItem());for(const t of toolsOf(game.P))k.add(t);return k}
export function noteInv(){const cur=invKnown();game.P.newI=(game.P.newI||[]).filter((k)=>cur.has(k)&&k!==game.P.eq);if(game.invSnap)for(const k of cur)if(!game.invSnap.has(k)&&k!==game.P.eq&&!game.P.newI.includes(k!))game.P.newI.push(k!);game.invSnap=cur}
export function renderBagIcon(){noteInv();/* what you hold fills the button; else the worn pack; solid while the pack is on, dashed without it */const b=$('#bBag'),h=game.P.eq&&ICON[game.P.eq]?game.P.eq:permitWorn();b.innerHTML=h?ICON[h]+(h==='fruit'?'<i class="cnt">'+(game.P.fruit||0)+'</i>':runeOf(game.P.rune,h)?runeBadge(runeOf(game.P.rune,h)!):''):game.P.pack?ICON[packItem()]:'';if(h&&wears(h))b.dataset.r=String(rankOf(upsOf(game.P.up,h)));else delete b.dataset.r;b.classList.toggle('worn',!!game.P.pack);b.classList.toggle('nopack',!game.P.pack&&!h);b.setAttribute('aria-label','Inventory');b.title='Inventory';if(game.P.newI!.length&&!bagOpen)b.insertAdjacentHTML('beforeend','<i class="nb" aria-hidden="true"></i>')}
/** How many of the same thing sit in the slots before this one. */
export const nthOf=(k: string,i: number)=>game.P.inv.slice(0,i).filter(q=>q===k).length;
/** The little bar along the bottom of a worn weapon: green, yellow, red, and a cross once it's broken. */
/** That bar for something in this condition, from 1 (new) to 0 (broken). */
export const wearLine=(c: number)=>c>=1?'':c<=0?'<i class="wbr" aria-hidden="true"></i>':`<i class="wbar" aria-hidden="true" style="--w:${Math.max(6,Math.round(c*100))}%;--c:${energyColor(c)}"></i>`;
function wearBar(k: string,i: number){return wears(k)?wearLine(conditions(game.P.wear,k,bagOf().filter(q=>q===k).length)[nthOf(k,i)]??1):''}
/** Weapons can't be used where you're standing: the bag shows them greyed out (html.calm), and that says it all, no message (hamilton 2026-12-26). */
export const weaponOff=(k: string)=>wears(k)&&!!game.me&&inPeace(game.me.pos.x,game.me.pos.z);
/** A greyed out weapon shakes its head when you tap it; picked with a number key while the bag is closed, the bag button does. */
function nope(k: string){for(const e of bagOpen?$$(`#bag .slot[data-item="${k}"]`):[$('#bBag')]){e.classList.remove('nope');void e.offsetWidth;e.classList.add('nope');setTimeout(()=>e.classList.remove('nope'),400)}}
/** How rare the weapon in slot i is, 0 to 3 (core/rarity.ts); null for anything else. */
const rankAt=(k: string,i: number)=>!wears(k)?null:nthOf(k,i)?0:rankOf(upsOf(game.P.up,k));
const nameAt=(k: string,i: number)=>{const r=rankAt(k,i);const e=runeIs(k,i);return(r?rarityOf(r).n+' ':'')+INAME[k]+(e?', '+RUNES[e].n.toLowerCase()+' rune':'')};
/** The rune in the weapon in slot i (core/runes.ts). */
const runeIs=(k: string,i: number)=>!wears(k)||nthOf(k,i)?null:runeOf(game.P.rune,k),runeOn=(k: string,i: number)=>{const e=runeIs(k,i);return e?runeBadge(e):''};
const countOn=(k: string,i: number)=>k==='fruit'?'<i class="cnt">'+(game.P.fruit||0)+'</i>':k==='spade'?'<i class="cnt">'+(nthOf(k,i)?DIGS:digsLeft())+'</i>':k===ARROWS?'<i class="cnt">'+arrowsIn([k],game.P.shot,game.P.bundles)+'</i>':'';
/** How slot i of your bag looks somewhere else (the chest's window): its picture with the count and wear on it, its name and how rare it is. */
export function bagFace(i: number){const k=game.P.inv[i];return k?{k,name:nameAt(k,i),r:rankAt(k,i),html:ICON[k]+runeOn(k,i)+countOn(k,i)+wearBar(k,i)}:null}
const keyCount=()=>Object.values(ring()).reduce((n,k)=>n+(k?.q||0),0);
export function renderBag(){noteInv();const cell=(i: number)=>{const k=game.P.inv[i];return k?`<button data-slot="${i}" class="slot full ${game.P.eq===k||(k==='map'&&game.mapOpen)?'on':''}" data-item="${k}"${rankAt(k,i)===null?'':` data-r="${rankAt(k,i)}"`} aria-label="${nameAt(k,i)}${game.P.newI!.includes(k)?', new':''}${game.P.eq===k?', holding: tap to put away':''}${weaponOff(k)?', can\'t be used here" aria-disabled="true':''}" title="${nameAt(k,i)}">${ICON[k]}${runeOn(k,i)}${countOn(k,i)}${wearBar(k,i)}${game.P.newI!.includes(k)?'<i class="nb" aria-hidden="true"></i>':''}</button>`:`<div class="slot" data-slot="${i}" aria-hidden="true"></div>`};
 const fish=fishCount(),tr=findCount(),tools=toolsOf(game.P),extra=(fish?1:0)+(tr?1:0)+(keyCount()?1:0)+tools.length,pn=petSize(),pk=game.P.pack?packSize():0,narrow=(n: number)=>n>7?Math.min(7,Math.ceil(n/2)):n,
  /* your pet's bag beside your own if there's room for both, or else under it, and then both as wide as they can be so they stay low */
  wide=Math.floor((innerWidth-150-64)/45)-2,ec=extra>2&&(pk>7||pn>7||extra+narrow(pk)>wide)?Math.ceil(extra/2):extra,/* the things that take no place: in two rows if the backpack is, or if they'd run off the screen */room=wide-ec,two=!!pn&&!!pk&&narrow(pk)+narrow(pn)>room,cols=(n: number)=>two?Math.min(n,Math.max(5,Math.min(10,room))):narrow(n);
 $('#bag').innerHTML=(extra?'<div class="bpk" style="--bc:'+ec+'">':'')+(fish?`<button class="slot full" data-item="basket" aria-label="Food basket, ${fish}" title="Food basket">${BASKET_ICON}<i class="cnt">${fish}</i></button>`:'')+(keyCount()?`<button class="slot full" data-item="keys" aria-label="Keys, ${keyCount()}" title="Keys">${KEY_ICON}<i class="cnt">${keyCount()}</i></button>`:'')+(tr?`<button class="slot full" data-item="finds" aria-label="Treasures, ${tr}" title="Treasures">${POUCH_ICON}<i class="cnt">${tr}</i></button>`:'')+tools.map(k=>`<button class="slot full ${game.P.eq===k||(k==='map'&&game.mapOpen)?'on':''}" data-item="${k}" aria-label="${INAME[k]}${game.P.newI!.includes(k)?', new':''}${game.P.eq===k?', holding: tap to put away':''}" title="${INAME[k]}">${ICON[k]}${game.P.newI!.includes(k)?'<i class="nb" aria-hidden="true"></i>':''}</button>`).join('')+(extra?'</div><div class="bsep" aria-hidden="true"></div>':'')+cell(0)+cell(1)+(pk||pn?'<div class="bsep" aria-hidden="true"></div><div class="bstk'+(two?' two':'')+'">':'')+(game.P.pack?'<div class="bpk" style="--bc:'+cols(packSize())+'">'+Array.from({length:packSize()},(_,n)=>POCKETS+n).map(cell).join('')+'</div>':'')+(pn?(pk?'<div class="bsep" aria-hidden="true"></div>':'')+'<div class="bpet"><i class="bpaw" aria-hidden="true">'+PAW+'</i><div class="bpk pet" role="group" aria-label="'+esc(packer()!.n)+'\'s bag" style="--bc:'+cols(pn)+'">'+Array.from({length:pn},(_,n)=>INV_N+n).map(cell).join('')+'</div></div>':'')+(pk||pn?'</div>':'');renderBagIcon()}
export function renderEq(){renderBagIcon();const c=$('#eqChip'),show=game.mode==='play'&&(!!game.P.eq||game.mapOpen)&&!bagOpen&&game.P.eq!=='sign'&&!game.hall;c.setAttribute('aria-label',game.mapOpen?'Put the map away':'Put away');c.classList.toggle('hide',!show);document.documentElement.classList.toggle('camon',game.P.eq==='camera');$('#bBag').classList.toggle('on',bagOpen)}
/** Tapping another backpack while wearing one trades them: your things move across and the old one takes its place. */
export function swapPack(i: number){const P=game.P,k=P.inv[i],old=packItem(),next=packByItem(k);if(!next)return;const inv=P.inv.slice();inv[i]=old;const [fit,over]=fitPack(inv.slice(POCKETS,INV_N),next.slots);
 if(over.length){toast('Your things won\'t fit in the '+next.name.toLowerCase());return}
 P.inv=Array.from({length:INV_ALL},(_,n)=>n<POCKETS||n>=INV_N?inv[n]||null:fit[n-POCKETS]||null);P.pack=next.worn;P.app.pack=P.pack;save('backpack swapped',true);if(game.me){makeMe();NET.send({t:'look',app:P.app,name:P.username})}renderBag();placeBag();tapSound()}
/** What's in your pet's bag, all of it. */
const petInv=()=>game.P.inv.slice(INV_N,INV_ALL);
const petHas=(b: string|null,fit: (string|null)[])=>{const P=game.P;P.petBag=b;for(let n=INV_N;n<INV_ALL;n++)P.inv[n]=fit[n-INV_N]||null;tidyPetBag();save('pet bag',true);renderBag();placeBag();tapSound()};
/** Gives your pet the backpack in slot i to carry. The one it had before takes its place; its own little satchel it keeps. */
export function givePack(i: number): boolean{const P=game.P,p=packer(),d=packByItem(P.inv[i]);if(!p||!d)return false;
 if(!canCarry(p.r,d)){toast(`That's too big for ${p.n}: it can carry up to a ${packByWorn(CARRY[p.r])!.name.toLowerCase()}`);return false}
 const mine=!P.pack&&!!P.packInv&&bagOf().filter(isPack).length<2,was=P.inv[i],old=P.petBag?packByWorn(P.petBag)!.item:null;P.inv[i]=old;/* a backpack you took off with things in it: they come along */
 const [fit,over]=fitPack(mine?[...petInv(),...P.packInv!.filter(Boolean)]:petInv(),d.slots);if(over.length){P.inv[i]=was;toast('Your things won\'t fit in the '+d.name.toLowerCase());return false}
 if(mine)P.packInv=null;petHas(d.worn,fit);toast(p.n+' carries the '+d.name.toLowerCase()+' now');return true}
/** Takes back the backpack you gave it, and it has its little satchel again. */
export function takePack(): boolean{const P=game.P,p=packer();if(!p||!P.petBag)return false;const d=packByWorn(P.petBag)!,[fit,over]=fitPack(petInv(),slotsOf(bagOn({j:'packer'})));
 if(over.length){toast(`Take some things out of ${p.n}'s bag first`);return false}const i=P.inv.findIndex((k,n)=>!k&&n<INV_N&&slotOpen(n));if(i<0){toast('You need a free place for it');return false}
 P.inv[i]=d.item;petHas(null,fit);toast(`You have the ${d.name.toLowerCase()} back`);return true}
/** Permits and buildings can't lie on the ground: the town hall has them back. */
export const isCivic=(k: string)=>isPermit(k)||BUILDS.includes(k)||!!OBJ_OF(k);
/** Keeps what's in your pet's bag right, whatever became of the pet: released, gone for good, or another one since you were last on this
    island. Things that have no place there any more go to your own free places, and the rest onto the ground beside you. */
export function tidyPetBag(): void{const P=game.P,p=packer(),b=p&&P.petBag||undefined;if(p&&p.b!==b){if(b)p.b=b;else delete p.b;P.app.pet={...p};if(game.me)NET.send({t:'look',app:P.app,name:P.username})}
 const d=P.petBag?packByWorn(P.petBag)!:null,lose=!!d&&(!p||!canCarry(p.r,d)),size=lose&&p?slotsOf(bagOn({j:'packer'})):petSize();
 if((!lose&&!P.inv.some((k,n)=>k&&n>=INV_N+size))||!game.me||game.indoor||game.hall)return;
 const [fit,over]=fitPack(petInv(),size),out: string[]=over.filter(k=>!isCivic(k));if(lose){out.push(d!.item);P.petBag=null}for(let n=INV_N;n<INV_ALL;n++)P.inv[n]=fit[n-INV_N]||null;
 out.sort((a,b)=>+(b==='fruit')-+(a==='fruit'));const left: string[]=[];for(const k of out){const i=P.inv.findIndex((q,n)=>!q&&n<INV_N&&slotOpen(n));if(i>=0){P.inv[i]=k;continue}
  if(k==='fruit'){const j=P.inv.findIndex((q,n)=>!!q&&n<INV_N&&slotOpen(n)&&!isCivic(q)&&!isPack(q)&&q!==P.eq);if(j>=0){left.push(P.inv[j]!);P.inv[j]=k}else P.fruit=0;/* a stack can't lie on the ground */continue}left.push(k)}
 if(P.eq&&!P.inv.includes(P.eq))equip(null);store.set('th_player',P);if(left.length){spawnDrops(left);toast('What your pet was carrying is on the ground beside you')}else if(out.length)toast('You have what your pet was carrying');renderBag();if(lose&&p)tidyPetBag()}
/* putting the backpack on: it leaves your pockets, shows on your back and opens 4 more slots */
export function wearPack(ground?: boolean | undefined,kind?: string){const i=kind?game.P.inv.indexOf(kind):game.P.inv.findIndex(isPack);if(i<0&&!ground)return;if(game.P.pack){if(i>=0&&!ground)swapPack(i);return}const k=kind||(i>=0?game.P.inv[i]:'backpack');if(i>=0&&!ground)game.P.inv[i]=null;game.P.pack=packByItem(k)?.worn||'brown';game.P.app.pack=game.P.pack;const [fit,over]=fitPack(game.P.packInv||[],packSize());for(let n=0;n<packSize();n++)game.P.inv[POCKETS+n]=fit[n]||null;game.P.packInv=null;if(over.length)spawnDrops(over);/* a smaller pack than the one they came out of */save('backpack on',true);
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}renderBagIcon();renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);
 if(!bagOpen)toggleBag(true)}
export function packOff(){/* shared by taking the backpack off and dropping it: what's inside goes with it */
 const inside=game.P.inv.slice(POCKETS,INV_N);if(BUILDS.some(k=>inside.includes(k))){toast(inside.includes('house')?'Take your house out of the backpack first':'Take the town hall out of the backpack first');renderBag();return null}
 if(game.P.eq&&inside.includes(game.P.eq))equip(null);if(game.mapOpen&&inside.includes('map'))closeMap();for(let n=POCKETS;n<INV_N;n++)game.P.inv[n]=null;game.P.pack=null;game.P.app.pack=null;
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}return inside}
export function unwearPack(j: number){const pk=packItem(),inside=packOff();if(!inside)return;game.P.inv[j]=pk;game.P.packInv=inside;save('backpack off',true);renderBagIcon();renderBag();tapSound()}
export function dropWornPack(){if(game.indoor){toast('Drop things outside');renderBag();return}const pk=packItem(),inside=packOff();if(!inside)return;save('backpack dropped',true);spawnDrops([pk,...inside.filter(Boolean)]);renderBagIcon();renderBag()}
export function toggleBag(v?: boolean){const was=bagOpen;bagOpen=v===undefined?!bagOpen:v;if(was&&!bagOpen&&game.P.newI&&game.P.newI.length){game.P.newI=[];store.set('th_player',game.P)}if(bagOpen&&!$('#chatBar').classList.contains('hide'))closeChat();renderBag();$('#bag').classList.toggle('hide',!bagOpen);document.documentElement.classList.toggle('bagopen',bagOpen);renderEq();placeBag()}
/* the bag sits right next to the backpack button, and steps left past any other buttons out along the bottom (hamilton) */
export function placeBag(){const bg=$('#bag');if(!bagOpen||bg.classList.contains('hide'))return;document.documentElement.style.setProperty('--bagh',bg.offsetHeight+'px');let left=innerWidth;for(const id of['#bBag','#eqChip','#bRot','#bBuild']){const e=$(id);if(!e||e.classList.contains('hide')||getComputedStyle(e).display==='none')continue;const r=e.getBoundingClientRect();if(r.width&&r.bottom>innerHeight-140)left=Math.min(left,r.left)}if(left<innerWidth){const rt=innerWidth-left+10;bg.style.right=rt+'px';bg.style.maxWidth=Math.max(160,innerWidth-rt-12)+'px'}}
addEventListener('resize',()=>placeBag())
/* a tap anywhere outside closes the bag, the same way as the chat (ui/chat.ts), unless the settings say it stays open */
document.addEventListener('pointerdown',e=>{const t=e.target as Element;if(!bagOpen||game.P.set.keepBag||game.paused||bagDrag.src||t.closest('#bag,#bBag'))return;toggleBag(false);if(t===cv&&(e.pointerType==='mouse'||gp(e).x>=gW()*.5)){e.stopImmediatePropagation();e.preventDefault()}},true);
export function equip(k: any){if(game.indoor&&k&&k!=='camera'&&k!==game.P.eq){toast('Only your camera works inside');return}/* indoors the bag is locked except the camera (hamilton) */if(isPack(k)){wearPack(false,k);return}if(k===ARROWS){/* arrows aren't held: your bow is */if(game.P.eq==='bow')return;if(!game.P.inv.includes('bow')){toast('You need a bow to shoot arrows');return}k='bow'}if(k&&k!==game.P.eq&&weaponOff(k)){nope(k);return}if(k&&!game.P.inv.includes(k)&&!hasTool(game.P,k))k=null;view.camZoom=1;if(BUILDS.includes(k)&&game.P.eq!==k){if(game.hall){toast('Not during a town meeting');return}if(game.indoor){toast('Build outside');return}}if(AREA.on&&k&&(isPermit(k)||BUILDS.includes(k)||k==='sign')){toast('You can only build on your island');return}cancelHousePlace();if(k==='map'){toggleBag(false);mapTool();return}/* the map is read, not held */if(k)closeMap();view.camPitch=0;if(k&&k===game.P.eq)k=null;game.P.eq=k||null;store.set('th_player',game.P);if(game.me)setHeld(game.me.c,game.P.eq);NET.fx(7,ITEM_ID[heldOf(game.P.eq)!]||0);
 if(game.P.eq==='sign'&&game.mode==='play')startPlacing();else cancelPlacing();if(BUILDS.includes(game.P.eq!)&&game.mode==='play')startHousePlace(game.P.eq!);pathHL.visible=false;permitHeld();renderRot();if(!game.placing)$('#cancelPlace').classList.add('hide');/* the red X next to the bag puts the permit away */renderBag();renderEq()}
$('#bag').addEventListener('click',e=>{if(bagDrag.ate){bagDrag.ate=false;return}if(e.isTrusted&&bagDrag.tapT&&performance.now()-bagDrag.tapT<800){bagDrag.tapT=0;return}const b=(e.target as Element).closest<HTMLElement>('[data-item]');if(b)bagPick(b.dataset.item)});
/* drag an item: onto another slot to reorder, or out of the backpack to drop it on the ground */
export const bagDrag: any={el:null,ate:false};
/** Clears any drag in progress and every leftover ghost icon (a second finger, or dying mid-drag, used to strand one on screen). */
export function clearBagDrag(){bagDrag.src=null;bagDrag.el=null;document.querySelectorAll('.bagghost').forEach(g=>g.remove());$('#bBag').classList.remove('lift','drop');document.querySelectorAll('#bag .slot.lift').forEach(x=>x.classList.remove('lift'))}
$('#bBag').addEventListener('pointerdown',e=>{if(game.hall)return;if(bagDrag.src)return;clearBagDrag();const hi=game.P.eq?game.P.inv.indexOf(game.P.eq):-1;if(hi<0&&(!game.P.pack||isTool(game.P.eq)))return;const g=gp(e);bagDrag.el=null;bagDrag.src={i:hi>=0?hi:'pk',k:hi>=0?game.P.eq:packItem(),b:$('#bBag'),x:g.x,y:g.y,id:e.pointerId}});
/* the worn backpack lives on the bag button: drag it off from there */
$('#bag').addEventListener('pointerdown',e=>{const b=(e.target as Element).closest<HTMLElement>('.slot.full');if(!b||b.dataset.slot===undefined/* the basket, the pouch, the keys, the camera and the map stay put */)return;if(bagDrag.src)return;clearBagDrag();const g=gp(e);bagDrag.el=null;bagDrag.src={i:+b.dataset.slot!,k:b.dataset.item,b,x:g.x,y:g.y,id:e.pointerId}});
addEventListener('pointermove',e=>{const d=bagDrag.src;if(!d||d.id!==e.pointerId)return;const g=gp(e);
 if(!bagDrag.el){if(Math.hypot(g.x-d.x,g.y-d.y)<10)return;const el=document.createElement('div');el.className='bagghost';el.innerHTML=ICON[d.k];if(d.b.dataset.r)el.dataset.r=d.b.dataset.r;$('#app').appendChild(el);bagDrag.el=el;d.b.classList.add('lift');d.b.classList.remove('press');if(d.b.id==='bBag'&&!bagOpen)toggleBag(true)}
 bagDrag.el.style.left=g.x+'px';bagDrag.el.style.top=g.y+'px';
 const over=document.elementFromPoint(e.clientX,e.clientY),sl=over&&over.closest<HTMLElement>('#bag .slot'),onBox=!!(over&&over.closest('#bBag'));$$('#bag .slot').forEach(x=>x.classList.toggle('hover',x===sl&&x.dataset.slot!==String(d.i)));
 $('#bBag').classList.toggle('drop',onBox&&isPack(d.k)&&d.i!=='pk');bagDrag.el.classList.toggle('out',!(over&&over.closest('#bag'))&&!onBox)});
export function endBagDrag(e: any){const d=bagDrag.src;if(!d||d.id!==e.pointerId)return;bagDrag.src=null;$('#bBag').classList.remove('lift');if(!bagDrag.el){if(e.type==='pointerup'&&e.pointerType==='touch'&&d.b.id!=='bBag'){bagDrag.tapT=performance.now();bagPick(d.k)}return}
 clearBagDrag();bagDrag.ate=true;setTimeout(()=>bagDrag.ate=false,0);if(e.type==='pointercancel'){$('#bBag').classList.remove('drop');renderBag();return}
 const over=document.elementFromPoint(e.clientX,e.clientY),sl=over&&over.closest<HTMLElement>('#bag .slot');$('#bBag').classList.remove('drop');
 if(d.i==='pk'){/* the worn backpack: into an empty pocket takes it off, out of the bar drops it with everything inside */
  const j=sl?+sl.dataset.slot!:NaN;if(sl&&j<POCKETS&&!game.P.inv[j])unwearPack(j);else if(!(over&&(over.closest('#bag')||over.closest('#bBag'))))dropWornPack();else renderBag();return}
 if(over&&over.closest('#bBag')){if(isPack(d.k))wearPack(false,d.k);else renderBag();return}
 if(sl&&isPack(d.k)&&+sl.dataset.slot!>=INV_N){if(d.i>=INV_N||!givePack(d.i))renderBag();return}/* onto your pet's bag: it carries this one now */
 if(sl&&isPack(d.k)&&+sl.dataset.slot!>=POCKETS){renderBag();return}/* no backpack inside the backpack */
 if(sl){const j=+sl.dataset.slot!;if(j!==d.i){const t=game.P.inv[j];game.P.inv[j]=d.k;game.P.inv[d.i]=t;store.set('th_player',game.P)}renderBag();return}
 if(over&&over.closest('#bag')){renderBag();return}
 dropItem(d.i)}
addEventListener('pointerup',endBagDrag);
addEventListener('pointercancel',endBagDrag);
game.drops=[];
export const DROP_LIFE=300e3;
/* dropped items vanish after 5 minutes if nobody picks them up */
export function dropItem(i: number){const k=game.P.inv[i];if(!k||!game.me)return renderBag();if(game.indoor){toast('Drop things outside');return renderBag()}if(k==='fruit'){dropFruit(i);return}/* one at a time, off the stack */if(k==='npchome'||k==='vilhome'||k==='vilshop'||k==='dock'||OBJ_OF(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast((OBJ_OF(k)?OBJS[OBJ_OF(k)!].name:k==='dock'?'The dock':k==='vilhome'?'The house':k==='vilshop'?'The shop':'Thomas\'s house permit')+' went back to the town hall');return}if(k==='house'){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The house permit went back to the town hall');return}if(k==='townhall'){toast('The town hall can\'t be dropped. Hold it and press action to build it.');return renderBag()}
 if(isPermit(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The '+INAME[k].toLowerCase()+' went back to the town hall');return}/* permits don't drop: they just go back */if(game.P.eq===k)equip(null);if(k==='map'&&game.mapOpen)closeMap();if(k===ARROWS){wornOut=loseBundle();store.set('th_player',game.P);spawnDrops([k]);renderBag();return}/* a pack at a time */const nth=nthOf(k,i);wornOut=pullWear(k,nth);if(wears(k)){const o=upOut(game.P.up,k,nth);game.P.up=o.up;outLv=o.lv;const e=runeOut(game.P.rune,k,nth);game.P.rune=e.m;outRn=e.r}game.P.inv[i]=null;
 const ks=[k];if(isPack(k)){ks.push(...(game.P.packInv||[]).filter(Boolean) as string[]);game.P.packInv=null}store.set('th_player',game.P);spawnDrops(ks);renderBag()}
/* set items down in front of you, fanned out a little; everyone sees them and anyone can pick them up */
/** One copy of a weapon is leaving your bag: its wear goes with it. Call it while the copy is still in there. */
export function pullWear(k: string,nth: number){const r=takeOut(game.P.wear,k,bagOf().filter(q=>q===k).length,nth);game.P.wear=r.wear;return r.used}
/** The open pack of arrows leaves your bag: how many are gone from it. */
function openPack(){const s=tidyShot(game.P.shot);game.P.shot=0;game.P.bundles=0;return s}
/** One pack of arrows leaves your bag, a full one as long as there is one: how many are gone from it. */
export function loseBundle(){const P=game.P,n=bundlesIn(bagOf(),P.bundles);if(n>1){P.bundles=n-1;return 0}for(const a of[P.inv,P.packInv]){const i=a?a.indexOf(ARROWS):-1;if(i>=0)a![i]=null}return openPack()}
let outLv=0;/* how many upgrades it takes along */
let outRn: Rune|null=null;/* and the rune in it */
let wornOut=-1;/* how used the single thing being dropped is; -1: look it up */
export function spawnDrops(ks: any[]){if(!game.me)return;if(ks.includes(ARROWS)&&!bagOf().includes(ARROWS)){const n=game.P.bundles||1;ks=ks.flatMap(k=>k===ARROWS?Array(n).fill(k):[k])}/* out of a dropped backpack: every pack in there */const gone: Record<string,number>={};for(const k of ks)if(wears(k))gone[k]=(gone[k]||0)+1;
 const used=ks.map(k=>{if(wornOut>=0){const u=wornOut;wornOut=-1;return u}if(k===ARROWS)return bagOf().includes(k)?0:openPack();if(!wears(k))return 0;const r=takeOut(game.P.wear,k,bagOf().filter(q=>q===k).length+gone[k]--,0);game.P.wear=r.wear;return r.used}),
  /* out of a dropped backpack: if that was the last one you had, its upgrades go too */lvs=ks.map(k=>{if(outLv){const l=outLv;outLv=0;return l}if(!wears(k)||bagOf().includes(k))return 0;const o=upOut(game.P.up,k,0);game.P.up=o.up;return o.lv}),rns=ks.map(k=>{if(outRn){const r=outRn;outRn=null;return r}if(!wears(k)||bagOf().includes(k))return null;const e=runeOut(game.P.rune,k,0);game.P.rune=e.m;return e.r});store.set('th_player',game.P);
 ks.forEach((k: any,n: any)=>{const a=game.me!.yaw+(n?(n%2?1:-1)*Math.ceil(n/2)*.55:0),r=1.3+(n?.35:0);let x=game.me!.pos.x+Math.sin(a)*r,z=game.me!.pos.z+Math.cos(a)*r;for(let m=0;m<40&&isSwim(x,z);m++){x*=.97;z*=.97}
  const item={id:'d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+n,k,x:Math.round(x*100)/100,z:Math.round(z*100)/100,by:NET.pid||game.P.id,...(used[n]?{u:used[n]}:{}),...(lvs[n]?{lv:lvs[n]}:{}),...(rns[n]?{rn:rns[n]}:{})};const d=addDrop(item);if(d)d.mine=true;NET.send({t:'drop',...item})});
 toast(ks.length>1?'Backpack dropped, with everything in it':(lvs[0]?rarityOf(lvs[0]).n+' '+INAME[ks[0]].toLowerCase():INAME[ks[0]])+' dropped. Anyone can pick it up with action.')}
/** One thing down on the ground in front of you, for everyone. */
export function spawnDrop(k: string,more: object={}){const me=game.me!,a=me.yaw;let x=me.pos.x+Math.sin(a)*1.3,z=me.pos.z+Math.cos(a)*1.3;for(let m=0;m<40&&isSwim(x,z);m++){x*=.97;z*=.97}
 const item={id:'d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+'0'/* not an enemy's (isLoot) */,k,x:Math.round(x*100)/100,z:Math.round(z*100)/100,by:NET.pid||game.P.id,...more},d=addDrop(item);if(d)d.mine=true;NET.send({t:'drop',...item})}
/** What to call it in a message: "sword", "50 coins". */
export const dropName=(d: any): string=>d.k==='coins'?coinsSay(d.n):INAME[d.k].toLowerCase();
/** Coins off the ground, into your purse. They're yours at once; the ones that hop about are only for show. */
export function takeCoins(d: any){purse(d.n);const p=game.me!.pos;spawnCoins(d.x??p.x,groundY(d.x??p.x,d.z??p.z)+.5,d.z??p.z,Math.min(10,d.n),true,true);toast('You picked up '+coinsSay(d.n))}
/* dropped items are shared: everyone on the island sees them and the first to press action next to one gets it */
/** Floats a thing in the middle of its own spot. Long ones lean, so they stand out of the grass and don't look like a dash from afar. */
function standUp(it: THREE.Object3D,pack: boolean){if(pack)it.rotation.x=-Math.PI/2;/* upright, not on its back */const b=new THREE.Box3().setFromObject(it),s=b.getSize(new THREE.Vector3()),m=b.getCenter(new THREE.Vector3()),long=Math.max(s.x,s.y,s.z);
 if(!pack&&long>.7){const a=new THREE.Vector3(s.x===long?1:0,s.y===long?1:0,s.z===long?1:0);it.quaternion.setFromUnitVectors(a,new THREE.Vector3(.5,.866,0));m.applyQuaternion(it.quaternion)}it.position.sub(m)}
export function addDrop(item: any){if(game.drops.some((d)=>d.id===item.id))return game.drops.find((d)=>d.id===item.id);if(item.k==='coins'?!(item.n>0):!ITEM_ID[item.k]&&item.k!=='map'&&!isPack(item.k))return null;
 const g=new THREE.Group(),it=item.k==='coins'?coinPile(item.n):itemMesh(item.k);if(poleOf(item.k))it.scale.setScalar(.6);standUp(it,isPack(item.k));g.add(it);if(wears(item.k)&&item.lv)tintBlade(it,rankOf(item.lv),item.k==='bow');addOutline(it);if(isRune(item.rn))auraOn(it,item.rn,item.k==='bow');
 g.scale.setScalar(1.35);g.position.set(item.x,groundY(item.x,item.z),item.z);islandG.add(g);const now=performance.now(),d={...item,g,it,t:0,born:now-(item.age||0),rk:rankFor(item.k,item.lv),exp:now+DROP_LIFE-(item.age||0)};game.drops.push(d);return d}
export function removeDrop(id: string){const d=game.drops.find((q)=>q.id===id);if(!d)return null;islandG.remove(d.g);game.drops.splice(game.drops.indexOf(d),1);return d}
export function nearDrop(){if(!game.me)return null;let best=null,bd=1.9;for(const d of game.drops){if(d.pending||d.k==='fruit'&&!fruitFits())continue;/* no room for more fruit: action eats the one in your hand instead */const dd=Math.hypot(d.x-game.me.pos.x,d.z-game.me.pos.z);if(dd<bd){bd=dd;best=d}}return best}
export function grantItem(k: string | null,at?: number | null | undefined){const i=at!=null?at:freeSlot();if(i<0)return false;if(k)game.P.inv[i]=k;store.set('th_player',game.P);renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);return true}
export function packStraightOn(k: string){return isPack(k)&&!game.P.pack&&freeSlot()<0}
/* hamilton: full pockets + a backpack on the ground = wear it */
/** u: how used it is already, 0 to 100; lv: how many upgrades it has; rn: the rune in it (weapons). */
export function takeItem(k: any,u: any=0,lv: any=0,rn: any=null){if(packStraightOn(k)){wearPack(true,k);toast('Backpack on: more room!');return true}
 if(isTool(k)){addTool(game.P,k);store.set('th_player',game.P);renderBag();tapSound();return true}
 if(k===ARROWS){const P=game.P,had=bundlesIn(bagOf(),P.bundles),p=pourIn(!!had,P.shot,u);if(!had&&!grantItem(k))return false;P.shot=p.shot;P.bundles=had+p.more;store.set('th_player',P);renderBag();if(had)tapSound();return true}
 const was=game.P.wear,wasUp=game.P.up,wasRn=game.P.rune,had=bagOf().includes(k);if(clash(wasRn,k,rn,had))return false;game.P.wear=putIn(was,k,u);if(wears(k)){game.P.up=upIn(wasUp,k,lv,had);game.P.rune=runeIn(wasRn,k,rn,had)}if(grantItem(k))return true;game.P.wear=was;game.P.up=wasUp;game.P.rune=wasRn;return false}
/** An enemy's, down in the dungeon: to the chest outside the cave. */
function haulDrop(d: any): boolean{const ok=haulItem({k:d.k,...(d.u?{u:d.u}:{}),...(d.lv?{lv:d.lv}:{}),...(d.rn?{rn:d.rn}:{})});if(ok)toast(INAME[d.k]+' sent to the chest outside');return ok}
/** Something off the ground, into your bag. Fruit goes on the stack. */
export const gotDrop=(d: any): boolean=>isLoot(d)?haulDrop(d):d.k==='fruit'?gainFruit(game.me!.pos):takeItem(d.k,d.u,d.lv,d.rn);
export function pickUp(d: any){const coins=d.k==='coins',loot=isLoot(d);/* takes no room in your bag */if(!loot&&(d.k==='fruit'?!fruitFits():!coins&&freeSlot()<0&&!packStraightOn(d.k)&&!(d.k===ARROWS&&pourIn(bagOf().includes(ARROWS),game.P.shot,d.u).full))/* arrows that fit in the pack you've opened need no room */){toast(game.P.pack?'Your backpack is full':'Your pockets are full');return}
 if(loot&&haulFull())return;if(!loot&&clash(game.P.rune,d.k,d.rn,bagOf().includes(d.k))){toast('You already carry a '+INAME[d.k].toLowerCase()+' with a rune. Put that one in your chest first');return}
 /* reach down with a hand, same as a whack, so everyone sees the grab */stopEmote();game.me!.yaw=Math.atan2(d.x-game.me!.pos.x,d.z-game.me!.pos.z);game.me!.c.act=null;startAct(game.me!.c,'whack',()=>{});NET.fx(4);
 if(NET.on&&NET.ws&&NET.ws.readyState===1){d.pending=true;NET.send({t:'pick',id:d.id});setTimeout(()=>{d.pending=false},3000);return}
 if(NET.away)NET.picked.add(d.id);removeDrop(d.id);if(coins)takeCoins(d);else gotDrop(d)}
export function updateDrops(dt: number){const now=performance.now();dropLightStart();for(const d of[...game.drops]){if(now>d.exp){removeDrop(d.id);puff&&puff(d.x,d.z,'#fff7e8',8);if(d.mine)toast('Your '+dropName(d)+' washed away');continue}if(d.k==='coins'&&!d.mine&&d.by!==(NET.pid||game.P.id)&&!d.pending&&game.me&&game.mode==='play'&&!game.paused&&combat.ME.ko<=0&&Math.hypot(d.x-game.me.pos.x,d.z-game.me.pos.z)<1.4){/* a friend's coins are yours as you walk over them. Your own you take back with action */pickUp(d);if(!game.drops.includes(d))continue}if(d.k==='fruit'&&!d.pending&&now-d.born>1500&&game.me&&game.mode==='play'&&!game.paused&&!game.indoor&&combat.ME.ko<=0&&fruitFits()&&Math.hypot(d.x-game.me.pos.x,d.z-game.me.pos.z)<1){/* fruit is anyone's as they walk over it, a moment after it's put down */pickUp(d);if(!game.drops.includes(d))continue}d.g.visible=d.exp-now>20e3||Math.floor(now/180)%2===0;d.t+=dt;const y=groundY(d.x,d.z)+DROP_UP+Math.sin(d.t*2.2)*.05;d.g.position.y=y;d.g.rotation.y+=dt*.6;if(d.g.visible&&d.g.parent)dropLight(d.x,y,d.z,d.rk,(now-d.born)/1000)}fallenLight(dropLight);dropLightEnd(game.T)}
$('#bBag').onclick=()=>{if(bagDrag.ate){bagDrag.ate=false;return}toggleBag()};
renderBagIcon();
$('#bJump').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();jump()});
$('#eqChip').onclick=()=>{if(game.mapOpen){closeMap();return}equip(null)};
$('#bRot').onclick=e=>{e.stopPropagation();rotateBuild()};
