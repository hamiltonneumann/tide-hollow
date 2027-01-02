// Combat: your sword, HP, damage and energy, and the strangers you fight in areas. Home islands have none.
// Strangers mind their own business until they notice you: they see in front of them (never behind) and sense you when
// you're close, sooner when you run. Strike one from behind before it notices you for triple damage.
// The sword is an item: hold it and it comes out of the sheath (the sheath shows while you own one). Swings land the
// moment you tap. Each costs energy, which refills fast; spam until it runs dry and you're exhausted until it fills back up.
// Health never comes back on its own: eat fruit (fruit.ts). Strangers fight in rhythms (swing, hop away, three quick
// swings...) and sometimes dodge yours, hopping back or jumping up.
// Co-op: everyone in an area fights the same strangers. The player in the lowest slot runs them (their brains) and
// sends where they are ten times a second, plus each thing they do (swing, dodge, draw...) as it happens. Everyone else
// sends the hits they land. Each player checks the strangers' swings against themselves. XP shards from a defeated
// stranger appear only for the player who landed the last hit.
// Enemies that aren't ninjas (Rattlebones, Puddlets, Grubbins) share all of this and have f.b: see beasts.ts for how they fight.
import { COVER } from '../area/cover';
import { openMoney } from '../ui/money';
import { heapOf } from '../core/money';
import { openTown } from '../world/permits';
import { openDecorate } from '../ui/decorate';
import { withWhom } from '../town/tagalong';
import { ajarNow } from '../world/ajar';
import { srv } from '../town/roles';
import { tally } from '../save/life';
import { foeDown } from '../town/unlocks';
import { villagersHere } from '../town/villagers';
import { FOE_N } from '../net/protocol';
import { AFAR, saveUp } from '../core/afar';
import { dropChar, slimChar } from './slim';
import { allBroken, conditions, hitWith } from '../core/wear';
import { harderIn } from '../core/challenge';
import { ARROWS, arrowsIn, FIRST_PACKS, PACK_OF, pile } from '../core/arrows';
import { loot, type Loot } from '../core/locks';
import { stage } from '../render/stage';
import * as THREE from 'three';
import { game } from '../core/state';
import { scene, cam } from '../render/scene';
import { buildChar, animChar, startAct, setHeld } from './character';
import { randomApp, wearOutfit, WEAPON_ACCENT, SPECIAL_BLADES, foeFit, foeCols } from './appearance';
import { setBlade, tintWeapons, swordToHand, swordToBack, sword2ToHand, SW, arrowMesh } from './sword';
import { mulberry, hash, clamp, $, energyColor } from '../core/util';
import { resolve, edge, hitTree } from './player';
import { walkable, toSpawn } from '../world/grid';
import { isSwim, groundY } from '../world/terrain';
import { NET } from '../net/room';
import { view } from '../camera/view';
import { floats, spark, puff, splash, toast, addPart, unseen, flashChar, popBirds, CRIT } from './critters';
import { sfx, sfxVol, rr } from '../audio/sound';
import { findsNear } from '../area/finds';
import { gainXP, dropItem,takeItem, freeSlot, clearBagDrag, addDrop, renderBag , pickUp } from '../ui/inventory';
import { gW, gH } from '../core/screen';
import { addOutline, tm, mesh } from '../render/materials';
import { HP_BASE, renderMyBars, HEALFX } from '../net/party';
import { store } from '../save/store';
import { tr } from '../ui/traits';
import { FLOOR_REST, perkAt } from '../core/perks';
import { GUARD, guardBlow, guardOdds, guardWear } from '../core/guard';
import { RACING } from '../core/races';
import { addFind } from '../area/finds';
import { findName, pickFind } from '../core/finds';
import { passable, CLIMB, fallHurts } from '../area/walk';
import { SWIM } from '../core/pace';
import { flight, fly, MAGNET, NEEDLE, needle, needleAt, needleWay, shares, type Flight, type Needle } from '../core/magnet';
import { auraOn, burning, chilled, freeze, runeGlint, runeHit, runeSlam, runeSlash, runesLit, runeTick, shatter, thaw } from '../render/runefx';
import { aimShard, clearStreaks, shardPiece, shardTick, streak, shardIn, tumble } from '../render/shards';
import { hitLost, LOST, lostSays, spill, type Lost } from '../core/lost';
import { makeGhost, starPiece, type LostGhost } from '../render/lostghost';
import { perch, resolveHigh, upAt, footing, landed } from '../area/perch';
import type { Up } from '../area/state';
import { AREA,inPeace } from '../area/state';
import { MOOR, onDeck } from '../world/moor';
import type { AreaFoe } from '../area/doc';
import { INAME, runeBadge } from '../ui/icons';
import { dropsLit } from '../render/droplight';
import { burnDmg, EARTH, FIRE, ICE, RUNE_IDS, runeDmg, runeOf, RUNES, versus, WIND, type Rune } from '../core/runes';
import { BOSS_HP, foeRank, leftBehind, LEGEND_ODDS, rankOf, rarityOf, upsOf } from '../core/rarity';
import { legs, UP_STEP, type Stop } from '../area/jobs';
import { mercTargets, mercHit } from '../area/merc';
import { wildLook } from './wild';
import { sendOff } from './fetch';
import { urge } from './petlife';
import { sic } from './petfight';
import { downOver, downPace, goDown, unhurt } from './revive';
import { dummiesTick } from './dummies';
import { DUMMY } from '../core/dummy';
import { bossOf } from '../core/unlocks';
import { beastDmg, beastFate, BEASTS, BOLT, CALLS, CLOUD, HEAP, isBeast, partOf, TAKE, type BeastPart } from '../core/beasts';
import { beastEv, beastFight, beastGone, beastHow, beastHurt, beastPose, beastWaits, endBeast, heapTick, callOf, hopping, lidRing, lidUp, makeBeast, miniOf, resetBeast, type Beast } from './beasts';
import { aloft, kicked, layPits, midOf, pieces, pits } from './takeapart';
import { bolts, clearMagic, incoming, magicTick } from './beastmagic';
import { layWebs, tides, webs, wraps, wrapped, wriggle } from './bossmagic';
import { TOD, WX } from '../world/sky';
import { fireflies } from '../world/fireflies';
import { lampsLit } from '../world/lamplight';
import { bankUI } from '../world/bank';
import { shelterLook } from '../ui/shelter';
import { museumLook } from '../world/museumroom';
import { delving, haulCoins } from '../area/hauling';
import { rocks } from '../world/nearby';

/* ---------- tuning (numbers to play with) ---------- */
export const TUNE={
 dmg:[0,12,12,18],/* your three swings */sneakX:3,/* backstab multiplier */
 foeHP:60,foeDmg:[7,10],foeRun:5.4,foeSprint:7.8,foeWalk:1.3,/* chasing: a run, a sprint after anyone getting away */
 sight:9,sightCos:.5,/* sees about 60 degrees either side of straight ahead */
 senseStill:1.3,senseWalk:2.2,senseRun:4,/* how close it feels you from any side */
 enMax:100,enCost:20,enRegen:85,enDelay:.25,tiredRegen:45,/* energy */
 dodgeOdds:.35,xpKill:15,respawn:40,
 foeStun:.28,foeBeat:.2,firm:.9,foeCd:.6,clashCd:.2,openCd:.3,/* strangers with 50 to 119 health: how long a hit makes them reel, how soon they may swing after it, how long they then keep their feet, and how much sooner they swing in general, after blades clash and as a fight starts */
 str:2,/* damage per STR point */accCrit:.03,critMax:.6,critX:1.75,/* ACCURACY: crit chance per point */accDodge:.05,/* and fewer dodges */
 dexCost:.04,dexRegen:.06,/* DEX: cheaper swings, faster refill */luckXP:.1,/* LUCK: more XP */
 tiredRush:1.9,/* strangers attack this much faster at someone exhausted *//* shields are in core/guard.ts */calmX:2.2,/* energy refills this much faster with no strangers about */
 bowCost:38,bowDmg:[14,30],/* a full draw takes half a stranger's health: two shots (hamilton) */bowDraw:.3,aimAssist:.4,arrowSpeed:34,/* the bow: costly in energy, about a sword's damage */
 lowHP:.35,lowDodge:2.2,/* hurt badly: much dodgier */hurtStun:.5,lockOn:5.5,lockFar:22,/* beaten: the next one is this near you if it's fighting, or this near the one that fell */nextOn:14,nextBy:8,/* a locked-on stranger stays locked until it's this far off */spamN:3,spamWin:1.6,/* this many swings at it this fast: it backs off */slamR:2.9,slamX:1.35,/* the jump attack: reach of the shockwave and its damage against a swing 3 *//* your swing turns to a stranger this close and dashes in */dashSpd:16,searchFor:3.2,/* an unseen archer's arrow: seconds spent looking around *//* their hits hold you this long */coins:[3,9],/* dropped when beaten */hear:12/* others this close join a fight at once */};
/** The blades: their swing moves, damage for swings 1 to 3, energy per swing (times the usual) and size in the hand. */
const BLADE: Record<string,{pre:string;dmg:number[];cost:number;scale:number;fx:number}>={
 sword:{pre:'sw',dmg:[0,12,12,18],cost:1,scale:1.2,fx:2},/* longer and heavier: more damage, more energy */katana:{pre:'sw',dmg:[0,16,16,24],cost:1.15,scale:1.2,fx:2},greatsword:{pre:'sw',dmg:[0,24,24,37],cost:1.45,scale:1.25,fx:2},cutlass:{pre:'sw',dmg:[0,13,13,20],cost:.95,scale:1.2,fx:2},dual:{pre:'dw',dmg:[0,9,9,15],cost:.75,scale:1.2,fx:12},dagger:{pre:'dg',dmg:[0,5,5,9],cost:.5,scale:.7,fx:16}};
/** What strangers fight with (hamilton): each carries one, picked at random. dmg per blow (or arrow), reach of a swing,
 *  how fast it moves, how soon it swings again, how often it strings a combo and how eager it is to dodge. */
export type FoeWeapon='sword'|'katana'|'greatsword'|'cutlass'|'dual'|'dagger'|'bow';
export const FOE_W: Record<FoeWeapon,{dmg:[number,number];reach:number;spd:number;cd:number;combo:number;dodge:number;scale:number}>={
 sword:{dmg:[7,10],reach:2.2,spd:1,cd:1,combo:1,dodge:1,scale:1.2},katana:{dmg:[10,14],reach:2.5,spd:.95,cd:1.25,combo:1.1,dodge:.7,scale:1.2},greatsword:{dmg:[13,18],reach:2.6,spd:.85,cd:1.6,combo:.8,dodge:.35,scale:1.25},cutlass:{dmg:[8,12],reach:2.1,spd:1.05,cd:.95,combo:1.4,dodge:.9,scale:1.2},dual:{dmg:[5,8],reach:2.1,spd:1.02,cd:.75,combo:2,dodge:1,scale:1.15},
 dagger:{dmg:[4,7],reach:1.9,spd:1.12,cd:.6,combo:1.3,dodge:1.5,scale:.7},bow:{dmg:[8,12],reach:0,spd:.95,cd:1,combo:0,dodge:1.3,scale:1}};
/** A stranger's energy: running drains it, sprinting fast; empty, it's worn out (slow, no swings) until it's back to FOE_EN.rest. */
const FOE_EN={max:100,sprint:16,run:5,swing:12,shot:18,regen:26,rest:65,tiredSpd:2.2};
/** The action button (a key or a finger on the screen) or not. */
export const PRESS={on:false,id:null as null|number|string,x:0,y:0};
/** Energy a swing costs and how fast it refills, after DEX. */
const enCost=()=>ME.feast>0?0:TUNE.enCost*Math.max(.5,1-TUNE.dexCost*tr('dex')),regenX=()=>1+TUNE.dexRegen*tr('dex');
/* how strangers fight: a: one swing, c: a quick combo, d: hop away. They loop through a rhythm, then pick another */
const RHYTHMS=['a d a a a','c d a','a a d c','d c a','a c','c a d a a'];

export interface Foe{/** on a path: the stop it's heading for, how long it's been walking there, and its place in the group */leg?:number;legT?:number;legMax?:number;off2?:{x:number;z:number};c:any;pos:THREE.Vector3;yaw:number;home:{x:number;z:number};hp:number;st:'idle'|'alert'|'draw'|'fight'|'return'|'dead'|'heap';/** what it is, if it isn't a ninja (beasts.ts) */b?:Beast;
 t:number;search?:number;sWho?:string|null;wait:number;tgt:{x:number;z:number}|null;sus:number;q:boolean;cd:number;stun:number;kb:{x:number;z:number};lost:number;side:number;bar:HTMLElement;glint:boolean;fl:number;plan:string[];chain:number;dodge:number;dcd:number;jy:number;vy:number;
 i:number;who:string|null;cols:string[];nx?:number;nz?:number;nyaw?:number;
 pers:{spd:number;agg:number;flank:number};vel:{x:number;z:number};dash:number;hits:number[];/** its shield: seconds it stays up, or -1 as soon as it can. Then the blows it has taken, when it can raise it again, and until when it's too surprised to think of it (game.T) */block:number;gn?:number;gT?:number;daze?:number;
 /** its weapon, its energy (it tires too), where it wants to stand in the ring round you, and a bow's draw */wk:FoeWeapon;/** how many upgrades its weapon has: it hits as much harder as yours would */lv?:number;/** the only one placed there */solo?:boolean;en:number;tired:boolean;/** seconds spent chasing without catching up */chaseT?:number;slot:number|null;drawT:number;
 /** your swings at it lately, and backing off from a flurry before it jumps back in */spam:number[];retreat:number;hop?:boolean;
 /** when a big one can next be staggered (game.T) */firm?:number;/** knocked flat: seconds until it gets up, and when it can next be knocked down (game.T) */down?:number;floorT?:number;/** what makes this one different (areas set these), and whether it's too far off to draw */o:FoeOpt;off?:boolean;/** time its body hasn't moved on by yet (core/afar.ts) */late?:number;/** up on something: a roof, a wall */up?:Up|null;/** how long it's been trying to get back to a spot it can't walk to */upT?:number;
 /** what an element has left on it (core/runes.ts): seconds of chill, seconds frozen and when it can freeze again (game.T), the fire, and when it last said how it takes an element */slow?:number;frz?:number;frzT?:number;burn?:{t:number;n:number;d:number;by:string}|null;rnT?:number;
 /** one of an area's people rather than an enemy (area/folk.ts): what a blow does to them */folk?:(dmg:number,ux:number,uz:number)=>void;/** a scarecrow test dummy (dummies.ts), which also has folk: when it was last hit (game.T), and what a burn does to it */dummy?:{hitT:number;burn:(d:number)=>void}}
/** How tough a stranger is. rs: seconds until it's back, 0 for never. */
export interface FoeOpt{hp:number;/** its health as placed, before its world made it harder (core/challenge.ts): what kind of enemy it is goes by this */base?:number;/** how much sooner it swings again, how much more it dodges, and how readily it joins in while another is attacking (the chance each second) */pace?:number;dodge?:number;gang?:number;dmg:number;spd:number;see:number;walk:number;xp:number;coins:number[];rs:number;size:number;name:string;/** metres off the ground */y?:number;/** the stops of its path, if it has one */route?:Stop[];/** what a beaten one can leave */drops?:Loot[]}
/** How tough it was placed: easy, ordinary, tough or a boss, whichever world it's in. */
const placedHP=(f: Foe)=>f.o.base??f.o.hp;
const PLAIN=(): FoeOpt=>({hp:TUNE.foeHP,dmg:1,spd:1,see:TUNE.sight,walk:3.5,xp:TUNE.xpKill,coins:TUNE.coins,rs:TUNE.respawn,size:1,name:''});
export const foes: Foe[]=[];
/** An area's people who can be hurt. They never fight, and nothing aims at them for you: only a lock-on, a wide swing or an arrow finds them. */
export const folk: Foe[]=[];
/** Scarecrow test dummies on a home island (dummies.ts): you go for them as you would for an enemy. */
export const dummies: Foe[]=[];
const marks=()=>dummies.length?[...foes,...dummies]:foes,hittable=()=>folk.length?[...marks(),...folk]:marks();
/** Everything you can do to an enemy counts on this one: not a person, and not Sam. */
const fair=(f: Foe)=>!f.folk||!!f.dummy;
/** In a fight, or going for an enemy, with a weapon in your hand: no tap locks on to one of an area's people, or starts a chat (hamilton 2027-01-02). */
export function brawling(){const me=game.me,L=ME.lockF;if(!me||!(BLADE[game.P.eq||'']||game.P.eq==='bow'))return false;
 return !!ME.went||!!L&&fair(L)&&alive(L)||foes.some(f=>fighting(f)&&!f.off&&f.pos.distanceTo(me.pos)<TUNE.nextOn)}
/** A person, who you never mean to fight while there are enemies about. Sam's lesson is a fight of its own. */
const bystander=(f: Foe)=>!fair(f)&&f!==SPAR.f;
let campOf: string|null=null;
export const ME={/* seconds left of a Capling's cloud: your controls are turned around */dizzy:0,/** seconds left on one of Queen Silkmaw's webs, wrapped up in it, and standing in The Hollow's tide */web:0,wrap:0,wet:0,/** and in Dustail's quicksand */sand:0,/** Duchess Honeysting's honey, and Klonk's oil */honey:0,oil:0,feast:0,/* seconds of a good meal left: swings are free */tt:0,/** what's landing: swing 1 to 3, or 4 for the jump attack */move:0,en:TUNE.enMax,enT:0,tired:false,wasTired:false,stun:0,hold:false,holdAt:0,exT:0,guard:false,pend:false,guarded:false,aiming:false,bowT:0,lowOn:false,lowWalk:0,/** Second wind has already saved you in this fight */winded:false,combo:0,out:99,ko:0,lunge:null as null|{x:number;z:number;t:number;then?:()=>void;f?:Foe},lockF:null as null|Foe,/** the one your own attack locked on to (not a tap), and when you last let go of one (game.T) */lockA:null as null|Foe,/** someone you went for who hadn't noticed you, and when (game.T): locked on to if that wakes them */went:null as null|Foe,wentT:0,freeT:-1,/** which way they were last frame, while you aim the bow at them */lockB:null as null|number,slam:false,kb:{x:0,z:0}};
export const combat={hitstop:0,ME};
/** Sailor Sam while he's teaching you (world/duel.ts): hitting him doesn't wear your weapon out, and you tire as you would in a real fight. */
export const SPAR={f:null as Foe|null,/** his energy lesson: nothing comes back until you've used it all up, so even slow swings get there */drain:false};
/** The most enemies an area sets out at once (area/doc.ts MAX.foes). */
const MAX_FOES=100;

/* ---------- helpers ---------- */
const ang=(a: number)=>Math.atan2(Math.sin(a),Math.cos(a));
const V=new THREE.Vector3();
const alive=(f: Foe)=>f.st!=='dead';
export const fighting=(f: Foe)=>f.st==='alert'||f.st==='draw'||f.st==='fight';
const hpMax=()=>game.P.hpMax||HP_BASE;
export const visible=()=>!!game.me&&game.mode==='play'&&!game.indoor&&!game.hall&&ME.ko<=0;
export const myId=()=>NET.pid||game.P.id;
/** Am I the one running the strangers? The lowest slot on the island (or you, offline). */
export function isHost(){if(!NET.on)return true;const mine=NET.slot??0;return!game.bots.some((b: any)=>b.net&&b.slot!=null&&b.slot<mine)}
export function send(o: any){if(NET.on)NET.send({t:'foe',...o})}
/** Everyone the strangers can see: you, and other players on the island who are outdoors and not knocked out. */
export interface Tgt{id:string;pos:THREE.Vector3;/** which way they face */yaw?:number;speed:number;swim:boolean;vx:number;vz:number;tired?:boolean}
const lastP=new Map<string,{x:number;z:number;vx:number;vz:number}>();
function targets(dt: number): Tgt[]{const out: Tgt[]=[];if(visible())out.push({id:myId(),pos:game.me!.pos,yaw:game.me!.yaw,speed:Math.hypot(game.me!.wx||0,game.me!.wz||0),swim:!!game.me!.c.swim,vx:0,vz:0,tired:ME.tired});
 for(const b of game.bots as any[])if(b.net&&!b.inside&&b.pos&&!(b.c&&b.c.koUntil>performance.now()))out.push({id:b.id,pos:b.pos,yaw:b.c?b.c.g.rotation.y:b.yaw,speed:Math.hypot(b.vx||0,b.vz||0),swim:!!b.c.swim,vx:0,vz:0,tired:!!b.c.exh});
 for(const m of mercTargets())out.push({id:m.id,pos:m.pos,speed:0,swim:false,vx:0,vz:0});
 if(AREA.on)for(let i=out.length-1;i>=0;i--)if(inPeace(out[i].pos.x,out[i].pos.z))out.splice(i,1);/* in a no-weapon zone, nobody comes after you */
 for(const t of out){const l=lastP.get(t.id),k=Math.min(1,dt*6);if(l&&dt>0){l.vx+=((t.pos.x-l.x)/dt-l.vx)*k;l.vz+=((t.pos.z-l.z)/dt-l.vz)*k;l.x=t.pos.x;l.z=t.pos.z;t.vx=l.vx;t.vz=l.vz}else lastP.set(t.id,{x:t.pos.x,z:t.pos.z,vx:0,vz:0});t.speed=Math.max(t.speed,Math.hypot(t.vx,t.vz))}return out}/* how fast each is going, and which way */
