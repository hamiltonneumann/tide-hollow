// XP from the peaceful side of the game (hamilton 2026-12-27): fishing, treasures, villagers and pets level you up too, not just
// fighting. For scale, an ordinary enemy gives 15. Plain numbers, shared with the tests.
import type { Rarity } from './fish';
export const XP_FISH: Record<Rarity, number> = { common: 6, uncommon: 10, rare: 20, epic: 40, legendary: 80 };
/** Something picked up, dug up, or brought by your pet: the more it's worth, the more it gives. */
export const xpFind = (price: number): number => Math.min(20, Math.round(4 + Math.max(0, price) * .4));
export const XP_DIG = 8, XP_CHEST = 15, XP_VILLAGER = 60, XP_PET = 40;
