// Down in The Shifting Dungeon you only have what you brought: whatever you find goes straight to the chest beside the cave (core/haul.ts).
// What a player put down themselves is theirs, and goes back into a bag as usual.
import { game } from '../core/state';
import { delveRun, isDelve } from '../core/delve';
import { addItem, addTreasure, HAUL_MOST, tidyHaul, type Haul } from '../core/haul';
import type { Stored } from '../core/chest';
import { isItem, save } from '../save/profile';
import { toast } from '../entities/critters';
import { AREA } from './state';

export const delving = (): boolean => AREA.on && !AREA.test && isDelve(AREA.id);
export const haul = (): Haul => game.P.haul ||= tidyHaul(null, isItem);
export const haulFull = (): boolean => { const full = haul().items.length >= HAUL_MOST; if (full) toast('The chest outside the cave is full'); return full; };
let told = '';
/** Said once a visit, with the first thing you find. */
function tell(): void { const run = delveRun(AREA.id); if (told !== run) { told = run; toast('Everything you find down here goes to the chest outside the cave'); } }
const kept = (ok: boolean): boolean => { if (ok) { save('haul'); tell(); } else toast('The chest outside the cave is full'); return ok; };
export const haulItem = (s: Stored): boolean => kept(addItem(haul(), s));
export const haulFind = (code: string): boolean => kept(addTreasure(haul(), code));
export function haulCoins(n: number): void { haul().coins += n; kept(true); }
/** Left by an enemy, rather than put down by a player (dropAt in entities/combat.ts ends its ids in w). */
export const isLoot = (d: { id?: string }): boolean => delving() && !!d.id && d.id.endsWith('w');