/** Slows the whole game for a few frames when a blow lands (hit-stop), which sells the impact. */
export function timeScale(raw: number){if(combat.hitstop>0){combat.hitstop-=raw;return .05}return 1}
/** Health back from eating (the only way to get it back). */
export function healMe(n: number){const max=hpMax(),old=clamp(game.P.hp??max,0,max);HEALFX.from=old;HEALFX.t=performance.now();setHP(old+n);if(game.me)flashChar(game.me.c,'#ffffff',2,.08,.08);{const b=document.querySelector<HTMLElement>('#hud .pb.me .bar.hp');if(b){b.classList.remove('healGlow');void b.offsetWidth;b.classList.add('healGlow')}}
 setTimeout(renderMyBars,460);setTimeout(renderMyBars,1400)}/* the bar shows the heal first, then fills up to it (party.ts) */
export const hpFull=()=>(game.P.hp??hpMax())>=hpMax();
export function setHP(v: number){game.P.hp=clamp(Math.round(v),0,hpMax());renderMyBars();store.set('th_player',game.P)/* kept across a reload */}
function pop(text: string,x: number,y: number,z: number,cls: string,life=.9){if(unseen(x,z))return;const d=document.createElement('div');d.className='ft '+cls;d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y,z,life})}
export const popText=(text: string,x: number,y: number,z: number,cls: string)=>pop(text,x,y,z,cls);
/** A meal that keeps you going: no tiring for a while. */
export function feast(s: number){ME.feast=Math.max(ME.feast,s);ME.en=TUNE.enMax;ME.tired=false;if(game.me){game.me.c.tired=0;pop('Full of energy!',game.me.pos.x,game.me.pos.y+2.2,game.me.pos.z,'alert',1.2)}}
/** A blow from someone fighting on your side (area/merc.ts). */
export function allyHit(f: Foe,dmg: number,ux: number,uz: number){if(f.st==='dead'||f.dodge>0)return;if(f.block>0){onGuard(f,ux,uz);return}hurtFx(f,dmg,ux,uz,0);if(f.dummy){f.folk!(dmg,ux,uz);return}if(isHost())hurtApply(f,dmg,ux,uz,false,myId());else send({h:[f.i,dmg,+ux.toFixed(2),+uz.toFixed(2),0,0]})}
function flash(k: string){let f=$('#cFlash');if(!f){f=document.createElement('div');f.id='cFlash';$('#app').appendChild(f)}f.className='';void f.offsetWidth;f.className=k}
/** A lunge or a shove on yourself. Up on a roof, what's under your feet isn't in the way. */
function moveMe(dx: number,dz: number){const me=game.me!;if(!(me.up||me.jy>0)||onDeck(me.pos.x,me.pos.z)){const on=onDeck(me.pos.x,me.pos.z);moveBy(me.pos,dx,dz);if(on)[me.pos.x,me.pos.z]=MOOR.inside(me.pos.x,me.pos.z);/* a shove doesn't put you overboard */return}const[x,z]=edge(...resolveHigh(me.pos.x+dx,me.pos.z+dz,.42,me.pos.y,me.jy>0));me.pos.x=x;me.pos.z=z}
export function moveBy(p: THREE.Vector3,dx: number,dz: number,r=.42){let[x,z]=resolve(p.x+dx,p.z+dz,r);[x,z]=edge(x,z);if(AREA.on&&!passable(p.x,p.z,x,z)){if(passable(p.x,p.z,x,p.z))z=p.z;else if(passable(p.x,p.z,p.x,z))x=p.x;else return}p.x=x;p.z=z}

/* ---------- slash arcs: a pale crescent that flashes along the blade's path ---------- */
const ARC_G=new THREE.RingGeometry(.5,1.5,24,1,-1.15,2.3);
const arcs: {g:THREE.Group;m:THREE.Mesh;t:number;l:number}[]=[];
export function slashFx(c: any,n: number,col: string){if(c.rn){runeSlash(c,n);return}const mat=new THREE.MeshBasicMaterial({color:c.trail||col/* a weapon trail in your own color, core/rewards.ts */,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false});
 const m=new THREE.Mesh(ARC_G,mat);m.rotation.x=-Math.PI/2;const w=new THREE.Group();w.rotation.y=-Math.PI/2;w.add(m);
 const tilt=new THREE.Group();tilt.rotation.z=n===1?.22:n===2?-.5:Math.PI/2;tilt.add(w);/* the crescent leans with the swing: flat, rising, or straight down */
 const g=new THREE.Group();g.position.copy(c.g.position);g.position.y+=.8;g.rotation.y=c.g.rotation.y;g.add(tilt);scene.add(g);arcs.push({g,m,t:0,l:c.trail?.3:.16})}
function arcTick(dt: number){for(let i=arcs.length-1;i>=0;i--){const a=arcs[i];a.t+=dt;const u=a.t/a.l;a.g.scale.setScalar(.85+u*.3);(a.m.material as THREE.MeshBasicMaterial).opacity=.85*(1-u);if(u>=1){scene.remove(a.g);(a.m.material as THREE.Material).dispose();arcs.splice(i,1)}}}

/* ---------- hit feedback: white flash, a blast of bits in the direction of the blow, and popping like a balloon ---------- */
const WHITE=new THREE.MeshBasicMaterial({color:0xffffff});
function flashWhite(f: Foe){if(f.fl<=0)f.c.g.traverse((o: any)=>{if(o.isMesh&&!o.userData.isOl&&o!==f.c.shield){o.userData.m0=o.material;o.material=WHITE}});f.fl=.085}
/** A critical (or sneak) hit: you and the stranger light up white and the moment hangs (hamilton). */
const CRIT_FREEZE=.5;
function critFreeze(f: Foe){if(f.fl<=0)f.c.g.traverse((o: any)=>{if(o.isMesh&&!o.userData.isOl&&o!==f.c.shield){o.userData.m0=o.material;o.material=WHITE}});f.fl=CRIT_FREEZE;
 if(game.me)flashChar(game.me.c,'#ffffff',1,CRIT_FREEZE,0);combat.hitstop=Math.max(combat.hitstop,CRIT_FREEZE);view.camShake=Math.max(view.camShake,.25);flash('crit')}
function unflash(f: Foe){f.fl=0;f.c.g.traverse((o: any)=>{if(o.isMesh&&o.userData.m0){o.material=o.userData.m0;o.userData.m0=null}})}
/** Bits that blast out in the direction of the blow, in the colours of whoever was hit. */
function blast(x: number,y: number,z: number,ux: number,uz: number,cols: string[],n: number){for(let i=0;i<n;i++){const a=Math.atan2(ux,uz)+(Math.random()-.5)*1.3,s=4+Math.random()*7;
  addPart(x,y+(Math.random()-.3)*.5,z,Math.sin(a)*s,1+Math.random()*4.5,Math.cos(a)*s,.3+Math.random()*.3,cols[i%cols.length],1.4)}}
const bits: {m:THREE.Mesh;v:THREE.Vector3;w:THREE.Vector3;t:number;s0:THREE.Vector3}[]=[];
/** Out of HP: the stranger bursts like a balloon into its pieces, which bounce and crumble away. */
export function popFoe(f: Foe,ux: number,uz: number){const c=f.c;unflash(f);if(unseen(f.pos.x,f.pos.z)){c.g.visible=false;return}c.g.updateMatrixWorld(true);const ctr=f.pos.clone();ctr.y+=.75;
 const L: {g:THREE.BufferGeometry;m:THREE.Material;W:THREE.Matrix4;r:number}[]=[];/* the pieces it was built from (slim.ts), the biggest ones: the specks would only be lost in the dust */
 for(const b of c.bits||[])L.push({g:b.g,m:b.m,W:new THREE.Matrix4().multiplyMatrices(b.at.matrixWorld,b.M),r:b.r});L.sort((a,b)=>b.r-a.r);L.length=Math.min(L.length,24);
 c.g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl||o.userData.slim||!o.visible||(o.material&&o.material.transparent))return;L.push({g:o.geometry,m:o.material,W:o.matrixWorld,r:1})});
 for(const q of L){const m=new THREE.Mesh(q.g,q.m);q.W.decompose(m.position,m.quaternion,m.scale);
  const d=m.position.clone().sub(ctr);d.y=Math.abs(d.y)+.35;d.normalize();const s=3.5+Math.random()*4;m.castShadow=q.r>.12;scene.add(m);
  bits.push({m,v:new THREE.Vector3(d.x*s+ux*3,2.5+d.y*s+Math.random()*2,d.z*s+uz*3),w:new THREE.Vector3((Math.random()-.5)*14,(Math.random()-.5)*14,(Math.random()-.5)*14),t:-Math.random()*.25,s0:m.scale.clone()})}
 c.g.visible=false;puff(f.pos.x,f.pos.z,f.cols[0],22);blast(ctr.x,ctr.y,ctr.z,ux,uz,f.cols,24);sfx('pop',Math.max(.4,sfxVol(f.pos.x,f.pos.z)),rr(.05))}
function bitTick(dt: number){for(let i=bits.length-1;i>=0;i--){const b=bits[i],m=b.m;b.t+=dt;b.v.y-=20*dt;m.position.addScaledVector(b.v,dt);m.rotation.x+=b.w.x*dt;m.rotation.y+=b.w.y*dt;m.rotation.z+=b.w.z*dt;
  const gy=groundY(m.position.x,m.position.z)+.03;if(m.position.y<gy){m.position.y=gy;b.v.y*=-.35;b.v.x*=.55;b.v.z*=.55;b.w.multiplyScalar(.6)}
  if(b.t>1){const k=Math.max(0,1-(b.t-1)/.6);m.scale.copy(b.s0).multiplyScalar(k);if(k<=0){scene.remove(m);bits.splice(i,1);if(Math.random()<.3)puff(m.position.x,m.position.z,'#e9dcc6',2)}}}}/* crumble */

/* ---------- XP shards: only the player who landed the last hit sees theirs; come close and they dart at you like needles (core/magnet.ts, and render/shards.ts for how they look) ---------- */
const orbs: {g:THREE.Group;v:THREE.Vector3;t:number;xp:number;fly?:Flight;/** an XP shard, and once it's on its way, how */shard?:boolean;dart?:Needle;coin?:boolean;own?:boolean;/** only for show: already counted */show?:boolean}[]=[];
const COIN_G=new THREE.CylinderGeometry(.13,.13,.04,16),COIN_M=tm('#ffcf4a');
/** Coins somebody put on the ground, in a small heap (ui/inventory.ts, addDrop). */
export function coinPile(n: number){const g=new THREE.Group(),k=heapOf(n);for(let i=0;i<k;i++){const m=mesh(COIN_G,COIN_M),low=i<5,a=i*2.4,r=low?(k>1?.17:0):.08;m.position.set(Math.cos(a)*r,low?i*.012:.06+(i-5)*.045,Math.sin(a)*r);m.rotation.set(Math.sin(a)*.3,0,Math.cos(a)*.3);g.add(m)}return g}
function spawnShards(x: number,y: number,z: number,total: number){const all=shares(total),turn=Math.random()*Math.PI*2;all.forEach((xp,i)=>{const g=shardPiece(i?.85+Math.random()*.3:1.2);g.position.set(x,y,z);g.rotation.set(Math.random()*6,Math.random()*6,0);scene.add(g);
  const a=turn+(i+Math.random()*.6)/all.length*Math.PI*2,s=1.8+Math.random()*1.6;orbs.push({g,v:new THREE.Vector3(Math.cos(a)*s,4.5+Math.random()*2,Math.sin(a)*s),t:0,xp,shard:true})});if(all.length)sfx('shatter',.8,rr(.05))}
/** Into your purse or out of it, without counting as earned or spent: a Grubbin's grab, and getting it back. */
export function purse(n: number){game.P.coins=(game.P.coins||0)+n;store.set('th_player',game.P);const mo=$('#hud .money span');if(mo)mo.textContent=game.P.coins.toLocaleString();hudBump('#hud .money','bump')}
/** Straight into your purse. */
export function gainCoins(n: number){tally(n<0?'spent':'earned',Math.abs(n));if(n>0&&delving())haulCoins(n);/* waits in the chest outside the cave */else purse(n)}
/** Coins from a beaten stranger: they hop out and spin on the ground until you come near (only you see yours). own: they were yours to begin with. */
export function spawnCoins(x: number,y: number,z: number,n: number,own=false,show=false){for(let i=0;i<n;i++){const g=new THREE.Group(),m=mesh(COIN_G,COIN_M);m.rotation.x=Math.PI/2;g.add(m);addOutline(m);g.position.set(x,y,z);scene.add(g);
  const a=Math.random()*Math.PI*2,s=1.2+Math.random()*1.8;orbs.push({g,v:new THREE.Vector3(Math.cos(a)*s,5+Math.random()*2,Math.sin(a)*s),t:-MAGNET.gap*i,xp:0,coin:true,own,show})}}
/** Picking up coins or XP: a thin ring of light ripples out at your feet (gold or blue). Small on purpose. */
const RING_G=new THREE.RingGeometry(.92,1,40),rings: {m:THREE.Mesh;t:number}[]=[];
function pickRing(col: number){const me=game.me;if(!me)return;const live=rings.filter(r=>r.t<.4);if(live.length>2)return;/* a burst of pickups is one ripple, not a flood */
 const m=new THREE.Mesh(RING_G,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(me.pos.x,me.pos.y+.06,me.pos.z);m.scale.setScalar(.35);scene.add(m);rings.push({m,t:0})}
function ringTick(dt: number){const me=game.me;for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.t+=dt;const k=r.t/.45;if(k>=1){scene.remove(r.m);(r.m.material as THREE.Material).dispose();rings.splice(i,1);continue}
 if(me)r.m.position.set(me.pos.x,me.pos.y+.06,me.pos.z);r.m.scale.setScalar(.35+.75*(1-(1-k)*(1-k)));(r.m.material as THREE.MeshBasicMaterial).opacity=.85*(1-k)}}
/** Picking up coins or XP: the counter or bar gives a little bounce. */
const bumped: Record<string,number>={};
function hudBump(sel: string,cls: string){const e=document.querySelector<HTMLElement>(sel),now=performance.now();if(!e||now-(bumped[sel]||-1e4)<140)return;bumped[sel]=now;/* a stream of coins keeps it bouncing: starting over with each one would hold it still */e.classList.remove(cls);void e.offsetWidth;e.classList.add(cls)}
let xpUp: {p:HTMLElement;n:number;at:number}|null=null;
function xpPop(n: number){const b=document.querySelector<HTMLElement>('#hud .pb.me .bar:not(.hp)');if(!b)return;const now=performance.now();
 if(xpUp&&now-xpUp.at<MAGNET.run*1000&&xpUp.p.isConnected){xpUp.n+=n;xpUp.at=now;xpUp.p.textContent='+'+xpUp.n+' XP';return}/* shards that land together add up in one number */
 const r=b.getBoundingClientRect(),p=document.createElement('div');p.className='xpPop';p.textContent='+'+n+' XP';p.style.left=(r.right+6)+'px';p.style.top=(r.top-8)+'px';document.body.appendChild(p);xpUp={p,n,at:now};setTimeout(()=>p.remove(),820)}
/** How many coins or shards have landed in a row, so each sounds a little higher than the last. */
const runs={coin:{n:0,at:-9},xp:{n:0,at:-9}};
function inARow(k: 'coin'|'xp'){const r=runs[k];r.n=game.T-r.at<MAGNET.run?r.n+1:0;r.at=game.T;return r.n}
function caughtOrb(o: typeof orbs[number]){if(o.coin){if(o.show)hudBump('#hud .money','bump');else if(o.own)purse(1);else gainCoins(1);pickRing(0xffcf4a);sfx('tap',.7,Math.min(2,1.4+inARow('coin')*.05))}
 else{if(!o.show)gainXP(o.xp);hudBump('#hud .pb.me .bar:not(.hp)','xpb');pickRing(0x4a9bff);if(!o.show)xpPop(o.xp);sfx('shard'+Math.min(5,inARow('xp')),.8)}}
let owed=0;
/** XP for something other than a fight (core/xp.ts). Luck adds to it as usual. It lands once you're up and about with no window open, so leveling up is never hidden behind one. Trying out an area in the world maker gives none. */
export function earnXP(n: number){if(!(AREA.on&&AREA.test))owed+=Math.round(n*(1+TUNE.luckXP*tr('luck')))}
function payXP(){if(!owed||view.show/* once you've shown off your catch */||!game.me||game.mode!=='play'||game.paused||ME.ko>0)return;const n=owed;owed=0;gainXP(n);hudBump('#hud .pb.me .bar:not(.hp)','xpb');pickRing(0x4a9bff);xpPop(n)}
const ORB_TO=new THREE.Vector3(),WAY=new THREE.Vector3();let nextDart=0;
function orbTick(dt: number){const me=game.me;for(let i=orbs.length-1;i>=0;i--){const o=orbs[i],g=o.g;o.t+=dt;if(o.coin||o.show)g.rotation.y+=dt*(o.fly?12:4);
  if(me&&o.shard){ORB_TO.set(me.pos.x,me.pos.y+1,me.pos.z);
   if(!o.dart&&o.t>NEEDLE.wait&&game.T>=nextDart&&game.mode==='play'&&g.position.distanceTo(ORB_TO)<MAGNET.reach){nextDart=Math.max(nextDart+NEEDLE.gap,game.T+NEEDLE.gap*.5);/* one after another, however slow the frames */o.dart=needle(g.position,o.v,ORB_TO,(i%2?1:-1)*(.45+Math.random()*.55));streak(o.dart);sfx('needle',.45,rr(.12),NEEDLE.aim)}
   if(o.dart){const n=o.dart;n.t+=dt;if(needleAt(n,ORB_TO,n.t,g.position)){shardIn(ORB_TO);scene.remove(g);orbs.splice(i,1);caughtOrb(o)}else{needleWay(n,ORB_TO,n.t,WAY);aimShard(g,WAY,n.t/NEEDLE.aim)}continue}}
  else if(me){ORB_TO.set(me.pos.x,me.pos.y+1,me.pos.z);if(!o.fly&&o.t>MAGNET.wait&&game.mode==='play'){const d=g.position.distanceTo(ORB_TO);if(d<MAGNET.reach)o.fly=flight(g.position,o.v,d)}
   if(o.fly){const k=fly(o.fly,ORB_TO,dt,g.position);if(k){g.scale.setScalar(k);if(Math.random()<dt*30)addPart(g.position.x,g.position.y,g.position.z,0,.2,0,.25,o.coin?0xffdf7a:0x7cc0ff,.5,true)}else{scene.remove(g);orbs.splice(i,1);caughtOrb(o)}continue}}
  o.v.y-=14*dt;g.position.addScaledVector(o.v,dt);const gy=groundY(g.position.x,g.position.z)+.35+Math.sin(o.t*3+i)*.06;const down=g.position.y<gy;if(down){g.position.y=gy;o.v.set(0,0,0)}if(o.shard)tumble(g,dt,down,o.t+i);
  if(o.t>90){scene.remove(g);orbs.splice(i,1)}}}

/* ---------- you ---------- */
/** Holding the sword (it's an item) draws it; putting it away sheathes it. */
export function drawSword(){const c=game.me!.c;if(c.swD||c.swim||game.indoor)return;if(c.act&&!SW[c.act.k])c.act=null;const k=BLADE[game.P.eq||'']?game.P.eq!:'sword';if(isBroken(k))return;c.swD=true;c.wk=k;
 if(k==='dagger'){c.act=null;swordToHand(c,BLADE.dagger.scale);NET.fx(12,16)}/* a dagger is just there in your hand */
 else{startAct(c,'draw',()=>{swordToHand(c);if(k==='dual')sword2ToHand(c)});NET.fx(12,k==='dual'?12:1)}ME.out=0}
export function sheathe(instant?: boolean){const c=game.me&&game.me.c;if(!c||!c.swD)return;c.swD=false;if(instant||c.swim){c.act=null;swordToBack(c)}else startAct(c,'sheathe',()=>swordToBack(c));NET.fx(12,2)}
/** Out of energy: say so once, not on every tap. */
function exhaust(){const me=game.me;if(!me)return;const was=ME.tired;ME.tired=true;me.c.tired=1;if(!was&&performance.now()-(ME.exT||0)>1500){ME.exT=performance.now();pop('Exhausted!',me.pos.x,me.pos.y+2,me.pos.z,'tired')}}
/** The action button while holding the sword: swing. A door, seat or mailbox in reach wins, unless a fight is on. */
export function swordAction(hasTarget: boolean){const c=game.me&&game.me.c;if(ME.ko>0||game.me&&game.me.cl)return true;/* both hands on the wall */const eq=game.P.eq;if(!c||!c.sword||!(BLADE[eq||'']||eq==='bow'))return false;
 const me=game.me!,L=ME.lockF,near=foes.some(f=>fighting(f)&&f.pos.distanceTo(me.pos)<8)||!!(L&&L.folk&&L.st!=='dead'&&L.pos.distanceTo(me.pos)<8)||(AREA.on&&(me.jy||0)>.45)||!!ghostIn(3);/* locked on to someone, or in the air: that's an attack, not a chat */if(hasTarget&&!near)return false;
 if(isBroken(eq)){sayBroken(eq!);return true}
 if(eq==='bow'){bowAction();return true}
 if(PRESS.on&&c.swD&&!ME.tired){/* pressed while you're still reeling from a blow: the guard comes up as soon as you can move */ME.pend=true;ME.guarded=false;ME.hold=true;ME.holdAt=performance.now();return true}/* wait to see: a tap swings when you let go, a hold raises your guard (hamilton: holding must never swing) */
 swordAttack();return true}
