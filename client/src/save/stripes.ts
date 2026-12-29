// The color stripes you have (core/stripes.ts), kept with your profile, so they're yours on every island.
import { game } from '../core/state';
import { hasStripe, type Mine } from '../core/stripes';
import { bestLv } from './profile';
import { store } from './store';

export const myStripes = (): Mine => { const P = game.P; return { lv: bestLv(), beat: [...(P.beat || []), ...Object.values(P.kits || {}).flatMap(k => k?.beat || [])], got: P.stripes || [], won: P.won || [] }; };
export const haveStripe = (id: string): boolean => hasStripe(id, myStripes());
/** Marks sets as new, for the dot in the wardrobe. */
export function newStripes(ids: readonly string[]): void { for (const id of ids) if (!game.P.wNew.includes('bpal:' + id)) game.P.wNew.push('bpal:' + id); if (ids.length) store.set('th_player', game.P); }
/** Yours for good. */
export function addStripe(id: string): void { if ((game.P.stripes ||= []).includes(id)) return; game.P.stripes.push(id); newStripes([id]); }
