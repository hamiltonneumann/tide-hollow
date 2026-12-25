// Counting towards your lifetime achievements (core/deeds.ts). Kept with your profile and not in an island's kit.
import { game } from '../core/state';
import { AREA } from '../area/state';
import { addTo, type Life } from '../core/deeds';
import { store } from './store';

export const lifeOf = (): Life => (game.P.life ||= {});
/** Adds to a total. Trying an area out in the world maker never counts. */
export function tally(k: string, n = 1): void { if (AREA.on && AREA.test) return; addTo(lifeOf(), k, n); store.set('th_player', game.P); }