/** Letting go of the action button: lowers a guard, or looses an arrow. */
export function actRelease(){PRESS.on=false;PRESS.id=null;ME.hold=false;if(ME.pend){ME.pend=false;if(!ME.guarded&&game.me&&game.me.c.swD&&ME.ko<=0)swordAttack()}if(ME.aiming)fireBow()}
function nearestFoe(R: number){const me=game.me!;const L=ME.lockF;if(L&&L.st!=='dead'&&Math.hypot(L.pos.x-me.pos.x,L.pos.z-me.pos.z)<R*1.6)return L;/* locked on: always that one, and nobody else while it's too far off */if(L)return null;let best: Foe|null=null,bs=1e9;for(const f of marks()){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R)continue;
  const s=d*(Math.abs(ang(Math.atan2(dx,dz)-me.yaw))<1.2?1:1.8);if(s<bs){bs=s;best=f}}return best}
/* ---------- auto lock-on (hamilton; a setting, on unless switched off): attacking someone locks on to them, and when they're beaten it moves to the next of the group. Tap the ring to let go: it stays off until your next attack ---------- */
const autoLock=()=>game.P.set.autoLock!==false;
const calmAt=(f: Foe)=>AREA.on&&(inPeace(f.pos.x,f.pos.z)||inPeace(game.me!.pos.x,game.me!.pos.z));
function lockTo(f: Foe){ME.lockF=ME.lockA=f;ME.went=null;sfx('tap',.5,1.4)}
/** It has spotted you or is fighting: auto lock-on leaves everybody else alone (hamilton). A practice dummy never notices anything, so it always counts. */
const noticed=(f: Foe)=>fighting(f)||f.st==='heap'||!!f.dummy;
/** You attacked this one: locked on to now, or as soon as it notices you. */
function wentFor(f: Foe){if(calmAt(f))return;if(noticed(f))lockTo(f);else{ME.went=f;ME.wentT=game.T}}
/** Who this swing goes for, locked on to from here. One your own attack locked, now out of reach, gives way to somebody close by; one you tapped never does. */
function goFor(): Foe|null{let f=nearestFoe(TUNE.lockOn);if(!autoLock())return f;const L=ME.lockF;
 if(!f&&L&&L===ME.lockA){ME.lockF=null;f=nearestFoe(TUNE.lockOn);if(!f||calmAt(f)){ME.lockF=L;return null}}
 if(f&&!ME.lockF)wentFor(f);return f}
/** The one you were on is beaten, or has given up: the nearest of those fighting. Never one that hasn't noticed you. */
function nextFoe(was: Foe): Foe|null{const me=game.me!;let best: Foe|null=null,bs=1e9;
 for(const f of marks()){if(f===was||f.st==='dead'||f.off||!f.c.g.visible||!noticed(f)||calmAt(f))continue;const d=Math.hypot(f.pos.x-me.pos.x,f.pos.z-me.pos.z),on=fighting(f);
  if(on?d>TUNE.nextOn:Math.hypot(f.pos.x-was.pos.x,f.pos.z-was.pos.z)>TUNE.nextBy)continue;const s=d+(on?0:100);if(s<bs){bs=s;best=f}}
 return best}
/** Exhausted: no swings and no jumps until the energy is back (said once, when it happens; extra taps stay quiet). */
export function tooTired(){return !!(ME.tired&&game.me)}
export function swordAttack(){const me=game.me!,c=me.c;if(!c.swD){drawSword();return}
 if(ME.wrap>0){wriggle();return}
 if(tooTired()||ME.stun>0)return;
 if(ME.lunge&&ME.lunge.then)return;/* already dashing in to swing */
 if(ME.slam)return;
 if((me.jy||0)>.45&&!c.swim){/* in the air: the jump attack, straight down onto the ground */const cost=enCost()*BLADE[c.wk||'sword'].cost*1.5;if(ME.en<cost){exhaust();return}ME.en-=cost;ME.enT=0;
  ME.slam=true;me.vy=-22;c.act=null;startAct(c,BLADE[c.wk||'sword'].pre+'3');{const f=goFor();if(f){me.yaw=Math.atan2(f.pos.x-me.pos.x,f.pos.z-me.pos.z);c.g.rotation.y=me.yaw}}sfx('swish',1,.7);ME.out=0;return}
 const a=c.act;if(a){const m=SW[a.k];/* a tap during a swing's follow-through cuts straight into the next swing (no waiting on the recovery) */
  const B=BLADE[c.wk||'sword'];if(!m||!a.k.startsWith(B.pre)||a.t<m.hit+.04){if(a.k==='draw'||a.k.startsWith(B.pre))me.comboQ=true;return}c.act=null}
 const B=BLADE[c.wk||'sword'],cost=enCost()*B.cost;
 if(ME.en<cost){exhaust();return}
 ME.en-=cost;ME.enT=0;if(ME.en<cost){exhaust()}
 const chain=performance.now()-(c.lastEnd||0)<420||(a&&a.k.startsWith(B.pre));const n=chain?ME.combo%3+1:1;ME.combo=n;
 const inc=incoming(),f=inc?null:goFor(),gh=inc||f?null:ghostIn(TUNE.lockOn),to=f?f.pos:gh;if(inc){me.yaw=inc.yaw;c.g.rotation.y=me.yaw}/* a Hexcowl's magic on its way: stand your ground and hit it back, no dash */
 /* lock on (hamilton): turn to the nearest one in reach and close the gap before the blade comes round */
 const swing=()=>{if(isHost()){for(const o of foes)maybeDodge(o,me.pos.x,me.pos.z,me.yaw,tr('acc'))}else send({a:[+me.pos.x.toFixed(2),+me.pos.z.toFixed(2),+me.yaw.toFixed(2),tr('acc')]});/* whoever runs the strangers decides who dodges */
  startAct(c,B.pre+n,()=>strike(n));slashFx(c,n,'#eaf8ff');if(c.rn)sfx('rn_'+c.rn,.5,rr(.06));sfx('swish',1,rr(.08)*(1+n*.06)*(c.wk==='dagger'?1.2:1));NET.fx(12,B.fx+n);ME.out=0};
 if(to){const dx=to.x-me.pos.x,dz=to.z-me.pos.z,d=Math.hypot(dx,dz)||1;me.yaw=Math.atan2(dx,dz);c.g.rotation.y=me.yaw;const go=Math.max(0,d-1.25-(f?fatOf(f):0));
  if(go>.9){/* a real gap: a quick dash in, then the swing */const t=clamp(go/TUNE.dashSpd,.08,.26);ME.lunge={x:dx/d*go/t,z:dz/d*go/t,t,then:swing,...(f?{f}:{})};puff(me.pos.x,me.pos.z,'#fff4dc',6);sfx('swish',.7,.7);ME.out=0;return}
  if(go>.05)ME.lunge={x:dx/d*go/.06,z:dz/d*go/.06,t:.06}}
 else if(!inc)ME.lunge={x:Math.sin(me.yaw)*5,z:Math.cos(me.yaw)*5,t:.05};
 swing()}
/** The jump attack landing: a shockwave that hits every stranger close by and throws them back. */
function slamLand(){const me=game.me!,c=me.c,B=BLADE[c.wk||'sword'];let hit=0;ME.move=4;
 for(const f of hittable()){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>TUNE.slamR+fatOf(f)||Math.abs(f.pos.y-me.pos.y)>2.5)continue;const ux=dx/(d||1),uz=dz/(d||1);if(landHit(f,B.dmg[3]*TUNE.slamX,ux,uz,true,TUNE.sneakX)>0)hit++}
 if(ghostIn(TUNE.slamR)){ghostHit();hit++}
 for(let i=0;i<22;i++){const a=i/22*Math.PI*2,s=5+Math.random()*2;addPart(me.pos.x+Math.cos(a)*.4,me.pos.y+.15,me.pos.z+Math.sin(a)*.4,Math.cos(a)*s,1.2+Math.random(),Math.sin(a)*s,.45,i%2?0xfff4dc:0xd8c49a,1.4)}/* a ring of dust */
 if(c.rn){runeSlam(c.rn,me.pos.x,me.pos.y,me.pos.z,TUNE.slamR);sfx('rn_'+c.rn,1,.8)}
 pickRing(0xffffff);view.camShake=Math.max(view.camShake,.35);combat.hitstop=Math.max(combat.hitstop,hit?.12:.06);sfx('whack',1,hit?.7:.55);sfx('land',1,.8);popBirds(me.pos.x,me.pos.y+.8,me.pos.z,TUNE.slamR);NET.fx(12,B.fx+3)}
/* ---------- the target ring (hamilton): a faint ring under the stranger your next swing goes for; tap one to lock on (a solid ring, and the camera keeps you both in view); tap it again to let go ---------- */
const TRING_G=new THREE.RingGeometry(.62,.8,40);TRING_G.rotateX(-Math.PI/2);
const tAim=new THREE.Mesh(TRING_G,new THREE.MeshBasicMaterial({color:'#ff6b5b',transparent:true,opacity:.35,depthWrite:false})),tLock=new THREE.Mesh(TRING_G,new THREE.MeshBasicMaterial({color:'#ff3b3b',transparent:true,opacity:.95,depthWrite:false}));
tAim.renderOrder=tLock.renderOrder=2;tAim.visible=tLock.visible=false;scene.add(tAim,tLock);
function targetRings(dt: number){const me=game.me,L=ME.lockF,over=!!L&&(L.st==='dead'||L===ME.lockA&&!noticed(L));/* beaten, or it gave up on you */
 {const w=ME.went;if(w&&(L||game.T-ME.wentT>1.5||ME.freeT>ME.wentT||!autoLock()||!visible()))ME.went=null;else if(w){const n=w.st==='dead'?nextFoe(w):noticed(w)?w:null;if(n&&!calmAt(n))lockTo(n)}}
 if(L&&bystander(L)&&brawling()){/* enemies have turned up: they come first */ME.lockF=null;const n=autoLock()?nextFoe(L):null;if(n)lockTo(n)}
 else if(L&&(over||!me||game.mode!=='play'||game.indoor||ME.ko>0||Math.hypot(L.pos.x-me.pos.x,L.pos.z-me.pos.z)>TUNE.lockFar)){ME.lockF=null;
  if(over&&fair(L)&&autoLock()&&visible()){const n=nextFoe(L);if(n)lockTo(n)}}
 view.lock=ME.lockF?ME.lockF.pos:null;
 const armed=!!me&&game.mode==='play'&&!game.indoor&&ME.ko<=0&&!!(BLADE[game.P.eq||'']||game.P.eq==='bow');
 const aim=armed&&!ME.lockF?nearestFoe(TUNE.lockOn):null;
 if(ME.lockF){const f=ME.lockF;tLock.visible=true;tLock.position.set(f.pos.x,groundY(f.pos.x,f.pos.z)+.06,f.pos.z);tLock.rotation.y+=dt*1.2;const k=1+Math.sin(game.T*5)*.04;tLock.scale.set(k,1,k)}else tLock.visible=false;
 if(aim){tAim.visible=true;tAim.position.set(aim.pos.x,groundY(aim.pos.x,aim.pos.z)+.05,aim.pos.z);(tAim.material as THREE.MeshBasicMaterial).opacity=.28+Math.sin(game.T*4)*.08}else tAim.visible=false}
/** A tap or click on a stranger (screen point x, y in game pixels): lock on, or let go if it's the one already locked. True if it was on one. */
export function pickFoe(x: number,y: number){const me=game.me;if(!me||game.mode!=='play'||game.indoor)return false;let best: Foe|null=null,bd=1e9;
 const armed=!!(BLADE[game.P.eq||'']||game.P.eq==='bow'),busy=brawling();
 for(const f of hittable()){if(f.st==='dead'||!f.c.g.visible||busy&&bystander(f))continue;if(!fair(f)&&(!armed||Math.hypot(f.pos.x-me.pos.x,f.pos.z-me.pos.z)<1.7+f.o.size*.9))continue;/* close by, a tap talks (or swings, once locked on) */if(Math.hypot(f.pos.x-me.pos.x,f.pos.z-me.pos.z)>TUNE.lockFar*.8)continue;
  V.set(f.pos.x,f.pos.y+.1,f.pos.z).project(cam);if(V.z>1)continue;const fx=(V.x*.5+.5)*gW(),fy=(-V.y*.5+.5)*gH();V.set(f.pos.x,f.pos.y+2,f.pos.z).project(cam);const hy=(-V.y*.5+.5)*gH(),h=Math.max(40,fy-hy),w=Math.max(30,h*.42);
  if(Math.abs(x-fx)>w||y<hy-14||y>fy+16)continue;const dd=Math.abs(x-fx)+Math.abs(y-(fy+hy)/2)*.5;if(dd<bd){bd=dd;best=f}}
 if(!best)return false;ME.lockF=ME.lockF===best?null:best;ME.lockA=null;if(!ME.lockF){ME.freeT=game.T;me.comboQ=false}/* let go: a swing still queued doesn't lock on again */sfx('tap',.8,ME.lockF?1.4:.9);if(ME.lockF){const f=ME.lockF;pop('Locked on',f.pos.x,f.pos.y+2.3,f.pos.z,'alert',.7)}return true}
/** Your blade mid-swing (wound up, not yet past the hit). */
export function mySwinging(){const a=game.me&&game.me.c.act;if(!a||!/^(sw|dw|dg)\d/.test(a.k))return false;const m=SW[a.k];return !!m&&a.t<m.hit+.12}
/** A stranger's blade mid-swing. */
function foeSwinging(f: Foe){const a=f.c.act;if(!a||!/^sw\d/.test(a.k))return false;const m=SW[a.k];return !!m&&a.t<m.hit+.02}
/** Swings that meet: a clang, sparks, both knocked back, no damage to anyone (hamilton). */
function clash(f: Foe){const me=game.me!;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d;
 f.c.act=null;me.c.act=null;me.comboQ=false;ME.lunge=null;ME.kb={x:-ux*7,z:-uz*7};f.kb={x:ux*7,z:uz*7};f.cd=Math.max(f.cd,quick(f)?TUNE.clashCd:.6);
 V.set((me.pos.x+f.pos.x)/2,me.pos.y+1.2,(me.pos.z+f.pos.z)/2);for(let i=0;i<10;i++)spark(V);pop('Clash!',V.x,V.y+.9,V.z,'tired',.8);
 sfx('whack',1,2.1);view.camShake=Math.max(view.camShake,.15);combat.hitstop=Math.max(combat.hitstop,.08)}
/** How far a big one's body reaches past an islander's. */
const fatOf=(f: Foe)=>f.b?(BEASTS[f.b.k].fat||0)*f.o.size:0;
/** A Hexcowl's own magic, hit back by you, reaching it. */
export function boltHit(f: Foe,ux: number,uz: number){const dmg=BOLT.dmg+TUNE.str*tr('str');hurtFx(f,dmg,ux,uz,2);if(isHost())hurtApply(f,dmg,ux,uz,true,myId(),false,'bolt');else send({h:[f.i,dmg,+ux.toFixed(2),+uz.toFixed(2),1,0,'bolt']})}
function strike(n: number){const me=game.me;if(!me)return;const R=n===3?2.5:2.3,arc=n===3?.8:1.35;let hit=0,crit=false;ME.move=n;
 for(const f of hittable()){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R+fatOf(f)||Math.abs(f.pos.y-me.pos.y)>2.2*f.o.size||Math.abs(ang(Math.atan2(dx,dz)-me.yaw))>arc)continue;
  if(foeSwinging(f)&&Math.abs(ang(Math.atan2(-dx,-dz)-f.yaw))<1.3){clash(f);return}/* it was swinging at you too */
  const ux=dx/(d||1),uz=dz/(d||1),B=BLADE[me.c.wk||'sword'],r=landHit(f,B.dmg[n]*(me.c.wk==='dual'&&n===3?1.6:1),ux,uz,n===3,TUNE.sneakX);
  if(r<0){ME.kb={x:-ux*5,z:-uz*5};ME.lunge=null;hit=-99;continue}if(!r)continue;if(r>1)crit=true;hit++;
  if(hit===1){ME.kb={x:-dx/(d||1)*3.2,z:-dz/(d||1)*3.2};ME.lunge=null}}/* the blow bounces you back a little */
 {const l=ghostIn(R+.2);if(l&&hit>=0&&Math.abs(ang(Math.atan2(l.x-me.pos.x,l.z-me.pos.z)-me.yaw))<=arc){ghostHit();hit++;ME.lunge=null}}
 popBirds(me.pos.x+Math.sin(me.yaw)*1.3,me.pos.y+.8,me.pos.z+Math.cos(me.yaw)*1.3,1.7);/* birds pop like bubbles */
 if(hit<0)return;if(!hit){let bt: any=null,bd=2.4;for(const t of game.trees){const tx=t.x-me.pos.x,tz=t.z-me.pos.z,td=Math.hypot(tx,tz);if(td<bd&&Math.abs(ang(Math.atan2(tx,tz)-me.yaw))<1.2){bd=td;bt=t}}if(bt){hitTree(bt);sfx('whack',.6,1.3)}}/* the blade knocks trees too (fruit falls) */
 if(hit){combat.hitstop=Math.max(combat.hitstop,crit?.12:n===3?.09:.075);view.camShake=Math.max(view.camShake,crit?.22:n===3?.16:.1);sfx('whack',1,rr(.06)*(crit?.85:1));if(crit)flash('crit')}}/* freeze a few frames, a small shake, a sharp whack */

/** How many of a weapon you carry, and whether every one of them is broken. */
const carried=(k: string)=>[...game.P.inv,...(game.P.packInv||[])].filter(q=>q===k).length;
export const isBroken=(k: string|null|undefined)=>!!k&&allBroken(game.P.wear,k,carried(k));
let brokeT=-1e9;
/** Tells you your weapon is broken, now and then rather than on every tap. */
function sayBroken(k: string){if(performance.now()-brokeT<2500)return;brokeT=performance.now();toast('Your '+(INAME[k]||'weapon').toLowerCase()+' is broken. A blacksmith can mend it.');sfx('tap',.8,.6)}
/** A hit uses your weapon up a little; the last one breaks it. */
function wearDown(k: string){const n=carried(k),was=conditions(game.P.wear,k,n).find(c=>c>0),r=hitWith(game.P.wear,k,n);if(r.left===null)return;game.P.wear=r.wear;store.set('th_player',game.P);
 if(was===undefined||Math.ceil(was*20)!==Math.ceil(r.left*20))renderBag();
 const me=game.me!;if(r.left<=0){for(let i=0;i<9;i++)spark(V.set(me.pos.x+Math.sin(me.yaw)*.6,me.pos.y+1.2,me.pos.z+Math.cos(me.yaw)*.6));sfx('whack',1,2.4);pop('Broken!',me.pos.x,me.pos.y+2.2,me.pos.z,'tired',1.1);if(isBroken(k)){brokeT=-1e9;sayBroken(k)}}
 else if(was!==undefined&&was>.2&&r.left<=.2)toast('Your '+(INAME[k]||'weapon').toLowerCase()+' is nearly worn out')}

/** Your blow (or arrow) reaching a stranger. 0: it dodged; -1: it blocked; 1: a hit; 2: a sneak attack or critical hit. */
function landHit(f: Foe,base: number,ux: number,uz: number,heavy: boolean,sneakX: number,ranged=false){
 if(AREA.on&&(inPeace(f.pos.x,f.pos.z)||inPeace(game.me!.pos.x,game.me!.pos.z))){pop('Safe here',f.pos.x,f.pos.y+2,f.pos.z,'tired',.7);return 0}/* no-weapon zones */
 if(fair(f)&&f!==SPAR.f)sic(f);/* a Feral companion goes for them too */
 if(f.dodge>0){pop('Miss',f.pos.x,f.pos.y+2,f.pos.z,'tired',.6);return 0}/* dodged it */
 if(!ranged&&aloft(f)&&game.me!.jy<.35){if(game.T>(f.rnT||0)){f.rnT=game.T+1.2;pop('Too high!',f.pos.x,f.pos.y+3.4*f.o.size,f.pos.z,'tired',.8)}return 0}/* she's flying: shoot, jump, or wait until she comes down */
 if(f.b&&f.b.safe>0)return 0;/* only just fell apart or split: the swings you had going don't count */
 if(f!==SPAR.f&&!f.dummy)wearDown(ranged?'bow':game.me!.c.wk||'sword');
 if(f.block>0){onGuard(f,ux,uz);return -1}/* shield up: bounced off */
 if(f.b&&lidUp(f,ux,uz)&&game.me!.c.wk!=='greatsword'&&(ranged||ME.move!==4)){blockFx(f,ux,uz);lidRing(f);return -1}/* a pot lid in the way */
 const behind=Math.abs(ang(Math.atan2(-ux,-uz)-f.yaw))>Math.PI*.55,sneak=(f.dummy?game.T-f.dummy.hitT>DUMMY.alert:!f.folk)&&!fighting(f)&&f.st!=='heap'&&behind;/* you're outside what it can see, and it hasn't noticed you */
 const wk=ranged?'bow':game.me!.c.wk||'sword',up=upsOf(game.P.up,wk);/* a blacksmith's work */
 const rn=!fair(f)||f===SPAR.f?null:runeOf(game.P.rune,wk),vs=rn?versus(rn,f.b?.k,placedHP(f)):1;/* the rune in it, and how this one takes that element */
 const first=!fair(f)||f===SPAR.f||f.st==='heap'||f.hp<f.o.hp?0:perkAt('acc',tr('acc'));/* First strike: nobody has touched it yet */
 let dmg=Math.round(base*(1+UP_STEP*up))+TUNE.str*tr('str')+Math.floor(Math.random()*4),kind=0;if(sneak){dmg=Math.round(dmg*sneakX);kind=1}
 else if(first){dmg=Math.round(dmg*first);kind=2}
 else if(Math.random()<Math.min(TUNE.critMax,TUNE.accCrit*tr('acc')+(rn==='ice'?ICE.crit:0))){dmg=Math.round(dmg*TUNE.critX);kind=2}/* ACCURACY: a critical hit */
 if(f.b)dmg=beastDmg(f.b.k,wk,dmg,f.hp,f.o.hp,beastHow(f,wk));dmg=runeDmg(rn,dmg,vs);
 hurtFx(f,dmg,ux,uz,kind);if(rn)runeFx(f,rn,vs,ux,uz,heavy||kind>0);if(kind)critFreeze(f);
 if(f.folk&&!f.dummy){f.folk(dmg,ux,uz);return kind?2:1}
 const floor=!ranged&&ME.move===3?perkAt('str',tr('str')):0;/* Heavy finish */
 if(f.dummy){f.folk!(dmg,ux,uz);if(alive(f)){if(rn)runeOn(f,rn,dmg,ux,uz,heavy,kind>0,myId());if(floor&&game.T>=(f.floorT||0)){f.floorT=game.T+floor+FLOOR_REST;f.down=floor;pop('Knocked down!',f.pos.x,f.pos.y+1.6,f.pos.z,'alert',.9)}}return kind?2:1}
 if(isHost())hurtApply(f,dmg,ux,uz,heavy,myId(),ranged,wk,floor),rn&&runeOn(f,rn,dmg,ux,uz,heavy,kind>0,myId());else{send({h:[f.i,dmg,+ux.toFixed(2),+uz.toFixed(2),heavy?1:0,ranged?1:0,wk,...(rn?[floor,RUNE_IDS.indexOf(rn)+1,kind?1:0]:floor?[floor]:[])]});if(!firmFor(f)||!fighting(f)){f.c.act=null;startAct(f.c,'hurt');f.kb={x:ux*7,z:uz*7}}}
 return kind?2:1}

