// Keeping hold of an island through a lost connection. When the host's connection drops they stay in the world and play on
// alone; what they build waits in the Outbox and is sent when they're back. The room server keeps everybody else out
// meanwhile (HOLD_MS in server/src/index.js). The connection itself is in room.ts; this part knows nothing about it.

/** How often the game says it's still there, and how long without an answer means the connection is gone (ms). */
export const PING_MS = 4000, QUIET_MS = 10_000;
/** How long the game goes on trying to get the host back in (ms). After that, what they built waits for their next visit. */
export const AWAY_MS = 10 * 60e3;
/** What wasn't sent is kept this long for the next visit (ms). */
export const LATE_MS = 24 * 3600e3;
/** Never more than this many messages. */
const MOST = 3000;

/** Messages that change the island, so they have to get through. Talk, movement and fighting are only worth sending live. */
const LASTING = new Set(['sign', 'house', 'house_style', 'house_lift', 'house_del', 'house_take', 'thomas_house', 'thomas_th', 'townhall', 'npc_home',
  'dock', 'obj', 'fence', 'ground', 'path', 'tree', 'flag', 'note', 'folk', 'look', 'room', 'intro_done']);
/** Only the newest of these matters. */
const LATEST = new Set(['flag', 'look', 'room']);

/** The wait before the next try, in ms: quick at first, then every few seconds. */
export const retryIn = (tries: number): number => Math.min(6000, Math.round(700 * 1.6 ** tries));

export class Outbox {
  private n = 0;
  private wait: { n: number; o: any }[] = [];
  /** Remembers a message until the server is known to have it. True if it's one worth keeping. */
  keep(o: any): boolean {
    if (!LASTING.has(o.t)) return false;
    if (LATEST.has(o.t)) this.wait = this.wait.filter(w => w.o.t !== o.t);
    this.wait.push({ n: this.n, o }); if (this.wait.length > MOST) this.wait.shift();
    return true;
  }
  /** The number for the next ping. Messages arrive in order, so its answer means that everything before it arrived too. */
  ping(): number { return ++this.n; }
  answered(n: number): void { this.wait = this.wait.filter(w => w.n >= n); }
  get all(): any[] { return this.wait.map(w => w.o); }
  clear(): void { this.wait = []; }
}

/** The same keys with the same values, in any order. */
export function sameMap(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(q => q in b && JSON.stringify(a[q]) === JSON.stringify(b[q]));
}
