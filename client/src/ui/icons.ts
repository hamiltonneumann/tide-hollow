import { POLES } from '../core/fish';
import { PACKS } from '../core/packs';
import { BASKET_ART, POUCH_ART, SOFT, TONE, keyArt, poleArt, toneOf, type Tone } from '../core/softart';
/* Item icons (SVG), by item id. Other modules add their own (ICON.fence, ICON.o_lamp...). */

export const ICON: Record<string, string>={...SOFT,
 sign:'<svg viewBox="0 0 32 32"><rect x="14" y="14" width="4" height="16" rx="1" fill="#8b5a3c" stroke="#3a2342" stroke-width="2"/><rect x="4" y="5" width="24" height="13" rx="2" fill="#e9c48a" stroke="#3a2342" stroke-width="2.5"/><path d="M8 10h16M8 14h11" stroke="#3a2342" stroke-width="2" stroke-linecap="round"/></svg>',
 axe:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-linejoin="round" stroke-linecap="round"><path d="M7 27 15 17l3-6 7-7" fill="none" stroke-width="5.2"/><path d="M7 27 15 17l3-6 7-7" fill="none" stroke="#a8743f" stroke-width="2.6"/><path d="M15 17l-4-5" fill="none" stroke-width="4"/><path d="M15 17l-4-5" fill="none" stroke="#a8743f" stroke-width="1.6"/><path d="M11 12c-3-1-5 0-6 2 3 1 5 0 6-2z" fill="#7bd389" stroke-width="1.8"/></svg>',
 shelter:'<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M6 13h20v13.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#ffb877" stroke="#dd7f2e"/><path d="M3.8 13.5 8 6.2a2 2 0 0 1 1.7-1h12.6a2 2 0 0 1 1.7 1l4.2 7.3z" fill="#ffb877" stroke="#dd7f2e"/><g fill="#fff"><ellipse cx="16" cy="23.6" rx="3" ry="2.3"/><circle cx="12.2" cy="20.2" r="1.35"/><circle cx="16" cy="18.4" r="1.35"/><circle cx="19.8" cy="20.2" r="1.35"/></g></svg>',
 bank:'<svg viewBox="0 0 32 32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M6.5 14h19v13h-19z" fill="#9db4f7" stroke="#4a65c4"/><path d="M12.8 18v5.5M19.2 18v5.5" stroke="#fff" stroke-width="3"/><path d="M3.5 13.5 15 4.5a1.7 1.7 0 0 1 2 0l11.5 9a.8.8 0 0 1-.5 1.5H4a.8.8 0 0 1-.5-1.5z" fill="#9db4f7" stroke="#4a65c4"/><rect x="3.5" y="25" width="25" height="4" rx="1.5" fill="#9db4f7" stroke="#4a65c4"/></svg>',
 house:'<svg viewBox="0 0 32 32" stroke="#d9604f" stroke-width="2.2" stroke-linejoin="round"><path d="M4.5 15.2 14.2 5.6a2.6 2.6 0 0 1 3.6 0l9.7 9.6a1.6 1.6 0 0 1-1.1 2.8H25v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 7 25.5V18H5.6a1.6 1.6 0 0 1-1.1-2.8z" fill="#ff8f81"/><path d="M12.8 28v-5.2a3.2 3.2 0 0 1 6.4 0V28z" fill="#fff"/></svg>'};


const POLE_T: Record<string, Tone>={pole:TONE.brown,finepole:TONE.sky,masterpole:TONE.coral};
for(const p of POLES)ICON[p.k]=poleArt(POLE_T[p.k]||toneOf(p.c),!!p.luck);
/** A key in its own colour. */
export const keyIcon=(c='#ffc93c')=>keyArt(c);
export const KEY_ICON=keyIcon();
export const POUCH_ICON=POUCH_ART;
/** The fish basket: a wicker creel with a tail sticking out. */
export const BASKET_ICON=BASKET_ART;
/** A single coin, for prices. */
export const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#ffc93c" stroke="#3a2342" stroke-width="2.4"/><path d="M12 7.5v9" stroke="#b97a12" stroke-width="2.6" stroke-linecap="round"/></svg>';
export const INAME: Record<string, string>={sword:'Sword',katana:'Katana',greatsword:'Greatsword',cutlass:'Cutlass',...Object.fromEntries(POLES.map(p=>[p.k,p.n])),dual:'Twin blades',bow:'Bow',dagger:'Dagger',fruit:'Fruit',sign:'Sign',axe:'Stick',path:'Dirt path',cobble:'Cobblestone path',grass:'Grass',sand:'Sand',tree:'Tree',palm:'Palm tree',townhall:'Town hall',bank:'Bank',shelter:'Animal shelter',camera:'Camera',map:'Map',house:'House',npchome:'Thomas\'s home',vilhome:'Villager\'s house',vilshop:'Villager\'s shop',...Object.fromEntries(PACKS.map(p=>[p.item,p.name]))};
/** In place of the picture of anything still locked: a building at the town hall, a world on Sam's list. */
export const PADLOCK = '<svg viewBox="0 0 32 32" stroke-linejoin="round" stroke-linecap="round"><g fill="none"><path d="M10 15v-4.5a6 6 0 0 1 12 0V15" stroke="#8b8590" stroke-width="6.4"/><path d="M10 15v-4.5a6 6 0 0 1 12 0V15" stroke="#cfcad3" stroke-width="2.6"/></g><rect x="4.5" y="13.5" width="23" height="16" rx="5" fill="#cfcad3" stroke="#8b8590" stroke-width="2.2"/><circle cx="16" cy="20.4" r="2.3" fill="#8b8590"/><path d="M16 21v3.6" stroke="#8b8590" stroke-width="2.4"/></svg>';
