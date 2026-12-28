/* The local save database (phase 2 split from main.ts, code moved verbatim): islands, players and an activity log in localStorage, shaped like the Google Sheets rows the server keeps. */
import { store } from './store';
import { game } from '../core/state';
import { newCode, hash } from '../core/util';

/* ---------- appearance options ---------- */

/* hamilton: one Clothes tab, each piece a picture grid like the hair, its colours right under it */
/* clothing (hamilton 2026-12-07): styles are unlocked by playing; what you own shows in the Wardrobe tab. Colours stay free */

// Everyone shares the same eyes, nose and smile now: only boy/girl, hair, height and colours are chosen. Older looks default to boy.

/* ---------- Sheets stub ---------- */
export const DB={log:store.get<any[]>('th_log',[]),
 op(sheet: string,action: string,row: any){this.log.unshift({t:new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit',second:'2-digit'}),sheet,action,row});this.log.length=Math.min(this.log.length,40);store.set('th_log',this.log)},
 islands(): Record<string, any>{return store.get<Record<string, any>>('th_islands',{})},
 /* photos can fill the phone's storage right up: then the activity log makes room, or the island you just visited would never reach the list */
 putIsland(is: any){const all=this.islands();all[is.code]=is;if(!store.trySet('th_islands',all)){this.log.length=0;store.set('th_log',[]);store.set('th_islands',all)}},
 dropIsland(code: string){const all=this.islands();delete all[code];store.set('th_islands',all);const ts=store.get<Record<string,any>>('th_towns',{});if(ts&&ts[code]){delete ts[code];store.trySet('th_towns',ts)}const tw=store.get<any>('th_town',null);if(tw&&tw.code===code){store.set('th_town',null);if(game.island&&game.island.title&&game.island.code===code)game.island=null}},
 createIsland(name: string,owner: string){const code=newCode();const is={code,name,seed:hash(code),owner,created:Date.now(),items:[],civic:{dock:null}/* a new island has no dock: Thomas asks the mayor to build it */};this.putIsland(is);this.op('Islands','append',{island_code:code,name,owner_id:owner,seed:is.seed});return is},
 getIsland(code: string){const all=this.islands();this.op('Islands','lookup',{island_code:code});return all[code]||null},
 saveIsland(is: any,why?: string){this.putIsland(is);this.op('Islands','update',{island_code:is.code,items:is.items.length,why})},
 savePlayer(p: any,why?: string){store.set('th_player',p);this.op('Players','upsert',{player_id:p.id,username:p.username,level:p.level,why})},
 session(code: string,action: string,who: string){this.op('Sessions',action,{island_code:code,player:who})}
};
