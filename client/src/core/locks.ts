// Locks and keys (hamilton 2026-12-21): a door, a house or a gate can stay shut until a player reaches a level, has enough
// coins, or carries a certain key. Plain data and rules, shared by the game, the world maker and the tests.

/** A key made in the world maker. Its id travels as "k:<id>" wherever items are handed out, sold or dropped. */
export interface Key { i: string; n: string; c: string }
export interface Lock {
  k: 'lv' | 'coin' | 'key' | /** every enemy in the room beaten: The Shifting Dungeon's gates (area/delving.ts) */ 'foes';
  /** The level, or how many coins. */
  n: number;
  /** The key's id. */
  key: string;
  /** Coins are taken, not just counted. */
  pay?: boolean;
  /** The key is used up. */
  use?: boolean;
}
export const MAX_KEYS = 40, KEY_COLS = ['#ffc93c', '#ff5d6c', '#4d9bff', '#5fd38a', '#a77bff', '#ff9f43', '#dfe6ef', '#4a4452'];
const KEY_ID = /^[a-z0-9]{3,10}$/;
export const keyCode = (i: string): string => 'k:' + i;
/** The key's id if this code is a key's, else ''. */
export const keyId = (code: unknown): string => { const s = String(code ?? ''); return s.startsWith('k:') && KEY_ID.test(s.slice(2)) ? s.slice(2) : ''; };
const words = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, n);
const whole = (v: unknown, lo: number, hi: number, d: number) => { const n = v === '' || v == null ? NaN : +(v as number); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d; };

export function tidyKeys(v: unknown): Key[] {
  const out: Key[] = [];
  for (const o of Array.isArray(v) ? v : []) { if (out.length >= MAX_KEYS) break; const i = String(o?.i ?? ''); if (!KEY_ID.test(i) || out.some(k => k.i === i)) continue; out.push({ i, n: words(o.n, 24).trim() || 'Key', c: /^#[0-9a-f]{6}$/i.test(String(o.c)) ? String(o.c) : KEY_COLS[0] }); }
  return out;
}
export function tidyLock(o: any): Lock | undefined {
  if (!o || typeof o !== 'object' || !['lv', 'coin', 'key', 'foes'].includes(o.k)) return undefined;
  const l: Lock = { k: o.k, n: whole(o.n, 1, 99999, o.k === 'coin' ? 50 : 5), key: KEY_ID.test(String(o.key ?? '')) ? String(o.key) : '' };
  if (o.k === 'coin' && o.pay) l.pay = true; if (o.k === 'key' && o.use) l.use = true; return l;
}
export interface Has { level: number; coins: number; key: (id: string) => boolean }
export const meets = (l: Lock, h: Has): boolean => l.k === 'foes' ? false : l.k === 'lv' ? h.level >= l.n : l.k === 'coin' ? h.coins >= l.n : !!l.key && h.key(l.key);
/** What it takes, in a few words: "Level 5", "50 coins", "Crypt key". */
export const lockShort = (l: Lock, keys: Key[]): string => l.k === 'foes' ? 'Beat everyone here' : l.k === 'lv' ? 'Level ' + l.n : l.k === 'coin' ? l.n.toLocaleString('en') + ' coins' : keys.find(k => k.i === l.key)?.n || 'A key';
/** What a player who can't open it yet is told. */
export const lockSays = (l: Lock, h: Has, keys: Key[]): string => l.k === 'foes' ? 'Sealed. Beat every enemy in this room to open it.' : l.k === 'lv' ? `Locked. Reach level ${l.n} to get in. You're level ${h.level}.` : l.k === 'coin' ? `Locked. You need ${(l.n - h.coins).toLocaleString('en')} more coins.` : `Locked. You need this: ${lockShort(l, keys)}.`;

/** Things a beaten enemy can leave, each with its own chance in percent. Weapons aren't here: those drop by themselves. */
export interface Loot { k: string; p: number }
export const MAX_LOOT = 8;
export function tidyLoot(v: unknown): Loot[] {
  const out: Loot[] = [];
  for (const o of Array.isArray(v) ? v : []) { if (out.length >= MAX_LOOT) break; const k = String(o?.k ?? ''); if (!/^[a-zA-Z0-9:]{2,24}$/.test(k) || out.some(q => q.k === k)) continue; out.push({ k, p: whole(o.p, 1, 100, 25) }); }
  return out;
}
/** What handing it over means in the game: combat calls it when an enemy is beaten, and area/play.ts fills it in. */
export const loot = { fn: (_l: Loot[], _at: { x: number; y: number; z: number }, _mine: boolean): void => {} };
export const rolls = (l: Loot[], rnd: () => number = Math.random): Loot[] => l.filter(q => rnd() * 100 < q.p);