/* ---------- runes: what an element does once the blow has landed (core/runes.ts has the numbers, render/runefx.ts the looks) ---------- */
/** On your screen, the moment you hit: the element bursting out of it, or a word about why it doesn't. */
function runeFx(f: Foe,r: Rune,vs: number,ux: number,uz: number,big: boolean){if(vs!==1&&game.T>(f.rnT||0)){f.rnT=game.T+3;const n=RUNES[r].n.toLowerCase();pop(vs<=0?'Immune to '+n:vs<1?'Resists '+n:'Weak to '+n+'!',f.pos.x,f.pos.y+2.7,f.pos.z,vs>1?'found':'tired',1.2)}
 if(vs<=0)return;runeHit(r,f.pos.x,f.pos.y+.9*f.o.size,f.pos.z,ux,uz,big,Math.min(2,f.o.size));sfx('rn_'+r,Math.max(.3,sfxVol(f.pos.x,f.pos.z)),rr(.05)*(big?.8:1.1))}
/** Where the strangers are run: it's lit, chilled, frozen or thrown, if it's still standing. */
function runeOn(f: Foe,r: Rune,dmg: number,ux: number,uz: number,heavy: boolean,crit: boolean,by: string){if(f.st==='dead'||f.st==='heap'||f.block>0||!fair(f)||f===SPAR.f||f.b&&f.b.safe>0)return;const vs=versus(r,f.b?.k,placedHP(f)),i=RUNE_IDS.indexOf(r),tell=(a: number[])=>{if(f.dummy)runeEv(f,a,by);else ev('rn',f,a,by)};if(vs<=0)return;
 if(r==='fire')tell([i,FIRE.for,burnDmg(dmg,vs)]);
 else if(r==='ice'){const solid=!!f.b&&!!BEASTS[f.b.k].solid;tell([i,+(ICE.for*vs).toFixed(2),crit&&!solid&&game.T>=(f.frzT||0)?+(ICE.freeze*Math.min(1,vs)).toFixed(2):0])}/* the biggest ones only slow down */
 else if(r==='wind'){const v=(heavy?WIND.heavy:WIND.push)*vs;tell([i,+(ux*v).toFixed(1),+(uz*v).toFixed(1)])}
 else tell([i,+ux.toFixed(2),+uz.toFixed(2)])}
/** The same on every screen. */
function runeEv(f: Foe,a: any[],by: string){const r=RUNE_IDS[a[0]|0],p=f.pos,x=+a[1]||0,y=+a[2]||0;if(!r)return;if(by!==myId())runeHit(r,p.x,p.y+.9*f.o.size,p.z,r==='wind'||r==='earth'?Math.sign(x):0,r==='wind'||r==='earth'?Math.sign(y):0,false,Math.min(2,f.o.size));
 if(r==='fire')f.burn={t:Math.min(9,x),n:f.burn?f.burn.n:FIRE.every,d:Math.max(y,f.burn?f.burn.d:0),by};/* hit again it burns on, no faster */
 else if(r==='ice'){f.slow=Math.max(f.slow||0,Math.min(9,x));if(f.burn)f.burn=null;/* ice puts a fire out */
  if(y>0){f.frz=Math.min(5,y);f.frzT=game.T+f.frz+ICE.rest;f.c.act=null;freeze(f.c,p.x,groundY(p.x,p.z),p.z,Math.min(2,f.o.size),f.frz);pop('Frozen!',p.x,p.y+3,p.z,'ice',1.1);sfx('shatter',Math.max(.3,sfxVol(p.x,p.z)),.7)}}
 else if(r==='wind'){f.kb={x,z:y};f.vel.x=f.vel.z=0;f.dash=0}}
/** How fast time goes for it: slower when chilled, not at all when frozen. */
const paceOf=(f: Foe)=>(f.frz||0)>0?0:(f.slow||0)>0?ICE.pace:1;
export function runeOff(f: Foe){if((f.frz||0)>0)thaw(f.c);f.frz=f.slow=0;f.burn=null}
/** A burn: it can be the end of it, and then it's whoever lit it who gets the XP. */
function burnTick(f: Foe){const b=f.burn!;if(f.dummy){pop(String(b.d),f.pos.x+(Math.random()-.5)*.6,f.pos.y+1.7,f.pos.z,'dmg burn',.7);f.dummy.burn(b.d);return}if(f.b&&f.b.safe>0)return;f.hp-=b.d;ev('bn',f,[b.d],b.by);if(f.hp>0)return;
 if(f.b&&beastFate(f.b.k,f.b.part,'fire',f.hp,f.st==='heap')==='heap'){f.hp=Math.max(1,Math.round(f.o.hp*HEAP.skull));ev('hp',f,[0,0],b.by);return}
 f.st='dead';f.t=0;f.c.act=null;f.kb={x:0,z:0};ev('po',f,[0,0],b.by)}
export function runeFoe(f: Foe,dt: number){if(!f.slow&&!f.frz&&!f.burn)return;if(f.st==='dead'||f.st==='heap'){runeOff(f);return}const p=f.pos,size=Math.min(2,f.o.size)*(f.b?Math.max(.6,f.b.top/1.75):1);
 if((f.frz||0)>0){f.stun=Math.max(f.stun,.1);if((f.frz!-=dt)<=0){f.frz=0;thaw(f.c);shatter(p.x,p.y,p.z,size);sfx('shatter',Math.max(.2,sfxVol(p.x,p.z)),1.1)}}
 else if((f.slow||0)>0){f.slow=Math.max(0,f.slow!-dt);if(!f.off)chilled(p.x,p.y,p.z,size,f.i)}
 if(f.burn){const b=f.burn;b.t-=dt;b.n-=dt;if(!f.off)burning(p.x,p.y,p.z,size,f.i);if(b.n<=0){b.n+=FIRE.every;if(isHost()||f.dummy)burnTick(f)}if(b.t<=0)f.burn=null}}

/* ---------- the bow ---------- */
const bowCost=()=>TUNE.bowCost*Math.max(.5,1-TUNE.dexCost*tr('dex'));
const xhair=()=>{let e=$('#xhair');if(!e){e=document.createElement('div');e.id='xhair';e.className='hide';e.innerHTML='<i></i><i></i><i></i><i></i><b></b>';$('#app').appendChild(e)}return e};
let noArT=-1e9;
/** You're out of arrows: says so now and then, rather than on every tap. */
function sayNoArrows(){sfx('tap',.8,.6);if(performance.now()-noArT<2500)return;noArT=performance.now();const P=game.P;
 toast(!P.quiver?'Make room in your bag: your bow comes with free arrows':(P.packInv||[]).includes(ARROWS)?'Your arrows are in your backpack. Put it on first':'You\'re out of arrows. Merchants sell packs of '+PACK_OF)}
/** One arrow less. The last one takes the empty pack out of your bag. */
function useArrow(){const P=game.P,n=arrowsIn(P.inv,P.shot,P.bundles);if(!n)return;Object.assign(P,pile(n-1));if(n<2)P.inv[P.inv.indexOf(ARROWS)]=null;store.set('th_player',P);renderBag();if(n<2)toast('That was your last arrow')}
/** The first bow you hold on an island comes with arrows, as many packs as you have room for (core/arrows.ts). */
function firstArrows(){const P=game.P;if(P.quiver||P.eq!=='bow'||game.mode!=='play')return;let n=0;while(n<FIRST_PACKS&&(n||freeSlot()>=0)&&takeItem(ARROWS))n++;if(!n)return;P.quiver=true;store.set('th_player',P);toast('Your bow comes with '+n*PACK_OF+' arrows. Merchants sell more')}
/** The action button with the bow: hold to aim (a low camera over your shoulder and a crosshair), let go to shoot. */
function bowAction(){const me=game.me!;if(ME.wrap>0){wriggle();return}if(ME.aiming||tooTired()||ME.stun>0)return;
 if(!arrowsIn(game.P.inv,game.P.shot,game.P.bundles)){sayNoArrows();return}
 if(ME.en<bowCost()){exhaust();return}
 if(!PRESS.on){shoot(.6,me.yaw,.03,null);return}/* tapped a button rather than held: a quick shot straight ahead */
 ME.aiming=true;ME.bowT=0;ME.lowOn=true;ME.lowWalk=0;if(view.low<.5||ME.lockF)view.aimYaw=me.yaw;xhair().classList.remove('on','hit');view.aimPitch=.03;xhair().classList.remove('hide');NET.fx(12,20)}
function fireBow(){const me=game.me;ME.aiming=false;if(!me)return;const u=Math.min(1,ME.bowT/TUNE.bowDraw);
 if(u<.25){me.c.rbow=undefined;NET.fx(12,22);return}/* let go before drawing: no shot */
 const tgt=aimPoint().p.clone();view.camShake=Math.max(view.camShake,.06);shoot(u,view.aimYaw,view.aimPitch,tgt)}
/** Where the crosshair points: the first stranger along it (with a little help: a near miss counts), else the ground, else far off. */
const AO=new THREE.Vector3(),AD=new THREE.Vector3(),AT=new THREE.Vector3(),AQ2=new THREE.Vector3();
/** How far up you aim at one of them: at Duchess Honeysting while she flies, not at the ground under her. */
const aimUp=(f: Foe)=>f.b?.k==='duchess'?midOf(f)*f.o.size:.95;
function aimPoint(): {p:THREE.Vector3;f:Foe|null}{cam.getWorldPosition(AO);cam.getWorldDirection(AD);let best: Foe|null=null,bt=60;
 for(const f of hittable()){if(f.st==='dead')continue;AT.set(f.pos.x-AO.x,f.pos.y+aimUp(f)-AO.y,f.pos.z-AO.z);const t=AT.dot(AD);if(t<1||t>bt)continue;const off=Math.sqrt(Math.max(0,AT.lengthSq()-t*t));if(off<.75||off/t<.05){bt=t;best=f}}
 if(best){AT.set(best.pos.x,best.pos.y+aimUp(best),best.pos.z);return{p:AT,f:best}}
 {const l=ghostIn(bt);if(l){AT.set(l.x-AO.x,l.y+.75-AO.y,l.z-AO.z);const t=AT.dot(AD),off=Math.sqrt(Math.max(0,AT.lengthSq()-t*t));if(t>1&&(off<.75||off/t<.05)){AT.set(l.x,l.y+.75,l.z);return{p:AT,f:null}}}}/* the ghost with your things counts too */
 {/* aim assist (40%, hamilton): a shot close to a stranger is pulled 40% of the way onto it */let nb: Foe|null=null,na=.2,nt=0;
  for(const f of marks()){if(f.st==='dead')continue;AT.set(f.pos.x-AO.x,f.pos.y+aimUp(f)-AO.y,f.pos.z-AO.z);const t=AT.dot(AD);if(t<1||t>45)continue;const a=Math.sqrt(Math.max(0,AT.lengthSq()-t*t))/t;if(a<na){na=a;nb=f;nt=t}}
  if(nb){AT.copy(AO).addScaledVector(AD,nt).lerp(AQ2.set(nb.pos.x,nb.pos.y+aimUp(nb),nb.pos.z),TUNE.aimAssist);return{p:AT,f:null}}}
 for(let t=2;t<45;t+=.5){AT.copy(AO).addScaledVector(AD,t);if(AT.y<groundY(AT.x,AT.z))return{p:AT,f:null}}
 return{p:AT.copy(AO).addScaledVector(AD,45),f:null}}
interface Arrow{/** the rune in the bow it came from */rn?:Rune|'';g:THREE.Group;v:THREE.Vector3;t:number;mine:boolean;dmg:number;stuck:boolean;rolled:Set<number>;foe:boolean}
/** An archer stranger's arrows: slower than yours, so you can step aside or guard. */
const FOE_ARROW=21;
const arrows: Arrow[]=[];
function shoot(u: number,yaw: number,pitch: number,tgt: THREE.Vector3|null){const me=game.me!;const cost=bowCost();ME.en-=cost;ME.enT=0;useArrow();if(ME.en<cost){exhaust()}
 const fx=Math.sin(yaw),fz=Math.cos(yaw),p=new THREE.Vector3(me.pos.x+fx*.45,me.pos.y+1.45,me.pos.z+fz*.45);if(me.c.held&&me.c.heldK==='bow'){me.c.held.getWorldPosition(p);p.addScaledVector(new THREE.Vector3(fx,0,fz),.25)}/* off the bow itself */
 const spd=TUNE.arrowSpeed*(.7+.3*u);let d;if(tgt){const T=tgt.clone(),tt=T.distanceTo(p)/spd;T.y+=.5*ARROW_G*tt*tt;d=T.sub(p).normalize()}else d=new THREE.Vector3(fx*Math.cos(pitch),Math.sin(pitch),fz*Math.cos(pitch));/* aimed a touch high, so the drop lands it on the crosshair */
 const[lo,hi]=TUNE.bowDmg;spawnArrow(p,d.multiplyScalar(spd),true,lo+(hi-lo)*u,false,me.c.rn);if(me.c.rn)sfx('rn_'+me.c.rn,.6,1.2);
 me.c.bowU=0;sfx('swish',1,1.35);NET.fx(12,200+Math.round(clamp(Math.asin(clamp(d.y/d.length(),-1,1)),-.6,.6)*100));ME.out=0}
const ARROW_G=5;
function spawnArrow(p: THREE.Vector3,v: THREE.Vector3,mine: boolean,dmg: number,foe=false,rn: Rune|''=''){const g=new THREE.Group(),m=arrowMesh();m.scale.setScalar(1.3);g.add(m);if(rn)auraOn(m,rn,true);g.position.copy(p);scene.add(g);arrows.push({g,v,t:0,mine,dmg,stuck:false,rolled:new Set(),foe,rn})}
const AP=new THREE.Vector3(),AQ=new THREE.Vector3();
function arrowTick(dt: number){for(let i=arrows.length-1;i>=0;i--){const a=arrows[i],g=a.g;a.t+=dt;
  if(a.stuck){if(a.t>6){scene.remove(g);arrows.splice(i,1)}continue}
  AP.copy(g.position);a.v.y-=ARROW_G*dt;if(a.rn){runeGlint(g.position,a.rn);runeGlint(AP,a.rn)}else if(a.t<.5&&a.t%.05<dt)spark(g.position);/* a short sparkle trail you can follow */g.position.addScaledVector(a.v,dt);AQ.copy(g.position).add(a.v);g.lookAt(AQ);
  const host=isHost();let done=false;
  if(a.foe){const me=game.me;/* a stranger's arrow: checked against you on your own screen, like their swings */if(me&&visible()){const sx=g.position.x-AP.x,sy=g.position.y-AP.y,sz=g.position.z-AP.z,L2=sx*sx+sy*sy+sz*sz||1,cx=me.pos.x,cy=me.pos.y+1,cz=me.pos.z,tt=clamp(((cx-AP.x)*sx+(cy-AP.y)*sy+(cz-AP.z)*sz)/L2,0,1);
    if(Math.hypot(AP.x+sx*tt-cx,(AP.y+sy*tt-cy)*.6,AP.z+sz*tt-cz)<.55){const s=Math.hypot(a.v.x,a.v.z)||1;hurtMe(Math.round(a.dmg),a.v.x/s,a.v.z/s);done=true}}}
  else for(const f of hittable()){if(f.st==='dead')continue;const cx=f.pos.x,cy=f.pos.y+f.o.size*midOf(f),cz=f.pos.z;
   /* closest point of this frame's flight to its middle */const sx=g.position.x-AP.x,sy=g.position.y-AP.y,sz=g.position.z-AP.z,L2=sx*sx+sy*sy+sz*sz||1,tt=clamp(((cx-AP.x)*sx+(cy-AP.y)*sy+(cz-AP.z)*sz)/L2,0,1);
   const qx=AP.x+sx*tt-cx,qy=AP.y+sy*tt-cy,qz=AP.z+sz*tt-cz,dd=Math.hypot(qx,qy*.6,qz);
   if(host&&!f.b&&!a.rolled.has(f.i)&&fighting(f)&&dd<4){a.rolled.add(f.i);const odds=TUNE.dodgeOdds*.7*(f.o.dodge||1)*(f.hp<f.o.hp*TUNE.lowHP?TUNE.lowDodge:1);if(f.dcd<=0&&f.stun<=0&&f.jy<=0&&Math.random()<odds){const s=Math.hypot(a.v.x,a.v.z)||1;dodgeOut(f,-a.v.z/s*(Math.random()<.5?1:-1),a.v.x/s)}}/* it sees the arrow coming */
   if(dd<.55*f.o.size+fatOf(f)*.8){if(a.mine){const s=Math.hypot(a.v.x,a.v.z)||1;if(!ME.lockF&&fair(f)&&autoLock()&&visible()&&game.T-a.t>ME.freeT)wentFor(f);/* the bow locks on to whoever the arrow reaches */const r=landHit(f,a.dmg,a.v.x/s,a.v.z/s,false,2,true);if(r===0)continue;if(r>0){combat.hitstop=Math.max(combat.hitstop,.05);sfx('whack',.9,1.2);const x=xhair();x.classList.remove('hit');void x.offsetWidth;x.classList.add('hit')}}done=true;break}}
  if(!done&&a.mine&&lost){const l=lost.of,sx=g.position.x-AP.x,sy=g.position.y-AP.y,sz=g.position.z-AP.z,L2=sx*sx+sy*sy+sz*sz||1,cy=l.y+.8,tt=clamp(((l.x-AP.x)*sx+(cy-AP.y)*sy+(l.z-AP.z)*sz)/L2,0,1);if(Math.hypot(AP.x+sx*tt-l.x,(AP.y+sy*tt-cy)*.7,AP.z+sz*tt-l.z)<.6){ghostHit();done=true}}
  if(!done&&a.mine&&popBirds(g.position.x,g.position.y,g.position.z,.6))done=true;
  const gy=groundY(g.position.x,g.position.z);if(!done&&g.position.y<gy+.05){g.position.y=gy+.05;a.stuck=true;a.t=0;continue}
  if(!done)for(const t of game.trees){if(Math.hypot(t.x-g.position.x,t.z-g.position.z)<.4&&g.position.y<gy+4){a.stuck=true;a.t=0;if(a.mine)hitTree(t);break}}
  if(done||a.t>4){scene.remove(g);arrows.splice(i,1)}}}
/** The bow, each frame: drawing it, aiming with the stick or keys (or the mouse), and the low camera easing back up after you've walked a while. */
function bowTick(dt: number){const me=game.me;if(!me)return;const c=me.c;firstArrows();
 if(ME.aiming&&(game.P.eq!=='bow'||ME.ko>0||c.swim||game.indoor)){ME.aiming=false;xhair().classList.add('hide');NET.fx(12,22)}
 {/* locked on, your aim goes round with them, and the stick still nudges it */const L=ME.aiming?ME.lockF:null,b=L?Math.atan2(L.pos.x-me.pos.x,L.pos.z-me.pos.z):null;if(b!=null&&ME.lockB!=null)view.aimYaw+=ang(b-ME.lockB);ME.lockB=b}
 if(ME.aiming){ME.bowT+=dt;c.bowU=Math.min(1,ME.bowT/TUNE.bowDraw);me.yaw=view.aimYaw;c.g.rotation.y=me.yaw}else if(c.heldK==='bow')c.bowU=Math.max(0,(c.bowU||0)-dt*5);
 view.aim=clamp(view.aim+(ME.aiming?dt/.22:-dt/.4),0,1);/* a quick, smooth draw in; eased back out */
 if(ME.aiming){ME.lowOn=true;const t=aimPoint();xhair().classList.toggle('on',!!t.f)}
 else if(ME.lowOn&&Math.hypot(me.wx||0,me.wz||0)>1)ME.lowOn=false;/* once you walk off, the camera glides home */
 if(game.indoor||ME.ko>0)ME.lowOn=false;
 view.low=clamp(view.low+(ME.lowOn?dt/.3:-dt/3),0,1);/* up to the shoulder in 0.3 s; home again over 3 s (hamilton) */
 const xh=xhair();xh.classList.toggle('hide',!(ME.aiming||view.aim>.35));
 if(!ME.aiming)view.aimPitch+=(0-view.aimPitch)*Math.min(1,dt*1.5)}
