// Being in The Shifting Dungeon: a room's gate opens once everyone in it is beaten. Nothing is sent for it: the enemies are shared, so
// every player's game sees the same room go quiet, and a friend who comes in later finds the same gates open.
import { game } from '../core/state';
import { isDelve } from '../core/delve';
import { foes } from '../entities/combat';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { AREA } from './state';
import { floorOf } from './delve';
import { hasGot, setGot } from './keyring';
import { live, showLock } from './build';

/** Half of one room's square of the grid: an enemy belongs to the room it was placed in, however far it has chased you. */
const ROOM = 18;
let look = 0;
export function delveTick(dt: number): void {
  if (!AREA.on || AREA.test || !isDelve(AREA.id) || game.mode !== 'play') { look = 1; return; }
  if ((look -= dt) > 0) return; look = .3;
  for (const s of floorOf(AREA.id).seals) {
    if (hasGot('u' + s.gate)) continue; const here = foes.filter(f => Math.abs(f.home.x - s.x) < ROOM && Math.abs(f.home.z - s.z) < ROOM);
    if (!here.length || here.some(f => f.st !== 'dead')) continue;
    setGot('u' + s.gate); const L = live.get(s.gate); if (L) showLock(L, false, true);
    sfx('pop', .8, 1.2); sfx(s.boss ? 'yay' : 'blip3', .9); toast(s.boss ? 'The boss is beaten! The vault is open.' : 'The room is clear. The gate is open!');
  }
}
