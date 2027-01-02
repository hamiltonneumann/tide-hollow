// The islands you can go to (hamilton 2027-01-02). Everyone has one island. There are four codes, an island holds one for as long as
// somebody is on it, and everybody sees those islands: in the Islands menu, and on Sailor Sam's list. Friends' islands with nobody
// home are only on Sam's. The server keeps the codes (server/src/harbor.js); this is what the game knows about it.
import { game } from '../core/state';
import { DB } from '../save/db';
import { store } from '../save/store';
import { NET } from './room';

export interface Isle { code: string; name: string; seed: number; owner: string }
export interface LiveIsle extends Isle { /** how many are there, and who */ n: number; who: string[] }
/** The islands that are open now, your friends' (open or not), and whether there's a code left to open yours with. asked: has the server answered yet? */
export const ISLES = { live: [] as LiveIsle[], friends: [] as Isle[], open: true, max: 4, asked: false };

const isMine = (i: any): boolean => i.owner === game.P.id || (!!NET.pid && i.owner === NET.pid);
/** Your own island. People who had several keep them, but only one is on the menu: the one the server settled on, or else the last one played. */
export function mainIsle(): any {
  const all = mine(), kept = store.get<string>('th_main', ''); return all.find(i => i.code === kept) || (ISLES.asked ? null : all[0]) || null;
}
const mine = (): any[] => Object.values(DB.islands()).filter(isMine).sort((a, b) => (b.last || b.created || 0) - (a.last || a.created || 0));
/** What the server needs to know to find your own island, if it hasn't been told before. */
export const myCodes = (): string[] => [...new Set([mainIsle()?.code, ...mine().map(i => i.code)].filter(Boolean))].slice(0, 12);

/** Asks what's open. friends: theirs too, which takes longer. Rejects when there's no connection; what was known stays. */
export async function askIsles(friends = false): Promise<void> {
  if (!NET.on || !NET.token) return; const known = Object.values(DB.islands()), pid = NET.pid, quick = ISLES.asked && !!mainIsle();
  const r = await NET.api('/api/isles', { token: NET.token, ...(quick ? { quick: 1, mine: mainIsle().code } : { mine: myCodes() }),
    ...(friends ? { friends: (game.P.friends || []).slice(-30).map((f: any) => ({ id: f.id, code: known.find(i => i.owner === f.id)?.code })) } : {}) });
  if (pid !== NET.pid) return;
  ISLES.live = r.live; ISLES.open = r.open; ISLES.max = r.max || 4; ISLES.asked = true; if (friends) ISLES.friends = r.friends || [];
  if (!quick) { store.set('th_main', r.mine?.code || ''); if (r.mine && !DB.islands()[r.mine.code]) DB.putIsland({ ...r.mine, created: Date.now(), items: [] }); }
}
/** Someone else signed in, or your island is gone. */
export function forgetIsles(): void { ISLES.live = []; ISLES.friends = []; ISLES.open = true; ISLES.asked = false; }

/** "Ana, Bo" and how full it is. */
export const whoIs = (i: LiveIsle): string => i.who.length ? i.who.join(', ') : 'Waiting for its host';