/** While aiming, the arrow keys turn and tilt the bow (the stick and WASD still walk). True while aiming. */
export function aimSteer(dt: number,mx: number,mz: number){if(!ME.aiming)return false;const s=(game.P.set&&+game.P.set.aim)||1,k=s*(game.touchMode?.7:1);
 view.aimYaw-=mx*dt*1.5*k;view.aimPitch=clamp(view.aimPitch-mz*dt*.9*k,-.45,.6);return true}
addEventListener('pointermove',e=>{if(!ME.aiming||e.pointerType==='mouse'||e.pointerId!==PRESS.id)return;const s=(game.P.set&&+game.P.set.aim)||1,dx=e.clientX-PRESS.x,dy=e.clientY-PRESS.y;PRESS.x=e.clientX;PRESS.y=e.clientY;
 view.aimYaw-=dx*.0055*s;view.aimPitch=clamp(view.aimPitch-dy*.0045*s,-.45,.6)});/* phones: drag the finger that's holding the bow to aim */
addEventListener('pointermove',e=>{if(!ME.aiming||e.pointerType!=='mouse')return;const s=(game.P.set&&+game.P.set.aim)||1;view.aimYaw-=e.movementX*.0035*s;view.aimPitch=clamp(view.aimPitch-e.movementY*.003*s,-.45,.6)});
/** Arrows from other players' bows: just for show (their own screen counts the hits). */
function netArrow(c: any,pitch: number){const y=c.g.rotation.y,fx=Math.sin(y),fz=Math.cos(y),p=c.g.position;spawnArrow(new THREE.Vector3(p.x+fx*.45,p.y+1.45,p.z+fz*.45),new THREE.Vector3(fx*Math.cos(pitch),Math.sin(pitch),fz*Math.cos(pitch)).multiplyScalar(TUNE.arrowSpeed),false,0,false,c.rn)}

/** A blow that lands on a raised guard: sparks, a clang, no damage. */
function blockFx(f: Foe,ux: number,uz: number){const c=f.c;if(c.sword&&c.sword.userData.tip){c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<6;i++)spark(V)}
 pop('Blocked',f.pos.x,f.pos.y+2.1,f.pos.z,'tired',.7);sfx('whack',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),1.9);view.camShake=Math.max(view.camShake,.08);combat.hitstop=Math.max(combat.hitstop,.05);f.kb={x:ux*2,z:uz*2}}

/** Your blow (or a friend's) on an enemy's shield. Whoever runs the strangers counts them: the third one breaks it. */
function onGuard(f: Foe,ux: number,uz: number){if(f===SPAR.f||f.folk){blockFx(f,ux,uz);return}/* Sam's never breaks */if(isHost()){guardHit(f,ux,uz,myId());return}
 blockFx(f,ux,uz);f.c.guardHit=.35;send({h:[f.i,1,+ux.toFixed(2),+uz.toFixed(2),0,0,'guard']})}
function guardHit(f: Foe,ux: number,uz: number,by: string){const at=[+ux.toFixed(2),+uz.toFixed(2)];if((f.gn||0)+1<GUARD.hits){ev('bk',f,at,by);return}
 ev('gb',f,at,by);f.stun=GUARD.reel;f.en=0;f.chain=0;f.dash=0;f.retreat=0;f.cd=Math.max(f.cd,.5)}/* broken: reeling, and worn out until it gets its breath back */
/** Does it raise its shield? n: how many of your hits in a row it has just taken, 0 as you start a swing. Creatures and archers have none. */
function maybeGuard(f: Foe,n: number){if(f.b||f.wk==='bow'||f.block||f.tired||!fighting(f)||game.T<(f.gT||0)||(f.down||0)>0)return;if(Math.random()<guardOdds(n,game.T<(f.daze||0))){f.block=-1;f.hits=[];f.spam=[];f.retreat=0;f.hop=false}}
/** A shield bursting, yours or theirs. */
function guardBurst(c: any,x: number,y: number,z: number,ux: number,uz: number,vol: number){c.guard=false;c.gk=0;c.guardHit=0;blast(x,y+1,z,ux,uz,['#dff3ff','#bfe6ff','#ff9a86'],20);sfx('shatter',vol,.8);pop('Shield broken!',x,y+2.5,z,'tired',1.1);view.camShake=Math.max(view.camShake,.18)}

/** You take a hit. */
export function hurtMe(dmg: number,ux: number,uz: number){const me=game.me!,c=me.c;if(unhurt()||inPeace(me.pos.x,me.pos.z))return;
 if(ME.guard){/* the bubble covers you all round */c.guardHit=.35;/* taken on your shield: no damage, a third of your energy */const g=guardBlow(ME.en,TUNE.enMax);ME.en=g.en;ME.enT=0;ME.kb={x:ux*3,z:uz*3};
  if(c.sword&&c.sword.userData.tip){c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<6;i++)spark(V)}if(!g.broke)pop('Blocked',me.pos.x,me.pos.y+2.1,me.pos.z,'tired',.7);sfx('whack',.9,1.9);view.camShake=Math.max(view.camShake,.1);combat.hitstop=.05;
  if(g.broke){ME.tired=true;ME.hold=false;ME.guard=false;NET.fx(12,11);guardBurst(c,me.pos.x,me.pos.y,me.pos.z,ux,uz,.9)}return}
 {const hp=game.P.hp??hpMax(),k=perkAt('hp',tr('hp'));if(k&&!ME.winded&&dmg>=hp){/* Second wind: once a fight, the blow that would have knocked you out doesn't */ME.winded=true;setHP(hpMax()*k);dmg=0;pop('Second wind!',me.pos.x,me.pos.y+2.6,me.pos.z,'alert',1.4);flashChar(c,'#ffffff',3,.09,.09);sfx('yay',.9);ME.en=TUNE.enMax;ME.tired=false;c.tired=0}}
 setHP((game.P.hp??hpMax())-dmg);ME.out=0;ME.kb={x:ux*6,z:uz*6};ME.lunge=null;
 pop(dmg?'-'+dmg:'Oof!',me.pos.x,me.pos.y+1.9,me.pos.z,'hurt');blast(me.pos.x,me.pos.y+1,me.pos.z,ux,uz,[game.P.app.topC||'#ff5d6c',game.P.app.skin||'#f6c9a0'],10);flash('hurt');view.camShake=Math.max(view.camShake,.2);combat.hitstop=.07;sfx('whack',.9,.8);sfx('hurt',.8,rr(.05));
 if((game.P.hp??0)<=0){knockOut();return}c.act=null;startAct(c,'hurt');ME.stun=TUNE.hurtStun;me.comboQ=false;NET.fx(12,6);if(game.thomas&&game.thomas.talk>0){game.thomas.talk=0;game.thomas.pages=null;$('#bubble').classList.add('hide')}/* no chatting through a fight */}/* reeling: a beat before you can hit back */
/** Sam's practice swing reaching you, and what you did about it. It costs no health. */
export function sparBlow(f: Foe): 'far'|'jump'|'clash'|'block'|'hit'{const me=game.me!,dx=me.pos.x-f.pos.x,dz=me.pos.z-f.pos.z,d=Math.hypot(dx,dz)||1;if(d>2.9)return'far';if(me.jy>.35)return'jump';if(mySwinging()){clash(f);return'clash'}
 const up=ME.guard;hurtMe(0,dx/d,dz/d);if(d>1.6)ME.kb.x=ME.kb.z=0;/* blow after blow mustn't push you out of his reach */return up?'block':'hit'}
/** Climbing tires you: about six seconds from full, a bit longer with DEX or a good meal. */
export function climbCost(dt: number,moving: boolean){ME.enT=0;ME.en-=(moving?CLIMB.cost:CLIMB.hang)*dt*Math.max(.5,1-TUNE.dexCost*tr('dex'))*(ME.feast>0?.5:1);if(ME.en<=0){ME.en=0;exhaust()}}
/** Swimming tires you, staying still far less so, and nothing comes back until you're out. With no energy left you slip under, and after a few seconds you drown: knocked out, like in a fight. */
const WET={/** seconds spent out of energy in the water */t:0,warned:false,pulse:0,/** the last firm ground you stood on */shore:null as {x:number;z:number}|null};
export function swimCost(dt: number,wet: boolean,moving: boolean,fast: boolean){const me=game.me!;
 if(!wet){WET.t=0;WET.warned=false;WET.pulse=0;me.sink=0;if(!(me.jy>0))WET.shore={x:me.pos.x,z:me.pos.z};return}
 ME.enT=0;ME.en=Math.max(0,ME.en-(moving?fast?SWIM.fast:SWIM.cost:SWIM.tread)*dt*Math.max(.5,1-TUNE.dexCost*tr('dex'))*(ME.feast>0?.5:1));
 if(ME.en>0){if(ME.en<SWIM.warn&&!WET.warned){WET.warned=true;pop('Getting tired!',me.pos.x,me.pos.y+2,me.pos.z,'alert',1.8)}return}
 if(!WET.t){ME.tired=true;me.c.tired=1;/* words over your head, not a notice across the screen: that would hide the ring */pop('Going under!',me.pos.x,me.pos.y+2,me.pos.z,'alert',2.4)}WET.t+=dt;me.sink=Math.min(1,WET.t/SWIM.gasp)*.3;
 if((WET.pulse-=dt)<=0){WET.pulse=.9;flash('hurt');sfx('step_water',.9,rr(.05));splash(me.pos.x,me.pos.z,6)}
 if(WET.t>=SWIM.gasp){splash(me.pos.x,me.pos.z,12);WET.t=0;setHP(0);knockOut('You ran out of energy and drowned!',WET.shore);me.c.swim=false;me.c.swimMove=false}}
/** Landing after a long drop: the further, the worse. A guard doesn't help. */
export function fallHurt(m: number){const me=game.me!,k=fallHurts(m);puff(me.pos.x,me.pos.z,'#e8dcc0',Math.min(14,2+Math.round(m)));if(!k||ME.ko>0)return;ME.guard=false;me.c.guard=false;hurtMe(Math.max(3,Math.round(hpMax()*k)),0,0)}
/** Is anyone after you? */
export const inFight=()=>foes.some(fighting);
function knockOut(why='You were knocked out!',at: {x:number;z:number}|null=null){const me=game.me!,c=me.c;tally('kos');ME.ko=2.6;me.cl=false;c.climb=false;NET.fx(14,0);clearBagDrag();sheathe(true);c.act=null;c.emote={k:'ko',t:0};toast(why);const P=game.P,had={xp:P.xp||0,coins:P.coins||0,lost:P.lost||null};dropLost(at);NET.fx(12,7);if(!at&&!c.swim)goDown({xp:had.xp-(P.xp||0),coins:had.coins-(P.coins||0),lost:had.lost});/* with friends about, they get time to help you up. Not out in the water */if(isHost())for(const f of foes)if(fighting(f)&&f.who===myId())giveUp(f)}
/* ---------- what you drop when you're knocked out (hamilton): half your coins and the XP you'd built toward your next level, of which half is left to get back. A little ghost holds it where you fell. It doesn't fight back: three hits with a weapon and you have it all again. Go down before that, and it's gone. The rules are in core/lost.ts ---------- */
let lost: {of:Lost;ghost:LostGhost}|null=null;const leaving: LostGhost[]=[];
const lostHere=()=>AREA.on?'area:'+AREA.id:'home';
function clearLost(){if(lost){scene.remove(lost.ghost.g);lost=null}}/* only what you see of it: it's still in game.P.lost */
function dropLost(at: {x:number;z:number}|null){if(AREA.on&&AREA.test)return;/* trying out an area costs nothing */const P=game.P,me=game.me!,p=at||me.c.swim&&WET.shore||me.pos;/* in the water: it waits where you went in */
 const had=spill(P.xp||0,P.coins||0);clearLost();P.lost=null;P.xp=0;if(had.coins)purse(-had.coins);
 if(had.xp||had.coins)P.lost={at:lostHere(),x:p.x,y:p===me.pos&&me.up?me.pos.y-me.jy:groundY(p.x,p.z),z:p.z,...had};store.set('th_player',P);renderMyBars();
 if(P.lost)toast('A little ghost took '+lostSays(P.lost))}
/** The ghost, if it's this close to you. */
function ghostIn(r: number): Lost|null{const l=game.P.lost,me=game.me;return lost&&l===lost.of&&me&&ME.ko<=0&&Math.abs(me.pos.y-l.y)<LOST.high&&Math.hypot(l.x-me.pos.x,l.z-me.pos.z)<r?l:null}
/** Nothing to hit it with: no weapon, only broken ones, or in a place where they're put away. Then your hands will do, or your things would be stuck there. */
const unarmed=()=>inPeace(game.me!.pos.x,game.me!.pos.z)||![...game.P.inv,...(game.P.packInv||[])].some(k=>k&&(BLADE[k]||k==='bow')&&!isBroken(k));
/** The action button beside it with no weapon to use: a whack with your hand. */
export function ghostWhack(): boolean{const l=ghostIn(2.2),me=game.me!;if(!l||!unarmed())return false;if(me.c.act||me.c.swim)return true;me.yaw=Math.atan2(l.x-me.pos.x,l.z-me.pos.z);me.c.g.rotation.y=me.yaw;startAct(me.c,'whack',()=>{if(ghostIn(2.6))ghostHit()});NET.fx(4);return true}
/** A blow lands on it: a freeze and a white flash. The third one makes it let go, and everything flies back to you. */
function ghostHit(){const l=game.P.lost,me=game.me;if(!l||!lost||!me)return;const got=hitLost(l),y=l.y+.7;
 lost.ghost.hit(got.done);combat.hitstop=Math.max(combat.hitstop,got.done?.17:.11);view.camShake=Math.max(view.camShake,got.done?.28:.16);flash('crit');sfx('whack',1,got.done?.8:1.15);sfx('pop',.7,1+l.hits!*.15);
 if(got.done){leaving.push(lost.ghost);lost=null;game.P.lost=null;puff(l.x,l.z,'#ffffff',16);sfx('yay',.8)}
 /* it's yours from this moment; the coins and stars that fly over are only for show, so none can go missing on the way */
 if(got.coins){purse(got.coins);spawnCoins(l.x,y,l.z,Math.min(got.coins,got.done?14:8),true,true)}
 if(got.xp){gainXP(got.xp);xpPop(got.xp);for(let i=0;i<Math.min(got.xp,got.done?6:4);i++){const g=starPiece(),a=Math.random()*Math.PI*2,s=1.5+Math.random()*2;g.position.set(l.x,y,l.z);scene.add(g);orbs.push({g,v:new THREE.Vector3(Math.cos(a)*s,4+Math.random()*2,Math.sin(a)*s),t:-MAGNET.gap*i,xp:0,show:true})}}
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2;addPart(l.x,y,l.z,Math.cos(a)*5,1+Math.random()*2.5,Math.sin(a)*5,.4,i%2?0xffffff:0xffdf7a,1.2,true)}
 store.set('th_player',game.P);/* no words over it: the flash, the coins and the counters say it all (hamilton) */}
function lostTick(dt: number){const l=game.P.lost,me=game.me,turnTo=(x: number,z: number,p: THREE.Vector3)=>Math.atan2(p.x-x,p.z-z);
 for(let i=leaving.length-1;i>=0;i--){const q=leaving[i],p=q.g.position;if(!me||!q.tick(dt,turnTo(p.x,p.z,me.pos),turnTo(p.x,p.z,cam.position))){scene.remove(q.g);leaving.splice(i,1)}}
 if(!l||!me||l.at!==lostHere()||game.mode!=='play'){if(lost)clearLost();return}
 if(!lost||lost.of!==l){clearLost();const ghost=makeGhost();ghost.g.position.set(l.x,l.y,l.z);scene.add(ghost.g);lost={of:l,ghost}}
 lost.ghost.tick(dt,turnTo(l.x,l.z,me.pos),turnTo(l.x,l.z,cam.position));
 if(Math.random()<dt*5)addPart(l.x+(Math.random()-.5)*.8,l.y+.3+Math.random()*.6,l.z+(Math.random()-.5)*.8,0,.6,0,.7,Math.random()<.5?0xffdf7a:0xbfeeff,.7,true);}
/** Holds you still while you're knocked out; true while it lasts. Called by the player update. */
export function koHold(dt: number){if(ME.ko<=0||!game.me)return false;const me=game.me;ME.ko-=downPace(dt);me.c.g.position.copy(me.pos);animChar(me.c,dt,false,0);
 if(ME.ko<=0){downOver();me.c.emote=null;me.sink=0;me.runK=0;me.wx=me.wz=0;toSpawn();me.c.g.position.copy(me.pos);me.c.g.rotation.y=me.yaw;setHP(hpMax());ME.winded=false;/* you wake up rested */ME.en=TUNE.enMax;ME.tired=false;me.c.tired=0;puff(me.pos.x,me.pos.z,'#fff4dc',14)}return true}
/** Your movement speed while fighting: rooted mid-swing, slow when exhausted. */
/** Quick feet: how much faster you run with a weapon out. Not in a race, which is fair for everyone, or in the water. */
const quickFeet=()=>{const c=game.me!.c;return!RACING.on&&!c.swim&&(c.swD||game.P.eq==='bow')?1+perkAt('dex',tr('dex')):1};
export function moveScale(){const c=game.me&&game.me.c;if(!c)return 1;return (c.act&&SW[c.act.k]&&/^(sw|dw|dg)/.test(c.act.k)?.15:1)*(ME.tired?.55:1)*(ME.stun>0?.1:1)*(ME.wrap>0?0:ME.web>0||ME.sand>0||ME.honey>0?.45:ME.wet>0?.6:1)*(ME.guard?.35:1)*(ME.aiming?.5:1)*quickFeet()}

/* ---------- strangers ---------- */
function makeFoe(x: number,z: number,r: ()=>number,i: number,wk: FoeWeapon='sword',o=PLAIN(),look?: AreaFoe,part: BeastPart=''): Foe{const accent=WEAPON_ACCENT[wk];
 /* black ninjas (hamilton 2026-12-18): the ninja outfit over a random islander, with a headband in their weapon's colour */
 const kin=look&&isBeast(look.k)?look.k:null,own=kin?makeBeast(kin,part,look!.i):null;const app: any=own?{}:{...wearOutfit(randomApp(r,look?look.race:'human'),foeFit(wk,look?.fit),accent),kat:SPECIAL_BLADES.includes(wk)?wk:'',sword:wk!=='bow',dual:wk==='dual',brows:'mad'};if(look&&!own)foeCols(app,look.col,foeFit(wk,look.fit));const c: any=own?own.c:slimChar(buildChar(app,''));c.g.scale.setScalar(o.size);/* they look cross */
 if(wk==='bow'&&!own)setHeld(c,'bow');/* an archer carries its bow; the blades ride in their sheaths until drawn */
 scene.add(c.g);const bar=document.createElement('div');bar.className='fhp hide';bar.innerHTML='<b></b>';if(o.name){const n=document.createElement('i');n.textContent=o.name;bar.append(n);bar.classList.add('nm')}$('#app').appendChild(bar);
 const y=r()*Math.PI*2;return{c,pos:new THREE.Vector3(x,groundY(x,z),z),yaw:y,home:{x,z},hp:o.hp,o,st:'idle',t:0,wait:1+r()*3,tgt:null,sus:0,q:false,cd:1,stun:0,kb:{x:0,z:0},lost:0,side:r()<.5?-1:1,bar,glint:false,fl:0,plan:[],chain:0,dodge:0,dcd:0,jy:0,vy:0,i,...(own?{b:own.b}:{}),who:null,cols:kin?BEASTS[kin].cols:[app.topC,accent,app.skin,'#4a4452',accent],
  pers:{spd:(.88+r()*.3)*o.spd,agg:.5+r()*.7,flank:(r()<.5?-1:1)*(.25+r()*.5)},vel:{x:0,z:0},dash:0,hits:[],block:0,wk,en:FOE_EN.max,tired:false,slot:null,drawT:0,spam:[],retreat:0}}/* each one a bit different: quicker, pushier, comes at you from its own side */
