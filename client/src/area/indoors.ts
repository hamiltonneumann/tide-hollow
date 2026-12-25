// Going into a shop and out again. Its keeper waits inside, in a room every shop shares (shoproom.ts): whoever works
// somewhere you aren't is simply left out (elsewhere in state.ts).
import { game } from '../core/state';
import { doorSound } from '../audio/sound';
import { equip, toggleBag } from '../ui/inventory';
import { closeMap } from '../ui/islandmap';
import { covered } from '../ui/loading';
import { fadeSwap, moveIn } from '../world/rooms';
import { SHOPR } from '../world/terrain';
import { AREA, type LiveNpc } from './state';
import { npcs } from './build';
import { frontOf } from './ways';
import { hideRoom, KEEPERS, roomMoves, showRoom } from './shoproom';
import { SHOPS, tradeOf, type Trade } from './shops';
import type { AreaNpc, AreaObj } from './doc';

/** Everyone who works in a building, in the order they were added. */
export const staff = (id: string): AreaNpc[] => (AREA.doc?.npcs || []).filter(n => n.in === id && n.work);
/** Whether a building can be walked into as a shop: it's one of the shops, or someone works there. */
export const isShop = (o: AreaObj): boolean => !!tradeOf(o.k) || staff(o.i).length > 0;
/** What a shop sells decides how it looks inside: its keeper's trade, or, while it's empty, what it was built as. */
export const roomTrade = (o: AreaObj): Trade => (staff(o.i)[0]?.work?.job || tradeOf(o.k) || 'shop') as Trade;
export const shopName = (o: AreaObj): string => o.t || SHOPS[roomTrade(o)].sign;

const keepers = (id: string): LiveNpc[] => npcs.filter(n => n.d.in === id);
/** In through the door. then: once you're standing inside. */
export function enterShop(o: AreaObj, then: () => void): void {
  if (game.indoor || !game.me || covered()) return; if (game.P.eq && game.P.eq !== 'camera') equip(null); closeMap(); toggleBag(false); doorSound();
  fadeSwap(() => {
    if (!AREA.on || !game.me || game.indoor || game.mode !== 'play') return; const me = game.me, s = o.s || 1; AREA.shop = o.i; showRoom(roomTrade(o), o.v || 'cosy');
    me.jy = 0; me.vy = 0; me.up = false; me.cl = undefined; me.c.climb = false;
    const cols = keepers(o.i).slice(0, KEEPERS.length).map(n => n.col).filter(Boolean); game.colliders.push(...cols);
    moveIn({ shop: o.i, x: o.x, z: o.z, rot: o.r || 0, out: frontOf(o.k).stand * s, left: () => { AREA.shop = ''; hideRoom(); for (const c of cols) { const i = game.colliders.indexOf(c); if (i >= 0) game.colliders.splice(i, 1); } } }, SHOPR); then();
  }, 'Stepping into ' + (o.t || 'the ' + SHOPS[roomTrade(o)].n.toLowerCase()) + '…');
}
export const shopTick = (): void => { if (AREA.shop) roomMoves(game.T); };
