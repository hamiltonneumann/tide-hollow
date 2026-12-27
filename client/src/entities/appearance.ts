// What an islander can look like: options for the character builder, clothes, and fixing up older saved looks.
// Moved out of main.ts unchanged (migration phase 2).
import type { Appearance } from '../core/types';
import { pick } from '../core/util';
import { CLASSES } from '../core/classes';
import { COATS, COAT0, bankWear } from '../core/bankrewards';
import { RACES, raceOf, EYES, HEIGHT, OUTFIT_PALS, OUTFIT_START, BODY_START, colsOf } from './species';

export const HAIRS=['crop','messy','spiky','swoop','quiff','curly','bob','bangs','wavy','long','pony','bun','twinbuns','braid','pigtails','none'];
export const HAIR_OLD: Record<string, string>={tuft:'crop'};
export const SKIN=['#ffe3cc','#f6c9a0','#e3a878','#c4865a','#8d5a3b','#5e3a26','#a8dcff','#c8b6ff'];
export const HAIRC=['#2b1d16','#6b3e22','#c8742c','#f2c94c','#f7f1e3','#ff6fa8','#4fb6ff','#7a5cff','#3fbf7f'];
export const CLOTH=['#ff5d5d','#ff9f43','#ffd93d','#6bd968','#2ec4b6','#4d9bff','#8f6bff','#ff7ac6','#ffffff','#3a3a4a'];
export const WEAR: Record<string, Record<string, string>>={shirt:{tee:'T-shirt',buttonup:'Suit & tie',ninja:'Ninja gi',kimono:'Kimono',samurai:'Samurai armour',knight:'Knight armour',vest:'Cowboy vest',banker:'Banker\'s waistcoat',coat:'Captain\'s coat',sailor:'Sailor shirt',raincoat:'Raincoat'},pants:{pants:'Pants',ninja:'Ninja pants',hakama:'Hakama',greaves:'Knight greaves',chaps:'Cowboy chaps',waders:'Fishing waders',banker:'Pinstripe trousers'},shoes:{sneakers:'Sneakers',dress:'Dress shoes',tabi:'Ninja tabi',sandals:'Straw sandals',sabatons:'Steel boots',boots:'Cowboy boots',seaboots:'Sea boots',rubber:'Rubber boots',spats:'Spats'},hat:{none:'No hat',ninja:'Ninja hood',kasa:'Straw hat',kabuto:'Samurai helmet',helm:'Knight helmet',crown:'Crown',cowboy:'Cowboy hat',captain:'Captain\'s hat',captainp:'Captain\'s hat and eye patch',bandana:'Bandana and eye patch',patch:'Eye patch',bucket:'Bucket hat',rainhat:'Rain hat',tophat:'Top hat',headband:'Fighter\'s headband',laurel:'Golden laurels',explorer:'Explorer\'s helmet',flowers:'Flower crown',sailorcap:'Sailor cap'}},WEAR_DEF: Record<string, string>={shirt:'tee',pants:'pants',shoes:'sneakers',hat:'none'};
export function wearOf(a: Appearance | null,slot: string){const v=a&&a[slot];return WEAR[slot][v]?v:WEAR_DEF[slot]}
/** What you can wear in one slot: this island's wardrobe, and what the bank gave you, which is yours everywhere. */
export const closet=(P: {ward?: Record<string, string[]>;won?: string[]},slot: string): string[]=>[...new Set([...(P.ward?.[slot]||[WEAR_DEF[slot]]),...bankWear(P.won||[],slot)])];
const n6=(v: any,n: number)=>{v=Math.round(+v);return Number.isFinite(v)&&v>=0&&v<n?v:0};
/** Tidies a saved look: looks from before the creator (2026-12-21) become humans, with the classic eyes (lashes if they
 *  were a girl), the smallest height, and their skin, hair and clothes kept. Animals keep their skin as their main colour. */
export const fixApp=(a: any)=>{if(!a||a.legacy)return a;
 if(!RACES.some(r=>r.k===a.race))a.race='human';const R=raceOf(a.race);
 if(typeof a.eyes!=='number')a.eyes=a.gender==='girl'?4:0;a.eyes=n6(a.eyes,EYES.length);delete a.gender;
 a.mouth=n6(a.mouth,6);a.ears=n6(a.ears,R.ears.length||6);a.pattern=n6(a.pattern,6);a.pal=!R.pals.length?0:COATS[a.pal-COAT0]?a.pal:n6(a.pal,R.pals.length);a.height=HEIGHT;
 a.hair=HAIR_OLD[a.hair]||a.hair;if(!HAIRS.includes(a.hair))a.hair='crop';if(!a.skin)a.skin=SKIN[1];if(!a.hairC)a.hairC=HAIRC[1];
 if(R.pals.length)a.skin=colsOf(a)[0];else if(!SKIN.includes(a.skin))a.skin=SKIN[1];/* back to a human from an animal */
 for(const[k,i]of[['topC',0],['botC',1],['shoeC',2]]as const)if(!a[k])a[k]=OUTFIT_PALS[0][i];
 return a};
