/* Names: islands are named from two word lists; the offline test friends. */
import { pick } from '../core/util';

/* characters use these (entities/character.ts) */
export const NAME1=['Coral','Sunny','Mango','Pebble','Breezy','Lagoon','Marigold','Driftwood','Cocoa','Seashell','Papaya','Honey'];
export const NAME2=['Cove','Key','Isle','Atoll','Haven','Reef','Shore','Bay'];
export const FRIENDS=['Pipkin','Marlo','Tansy','Bex','Juno','Kit','Ollie','Wren','Moss','Indy','Fennel','Saffi'];
export const islandName=(r: () => number)=>pick(r,NAME1)+' '+pick(r,NAME2);
