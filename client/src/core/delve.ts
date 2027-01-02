// The Shifting Dungeon (hamilton 2027-01-02): rooms in a new order on every visit, harder the further in you go, with a boss at the
// end of each floor and a way down to the next. Every floor is an area nobody built: its id says which shuffle it is, for how many
// players and how deep, and each player's game lays out the same rooms from that (area/delve.ts). This part is plain data, shared
// with the room server.

/** What Sailor Sam's list calls it. The room server picks the shuffle when the ship leaves. */
export const DELVE = { id: 'delve', name: 'The Shifting Dungeon', blurb: 'New rooms on every visit, and a boss waiting at the bottom', k: 'delve', lv: 0 };
const ID = /^delve([a-z0-9]{6})([1-4])(\d\d)$/, two = (n: number) => String(n).padStart(2, '0');
/** The deepest there is. */
export const DEEPEST = 99;
export const isDelve = (id: string): boolean => ID.test(id);
export const delveId = (seed: string, crew: number, floor: number): string => DELVE.id + seed + Math.max(1, Math.min(4, crew | 0)) + two(Math.max(1, Math.min(DEEPEST, floor | 0)));
/** A new shuffle for this many players. */
export const newDelve = (crew: number): string => delveId(Array.from({ length: 6 }, () => Math.floor(Math.random() * 36).toString(36)).join(''), crew, 1);
export function readDelve(id: string): { seed: string; crew: number; floor: number } | null { const m = ID.exec(id); return m && { seed: m[1], crew: +m[2], floor: +m[3] }; }
/** The same for every floor of one visit. */
export const delveRun = (id: string): string => id.slice(0, DELVE.id.length + 6);