export function clearFoes(){clearMagic();for(const f of foes){if(f.b)endBeast(f);dropChar(f.c);f.bar.remove()}foes.length=0;campOf=null;for(const b of bits)scene.remove(b.m);bits.length=0;for(const o of orbs)scene.remove(o.g);orbs.length=0;clearStreaks()}
/** An area's enemies: the ones placed there, in the same spots on every screen. */
function spawnArea(key: string){clearFoes();campOf=key;const kinds: FoeWeapon[]=['sword','dual','dagger','bow'],harder=harderIn(AREA.doc);
 for(const d of AREA.doc!.foes){const r=mulberry(hash(d.i)),luck=mulberry(hash(d.i+'lv')),turn=r()*6.28,H=harder(d.hp),coin=d.coin*H.coin,o: FoeOpt={hp:Math.round(d.hp*H.hp),base:d.hp,dmg:d.dmg*H.dmg,spd:d.spd*H.spd,pace:H.pace,dodge:H.dodge,gang:H.gang,see:d.see,walk:d.walk,xp:Math.round(d.xp*H.xp),coins:[d.coin?Math.max(1,Math.round(coin*.6)):0,Math.round(coin*1.4)],rs:d.rs,size:d.size,name:d.name,drops:d.drops,y:d.y,route:d.mv==='path'&&d.path?.length?legs(d):undefined};if(d.mv==='auto')o.walk=3.5;if(isBeast(d.k)&&BEASTS[d.k].boss)o.walk=0;if(d.k==='capling'||d.k==='stonewing'){o.walk=0;if(d.k==='capling')o.see=Math.min(o.see,CLOUD.wakes)}/* these sit still until you're close */
  for(let n=0;n<d.n&&foes.length<MAX_FOES;n++){const kin=isBeast(d.k)?d.k:null,wk=d.k==='random'?kinds[Math.floor(r()*4)]:isBeast(d.k)?'sword':d.k,a=turn+n/d.n*6.28;let x=d.x+(d.n>1?Math.cos(a)*d.rad:0),z=d.z+(d.n>1?Math.sin(a)*d.rad:0);if(!walkable(x,z)||isSwim(x,z)){x=d.x;z=d.z}const f=makeFoe(x,z,r,foes.length,wk,o,d,kin?partOf(kin,n):'');f.lv=kin?0:d.lv??foeRank(d.hp,luck());f.solo=d.n===1;if(f.lv)tintWeapons(f.c,f.lv);f.off2={x:x-d.x,z:z-d.z};if(o.route)f.wait=0;climbUp(f);f.c.g.position.copy(f.pos);f.c.g.rotation.y=f.yaw;if(f.b)beastPose(f,0,false,0);/* already where it belongs: one that's far from everyone isn't moved until someone comes, and would be seen in the middle of the area */foes.push(f)}}
 /* the two halves of every Puddlet wait out of sight, last in the list, so everyone's screen counts them the same */
 for(const f of [...foes])if(f.b?.k==='puddlet'){const d=AREA.doc!.foes.find(q=>q.i===f.b!.gang)!;f.b.kids=[0,1].map(()=>{const q=makeFoe(f.home.x,f.home.z,mulberry(hash(d.i+foes.length)),foes.length,'sword',miniOf(f.o),d,'mini');q.lv=0;q.st='dead';q.c.g.visible=false;foes.push(q);return q.i})}
 for(const f of [...foes])if(f.b?.k==='silkmaw')layWebs(f);else if(f.b&&TAKE[f.b.k]?.pool)layPits(f);else if(f.b?.k==='hollow'){/* what it calls up later */const d=AREA.doc!.foes.find(q=>q.i===f.b!.gang)!;f.b.kids=CALLS.map((k,n)=>{const q=makeFoe(f.home.x,f.home.z,mulberry(hash(d.i+foes.length)),foes.length,'sword',callOf(f.o,k),{...d,k},partOf(k,k==='grubbin'?1:n));q.lv=0;q.st='dead';q.c.g.visible=false;foes.push(q);return q.i})}}
/** Far from every player, a placed enemy stands still and isn't drawn, so a big area with many of them stays quick. */
function farOff(f: Foe,ts: Tgt[]){if(!AREA.on)return false;const me=game.me,mine=me?Math.hypot(me.pos.x-f.pos.x,me.pos.z-f.pos.z):99,off=mine>AFAR.off;
 if(off!==!!f.off){f.off=off;if(off)scene.remove(f.c.g);else scene.add(f.c.g)}return isHost()&&(f.st==='idle')&&!ts.some(t=>Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z)<Math.max(26,f.o.see+4))}
/** What its blows are multiplied by: how strong it is, and how good its weapon. */
export const foeHits=(f: Foe)=>f.o.dmg*(1+UP_STEP*(f.lv||0));
/** Blades into its hands (both for a pair, a small one for a dagger); an archer's bow is always in hand. */
function foeArm(f: Foe){const c=f.c;if(f.wk==='bow')return;swordToHand(c,FOE_W[f.wk].scale);if(f.wk==='dual')sword2ToHand(c)}
function engage(f: Foe,who: string|null,soon=false){if(fighting(f)||f.st==='dead'||f.st==='heap')return;f.st='alert';f.t=soon?.15:.4;if(quick(f))f.cd=Math.min(f.cd,TUNE.openCd);f.sus=1;f.who=who;ev('al',f)}
function giveUp(f: Foe){if(f.st==='dead')return;f.st='return';f.tgt={...f.home};if(f.o.route){let bd=1e9;f.o.route.forEach((p,i)=>{const x=p.x+f.off2!.x,z=p.z+f.off2!.z,d=Math.hypot(x-f.pos.x,z-f.pos.z);if(d<bd){bd=d;f.leg=i;f.tgt={x,z}}})}/* back to the nearest point of its path */f.lost=0;f.sus=0;f.who=null;ev('gu',f)}
/** What a hit looks and sounds like on a stranger (every screen shows it). */
/** kind: 0 a plain hit, 1 a sneak attack, 2 a critical hit */
export function hurtFx(f: Foe,dmg: number,ux: number,uz: number,kind: number){const crit=kind>0;
 pop(String(dmg),f.pos.x,f.pos.y+1.9,f.pos.z,crit?'dmg crit':'dmg');if(crit)pop(kind===1?'Sneak attack!':'Critical!',f.pos.x,f.pos.y+2.4,f.pos.z,'sneak',1.1);
 blast(f.pos.x,f.pos.y+1,f.pos.z,ux,uz,f.cols,crit?22:14);flashWhite(f)}
/** Normal strangers strike quicker. The easy ones (under 50 health) stay gentle, and the tough ones are hard enough already. */
const quick=(f: Foe)=>placedHP(f)>=50&&placedHP(f)<120;
/** Seconds a tough one keeps its feet after being staggered, so swinging without a pause can't pin it down (hamilton's review, 2026-12-22). */
const firmFor=(f: Foe)=>placedHP(f)>=400?2.2:placedHP(f)>=50?TUNE.firm:0;
/** The hit itself, on the screen that runs the strangers: damage, knock-back, stun, and the fight starting. */
function hurtApply(f: Foe,dmg: number,ux: number,uz: number,heavy: boolean,by: string,ranged=false,wk='sword',floor=0){if(f.st==='dead')return;
 if(floor&&(f.b||placedHP(f)>=400||f.jy>0||game.T<(f.floorT||0)))floor=0;/* Heavy finish: not creatures, giants, or one that's only just got up */
 if(f.block>0){guardHit(f,ux,uz,by);return}/* shield up: the blade bounces off */if(!fighting(f))f.daze=game.T+GUARD.daze;/* it never saw you coming */
 const crit=!fighting(f)&&dmg>TUNE.dmg[3]+3;f.hp-=dmg;const now=game.T;f.hits=f.hits.filter(t=>now-t<GUARD.win);f.hits.push(now);
 f.kb={x:ux*(heavy?9:7),z:uz*(heavy?9:7)};/* shoved back; it comes right back at you */
 const at=[+ux.toFixed(2),+uz.toFixed(2)],fate=f.b?beastFate(f.b.k,f.b.part,wk,f.hp,f.st==='heap'):'';
 if(fate==='heap'){f.hp=Math.max(1,Math.round(f.o.hp*HEAP.skull));ev('hp',f,at,by);return}/* not beaten yet: its skull is still in one piece */
 if(fate==='split'){if(!f.who)f.who=by;ev('sp',f,at,by);return}
 if(f.st==='heap'&&f.hp>0){ev('hu',f,[dmg,...at,4],by);return}
 if(f.b&&f.hp>0){beastHurt(f,wk,dmg);if(BEASTS[f.b.k].solid||f.b.stone){ev('hu',f,[dmg,...at,4],by);if(!fighting(f))engage(f,by,true);return}}/* too big, or too hard, to be knocked about */
 if(f.hp<=0){f.st='dead';f.t=0;f.c.act=null;f.kb={x:0,z:0};ev('po',f,[+ux.toFixed(2),+uz.toFixed(2)],by);return}
 if(!floor)maybeGuard(f,f.hits.length);/* hit again and again, it's likelier to get its shield up (once the stagger wears off) */
 if(fighting(f)&&firmFor(f)){if(!floor&&game.T<(f.firm||0)){f.kb={x:ux*1.5,z:uz*1.5};ev('hu',f,[dmg,+ux.toFixed(2),+uz.toFixed(2),crit?5:4],by);return}/* it takes the blow and keeps coming */f.firm=game.T+firmFor(f)}
 ev('hu',f,[dmg,+ux.toFixed(2),+uz.toFixed(2),crit?1:0],by);{const q=quick(f);f.stun=Math.max(f.b?f.stun:0,f.retreat>0?.08:heavy?.55:q?TUNE.foeStun:.36);f.cd=Math.max(f.cd,q?TUNE.foeBeat:.45)}f.glint=false;f.chain=0;
 if(floor){f.stun=floor;f.firm=game.T+floor;f.floorT=game.T+floor+FLOOR_REST;f.retreat=0;f.hits=[];f.block=0;ev('kd',f,[floor],by)}
 if(ranged&&!fighting(f)){/* an arrow out of nowhere: it can't tell where you are yet, so it (and its friends) look around first (hamilton) */
  for(const o of foes)if((o===f||o.pos.distanceTo(f.pos)<TUNE.hear)&&!fighting(o)&&o.st!=='dead'&&o.st!=='heap')startSearch(o,by,o===f?ux:0,o===f?uz:0);return}
 if(!fighting(f))engage(f,by,true);for(const o of foes)if(o!==f&&!fighting(o)&&o.st!=='dead'&&o.pos.distanceTo(f.pos)<TUNE.hear)engage(o,by,true)}
/** Hit by an arrow it never saw coming: searching for a few seconds (more hits shorten it) before it finds the archer. */
function startSearch(f: Foe,by: string,ux: number,uz: number){const was=f.search||0;f.search=was>0?Math.max(.6,was-1.2):TUNE.searchFor+Math.random()*1.5;f.sWho=by;f.sus=.5;
 if(!was)ev('sq',f);if(ux||uz){const x=f.pos.x-ux*3,z=f.pos.z-uz*3;if(walkable(x,z)&&!isSwim(x,z))f.tgt={x,z}}}/* the others nearby jump straight in */
/** You start a swing: a stranger squared up to you may dodge it, hopping back (with a flip) or jumping straight up. */
function maybeDodge(f: Foe,ax: number,az: number,ayaw: number,acc=0){if(f.b||f.block)return;noteSpam(f,ax,az);if(f.st!=='fight'||f.stun>0||f.dcd>0||f.jy>0)return;const c=f.c;if(c.act&&SW[c.act.k]&&c.act.t>=SW[c.act.k].hit-.05)return;/* too late: already swinging */
 const dx=f.pos.x-ax,dz=f.pos.z-az,d=Math.hypot(dx,dz);if(d>2.9||Math.abs(ang(Math.atan2(dx,dz)-ayaw))>1.2)return;maybeGuard(f,0);if(f.block||Math.random()>Math.min(.85,TUNE.dodgeOdds*FOE_W[f.wk].dodge*(f.o.dodge||1)*(f.hp<f.o.hp*TUNE.lowHP?TUNE.lowDodge:1))*Math.max(.3,1-TUNE.accDodge*acc))return;dodgeOut(f,dx/(d||1),dz/(d||1))}
/** Swing after swing at it: after a few in quick succession it hops back out of reach, waits a beat, then dashes back in (hamilton). */
function noteSpam(f: Foe,ax: number,az: number){if(f.st!=='fight'||f.wk==='bow'||f.tired||f.retreat>0)return;const dx=f.pos.x-ax,dz=f.pos.z-az;if(Math.hypot(dx,dz)>3.4)return;
 const now=game.T;f.spam=f.spam.filter(t=>now-t<TUNE.spamWin);f.spam.push(now);if(f.spam.length>=TUNE.spamN&&Math.random()<.75){f.spam=[];f.retreat=.9+Math.random()*.5;f.hop=true;f.chain=0}}/* it breaks off as soon as it can: blows barely stagger it now */
function dodgeOut(f: Foe,ux: number,uz: number){f.chain=0;f.dcd=(1.3+Math.random()*1.2)*(f.hp<f.o.hp*TUNE.lowHP?.45:1);f.cd=Math.min(f.cd,.3);ev('dg',f,[Math.random()<.6?1:0,+ux.toFixed(2),+uz.toFixed(2)])}
function foeSwing(f: Foe,k: string){ev('sw',f,[k])}

/* ---------- what strangers do, on every screen: the one running them sends each as it happens ---------- */
const ST=['idle','alert','draw','fight','return','dead','heap'] as const;
/** Do it here and tell everyone else. */
export function ev(k: string,f: Foe,a: any[]=[],by: string=''){applyEv(k,f,a,by);send({e:[k,f.i,a,by]})}
function applyEv(k: string,f: Foe,a: any[],by: string){const c=f.c;
 if(k==='rn'){runeEv(f,a,by);return}
 if(k==='bn'){pop(String(a[0]|0),f.pos.x+(Math.random()-.5)*.6,f.pos.y+1.7,f.pos.z,'dmg burn',.7);return}/* burning */
 if(k==='po'||k==='rs'||k==='sp'||k==='hp')runeOff(f);
 if(k==='dz'){c.act=null;if(f.b)f.b.open=0;pop('Dizzy!',f.pos.x,f.pos.y+2.1,f.pos.z,'alert',1);return}/* caught in a Capling's cloud */
 if(k==='kd'){f.down=clamp(+a[0]||0,0,3);c.act=null;c.emote={k:'ko',t:0};pop('Knocked down!',f.pos.x,f.pos.y+1.6,f.pos.z,'alert',.9);puff(f.pos.x,f.pos.z,'#e8dcc0',9);sfx('land',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),.7);return}
 if(k==='wr'){if(f.b)wrapped(f,by,!!a[0]);return}
 if(f.b&&beastEv(k,f,a)){if(k==='sp'&&f.o.drops)loot.fn(f.o.drops,f.pos,by===myId());return}/* what it carried falls out when it splits */
 if(k==='al'){f.st='alert';pop('!',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.8)}
 else if(k==='sq'){pop('?',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.9)}/* hit from nowhere: where did that come from? */
 else if(k==='dr'){f.st='draw';if(f.wk==='bow'||f.b)return;c.swD=true;if(f.wk==='dagger'){c.act=null;foeArm(f)}else startAct(c,'draw',()=>foeArm(f))}
 else if(k==='gu'){f.st='return';if(f.block<0)f.block=0;c.rbow=0;if(c.swD){c.swD=false;c.act=null;startAct(c,'sheathe',()=>swordToBack(c))}}
 else if(k==='sw'){const sk=String(a[0]);if(!SW[sk]||f.wk==='bow')return;if(!c.swIn){c.swD=true;foeArm(f)}f.glint=false;startAct(c,sk,()=>{foeStrike(f);slashFx(c,sk.endsWith('1')?1:2,'#ff8a8a');sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),rr(.08))})}
 else if(k==='dg'){const back=!!a[0];c.act=null;f.vy=back?5:8.5;f.jy=.001;c.air=0;c.jst=back?'flip':'kick';f.kb={x:a[1]*(back?9:2),z:a[2]*(back?9:2)};f.dodge=.34;sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),rr(.1)*.8)}
 else if(k==='bg'){f.block=GUARD.up;f.gn=0;f.gT=game.T+GUARD.up+GUARD.rest;f.chain=0;f.dash=0;f.retreat=0;c.act=null;sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),.7);if(!c.swIn){c.swD=true;foeArm(f)}startAct(c,'eblk')}
 else if(k==='bd'){c.rbow=1;f.drawT=.85}/* an archer draws */
 else if(k==='ar'){c.rbow=0;f.drawT=0;const fx=Math.sin(f.yaw),fz=Math.cos(f.yaw);spawnArrow(new THREE.Vector3(f.pos.x+fx*.45,f.pos.y+1.45,f.pos.z+fz*.45),new THREE.Vector3(a[0],a[1],a[2]).multiplyScalar(FOE_ARROW),false,(FOE_W.bow.dmg[0]+Math.floor(Math.random()*(FOE_W.bow.dmg[1]-FOE_W.bow.dmg[0]+1)))*foeHits(f),true);sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),1.35)}
 else if(k==='ti'){f.tired=!!a[0];if(f.tired)pop('Exhausted!',f.pos.x,f.pos.y+2.1,f.pos.z,'tired',.8)}/* worn out: slow, and no swings for a while */
 else if(k==='bk'){f.gn=(f.gn||0)+1;f.block=Math.max(f.block,GUARD.more);if(by!==myId()||isHost()){blockFx(f,a[0],a[1]);c.guardHit=.35}/* yours is already on your screen */if(by===myId()&&isHost()){ME.kb={x:-a[0]*5,z:-a[1]*5};ME.lunge=null}}
 else if(k==='gb'){f.block=0;f.gn=0;f.gT=game.T+GUARD.rest;f.tired=true;c.tired=1;c.act=null;startAct(c,'hurt');f.kb={x:a[0]*7,z:a[1]*7};guardBurst(c,f.pos.x,f.pos.y,f.pos.z,a[0],a[1],Math.max(.4,sfxVol(f.pos.x,f.pos.z)))}
 else if(k==='hu'){if(by!==myId())hurtFx(f,a[0],a[1],a[2],(a[3]|0)&3);if((a[3]|0)&4)f.kb={x:a[1]*1.5,z:a[2]*1.5};else{c.act=null;startAct(c,'hurt');f.kb={x:a[1]*7,z:a[2]*7}}}
 else if(k==='po'){if(by!==myId())hurtFx(f,0,a[0],a[1],0);f.st='dead';f.t=0;c.act=null;f.bar.classList.add('hide');popFoe(f,a[0],a[1]);if(f.b?.part!=='mini')foeDown(f.o.name,f.b?.k);if(by===myId()||f.b&&BEASTS[f.b.k].boss&&visible()){tally('foes');spawnShards(f.pos.x,f.pos.y+1,f.pos.z,Math.round(f.o.xp*(1+TUNE.luckXP*tr('luck'))));const[lo,hi]=f.o.coins;spawnCoins(f.pos.x,f.pos.y+1,f.pos.z,lo+Math.floor(Math.random()*(hi-lo+1)));if(f.b){const{leaves:q,arms:w}=BEASTS[f.b.k];if(q&&f.b.part!=='mini')loot.fn([q],f.pos,true);const best=!!BEASTS[f.b.k].boss&&Math.random()<LEGEND_ODDS;if(best||w&&Math.random()*100<w.p){const ks=Object.keys(FOE_W);dropAt(ks[Math.floor(Math.random()*ks.length)],f.pos,best?3:w!.lv)}}else{const r=leftBehind(f.lv||0,isBoss(f),Math.random());if(r>=0)dropAt(f.wk,f.pos,r)}}if(by===myId()&&Math.random()<perkAt('luck',tr('luck'))){/* Lucky find */const t='t:'+pickFind('',Math.random()).k;if(addFind(t))pop('Lucky find: '+findName(t)+'!',f.pos.x,f.pos.y+2.5,f.pos.z,'found',1.8)}if(f.b)beastGone(f);if(f.o.drops)loot.fn(f.o.drops,f.pos,by===myId())}/* XP only for whoever finished it. If you were locked on to it, targetRings moves you on to the next */
 else if(k==='up'){puff(f.pos.x,f.pos.z,'#fff4dc',8);f.pos.x=f.nx=f.home.x;f.pos.z=f.nz=f.home.z;climbUp(f);f.st='idle';f.upT=0;puff(f.pos.x,f.pos.z,'#fff4dc',8)}/* back up on its roof */
 else if(k==='rs'){f.st='idle';f.down=0;f.floorT=0;if(f.b)resetBeast(f);f.block=0;f.gn=f.gT=f.daze=0;f.hits=[];f.hp=f.o.hp;f.pos.set(f.home.x,groundY(f.home.x,f.home.z),f.home.z);f.nx=f.home.x;f.nz=f.home.z;climbUp(f);f.upT=0;c.emote=null;c.act=null;c.swD=false;swordToBack(c);c.rbow=0;f.drawT=0;f.en=FOE_EN.max;f.tired=false;c.g.visible=true;f.sus=0;f.q=false;f.search=0;f.plan=[];f.chain=0;f.jy=f.vy=0;c.air=-1;puff(f.pos.x,f.pos.z,f.cols[0],10)}}
