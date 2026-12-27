// Counting towards your lifetime achievements (core/deeds.ts). Kept with your profile and not in an island's kit.
import { game } from '../core/state';
import { AREA } from '../area/state';
import { addTo, type Life } from '../core/deeds';
import { reached } from '../core/bankrewards';
import { store } from './store';

export const lifeOf = (): Life => (game.P.life ||= {});
type Told = (k: string, names: string[]) => void;
let tell: Told = () => {};
/** Who hears about it when a total reaches a new tier. */
export const onReached = (f: Told): void => { tell = f; };
/** Adds to a total. Trying an area out in the world maker never counts. */
export function tally(k: string, n = 1): void {
  if (AREA.on && AREA.test) return; const life = lifeOf(), was = life[k] || 0; addTo(life, k, n); store.set('th_player', game.P);
  const names = reached(k, was, life[k] || 0); if (names.length) tell(k, names);
}
