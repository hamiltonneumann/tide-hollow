// The camera and the map (hamilton 2027-01-02): they're yours for good and take no place in your bag. P.tools says which you have, and they
// sit beside the food basket and the keys when the bag is open (renderBag in ui/inventory.ts). Plain rules, shared with the tests.
import { stackArrows } from './arrows';
import { takeFrom } from './chest';
import type { Kit } from './types';

export const TOOLS = ['camera', 'map'];
export const isTool = (k: unknown): boolean => TOOLS.includes(k as string);
export const toolsOf = (P: Kit): string[] => TOOLS.filter(k => P.tools?.includes(k));
export const hasTool = (P: Kit, k: unknown): boolean => isTool(k) && !!P.tools?.includes(k as string);
export function addTool(P: Kit, k: string): void { if (isTool(k) && !hasTool(P, k)) P.tools = [...(P.tools || []), k]; }
/** A save from before: takes them out of the bag and the chest, and puts packs of arrows together. Whoever had them from Thomas has both, wherever they left them. */
export function tidyCarry(P: Kit): void {
  if (P.gotKit) for (const k of TOOLS) addTool(P, k);
  for (const a of [P.inv, P.packInv]) a?.forEach((k, i) => { if (k && isTool(k)) { addTool(P, k); a[i] = null; } });
  if (P.chest) for (let i = P.chest.length - 1; i >= 0; i--) { const k = P.chest[i]?.k; if (k && isTool(k)) { addTool(P, k); takeFrom(P.chest, i); } }
  P.tools = toolsOf(P); stackArrows(P);
}
