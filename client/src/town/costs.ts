// Paying for what you build. The prices, and what goes back up for free, are core/prices.ts.
import { game } from '../core/state';
import { costNow, homeKey, priceKey, putDown, takeUp, tidySpare } from '../core/prices';
import { gainCoins } from '../entities/combat';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';

const spare = () => game.civic.spare ||= {};
export const purseHas = (): number => game.P.coins || 0;
/** What something on a permit's list goes by in the price list. */
export const keyOf = (k: string): string => priceKey(k, v => game.civic.folk?.[v]?.job);
export const costOf = (key: string): number => costNow(game.civic.spare, key);
/** How many coins short you are. */
export const short = (key: string): number => Math.max(0, costOf(key) - purseHas());
export const shortSays = (n: number): string => `You need ${n.toLocaleString()} more coin${n === 1 ? '' : 's'}`;

/** Paid for, but the island hasn't said yes: by the id of an object, or the key of a building. */
interface Bill { id: string; key: string; cost: number; x: number; z: number }
let bills: Bill[] = [];
/** Pays for one, unless the island has kept one. False when you can't. bill: for what the island can still turn down. */
export function pay(key: string, bill?: { id: string; x: number; z: number }): boolean {
  const cost = costOf(key); if (cost > purseHas()) return false;
  putDown(spare(), key); if (cost) { gainCoins(-cost); if (bill) sfx('buy'); }
  if (bill) bills = [...bills.slice(-9), { ...bill, key, cost }]; return true;
}
/** Dug up: the island keeps it. */
export const kept = (key: string): void => takeUp(spare(), key);
export const keptHome = (npc: string): void => kept(homeKey(game.civic, npc));
/** Someone else here put one up: theirs came out of what the island had kept too, if it could. */
export const theirs = (key: string): void => { putDown(spare(), key); };
/** The island said no: you get your coins back, or it keeps the one it had. No id: whichever building was last. */
export function unpay(id?: string): void {
  let i = bills.length - 1; while (i >= 0 && (id ? bills[i].id !== id : bills[i].id.startsWith('o'))) i--;
  if (i < 0) return; const [b] = bills.splice(i, 1); if (b.cost) { gainCoins(b.cost); toast(`You got your ${b.cost.toLocaleString()} coins back`); } else kept(b.key);
}
/** What stands on the island is paid and done. */
export function settle(): void {
  const c = game.civic; bills = bills.filter(b => !(c.objs || []).some(o => o.id === b.id) && !(c.npc?.[b.id] && Math.abs(c.npc[b.id].x - b.x) < 1 && Math.abs(c.npc[b.id].z - b.z) < 1));
}
export const readSpare = (v: unknown) => tidySpare(v ?? game.civic.spare);
