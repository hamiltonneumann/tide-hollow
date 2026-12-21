// Backpacks (hamilton 2026-12-21: more sizes, bigger than before). One row per size: the item you carry, what the
// worn one is called in P.pack, how many slots it opens and how it looks. Add a row (and an icon) to add a size.
export interface PackDef{/** the item */item: string;/** P.pack while worn */worn: string;name: string;slots: number;main: string;dark: string;/** size on your back */scale: [number, number, number];/** a rolled blanket on top, side pouches, a pan and lantern */roll?: boolean;pouch?: boolean;gear?: boolean}
export const PACKS: PackDef[]=[
 {item:'satchel',worn:'satchel',name:'Little satchel',slots:2,main:'#e0a04a',dark:'#a8682a',scale:[.8,.72,.8]},
 {item:'backpack',worn:'brown',name:'Starter backpack',slots:4,main:'#9a6338',dark:'#7a4a28',scale:[1,1,1]},
 {item:'bigpack',worn:'big',name:'Big backpack',slots:7,main:'#6b4a8a',dark:'#4a3466',scale:[1.2,1.25,1.35]},
 {item:'trailpack',worn:'trail',name:'Trail backpack',slots:10,main:'#3f9a5a',dark:'#2a6a44',scale:[1.25,1.35,1.45],roll:true},
 {item:'giantpack',worn:'giant',name:'Giant backpack',slots:14,main:'#d8483e',dark:'#96302e',scale:[1.42,1.5,1.6],roll:true,pouch:true},
 {item:'titanpack',worn:'titan',name:'Titan backpack',slots:20,main:'#2f6fd0',dark:'#1f4788',scale:[1.6,1.72,1.8],roll:true,pouch:true,gear:true}];
export const PACK_MAX=Math.max(...PACKS.map(p=>p.slots));
export const packByItem=(k: unknown)=>PACKS.find(p=>p.item===k);
export const packByWorn=(k: unknown)=>k?PACKS.find(p=>p.worn===k)||PACKS[1]:undefined;
export const isPack=(k: unknown)=>!!packByItem(k);
export const slotsOf=(worn: unknown)=>packByWorn(worn)?.slots||0;
/** Lays a pack's contents into another size: everything keeps its place if it can, otherwise it closes up; what's left over comes second. */
export function fitPack(inside: (string|null)[],size: number): [(string|null)[], string[]]{const last=inside.reduce((m,k,n)=>k?n:m,-1);if(last<size)return[Array.from({length:size},(_,n)=>inside[n]||null),[]];const all=inside.filter(Boolean) as string[];return[Array.from({length:size},(_,n)=>all[n]||null),all.slice(size)]}
