// Your keys, what you've opened, and the locks in an area. What each player has opened stays open for them.
import { game } from '../core/state';
import { store } from '../save/store';
import { AREA } from './state';
import { toast } from '../entities/critters';
import { sfx } from '../audio/sound';
import { gainCoins } from '../entities/combat';
import { keyIcon } from '../ui/icons';
import { renderBag } from '../ui/inventory';
import { shownLv } from '../save/profile';
import { cardMenu, hue, openCards, says } from '../ui/cards';
import { delveRun, isDelve } from '../core/delve';
import { keyId, lockSays, meets, type Has, type Key, type Lock } from '../core/locks';

/* ---------- once only: chests, presents and locks remember who has had them, whichever island they sailed from ---------- */
const gotKey = (id: string) => (AREA.id || 'test') + '/' + id;
const testGot = new Set<string>();
export const hasGot = (id: string): boolean => AREA.test ? testGot.has(id) : ((game.P as any).got || []).includes(gotKey(id));
/** Only the latest visit to The Shifting Dungeon is remembered: nobody finds the same rooms twice, and the list has to last for all the worlds. */
const mine = (k: string): boolean => { const a = k.split('/')[0]; return !isDelve(a) || delveRun(a) === delveRun(AREA.id); };
export function setGot(id: string): void {
  if (AREA.test) { testGot.add(id); return; }
  const P = game.P as any; P.got = [...(P.got || []).filter(mine), gotKey(id)].slice(-900); store.set('th_player', P);
}

/* ---------- keys: a test has a ring of its own, so trying an area out never touches your real one ---------- */
type Ring = Record<string, { n: string; c: string; q: number }>;
let testRing: Ring = {};
/** Starting a fresh test: every chest and lock is shut again, and there are no keys. */
export function resetGot(): void { testGot.clear(); testRing = {}; }
export const ring = (): Ring => AREA.test ? testRing : (game.P.keys ||= {});
const known = (): Key[] => AREA.doc?.keys || [];
export const keysHeld = (id: string): number => ring()[id]?.q || 0;
export const keyNamed = (code: string): Key | undefined => { const i = keyId(code); return i ? known().find(k => k.i === i) || (ring()[i] ? { i, ...ring()[i] } : { i, n: 'Key', c: '#ffc93c' }) : undefined; };
/** A key for your ring. */
export function addKey(code: string): boolean {
  const k = keyNamed(code); if (!k) return false; const r = ring(); r[k.i] = { n: k.n, c: k.c, q: Math.min(99, (r[k.i]?.q || 0) + 1) };
  if (!AREA.test) store.set('th_player', game.P); renderBag(); return true;
}
function useKey(id: string): void { const r = ring(), k = r[id]; if (!k) return; if (--k.q <= 0) delete r[id]; if (!AREA.test) store.set('th_player', game.P); renderBag(); }

/* ---------- locks ---------- */
const has = (): Has => ({ level: shownLv(game.P.level), coins: game.P.coins || 0, key: i => keysHeld(i) > 0 });
export const isOpen = (o: { i: string; l?: Lock }): boolean => !o.l || hasGot('u' + o.i);
/** Tries a lock. Walking into it opens it if that costs nothing you'd want to be asked about; pressing action also pays. */
export function tryLock(o: { i: string; l?: Lock }, pressed: boolean): boolean {
  const l = o.l; if (!l || isOpen(o)) return true;
  if (!meets(l, has())) { toast(lockSays(l, has(), known())); sfx('tap', .8, .6); return false; }
  if (l.k === 'coin' && l.pay) { if (!pressed) { toast(`This opens for ${l.n.toLocaleString()} coins. Press action to pay.`); return false; } if (!AREA.test) gainCoins(-l.n); }
  if (l.k === 'key' && l.use) useKey(l.key);
  setGot('u' + o.i); sfx('tap', 1, 1.9); sfx('pop', .8, 1.2, .1); toast(l.k === 'coin' && l.pay ? `You paid ${l.n.toLocaleString()} coins. It's open!` : 'Unlocked!'); return true;
}

/* ---------- looking at your keys ---------- */
export function openKeys(): void {
  const keys = Object.entries(ring());
  openCards(cardMenu('mKeys', 'Keys', keyIcon(), keys.map(([k, q], i) => ({ k, pic: keyIcon(q.c), name: q.n, n: q.q, c: hue(i + 4) })), k => [says(ring()[k].n, 'Opens something out in the world. Try it on locked doors, gates and chests.')], 'No keys yet.'));
}