/** The bosses with a weapon: those that rule the ready-made worlds, and any that stands alone with as much health. */
const isBoss=(f: Foe)=>!!bossOf(f.o.name)||placedHP(f)>=BOSS_HP&&f.solo===true;
/** Now and then a beaten stranger leaves its weapon behind: a real item anyone can pick up (hamilton). */
export function dropAt(k: string,at: {x:number;y:number;z:number},lv=0){let{x,z}=at;for(let m=0;m<40&&isSwim(x,z);m++){x*=.97;z*=.97}const item={id:'d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+'w',k,x:Math.round(x*100)/100,z:Math.round(z*100)/100,by:NET.pid||game.P.id,...(lv?{lv}:{})};
 const d=addDrop(item);if(d)d.mine=true;NET.send({t:'drop',...item});pop((lv?rarityOf(lv).n+' '+(INAME[k]||'').toLowerCase():INAME[k]||'Something')+' dropped!',x,at.y+2.4,z,'alert',.9)}
/** A message about the strangers from another player. */
/** One stranger's latest [x, z, yaw, hp, state] from whoever runs them (this catches up a late joiner too). */
function foeRow(i: number,q: ArrayLike<number>){const f=foes[i];if(!f)return;f.nx=q[0]/100;f.nz=q[1]/100;f.nyaw=q[2]/100;f.hp=q[3];const st=ST[q[4]]||'idle';
   if(st==='dead'&&f.st!=='dead'){f.st='dead';f.c.g.visible=false}else if(st!=='dead'&&f.st==='dead'&&!f.c.g.visible)applyEv('rs',f,[],'');f.st=st;
   if(f.b)return;if(fighting(f)&&!f.c.swIn&&!f.c.act&&f.wk!=='bow'){f.c.swD=true;foeArm(f)}else if(!fighting(f)&&f.c.swIn&&!f.c.act){f.c.swD=false;swordToBack(f.c)}}
export function onFoeRows(a: Int16Array){if(isHost())return;for(let i=0;i<a.length;i+=FOE_N)foeRow(a[i],a.subarray(i+1,i+FOE_N))}
export function onFoeMsg(m: any){const host=isHost();
 if(m.e&&!host){const[k,i,a,by]=m.e,f=foes[i|0];if(f)applyEv(String(k),f,Array.isArray(a)?a:[],String(by||''))}
 else if(m.s&&!host)m.s.forEach((q: number[],i: number)=>{if(Array.isArray(q))foeRow(i+(m.o|0),q)});/* a player on yesterday's version still sends them as text */
 else if(m.h&&host){const[i,dmg,ux,uz,heavy,rg,wk,floor,rn,crit]=m.h,f=foes[i|0];if(!f||!isFinite(dmg)||!(dmg>0&&dmg<=400))return;if(wk==='lid')lidRing(f);else if(wk==='guard'){if(f.block>0)guardHit(f,+ux||0,+uz||0,String(m.by||''))}else if(wk==='back')ev('bb',f,[ux|0],String(m.by||''));else if(wk==='coins'){if(f.b&&f.st!=='dead')ev('st',f,[dmg|0],String(m.by||''))}else if(wk==='web')ev('wc',f,[ux|0]);else if(wk==='kick')kicked(f,ux|0,+uz||0);else if(wk==='wrap')ev('wr',f,[1],String(m.by||''));else if(String(wk).startsWith('free:'))ev('wr',f,[0],String(wk).slice(5,60));else hurtApply(f,dmg,+ux||0,+uz||0,!!heavy,String(m.by||''),!!rg,String(wk||'sword'),clamp(+floor||0,0,3)),RUNE_IDS[(rn|0)-1]&&runeOn(f,RUNE_IDS[(rn|0)-1],dmg,+ux||0,+uz||0,!!heavy,!!crit,String(m.by||''))}
 else if(m.a&&host){const[x,z,y,acc]=m.a;if([x,z,y].every(isFinite))for(const f of foes)maybeDodge(f,x,z,y,clamp(+acc||0,0,99))}}
let snapT=0;
const sent: {r:number[];t:number}[]=[];
/** Where the strangers are, for everyone else: ten times a second for the ones that moved near one of them, every 2 s for one standing still or far from them all. */
function snapshot(dt: number){snapT-=dt;if(snapT>0||!NET.on||!foes.length||!game.bots.some(b=>b.net))return;snapT=.1;const t=performance.now(),rows: number[][]=[],near=(f: Foe)=>!AREA.on||f.st==='dead'||game.bots.some((b: any)=>b.net&&!b.inside&&Math.hypot(b.pos.x-f.pos.x,b.pos.z-f.pos.z)<AFAR.tell);
 foes.forEach((f,i)=>{const r=[i,Math.round(f.pos.x*100),Math.round(f.pos.z*100),Math.round(ang(f.yaw)*100),Math.max(0,Math.round(f.hp)),ST.indexOf(f.st)],was=sent[i];if(was&&t-was.t<2000&&(r.every((v,k)=>v===was.r[k])||!near(f)))return;sent[i]={r,t};rows.push(r)});
 for(let k=0;k<rows.length;k+=100)NET.foes(rows.slice(k,k+100))}
/** Moves its body. Too far from you to be drawn, only now and then; not for a boss, or a creature this game runs the fight of: how those move is part of it. */
function poseFoe(f: Foe,dt: number,moved: number){const t=saveUp(f,dt,!!f.off&&!(f.b&&(BEASTS[f.b.k].boss||isHost()&&f.st!=='idle')));if(!t)return;if(f.b)beastPose(f,t,moved>.3,moved/4);else animChar(f.c,t,moved>.3,clamp(moved/4,.4,1.2))}
/** Another player runs the strangers: glide to where they say, play what they do. */
function followTick(f: Foe,dt: number){const c=f.c;
 if(f.off&&(f.st==='idle'||f.st==='dead')&&!c.act&&!(f.jy>0||f.vy>0)&&!(f.up&&f.st==='idle')){/* far from you, minding its own business: only where it is */if(f.nx!=null&&f.nz!=null&&(f.pos.x!==f.nx||f.pos.z!==f.nz)){f.pos.x=f.nx;f.pos.z=f.nz;f.pos.y=groundY(f.nx,f.nz);c.g.position.copy(f.pos)}if(f.nyaw!=null)c.g.rotation.y=f.yaw=f.nyaw;return}
 if(f.nx!=null&&f.nz!=null){const k=Math.min(1,dt*10),dx=f.nx-f.pos.x,dz=f.nz-f.pos.z;if(Math.hypot(dx,dz)>4){f.pos.x=f.nx;f.pos.z=f.nz}else{f.pos.x+=dx*k;f.pos.z+=dz*k}}
 if(f.nyaw!=null)f.yaw+=ang(f.nyaw-f.yaw)*Math.min(1,dt*12);if(f.dodge>0)f.dodge-=dt;c.tired=f.tired?Math.min(1,(c.tired||0)+dt*6):Math.max(0,(c.tired||0)-dt*4);
 if(f.jy>0||f.vy>0){f.vy-=26*dt;f.jy=Math.max(0,f.jy+f.vy*dt);if(f.jy===0){f.vy=0;c.air=-1}}
 const lx=c.g.position.x,lz=c.g.position.z,moved=Math.hypot(f.pos.x-lx,f.pos.z-lz)/Math.max(dt,1e-4);f.pos.y=footY(f,dt)+f.jy;c.g.position.copy(f.pos);c.g.rotation.y=f.yaw;poseFoe(f,dt,moved)}
/** Up where it was put (and back up there later). */
function climbUp(f: Foe){f.up=f.o.y?upAt(f.home.x,f.home.z,f.o.y):null;if(f.up)f.pos.y=f.up.y}
/** Where its feet are. One that's up on something can fall, and whoever runs the strangers works out what that costs it. */
function footY(f: Foe,dt: number){if(!f.up)return groundY(f.pos.x,f.pos.z);if(f.st==='dead')return f.up.y;const m=perch(f.up,f.pos.x,f.pos.z,dt),y=f.up.y;if(landed(f.up,f.pos.x,f.pos.z))f.up=null;
 if(m>1){f.pos.y=y;puff(f.pos.x,f.pos.z,'#e8dcc0',Math.min(14,2+Math.round(m)));const k=fallHurts(m);if(k&&isHost()){const dmg=Math.max(3,Math.round(f.o.hp*k));f.hp-=dmg;if(f.hp<=0){f.st='dead';f.t=0;ev('po',f,[0,0])}else{ev('hu',f,[dmg,0,0,0]);f.stun=.5}}}return y}
function foeStrike(f: Foe){{const W=FOE_W[f.wk],[a,b]=W.dmg;mercHit(f.pos.x,f.pos.z,f.yaw,W.reach*Math.max(1,f.o.size*.85),(a+Math.random()*(b-a))*foeHits(f))}const me=game.me;if(!me||!visible())return;const dx=me.pos.x-f.pos.x,dz=me.pos.z-f.pos.z,d=Math.hypot(dx,dz);
 if(d<2.6&&mySwinging()&&Math.abs(ang(Math.atan2(-dx,-dz)-me.yaw))<1.3){clash(f);return}/* both blades out at once: they meet */
 const W=FOE_W[f.wk];if(d<W.reach*Math.max(1,f.o.size*.85)&&Math.abs(me.pos.y-f.pos.y)<1.6*f.o.size+.4&&Math.abs(ang(Math.atan2(dx,dz)-f.yaw))<1.2&&!(me.jy>.35)){const[a,b]=W.dmg;hurtMe(Math.round((a+Math.floor(Math.random()*(b-a+1)))*foeHits(f)),dx/(d||1),dz/(d||1))}}

/** The ring (hamilton): the blade-carrying strangers fighting one player share out the spots round them, evenly
 *  spaced and in the order they already stand (so nobody crosses over), the whole ring slowly turning. */
function ringSlots(ts: Tgt[]){for(const f of foes)f.slot=null;for(const t of ts){const g=foes.filter(f=>f.st==='fight'&&f.wk!=='bow'&&f.who===t.id);if(!g.length)continue;
  const n=g.length,step=Math.PI*2/n,A=g.map(f=>Math.atan2(f.pos.x-t.pos.x,f.pos.z-t.pos.z));const o=A.map((a,i)=>i).sort((i,j)=>A[i]-A[j]);
  let sx=0,sz=0;o.forEach((fi,k)=>{const a=A[fi]-k*step;sx+=Math.sin(a);sz+=Math.cos(a)});const base=Math.atan2(sx,sz)+.35;/* the best fit to where they are now, nudged on: they keep circling */
  o.forEach((fi,k)=>{g[fi].slot=base+k*step})}}
function foeTick(f: Foe,dt: number,ts: Tgt[]){if(!isHost()){followTick(f,dt);return}const calm=inPeace(f.pos.x,f.pos.z);if(calm)ts=[];/* one put inside a no-weapon zone picks no fights */const c=f.c;let mx=0,mz=0,sp=0;
 /* who it's looking at: the player it's fighting, else the nearest */
 let p: Tgt|null=null;if(f.who)p=ts.find(t=>t.id===f.who)||null;if(!p){let bd=1e9;for(const t of ts){const dd=Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z);if(dd<bd){bd=dd;p=t}}if(p&&fighting(f))f.who=p.id}
 if(p&&f.who&&fighting(f)){const m=ts.find(t=>t.id==='m:'+f.who),D=(t: Tgt)=>Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z);if(m&&D(m)<D(p)-.8)p=m}/* a mercenary standing nearer takes the heat */
 const see=!!p,dx=see?p!.pos.x-f.pos.x:0,dz=see?p!.pos.z-f.pos.z:0,d=see?Math.hypot(dx,dz):1e9,toMe=Math.atan2(dx,dz);
 const turn=(to: number,k: number)=>{f.yaw+=ang(to-f.yaw)*Math.min(1,dt*k)};
 if(f.st==='dead'){f.t+=dt;if(f.b?.kids?.some(k=>foes[k].st!=='dead'))f.t=0;/* not while a half of it is still about */
  if(f.o.rs>0&&f.t>f.o.rs)ev('rs',f)}
 else if(f.st==='heap')heapTick(f,dt,p);
 else if((f.st==='idle'||f.st==='return')&&(f.search||0)>0){/* searching for an unseen archer: turning this way and that, edging toward where the arrow came from */
  f.search!-=dt;if(Math.random()<dt*1.4)f.side=-f.side;f.yaw+=f.side*dt*2.6;
  if(f.tgt){const tx=f.tgt.x-f.pos.x,tz=f.tgt.z-f.pos.z,td=Math.hypot(tx,tz);if(td<.35)f.tgt=null;else{mx=tx/td;mz=tz/td;sp=TUNE.foeWalk}}
  let close=false;for(const t of ts)if(Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z)<2.4)close=true;/* bumping right into you gives you away */
  if(f.search!<=0||close){f.search=0;engage(f,f.sWho||null)}}
 else if(f.o.y&&!f.up&&(f.st==='return'||f.st==='idle')&&(f.upT=(f.upT||0)+dt)>6&&!ts.some(t=>Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z)<6)&&Math.hypot(f.pos.x-f.home.x,f.pos.z-f.home.z)>.5)ev('up',f);
 else if(f.st==='idle'||f.st==='return'){/* minding its own business: wander near camp, stop, look around */
  if(f.tgt){const tx=f.tgt.x-f.pos.x,tz=f.tgt.z-f.pos.z,td=Math.hypot(tx,tz);if(td<.35||(f.o.route&&(f.legT=(f.legT||0)+dt)>(f.legMax||20))){f.tgt=null;f.legT=0;f.wait=f.o.route?f.o.route[f.leg||0].w:2+Math.random()*4;if(f.st==='return'){f.st='idle';f.hp=f.o.hp}}else{mx=tx/td;mz=tz/td;sp=TUNE.foeWalk*(f.st==='return'?1.6:1);turn(Math.atan2(tx,tz),6)}}
  else if(f.o.route){/* along its path, waiting where it's told to */f.wait-=dt;if(f.wait<=0){f.leg=((f.leg||0)+1)%f.o.route.length;const q=f.o.route[f.leg];f.tgt={x:q.x+f.off2!.x,z:q.z+f.off2!.z};f.legT=0;f.legMax=Math.hypot(f.tgt.x-f.pos.x,f.tgt.z-f.pos.z)/TUNE.foeWalk*1.6+3}}
  else{f.wait-=dt;if(Math.random()<dt*.4)f.side=-f.side;f.yaw+=f.side*dt*.25;/* glancing around */if(f.wait<=0){const a=Math.random()*6.28,r=Math.random()*f.o.walk,x=f.home.x+Math.cos(a)*r,z=f.home.z+Math.sin(a)*r;if(walkable(x,z)&&!isSwim(x,z))f.tgt={x,z};else f.wait=1}}
  /* noticing you: seen if you're in front of it, felt if you're close (closer still if you creep, further if you run) */
  if(f.b&&beastWaits(f,ts)){/* it has ways of its own to notice you */}else{let rate=0;for(const t of ts){const tx=t.pos.x-f.pos.x,tz=t.pos.z-f.pos.z,td=Math.hypot(tx,tz);let r=0;if(td<f.o.see&&Math.cos(ang(Math.atan2(tx,tz)-f.yaw))>TUNE.sightCos)r=5-3.8*td/f.o.see;
   const R=t.speed>7?TUNE.senseRun:t.speed>1?TUNE.senseWalk:TUNE.senseStill;if(td<R)r=Math.max(r,1.7);if(r>rate){rate=r;p=t}}/* any player it sees or feels */
  const pa=p?Math.atan2(p.pos.x-f.pos.x,p.pos.z-f.pos.z):0;
  if(rate){f.sus+=rate*dt;if(f.sus>.35){if(!f.q){f.q=true;pop('?',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.7)}turn(pa,2.5);f.tgt=null;mx=mz=0;sp=0}}else{f.sus=Math.max(0,f.sus-dt*.35);if(!f.sus)f.q=false}
  if(f.sus>=1)engage(f,p?p.id:null)}}
 else{/* the fight */
  const W=FOE_W[f.wk],tiredNow=f.tired;
  /* a chase wears it out: the longer it runs after you without catching up, the sooner it gives up; once it's spent from chasing and you're a few steps clear, it stops and heads home (hamilton) */
  if(see&&d<3.5)f.chaseT=Math.max(0,(f.chaseT||0)-dt*3);const ch=f.chaseT||0,gaveOut=tiredNow&&ch>3;
  if(!see||d>Math.max(18,f.o.see*1.6)||p!.swim||(tiredNow&&d>(gaveOut?4.5:9))||ch>16){f.lost+=dt*(gaveOut||ch>16?2:1);if(f.lost>3){f.chaseT=0;giveUp(f);return}}else f.lost=0;/* worn out and you're well away: it loses you */
  if(f.block<0&&f.stun<=0.05)ev('bg',f);/* guard up */
  if(f.stun>0)f.stun-=dt;
  else if(f.block>0){turn(toMe,12)}/* holding the guard: no swings */
  else if(f.st==='alert'){turn(toMe,9);f.t-=dt;if(f.t<=0&&!c.act){ev('dr',f);if(f.wk==='bow'||f.wk==='dagger'||f.b)f.st='fight'}}
  else if(f.st==='draw'){turn(toMe,9);if(!c.act)f.st='fight'}
  else if(f.b){if(see)[mx,mz,sp]=beastFight(f,dt,p!,dx,dz,d,turn,ts)}
  else if(f.wk==='bow'){/* an archer: keeps its distance, backs off when you close in, draws and shoots */
   turn(toMe,8);if(f.drawT>0){f.drawT-=dt;mx=-dz/d*f.side;mz=dx/d*f.side;sp=.7;/* a slow side-step while it draws */
    if(f.drawT<=0){const tt=d/FOE_ARROW,lx=p!.pos.x+p!.vx*tt*.7,lz=p!.pos.z+p!.vz*tt*.7,sy=f.pos.y+1.45,ty=p!.pos.y+1+.5*ARROW_G*tt*tt;
     let vx=lx-(f.pos.x+Math.sin(f.yaw)*.45),vy=ty-sy,vz=lz-(f.pos.z+Math.cos(f.yaw)*.45);const L=Math.hypot(vx,vy,vz)||1,sprd=(Math.random()-.5)*.09;vx/=L;vy/=L;vz/=L;const cs=Math.cos(sprd),sn=Math.sin(sprd),rx=vx*cs-vz*sn,rz=vx*sn+vz*cs;/* not dead on: you can sidestep */
     ev('ar',f,[+rx.toFixed(3),+vy.toFixed(3),+rz.toFixed(3)]);f.en-=FOE_EN.shot;f.cd=(1.4+Math.random()*1.1)*W.cd}}
   else if(see&&d<3.6&&f.dcd<=0&&f.jy<=0&&Math.random()<dt*3){dodgeOut(f,-dx/d,-dz/d)}/* too close: a hop back */
   else if(see){f.cd-=dt*(f.o.pace||1);if(d<5.5){mx=-dx/d;mz=-dz/d;sp=(tiredNow?FOE_EN.tiredSpd:TUNE.foeRun*.75)*f.pers.spd}else if(d>11){const la=Math.atan2(dx,dz)+f.pers.flank*.4;mx=Math.sin(la);mz=Math.cos(la);sp=(tiredNow?FOE_EN.tiredSpd:TUNE.foeRun)*f.pers.spd}
    else{mx=-dz/d*f.side;mz=dx/d*f.side;sp=1.3;if(Math.random()<dt*.5)f.side=-f.side}
    if(f.cd<=0&&!tiredNow&&d<15&&d>2.5&&f.jy<=0){ev('bd',f);f.cd=9}}}
  else if(c.act&&SW[c.act.k]&&/^e(sw|c)/.test(c.act.k)){if(c.act.t<SW[c.act.k].hit-.1)turn(toMe,9);if(f.dash>0){f.dash-=dt;if(d>1.3){mx=dx/d;mz=dz/d;sp=14*f.pers.spd}}/* committed once the wind-up is held */
   if(!f.glint&&c.act.t>SW[c.act.k].hit-.1){f.glint=true;c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<3;i++)spark(V)}}
  else if(see&&f.retreat>0){turn(toMe,10);f.retreat-=dt;if(f.hop&&f.jy<=0){f.hop=false;c.act=null;dodgeOut(f,-dx/d,-dz/d)}if(d<4.6){mx=-dx/d;mz=-dz/d;sp=TUNE.foeRun*.85*f.pers.spd}else{mx=-dz/d*f.side;mz=dx/d*f.side;sp=1.2}/* backing off, eyes on you */
   if(f.retreat<=0&&!tiredNow&&d<6.5){f.dash=.24;f.chain=0;f.en-=FOE_EN.swing;foeSwing(f,'ec1');f.cd=(.5+Math.random()*.4)*FOE_W[f.wk].cd}}/* and straight back in with a dashing slash */
  else if(see&&f.chain>0&&d<2.7&&f.jy<=0&&!tiredNow){f.chain--;turn(toMe,30);f.en-=FOE_EN.swing*.6;foeSwing(f,f.chain%2?'ec2':'ec1');if(!f.chain)f.cd=(.6+Math.random()*.4)*W.cd}/* the next hit of a combo, straight away */
  else if(see){turn(toMe,10);f.cd-=dt*(f.o.pace||1)*(p!.tired?TUNE.tiredRush:1)/(quick(f)?TUNE.foeCd:1);/* you're spent: it presses in */f.chain=0;const busy=foes.filter(o=>o!==f&&o.c.act&&/^(e(sw|c)|b:)/.test(o.c.act.k)).length,free=!busy||busy===1&&Math.random()<dt*(f.o.gang||0);/* they take turns, one attacker at a time; in the later worlds a second one sometimes joins in */
   const attack=f.cd<=0&&free&&!tiredNow,want=attack?W.reach*.66:2.7,P=f.pers,away=(p!.vx*dx+p!.vz*dz)/(d||1)/* how fast you're getting away */;
   /* the ring: each one holds its own spot around you (spread evenly, drifting round), so they surround you instead of bunching up */
   const sa=f.slot,ring=sa!=null&&!attack,gx=ring?p!.pos.x+Math.sin(sa!)*want:p!.pos.x,gz=ring?p!.pos.z+Math.cos(sa!)*want:p!.pos.z,gd=Math.hypot(gx-f.pos.x,gz-f.pos.z);
   if(d>want+.25&&!(ring&&gd<.6)){/* the chase: aim where you're going (or for its spot in the ring), sprint when you run, unless it's worn out */if(d>3.5)f.chaseT=(f.chaseT||0)+dt;
    const lead=clamp(d/7,.15,.6),tx=ring&&d<8?gx:p!.pos.x+p!.vx*lead,tz=ring&&d<8?gz:p!.pos.z+p!.vz*lead,lx=tx-f.pos.x,lz=tz-f.pos.z,la=Math.atan2(lx,lz)+(ring&&d<8?0:P.flank*clamp((d-2.5)/6,0,1)+Math.sin(game.T*2.3+f.i*2)*.18*clamp(d/5,0,1));
    mx=Math.sin(la);mz=Math.cos(la);sp=tiredNow?FOE_EN.tiredSpd*P.spd:(away>2.5||d>6?TUNE.foeSprint:TUNE.foeRun)*P.spd*W.spd;if(ring&&d<4)sp=Math.min(sp,Math.max(1.6,gd*2.4));
    if(attack&&d>2.4&&d<5.2&&f.jy<=0&&Math.random()<dt*P.agg*2.2){f.dash=.22;f.chain=0;f.en-=FOE_EN.swing;foeSwing(f,'ec1');f.cd=(.5+Math.random()*.4)*W.cd}}/* a dashing slash to close the gap */
   else if(d<want-.45){mx=-dx/d;mz=-dz/d;sp=2.6}
   else if(ring){const k=Math.min(1,gd);mx=(gx-f.pos.x)/(gd||1)*k;mz=(gz-f.pos.z)/(gd||1)*k;sp=(tiredNow?1.2:2.2)*P.spd}/* sliding round to its spot */
   else{mx=-dz/d*f.side;mz=dx/d*f.side;sp=1.6*P.spd;if(Math.random()<dt*.6)f.side=-f.side}/* circle you between swings */
   if(f.dash>0){f.dash-=dt;mx=dx/d;mz=dz/d;sp=14*P.spd;if(d<1.3)f.dash=0}
   if(attack&&d<W.reach*.95&&f.jy<=0){if(!f.plan.length)f.plan=RHYTHMS[Math.floor(Math.random()*RHYTHMS.length)].split(' ');let step=f.plan.shift();if(step==='d'&&p!.tired)step='a';if(step==='a'&&W.combo>1&&Math.random()<(W.combo-1)*.4)step='c';/* twin blades and daggers string more combos */
    if(step==='d'){dodgeOut(f,-dx/d,-dz/d);f.cd=.25}
    else if(step==='c'){f.chain=1+Math.floor(Math.random()*2);f.en-=FOE_EN.swing;foeSwing(f,'ec1')}
    else{f.en-=FOE_EN.swing;foeSwing(f,Math.random()<.5?'esw1':'esw2');f.cd=(.35+Math.random()*.35)*W.cd}}}}
 /* energy: running drains it (sprinting fast), walking and circling let it come back; empty, it's worn out until it's mostly back (hamilton) */
 if(f.b){if(sp)sp*=hopping(f)}
 else if(f.st!=='dead'){const run=sp>TUNE.foeRun*.9&&sp<10,sprint=sp>=TUNE.foeSprint*.85&&sp<10;
  if(sprint)f.en-=FOE_EN.sprint*dt;else if(run)f.en-=FOE_EN.run*dt;else f.en=Math.min(FOE_EN.max,f.en+FOE_EN.regen*dt*(fighting(f)?1:2));
  if(!f.tired&&f.en<=0){f.en=0;ev('ti',f,[1]);f.chain=0;f.dash=0}else if(f.tired&&f.en>=FOE_EN.rest)ev('ti',f,[0])}
 c.tired=f.tired?Math.min(1,(c.tired||0)+dt*6):Math.max(0,(c.tired||0)-dt*4);
 /* move: steering, knock-back, and staying out of each other's way and yours */
 {const k=Math.min(1,dt*(sp>f.pers.spd*6?7:10));f.vel.x+=(mx*sp-f.vel.x)*k;f.vel.z+=(mz*sp-f.vel.z)*k}/* momentum: they lean into a run and skid out of it */
 let ox=f.vel.x*dt,oz=f.vel.z*dt;if(f.kb.x||f.kb.z){ox+=f.kb.x*dt;oz+=f.kb.z*dt;const k=Math.exp(-dt*9);f.kb.x*=k;f.kb.z*=k;if(Math.hypot(f.kb.x,f.kb.z)<.05)f.kb.x=f.kb.z=0}
 if(f.st!=='dead'){for(const o of foes){if(o===f||o.st==='dead')continue;const ex=f.pos.x-o.pos.x,ez=f.pos.z-o.pos.z,ed=Math.hypot(ex,ez);if(ed<.9&&ed>1e-3){ox+=ex/ed*(.9-ed)*.5;oz+=ez/ed*(.9-ed)*.5}}
  {const w=.95+fatOf(f);if(see&&d<w&&d>1e-3){ox-=dx/d*(w-d);oz-=dz/d*(w-d)}}}
 if(f.dodge>0)f.dodge-=dt;if(f.dcd>0)f.dcd-=dt;if(f.jy>0||f.vy>0){f.vy-=26*dt;f.jy=Math.max(0,f.jy+f.vy*dt);if(f.jy===0){f.vy=0;c.air=-1}if(f.jy>0)ox=f.kb.x*dt,oz=f.kb.z*dt}/* in the air: no steering */
 const was=f.pos.clone();if(!calm&&inPeace(f.pos.x+ox,f.pos.z+oz))f.tgt=null;/* no way into a no-weapon zone */else if(!isSwim(f.pos.x+ox,f.pos.z+oz)){if(!f.up){/* thrown hard, it goes in short steps, so nothing thin is jumped over */const n=Math.ceil(Math.hypot(ox,oz)/.3)||1;for(let q=0;q<n;q++)moveBy(f.pos,ox/n,oz/n,.42)}else if((fighting(f)&&f.wk!=='bow')||f.kb.x||f.kb.z||footing(f.up,f.pos.x+ox*4,f.pos.z+oz*4)){f.pos.x+=ox;f.pos.z+=oz}else f.tgt=null}/* up on a roof nothing's in the way; it minds the edge until it's after you (an archer stays put and shoots) */
 const moved=Math.hypot(f.pos.x-was.x,f.pos.z-was.z)/Math.max(dt,1e-4);f.pos.y=footY(f,dt)+f.jy;c.g.position.copy(f.pos);c.g.rotation.y=f.yaw;poseFoe(f,dt,moved)}

