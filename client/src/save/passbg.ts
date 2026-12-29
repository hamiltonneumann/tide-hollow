// The passport backgrounds you have (core/passbg.ts): worked out from what your profile already remembers, so they're yours on every island.
import { game } from '../core/state';
import { hasBg } from '../core/passbg';
import { myStripes } from './stripes';
import { lifeOf } from './life';
import { store } from './store';

export const haveBg = (id: string): boolean => { const { lv, beat, got } = myStripes(); return hasBg(id, { lv, beat, got, life: lifeOf() }); };
/** Marks them as new, for the dot under Customize. */
export function newBgs(ids: readonly string[]): void { for (const id of ids) if (!game.P.wNew.includes('bg:' + id)) game.P.wNew.push('bg:' + id); if (ids.length) store.set('th_player', game.P); }