/** Which outfit palette a look is wearing, or -1 for colours from before palettes. */
export const outfitPalOf=(a: any)=>OUTFIT_PALS.findIndex(p=>p[0]===a.topC&&p[1]===a.botC&&p[2]===a.shoeC);
export const wearPal=(a: any,i: number)=>{const p=OUTFIT_PALS[i];a.topC=p[0];a.botC=p[1];a.shoeC=p[2];return a};
/** A random islander from the starting options (the dice in the creator, visiting friends). Pass a race to keep it. */
export function randomApp(r=Math.random,race?: string){const R=race?raceOf(race):pick(r,RACES);
 const a: any={race:R.k,eyes:Math.floor(r()*EYES.length),mouth:Math.floor(r()*6),ears:Math.floor(r()*(R.ears.length||6)),pattern:Math.floor(r()*6),pal:Math.floor(r()*BODY_START),
  hair:pick(r,HAIRS.slice(0,-1)),skin:pick(r,SKIN.slice(0,6)),hairC:pick(r,HAIRC),height:HEIGHT};
 wearPal(a,Math.floor(r()*OUTFIT_START));return fixApp(a)}

/* ---------- outfits: a set of wardrobe pieces worn together ----------
 * The ninja outfit (hamilton 2026-12-18): what most strangers wear, all in black, and an outfit
 * players will be able to buy later. Each piece is an ordinary wardrobe item (hood, gi, pants, tabi), so once bought it
 * goes in the wardrobe with unlockOutfit() (thomas.ts) and can be mixed with other clothes. */
export const NINJA_BLACK='#2a2630';
/** The headband's colour tells you what a ninja is carrying, like a class colour: the class colours for sword, twin
 *  blades and bow, orange for a dagger. Players' own headbands default to red. */
export const WEAPON_ACCENT: Record<string, string>={sword:CLASSES[0].color,dual:CLASSES[1].color,bow:CLASSES[2].color,dagger:'#ff9f43',katana:'#ffc93c',greatsword:'#8fb4ff',cutlass:'#4fd0c0'};
export const ACCENT_DEF='#e8505b';
export interface Outfit { name: string; wear: Record<string, string>; cols: Record<string, string> }
export const OUTFITS: Record<string, Outfit>={
 ninja:{name:'Ninja outfit',wear:{hat:'ninja',shirt:'ninja',pants:'ninja',shoes:'tabi'},cols:{topC:NINJA_BLACK,botC:NINJA_BLACK,shoeC:NINJA_BLACK}},
 samurai:{name:'Samurai armour',wear:{hat:'kabuto',shirt:'samurai',pants:'hakama',shoes:'sandals'},cols:{topC:'#c8323c',botC:'#2a2630',shoeC:'#c8323c'}},
 ronin:{name:'Wanderer\'s kimono',wear:{hat:'kasa',shirt:'kimono',pants:'hakama',shoes:'sandals'},cols:{topC:'#3d5a98',botC:'#3a3a4a',shoeC:'#2a2630'}},
 knight:{name:'Knight armour',wear:{hat:'helm',shirt:'knight',pants:'greaves',shoes:'sabatons'},cols:{topC:'#2f6fd0',botC:'#5a6270',shoeC:'#8f98a6'}},
 royal:{name:'King or queen',wear:{hat:'crown',shirt:'knight',pants:'greaves',shoes:'sabatons'},cols:{topC:'#8f2f6b',botC:'#5a6270',shoeC:'#8f98a6'}},
 cowboy:{name:'Cowboy outfit',wear:{hat:'cowboy',shirt:'vest',pants:'chaps',shoes:'boots'},cols:{topC:'#4d8fd0',botC:'#3d5a98',shoeC:'#8a5a34'}},
 captain:{name:'Pirate captain',wear:{hat:'captainp',shirt:'coat',pants:'pants',shoes:'seaboots'},cols:{topC:'#c8323c',botC:'#3a3a4a',shoeC:'#6b4630'}},
 pirate:{name:'Pirate crew',wear:{hat:'bandana',shirt:'sailor',pants:'pants',shoes:'seaboots'},cols:{topC:'#e8433f',botC:'#3d5a98',shoeC:'#6b4630'}},
 fisher:{name:'Fisherman',wear:{hat:'rainhat',shirt:'raincoat',pants:'pants',shoes:'rubber'},cols:{topC:'#ffc93c',botC:'#3d5a98',shoeC:'#2f8f6a'}},
 angler:{name:'Angler',wear:{hat:'bucket',shirt:'tee',pants:'waders',shoes:'rubber'},cols:{topC:'#e8705b',botC:'#6f8f4a',shoeC:'#5a4636'}}};
/** Blades that take the sword's place in its sheath (sword.ts). */
export const SPECIAL_BLADES=['katana','greatsword','cutlass'];
/** What an enemy wears: what was picked for it, or what goes with its weapon. */
export const foeFit=(wk: string,fit?: string)=>fit&&OUTFITS[fit]?fit:wk==='katana'?'samurai':wk==='greatsword'?'knight':wk==='cutlass'?'pirate':'ninja';
/** Dresses an enemy in its colour: ninjas head to toe, the others just their main piece. */
export function foeCols(a: any,col: string,fit: string){a.topC=col;if(fit==='ninja')a.botC=col;return a}
/** A look dressed in an outfit: its pieces, its colours, and a headband colour. */
export function wearOutfit(a: any,k: string,accent?: string){const o=OUTFITS[k];return{...a,...o.wear,...o.cols,...(accent?{accC:accent}:{})}}
