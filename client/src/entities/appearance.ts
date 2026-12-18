// What an islander can look like: options for the character builder, clothes, and fixing up older saved looks.
// Moved out of main.ts unchanged (migration phase 2).
import type { Appearance } from '../core/types';
import { pick } from '../core/util';
import { CLASSES } from '../core/classes';

export const OPT: Record<string, string[]>={gender:['boy','girl']};
export const HAIRS=['crop','messy','spiky','swoop','quiff','curly','bob','bangs','wavy','long','pony','bun','twinbuns','braid','pigtails','none'];
export const HAIR_OLD: Record<string, string>={tuft:'crop'};
export const SKIN=['#ffe3cc','#f6c9a0','#e3a878','#c4865a','#8d5a3b','#5e3a26','#a8dcff','#c8b6ff'];
export const HAIRC=['#2b1d16','#6b3e22','#c8742c','#f2c94c','#f7f1e3','#ff6fa8','#4fb6ff','#7a5cff','#3fbf7f'];
export const CLOTH=['#ff5d5d','#ff9f43','#ffd93d','#6bd968','#2ec4b6','#4d9bff','#8f6bff','#ff7ac6','#ffffff','#3a3a4a'];
export interface CusRow { k: string; t: string; l: string; min?: number; max?: number; p?: string[]; ck?: string }
export const CUS: { tab: string; ward?: boolean; rows: CusRow[] }[]=[
 {tab:'Body',rows:[{k:'gender',t:'opt',l:'Boy or girl'},{k:'height',t:'range',l:'Height',min:.8,max:1.25},{k:'skin',t:'col',l:'Skin tone',p:SKIN}]},
 {tab:'Hair',rows:[{k:'hair',t:'hair',l:'Hairstyle'},{k:'hairC',t:'col',l:'Hair colour',p:HAIRC}]},
 {tab:'Clothes',ward:true,rows:[{k:'shirt',t:'wear',l:'Shirt',ck:'topC'},{k:'pants',t:'wear',l:'Pants',ck:'botC'},{k:'shoes',t:'wear',l:'Shoes',ck:'shoeC'},{k:'hat',t:'wear',l:'Hat'}]}
];
export const WEAR: Record<string, Record<string, string>>={shirt:{tee:'T-shirt',buttonup:'Suit & tie',ninja:'Ninja gi'},pants:{pants:'Pants',ninja:'Ninja pants'},shoes:{sneakers:'Sneakers',dress:'Dress shoes',tabi:'Ninja tabi'},hat:{none:'No hat',ninja:'Ninja hood'}},WEAR_DEF: Record<string, string>={shirt:'tee',pants:'pants',shoes:'sneakers',hat:'none'};
export function wearOf(a: Appearance | null,slot: string){const v=a&&a[slot];return WEAR[slot][v]?v:WEAR_DEF[slot]}
export const fixApp=(a: any)=>{if(a&&!a.legacy){if(a.gender!=='girl')a.gender='boy';a.hair=HAIR_OLD[a.hair]||a.hair;if(!HAIRS.includes(a.hair))a.hair='crop'}return a};
export function randomApp(r=Math.random){return{height:+(0.85+r()*.35).toFixed(2),gender:pick(r,OPT.gender),hair:pick(r,HAIRS.slice(0,-1)),skin:pick(r,SKIN.slice(0,6)),hairC:pick(r,HAIRC),topC:pick(r,CLOTH),botC:pick(r,CLOTH),shoeC:pick(r,CLOTH)}}

/* ---------- outfits: a set of wardrobe pieces worn together ----------
 * The ninja outfit (hamilton 2026-12-18): what the strangers camped on each island wear, all in black, and an outfit
 * players will be able to buy later. Each piece is an ordinary wardrobe item (hood, gi, pants, tabi), so once bought it
 * goes in the wardrobe with unlockOutfit() (thomas.ts) and can be mixed with other clothes. */
export const NINJA_BLACK='#2a2630';
/** The headband's colour tells you what a ninja is carrying, like a class colour: the class colours for sword, twin
 *  blades and bow, orange for a dagger. Players' own headbands default to red. */
export const WEAPON_ACCENT: Record<string, string>={sword:CLASSES[0].color,dual:CLASSES[1].color,bow:CLASSES[2].color,dagger:'#ff9f43'};
export const ACCENT_DEF='#e8505b';
export interface Outfit { name: string; wear: Record<string, string>; cols: Record<string, string> }
export const OUTFITS: Record<string, Outfit>={
 ninja:{name:'Ninja outfit',wear:{hat:'ninja',shirt:'ninja',pants:'ninja',shoes:'tabi'},cols:{topC:NINJA_BLACK,botC:NINJA_BLACK,shoeC:NINJA_BLACK}}};
/** A look dressed in an outfit: its pieces, its colours, and a headband colour. */
export function wearOutfit(a: any,k: string,accent?: string){const o=OUTFITS[k];return{...a,...o.wear,...o.cols,...(accent?{accC:accent}:{})}}
