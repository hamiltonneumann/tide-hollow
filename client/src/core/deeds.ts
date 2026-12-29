// Lifetime achievements, shown at the bank's counter: what is counted and the medals for it. Totals belong to the player, not
// to an island, so they carry on when a new island starts level and coins from zero. Plain data and rules, shared with the tests.
export interface Deed { k: string; n: string; /** bronze, silver and gold; none for the ones that aren't a feat */ at?: [number, number, number] }
export const DEEDS: Deed[] = [
  { k: 'spent', n: 'Coins spent', at: [100, 1000, 10000] },
  { k: 'earned', n: 'Coins earned', at: [250, 2500, 25000] },
  { k: 'foes', n: 'Enemies beaten', at: [10, 100, 1000] },
  { k: 'levels', n: 'Levels gained', at: [5, 25, 100] },
  { k: 'chests', n: 'Chests opened', at: [5, 25, 100] },
  { k: 'finds', n: 'Treasures found', at: [10, 100, 500] },
  { k: 'fish', n: 'Fish caught', at: [10, 50, 250] },
  { k: 'friends', n: 'Villagers brought home', at: [1, 5, 15] },
  { k: 'trips', n: 'Voyages made', at: [3, 25, 100] },
  { k: 'boatwins', n: 'Boat races won', at: [1, 10, 30] },
  { k: 'footwins', n: 'Foot races won', at: [1, 10, 30] },
  { k: 'kos', n: 'Times knocked out' },
];
export const MEDALS = ['Bronze', 'Silver', 'Gold'] as const;
export type Life = Record<string, number>;
const whole = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
/** Medals won for a total: 0 to 3. */
export const medals = (d: Deed, n: number): number => (d.at || []).filter(a => n >= a).length;
/** The next medal, how many it takes, and how far along you are from 0 to 1. Null once you have them all, or if there are none. */
export function nextMedal(d: Deed, n: number): { name: string; at: number; k: number } | null {
  const i = medals(d, n), at = d.at?.[i]; return at ? { name: MEDALS[i], at, k: Math.min(1, n / at) } : null;
}
export const addTo = (life: Life, k: string, n: number): void => { if (whole(n)) life[k] = whole(life[k]) + whole(n); };

interface Past { level?: number | null; coins?: number | null; folkIds?: string[] | null }
/** Totals as saved. The first time, they start from what can still be told from the islands a player has: the highest
    level and the most coins on any one of them, and the villagers living with them. Never added up: a new island used to begin with
    a copy of the last one's level and coins, so a sum would count some twice. Nothing else was kept before. */
export function startLife(saved: unknown, now: Past, kits: Record<string, Past | null> | undefined, here?: string | null): Life {
  const out: Life = {};
  if (saved && typeof saved === 'object') { for (const d of DEEDS) { const n = whole((saved as Life)[d.k]); if (n) out[d.k] = n; } return out; }
  for (const p of [now, ...Object.entries(kits || {}).filter(([c]) => c !== here).map(([, k]) => k)]) if (p) { // the island you're on has an older copy among the kits
    for (const [k, n] of [['levels', whole(p.level) - 1], ['earned', whole(p.coins)]] as const) if (n > (out[k] || 0)) out[k] = n;
    addTo(out, 'friends', Array.isArray(p.folkIds) ? p.folkIds.length : 0);
  }
  return out;
}
