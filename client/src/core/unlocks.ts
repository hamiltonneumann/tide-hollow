// What it takes to put up a building (hamilton 2026-12-28): a level, villagers living on the island, world bosses beaten. Nobody has to work there yet: it can be
// built first and stands empty until a villager gets the job. Checked
// at the town hall when you take a building from the construction permit's list. Plain data and rules, shared with the room server and the tests.
import { shopOwner, shopTrade, type FolkHome, type Trade } from './villagers';

/** The buildings with a lock: a villager's shop by its trade, the bank, the animal shelter and the museum. Everything else is open from the start. */
export type Place = Trade | 'bank' | 'shelter' | 'museum';
export interface Need { /** your level on this island, as shown on screen */ lv: number; /** villagers living here */ folk?: number; /** different world bosses beaten */ wins?: number; /** has befriended an animal */ pet?: true }
export const NEEDS: Record<Place, Need> = {
  shop: { lv: 3 },
  shelter: { lv: 4, pet: true },
  museum: { lv: 5 },
  cook: { lv: 5, folk: 2 },
  heal: { lv: 6, folk: 3 },
  bank: { lv: 8, folk: 4 },
  smith: { lv: 10, wins: 1 },
  merc: { lv: 12, folk: 5, wins: 2 },
};
/** What each is called when a level opens it. */
export const PLACE_NAME: Record<Place, string> = { shop: 'Merchant\'s shop', shelter: 'Animal shelter', museum: 'Museum', cook: 'Cook\'s kitchen', heal: 'Healer\'s house', bank: 'Bank', smith: 'Blacksmith', merc: 'Mercenary hall' };
const isPlace = (k: unknown): k is Place => typeof k === 'string' && Object.hasOwn(NEEDS, k);

/* ---------- world bosses ---------- */
/** The five that rule the ready-made worlds go by their name, the creatures by their kind. */
export const BOSSES: { k: string; n: string; beast?: true }[] = [
  { k: 'takeda', n: 'Shogun Takeda' }, { k: 'blackfin', n: 'Captain Blackfin' }, { k: 'king', n: 'The Black King' }, { k: 'diablo', n: 'El Diablo' }, { k: 'saltbeard', n: 'Old Saltbeard' },
  { k: 'silkmaw', n: 'Queen Silkmaw', beast: true }, { k: 'hollow', n: 'The Hollow', beast: true },
  { k: 'lantern', n: 'The Lantern Dragon', beast: true }, { k: 'inkbeard', n: 'Old Inkbeard', beast: true }, { k: 'knotroot', n: 'Knotroot', beast: true }, { k: 'marktwo', n: 'Queen Mark Two', beast: true },
];
/** Which world boss this enemy is, if it's one. */
export const bossOf = (name: string | undefined, beast?: string) => BOSSES.find(b => b.beast ? b.k === beast : !beast && b.n === name);
/** Reads a list of bosses beaten, wherever it came from. */
export const tidyWins = (v: unknown): string[] => Array.isArray(v) ? BOSSES.filter(b => v.includes(b.k)).map(b => b.k) : [];

/* ---------- once built, always yours ---------- */
/** The lock a building in civic.npc has, by its key there. */
export function placeOf(h: FolkHome, key: string): Place | null { const k = shopOwner(key) ? shopTrade(h.folk, key) : key; return isPlace(k) ? k : null; }
/** Every kind that has ever stood on the island: what was saved, and whatever stands now. These stay open for good, so a building can be moved. */
export function everBuilt(saved: unknown, h: FolkHome): Place[] {
  return [...new Set([...(Array.isArray(saved) ? saved.filter(isPlace) : []), ...Object.keys(h.npc || {}).flatMap(k => placeOf(h, k) || [])])];
}

/* ---------- is it open? ---------- */
export interface Now { lv: number; folk: number; wins: number; pet: boolean; had: readonly string[] }
export interface Ask { /** what's asked for, and how far along you are */ t: string; ok: boolean }
/** Everything a building asks for. Nothing once the island has had one. */
export function asks(p: Place, now: Now): Ask[] {
  if (now.had.includes(p)) return []; const n = NEEDS[p], out: Ask[] = [{ t: now.lv >= n.lv ? `Level ${n.lv}` : `Level ${now.lv} of ${n.lv}`, ok: now.lv >= n.lv }];
  const count = (have: number, want: number | undefined, one: string, many: string) => { if (want) out.push({ t: `${have >= want ? '' : have + ' of '}${want} ${want > 1 ? many : one}`, ok: have >= want }); };
  count(now.folk, n.folk, 'islander', 'islanders'); count(now.wins, n.wins, 'world boss', 'world bosses'); if (n.pet) out.push({ t: 'Befriend an animal', ok: now.pet }); return out;
}
export const isOpen = (p: Place, now: Now): boolean => asks(p, now).every(a => a.ok);

/* ---------- leveling up ---------- */
export interface Opened { p: Place; n: string; /** what it waits for besides the level, or '' when it can be built right away */ wait: string }
/** The buildings whose level you reached going from one level to another, bar those the island has had. */
export function placesBetween(from: number, to: number, now: Now): Opened[] {
  const more = (have: number, want: number | undefined, one: string, many: string) => { const k = (want || 0) - have; return k > 0 ? [`${k} more ${k > 1 ? many : one}`] : []; };
  return (Object.keys(NEEDS) as Place[]).filter(p => NEEDS[p].lv > from && NEEDS[p].lv <= to && !now.had.includes(p)).map(p => {
    const n = NEEDS[p]; return { p, n: PLACE_NAME[p], wait: [...more(now.folk, n.folk, 'islander', 'islanders'), ...more(now.wins, n.wins, 'world boss', 'world bosses'), ...(n.pet && !now.pet ? ['an animal friend'] : [])].join(' and ') };
  });
}
