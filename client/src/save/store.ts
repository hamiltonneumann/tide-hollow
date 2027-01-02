// Local storage for the game, as JSON values under 'th_*' keys.
// Every read and write of device storage goes through here, so the backing store can change
// later (for example to IndexedDB) without touching game code. Errors (private mode, full storage)
// are swallowed: get returns the default and set does nothing.

/** Nice to have: towns kept only for their pictures on the sea chart. When the storage is full they go first, to make room for what matters. */
const SPARE = 'th_towns';
/** Keys that are final until the page opens again: another save has been put there, and what's still running has the old one. */
const held = new Set<string>();
function write(k: string, v: unknown): boolean {
  if (held.has(k)) return false;
  const s = JSON.stringify(v);
  try { localStorage.setItem(k, s); return true; } catch (e) { /* storage full or unavailable */ }
  if (k === SPARE) return false;
  try { if (!localStorage.getItem(SPARE)) return false; localStorage.removeItem(SPARE); localStorage.setItem(k, s); return true; } catch (e) { return false; }
}

export const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch (e) { return d; }
  },
  set(k: string, v: unknown): void {
    write(k, v);
  },
  /** Nothing more is written here before the page reloads. */
  hold(k: string): void { held.add(k); },
  drop(k: string): void {
    try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ }
  },
  /** Like set, but reports whether the write fit (used to trim photos until they do). */
  trySet(k: string, v: unknown): boolean {
    return write(k, v);
  },
};
