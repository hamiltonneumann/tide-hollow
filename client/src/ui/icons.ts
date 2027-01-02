import { POLES } from '../core/fish';
import { RUNES, type Rune } from '../core/runes';
import { PACKS } from '../core/packs';
import { PAPERS } from '../core/papers';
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
/** The little round mark on a weapon with a rune in it (core/runes.ts). */
const RUNE_ART: Record<Rune, string>={fire:'<path d="M8 2.500c.4 2.300 3.300 3.200 3.300 6.300a3.300 3.300 0 0 1-6.600 0C4.700 6.500 7.600 5.500 8 2.500z" fill="#fff"/>',ice:'<path d="M8 3v10M3.700 5.500l8.600 5M12.300 5.500l-8.600 5"/>',wind:'<path d="M3 7h6.500a1.800 1.800 0 1 0-1.700-2.500M3 9.800h8.200a1.800 1.800 0 1 1-1.700 2.500"/>',earth:'<path d="M2.800 12 6.600 5l2.200 3.400L10 6.800l3.200 5.200z" fill="#fff"/>'};
export const runeBadge=(r: Rune)=>`<i class="rnB" style="--rc:${RUNES[r].ink}"><svg viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round">${RUNE_ART[r]}</svg></i>`;
/** The fish basket: a wicker creel with a tail sticking out. */
export const BASKET_ICON=BASKET_ART;
/** A single coin, for prices. */
export const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#ffc93c" stroke="#3a2342" stroke-width="2.4"/><path d="M12 7.5v9" stroke="#b97a12" stroke-width="2.6" stroke-linecap="round"/></svg>';
export const INAME: Record<string, string>={...PAPERS,sword:'Sword',katana:'Katana',greatsword:'Greatsword',cutlass:'Cutlass',...Object.fromEntries(POLES.map(p=>[p.k,p.n])),dual:'Twin blades',bow:'Bow',arrows:'Arrows',dagger:'Dagger',fruit:'Fruit',sign:'Sign',axe:'Stick',path:'Dirt path',cobble:'Cobblestone path',grass:'Grass',sand:'Sand',tree:'Tree',palm:'Palm tree',townhall:'Town hall',bank:'Bank',shelter:'Animal shelter',camera:'Camera',map:'Map',house:'House',npchome:'Thomas\'s home',vilhome:'Villager\'s house',vilshop:'Villager\'s shop',...Object.fromEntries(PACKS.map(p=>[p.item,p.name]))};
/** In place of the picture of anything still locked: a building at the town hall, a world on Sam's list. */
/** Three outfit colors, side by side. */
export const stripeIcon = (c: readonly string[]): string => `<svg viewBox="0 0 32 32" stroke-linejoin="round">${c.map((q, i) => `<path d="M${4 + i * 8} 5h8v22h-8z" fill="${q}"/>`).join('')}<rect x="4" y="5" width="24" height="22" rx="3" fill="none" stroke="#3a2342" stroke-width="2.4"/></svg>`;
export const PADLOCK = '<svg viewBox="0 0 32 32" stroke-linejoin="round" stroke-linecap="round"><g fill="none"><path d="M10 15v-4.5a6 6 0 0 1 12 0V15" stroke="#8b8590" stroke-width="6.4"/><path d="M10 15v-4.5a6 6 0 0 1 12 0V15" stroke="#cfcad3" stroke-width="2.6"/></g><rect x="4.5" y="13.5" width="23" height="16" rx="5" fill="#cfcad3" stroke="#8b8590" stroke-width="2.2"/><circle cx="16" cy="20.4" r="2.3" fill="#8b8590"/><path d="M16 21v3.6" stroke="#8b8590" stroke-width="2.4"/></svg>';
/** The ready-made worlds on Sam's list, by world (RECAST in core/recast.ts). Any other area has the map. */
export const WORLD_ICON: Record<string, string> = {
  delve: '<svg viewBox="0 0 32 32" stroke="#6d5aa8" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 28.5V15.500a12 12 0 0 1 24 0v13z" fill="#c3b5ee"/><path d="M9.500 28.500V16a6.500 6.500 0 0 1 13 0v12.500z" fill="#4a3b78"/><path d="M11 28.500h3.500V25H18v-3.500h3.500" stroke="#c3b5ee" fill="none"/></svg>',
  samurai: '<svg viewBox="0 0 32 32" stroke="#d9604f" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M8.2 9.5h4.2v18a1 1 0 0 1-1 1H8.2a1 1 0 0 1-1-1zM19.6 9.5h4.2l1 18a1 1 0 0 1-1 1h-3.2a1 1 0 0 1-1-1z" fill="#ff8f81"/><path d="M5.5 14.6h21v4h-21z" fill="#ff8f81"/><path d="M2.6 4.2c4.3 1.5 8.8 2 13.4 2s9.1-.5 13.4-2l-1.3 5.3a1.5 1.5 0 0 1-1.5 1.1H5.4a1.5 1.5 0 0 1-1.5-1.1z" fill="#ff8f81"/></svg>',
  pirate: '<svg viewBox="0 0 32 32" stroke="#8064c4" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M5 20.5 27 28.5M27 20.5 5 28.5" stroke-width="6"/><path d="M5 20.5 27 28.5M27 20.5 5 28.5" stroke="#cdbdf5" stroke-width="1.8"/><path d="M16 3.2c-6 0-10.2 3.9-10.2 9.3 0 3.3 1.5 5.7 3.9 7.2v2.8a2 2 0 0 0 2 2h8.6a2 2 0 0 0 2-2v-2.8c2.4-1.5 3.9-3.9 3.9-7.2 0-5.4-4.2-9.3-10.2-9.3z" fill="#cdbdf5"/><g fill="#fff" stroke="none"><circle cx="11.9" cy="13.3" r="2.7"/><circle cx="20.1" cy="13.3" r="2.7"/></g><path d="M14.2 21v3M17.8 21v3" stroke-width="1.8"/></svg>',
  castle: '<svg viewBox="0 0 32 32" stroke="#3d93d0" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M8 14h3v2.5h3.3V14h3.4v2.5H21V14h3v14.5H8z" fill="#abdcfb"/><path d="M3.5 12.5h7v15a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1zM21.5 12.5h7v15a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z" fill="#abdcfb"/><path d="M7 3.5l4.5 9h-9zM25 3.5l4.5 9h-9z" fill="#abdcfb"/><path d="M13 28.5v-4a3 3 0 0 1 6 0v4z" fill="#fff" stroke="none"/><path d="M7 17v2.5M25 17v2.5" stroke="#fff" stroke-width="2.4"/></svg>',
  cowboy: '<svg viewBox="0 0 32 32" stroke="#55a544" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M12.2 28.5V22H9.5A5.3 5.3 0 0 1 4.2 16.7V14a2.3 2.3 0 0 1 4.6 0v2.4a1 1 0 0 0 1 1h2.4V7.3a3.8 3.8 0 0 1 7.6 0v7.1h2.4a1 1 0 0 0 1-1V11a2.3 2.3 0 0 1 4.6 0v2.7a5.3 5.3 0 0 1-5.3 5.3h-2.7v9.5z" fill="#a5e08f"/><path d="M16 8v3M16 15.5v3M16 23v2" stroke="#fff" stroke-width="2.2"/></svg>',
  fishing: '<svg viewBox="0 0 32 32" stroke="#2f9f98" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M12 12h8l2.5 16.5h-13z" fill="#9be3dc"/><path d="M12.3 18.5 20 15.7M11.6 25l9.5-3.5" stroke="#fff" stroke-width="2.6"/><path d="M12 12h8l2.5 16.5h-13z" fill="none"/><path d="M12.5 7h7v5h-7z" fill="#fff"/><path d="M11 7l5-4 5 4z" fill="#9be3dc"/><path d="M10 12h12M7 7.5 4 6M7 11l-3 1M25 7.5 28 6M25 11l3 1"/></svg>',
};
