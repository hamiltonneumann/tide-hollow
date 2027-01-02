// What it costs to build (hamilton 2026-12-29): everything has a price, so there's a reason to earn coins. This list is the only
// place the prices are. Plain data and rules, shared with the room server and the tests.
import { shopOwner, shopTrade, type FolkHome } from './villagers';

/** Free, always: what every island needs to get going, by its name on the construction list. */
export const FREEBIES = ['townhall', 'dock', 'house', 'npchome'];
export const PRICES: Record<string, number> = {
  /* the building permit, for each square, plant or piece. Digging up is free */
  path: 1, grass: 1, sand: 1, cobble: 2, water: 2, fence: 2, tree: 5, palm: 5, rock: 5, lamp: 20,
  /* the construction permit: decorations */
  flag: 15, plot: 20, dummy: 30, flagpole: 40, campfire: 60, bridge: 120, fishdock: 150, fountain: 200, cave: 250, statue: 500,
  /* and buildings: the later one unlocks, the more it costs */
  villager: 100, shop: 250, shelter: 300, cook: 350, museum: 350, heal: 500, bank: 800, smith: 1200, merc: 1800,
};
const priced = (k: unknown): k is string => typeof k === 'string' && Object.hasOwn(PRICES, k);

/** What something on a permit's list goes by up there: "o_bridge", "shop:cook", "vil:v_1". trade: what a villager's shop sells. '' for what's free. */
export function priceKey(k: string, trade: (villager: string) => string | null | undefined = () => null): string {
  const q = k.startsWith('o_') ? k.slice(2) : k.startsWith('vil:') ? 'villager' : k.startsWith('shop:') ? priced(k.slice(5)) ? k.slice(5) : trade(k.slice(5)) || '' : k;
  return priced(q) ? q : '';
}
/** The same for a building that stands, by its key in civic.npc. */
export const homeKey = (h: FolkHome, key: string): string => key === 'thomas' ? '' : shopOwner(key) ? shopTrade(h.folk, key) || '' : priced(key) ? key : 'villager';

/* ---------- what's been dug up ----------
   Whatever is dug up is kept by the island (civic.spare, how many of each) and goes back up for free, so moving something never
   costs twice. No coins come back: islands from before the prices are full of things nobody paid for. */
export type Spare = Record<string, number>;
const MOST = 9999;
export const tidySpare = (v: unknown): Spare => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k, n]) => priced(k) && Math.floor(Number(n)) > 0).map(([k, n]) => [k, Math.min(MOST, Math.floor(Number(n)))])) : {};
/** Something was dug up. */
export function takeUp(s: Spare, k: string): void { if (priced(k)) s[k] = Math.min(MOST, (s[k] || 0) + 1); }
/** Something goes up: one the island had kept, if there is one (true), or a new one, which costs. */
export function putDown(s: Spare, k: string): boolean { if (!priced(k) || !(s[k] > 0)) return false; if (!--s[k]) delete s[k]; return true; }
/** What putting one up costs right now. */
export const costNow = (s: Spare | undefined, k: string): number => priced(k) && !(s && s[k] > 0) ? PRICES[k] : 0;