/* ---------- each frame ---------- */
function barTick(){for(const f of hittable()){const show=f.st!=='dead'&&(f.dummy?!!game.me&&f.pos.distanceTo(game.me.pos)<16:f.hp<f.o.hp)&&f.c.g.visible&&!f.off&&!(f.b&&BEASTS[f.b.k].boss);/* only once you've landed a hit; a boss's is along the top (bossmagic.ts) */if(!show){f.bar.classList.add('hide');continue}
  V.set(f.pos.x,f.pos.y+.3+(f.b?f.b.top:1.75)*f.o.size,f.pos.z).project(cam);if(V.z>1){f.bar.classList.add('hide');continue}f.bar.classList.remove('hide');f.bar.style.left=(V.x*.5+.5)*gW()+'px';f.bar.style.top=(-V.y*.5+.5)*gH()+'px';(f.bar.firstChild as HTMLElement).style.width=(f.hp/f.o.hp*100).toFixed(1)+'%'}
 let e=$('#enBar');if(!e){e=document.createElement('div');e.id='enBar';e.innerHTML='<b></b>';$('#app').appendChild(e)}const me=game.me;
 if(!me||game.mode!=='play'||(ME.en>=TUNE.enMax&&!ME.tired)){e.classList.add('hide');return}V.set(me.pos.x,me.pos.y+2.2,me.pos.z).project(cam);
 e.classList.remove('hide');e.classList.toggle('tired',ME.tired);e.style.left=(V.x*.5+.5)*gW()+'px';e.style.top=(-V.y*.5+.5)*gH()+'px';const p=Math.max(0,ME.en)/TUNE.enMax;e.style.setProperty('--p',(p*100).toFixed(1));e.style.setProperty('--c',energyColor(p))}
/** What's on your back: the sheaths show while you own the blades, for everyone. kat: which special blade, if it's one of those. */
function sheaths(){const all=[...game.P.inv,...(game.P.packInv||[])],one=all.includes('sword')||all.includes('dual'),sp=SPECIAL_BLADES.filter(k=>all.includes(k)),was=String(game.P.app.kat||''),kat=sp.includes(game.P.eq||'')?game.P.eq!:BLADE[game.P.eq||'']?'':sp.includes(was)?was:one?'':sp[0]||'';const k=BLADE[game.P.eq||'']||game.P.eq==='bow'?game.P.eq!:kat||(all.includes('sword')?'sword':'dual');return{kat,own:one||sp.length>0,own2:all.includes('dual'),rk:all.includes(k)?rankOf(upsOf(game.P.up,k)):0,rn:all.includes(k)?runeOf(game.P.rune,k)||'':''}}
/** Your look is saved and goes with you from island to island, but your blades don't: this makes it match your pockets. True if it changed. */
export function wearBlades(): boolean{const a=game.P.app,{kat,own,own2,rk,rn}=sheaths();if((a.rk||0)===rk&&String(a.rn||'')===rn&&String(a.kat||'')===kat&&!!a.sword===own&&!!a.dual===own2)return false;a.kat=kat;a.sword=own;a.dual=own2;a.rk=rk;a.rn=rn;return true}
export function sendLook(){NET.send({t:'look',app:game.P.app,name:game.P.username})}
export function combatTick(dt: number,raw=dt){payXP();dummiesTick(dt);for(const f of hittable()){if((f.down||0)>0&&(f.down!-=dt)<=0&&f.st!=='dead'&&f.c.emote?.k==='ko')f.c.emote=null;/* back on its feet */
  if(f.fl>0){f.fl-=raw;if(f.fl<=0)unflash(f)}
  if(f.block>0){f.block-=dt;if(f.block<=0){f.block=0;f.cd=0;f.chain=1+(Math.random()<.5?1:0)}}/* shield down unbroken: straight into a counter */
  if(f!==SPAR.f&&!f.b&&!f.folk){f.c.guard=f.block>0;f.c.guardLv=Math.min(2,f.gn||0)}}bitTick(dt);weaponClock();
 const code=AREA.on&&game.island&&game.mode!=='title'&&game.mode!=='maker'?'area:'+AREA.id+':'+AREA.rev:null;if(code!==campOf){if(code)spawnArea(code);else clearFoes()}/* home islands are peaceful: enemies only live in areas (hamilton) */
 arcTick(dt);const me=game.me;
 if(me&&game.mode==='play'&&ME.ko<=0){const c=me.c;
  const {kat,own,own2,rk,rn}=sheaths();if((c.rn||'')!==rn){c.rn=rn;if(wearBlades())sendLook()}/* a rune in it, or another weapon in hand */
  if(c.swBack&&(c.swBack.visible!==own||(c.swBack2&&c.swBack2.visible!==own2)||(c.kat||'')!==kat)){c.swBack.visible=own;if(c.swBack2)c.swBack2.visible=own2;setBlade(c,kat);tintWeapons(c,rk);wearBlades();sendLook()}
  else if((c.rk||0)!==rk){tintWeapons(c,rk);if(wearBlades())sendLook()}/* sharpened, or another weapon in hand */
  const bl=BLADE[game.P.eq||'']&&!isBroken(game.P.eq)?game.P.eq:null,want=!!bl&&!game.indoor&&!c.swim&&!me.cl;
  if(want&&c.swD&&c.wk!==bl)sheathe(true);/* switching blades: put one away, out comes the other */
  if(want&&!c.swD)drawSword();else if(!want&&c.swD)sheathe(game.indoor||c.swim||!!me.cl);
  /* holding the action button with a blade out: guard */
  const g=ME.pend&&PRESS.on&&c.swD&&c.swIn&&!c.act&&!ME.tired&&ME.stun<=0&&performance.now()-ME.holdAt>180;if(g)ME.guarded=true;if(g!==ME.guard){ME.guard=g;c.guard=g;NET.fx(12,g?10:11);if(g)sfx('swish',.5,.7)}
  c.guardLv=guardWear(ME.en,TUNE.enMax);if(ME.guard&&!ME.lockF){/* guarding: square up to the nearest stranger (locked on, you already face yours: player.ts) so the blade is between you */let best=null as Foe|null,bd=7;for(const f of foes){if(f.st==='dead')continue;const d=f.pos.distanceTo(me.pos);if(d<bd&&fighting(f)){bd=d;best=f}}
   if(best){const want=Math.atan2(best.pos.x-me.pos.x,best.pos.z-me.pos.z);me.yaw+=ang(want-me.yaw)*Math.min(1,dt*10);c.g.rotation.y=me.yaw}}
  if(c.swD&&!c.act&&me.comboQ){me.comboQ=false;swordAttack()}
  /* energy: refills fast after a short pause; once you're exhausted it must fill all the way */
  if(ME.stun>0)ME.stun-=dt;if(ME.tired!==ME.wasTired){ME.wasTired=ME.tired;NET.fx(12,ME.tired?8:9)}/* let the others' strangers know */
  const calm=!SPAR.f&&!dummies.some(f=>game.T-f.dummy!.hitT<DUMMY.alert)&&!foes.some(f=>f.st!=='dead'&&(fighting(f)||f.pos.distanceTo(me.pos)<14));/* no strangers about: you get your breath back faster */
  if(ME.feast>0)ME.feast-=dt;ME.enT+=dt;if(me.cl||me.slide||c.swim){/* no rest on a wall, sliding down one, or in the water: only firm ground gives energy back */}else if(SPAR.drain&&!ME.tired){}else if(ME.guard){/* nothing comes back behind your shield, so three blows always break it */}
  else if(ME.enT>TUNE.enDelay||ME.tired)ME.en=Math.min(TUNE.enMax,ME.en+dt*(ME.tired?TUNE.tiredRegen:TUNE.enRegen)*regenX()*(calm?TUNE.calmX:1));if(ME.tired&&ME.en>=TUNE.enMax){ME.tired=false}c.tired=ME.tired?Math.min(1,(c.tired||0)+dt*6):Math.max(0,(c.tired||0)-dt*4);
  if(ME.slam&&((me.jy||0)<=0||c.swim)){ME.slam=false;if(!c.swim)slamLand()}
  if(ME.lunge){const L=ME.lunge;L.t-=dt;moveMe(L.x*dt,L.z*dt);if(L.f&&L.f.st!=='dead'){me.yaw=Math.atan2(L.f.pos.x-me.pos.x,L.f.pos.z-me.pos.z);c.g.rotation.y=me.yaw}if(L.t<=0){ME.lunge=null;if(L.then&&!(ME.stun>0))L.then()}}/* the dash ends in the swing */
  if(ME.kb.x||ME.kb.z){moveMe(ME.kb.x*dt,ME.kb.z*dt);const k=Math.exp(-dt*9);ME.kb.x*=k;ME.kb.z*=k;if(Math.hypot(ME.kb.x,ME.kb.z)<.05)ME.kb.x=ME.kb.z=0}
  me.c.g.position.x=me.pos.x;me.c.g.position.z=me.pos.z;
  ME.out=foes.some(fighting)?0:ME.out+dt;if(ME.out>6)ME.winded=false}/* no health regeneration: eat fruit */
 targetRings(dt);bowTick(dt);arrowTick(dt);magicTick(dt);
 const ts=targets(dt);if(isHost())ringSlots(ts);for(const f of foes){runeFoe(f,dt);if(!farOff(f,ts))foeTick(f,dt*paceOf(f),ts)}if(isHost())snapshot(dt);orbTick(dt);if(game.me)shardTick(dt,ORB_TO.set(game.me.pos.x,game.me.pos.y+1,game.me.pos.z),cam.position);ringTick(dt);lostTick(dt);barTick();runeTick(dt)}


/* ---------- the clock shows the weapon you're holding ---------- */
/** A weapon's stats, after its upgrades and your traits: damage range, attacks before you tire, crit chance. */
export function swordStats(k=game.P.eq||'sword'){const rn=runeOf(game.P.rune,k),s=TUNE.str*tr('str'),up=(d: number)=>Math.round(d*(1+UP_STEP*upsOf(game.P.up,k))*(rn==='earth'?1+EARTH.more:1)),crit=Math.round(Math.min(TUNE.critMax,TUNE.accCrit*tr('acc')+(rn==='ice'?ICE.crit:0))*100);
 if(k==='bow')return{dmg:[up(TUNE.bowDmg[0])+s,up(TUNE.bowDmg[1])+s+3],spd:Math.floor(TUNE.enMax/bowCost()),crit};
 const B=BLADE[k]||BLADE.sword;return{dmg:[up(B.dmg[1])+s,up(B.dmg[3]*(k==='dual'?1.6:1))+s+3],spd:Math.floor(TUNE.enMax/(enCost()*B.cost)),crit}}
let wsKey='';
function weaponClock(){const k=game.P.eq||'',on=!!BLADE[k]||k==='bow',st=on?swordStats(k):null,r=on?rankOf(upsOf(game.P.up,k)):0,rn=on?runeOf(game.P.rune,k):null,ar=k==='bow'?arrowsIn(game.P.inv,game.P.shot,game.P.bundles):-1,key=on?k+r+rn+ar+JSON.stringify(st):'';if(key===wsKey)return;wsKey=key;
 $('#clock').classList.toggle('wpn',on);if(!st)return;$('#ckWn').textContent=INAME[k]+(ar<0?'':' ×'+ar);if(rn)$('#ckWn').insertAdjacentHTML('beforeend',runeBadge(rn));const tag=$('#ckWr');tag.textContent=rarityOf(r).n;tag.dataset.r=String(r);$('#ckWs').innerHTML=`DMG <b>${st.dmg[0]}-${st.dmg[1]}</b><i>|</i>SPD <b>${st.spd}</b><i>|</i>CRIT <b>${st.crit}%</b>`}

/* ---------- other players' swords ---------- */
/** Effect 12 from another player: 1 draw, 2 put away, 3-5 swings, 6 hit, 7 knocked out. */
export function netSword(c: any,a: number){if(!c.sword)return;
 if(a>=140&&a<=260){c.rbow=0;netArrow(c,(a-200)/100);return}/* an arrow */
 if(a===20||a===22){c.rbow=a===20?1:0;return}/* drawing the bow, or easing off */
 if(a===10||a===11){c.guard=a===10;return}/* guard up, guard down */
 if(a===12){c.swD=true;startAct(c,'draw',()=>{swordToHand(c);sword2ToHand(c)});return}
 if(a===16){c.swD=true;c.act=null;swordToHand(c,.7);return}
 if(a>=13&&a<=15){if(!c.swIn){c.swD=true;swordToHand(c);sword2ToHand(c)}c.act=null;startAct(c,'dw'+(a-12));slashFx(c,a-12,'#eaf8ff');return}
 if(a>=17&&a<=19){if(!c.swIn){c.swD=true;swordToHand(c,.7)}c.act=null;startAct(c,'dg'+(a-16));slashFx(c,a-16,'#eaf8ff');return}
 if(a===1){c.swD=true;startAct(c,'draw',()=>swordToHand(c))}
 else if(a===2){c.swD=false;startAct(c,'sheathe',()=>swordToBack(c))}
 else if(a>=3&&a<=5){if(!c.swIn){c.swD=true;swordToHand(c)}c.act=null;startAct(c,'sw'+(a-2));slashFx(c,a-2,'#eaf8ff')}
 else if(a===6){c.act=null;startAct(c,'hurt')}
 else if(a===7)c.koUntil=performance.now()+2600
 else if(a===8||a===9)c.exh=a===8}/* exhausted, or rested again: strangers press harder while you're spent *//* knocked out: strangers leave them be */

/* add ?debug to the address to poke at fights from the browser console */
if(location.search.includes('debug'))(window as any).thDebug={game,rocks,get cover(){return COVER},dummies,openTown:()=>openTown(),moveScale,withWhom,decorate:()=>openDecorate(),openBank:()=>bankUI.open(),ajar:()=>ajarNow(),wild:()=>wildLook(),petDo:(w: any)=>urge(w),shelter:()=>shelterLook(),museum:()=>museumLook(),sendOff:(dig: boolean)=>sendOff(dig),srv,findsNear:()=>findsNear(),pickUp,get TOD(){return TOD},get WX(){return WX},get fireflies(){return fireflies},get lampsLit(){return lampsLit},villagers:()=>[...villagersHere()].map(w=>({name:w.name,x:w.pos.x,z:w.pos.z,seen:w.c.g.visible,emote:w.c.emote?.k,react:w.c.react?.k})),AREA,get NET(){return NET},MOOR,stage,foes,folk,combat,runesLit:()=>runesLit(),runeOn,get bolts(){return bolts},get webs(){return webs},get pits(){return pits},get pieces(){return pieces},ev,get wraps(){return wraps},get tides(){return tides},TUNE,pickFoe,FOE_EN,arm:(i: number,wk: FoeWeapon)=>{const f=foes[i];f.wk=wk;swordToBack(f.c);f.c.swBack.visible=wk!=='bow';f.c.swBack2.visible=wk==='dual';setHeld(f.c,wk==='bow'?'bow':null)},cam,healMe,popBirds,crit:()=>CRIT,swordAttack,drawSword,sheathe,hurtMe,view,gainXP,gainCoins,spawnCoins,openMoney:(id?: string)=>openMoney(id),spawnShards,orbs,lostSeen:()=>!!lost,dropItem,addDrop,dropsLit:()=>dropsLit(),takeItem,ME:combat.ME,PRESS,actRelease,
 /* look at a character up close from angle a (radians around it) */orbit:(o: any,a: number,dist=3.2)=>{view.hook=o?(cm: any)=>{const p=o.c?o.c.g.position:o;cm.position.set(p.x+Math.sin(a)*dist,p.y+1.3,p.z+Math.cos(a)*dist);cm.lookAt(p.x,p.y+.75,p.z)}:null}};
