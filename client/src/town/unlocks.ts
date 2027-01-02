// Buildings that wait for something, in the game (the rules are core/unlocks.ts): how far along this island is, what the town
// hall says about it, and the world bosses its people beat out in the areas.
import { game } from '../core/state';
import { bossStripe, stripeOf } from '../core/stripes';
import { addStripe } from '../save/stripes';
import { BGS, bossBg } from '../core/passbg';
import { haveBg, newBgs } from '../save/passbg';
import { asks, bossOf, isOpen, placeOf, placesBetween, tidyWins, type Ask, type Now, type Opened, type Place } from '../core/unlocks';
import { shownLv } from '../save/profile';
import { store } from '../save/store';
import { AREA } from '../area/state';
import { toast } from '../entities/critters';
import { myId, roleOf, srv } from './roles';

const now = (): Now => ({ lv: shownLv(game.P.level), folk: Object.keys(game.civic.folk || {}).length, wins: (game.civic.wins || []).length, pet: !!game.P.pet || !!game.P.tamed || (game.P.boarded || []).some(Boolean), had: game.civic.had || [] });
/** What a kind of building still asks for, or undefined when it's open. */
export function lockOn(p: Place): Ask[] | undefined { const n = now(); return isOpen(p, n) ? undefined : asks(p, n); }
/** Is the building with this key in civic.npc still locked? */
export function closed(key: string): boolean { const p = placeOf(game.civic, key); return !!p && !!lockOn(p); }

/** The buildings these levels open for you, for the level-up moment. Out in an area this still knows your own island, and counts a boss you've beaten that it hasn't heard of yet. */
export function levelPlaces(from: number, to: number): Opened[] {
  const r = roleOf(myId()), n = now(); if (!['mayor', 'co_mayor', 'islander'].includes(r)) return [];
  return placesBetween(from, to, { ...n, wins: new Set([...(game.civic.wins || []), ...tidyWins(game.P.beat)]).size }).filter(o => r === 'mayor' || o.p !== 'bank' && o.p !== 'shelter' && o.p !== 'museum'); // only the mayor can put those up
}

/** An enemy went down with you there, whoever struck last. World bosses count for the island you sailed from; it hears once you're home. */
export function foeDown(name: string | undefined, beast?: string): void {
  const b = bossOf(name, beast), P = game.P; if (!b || !AREA.on || AREA.test || (P.beat || []).includes(b.k)) return;
  const bg = bossBg(b.k), had = !bg || haveBg(bg); P.beat = [...(P.beat || []), b.k]; store.set('th_player', P); toast(`${b.n} is beaten! That counts towards new buildings on your island`);
  const s = bossStripe(b.k); if (s && !(P.stripes || []).includes(s)) { addStripe(s); toast(`New color stripes: ${stripeOf(s)!.n}`); }
  if (!had) { newBgs([bg!]); toast(`New passport background: ${BGS[bg!].n}`); }
}
/** Back home: tells the island about bosses it doesn't know of yet. */
export function tellWins(): void { const k = tidyWins(game.P.beat).filter(b => !(game.civic.wins || []).includes(b)); if (k.length && game.P.kitCode === game.island?.code) srv({ t: 'wins', k }); }
