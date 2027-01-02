// The chest in your own house (hamilton 2026-12-28): twelve places for things you'd rather not carry. It's one chest,
// in your house on whichever island, and being knocked out never touches it. When the kits of all islands became one (core/onekit.ts)
// it could get more than twelve things: those stay, in extra places that go as they're emptied. Plain rules, shared with the tests; the window and the chest you walk up to are in ui/chest.ts.
import { ARROWS } from './arrows';
import { isRune, type Rune } from './runes';
export const CHEST = 12;
/** One thing in the chest. A weapon brings its wear (u, 0 to 100 used) and its upgrades (lv) and its rune (rn); fruit is a stack (n), and so are packs of arrows (u: how many are gone from the open one). */
export interface Stored { k: string; u?: number; lv?: number; rn?: Rune; n?: number }
export type Chest = (Stored | null)[];

const num = (v: unknown, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(Number(v)) || 0));
/** Reads whatever was saved: twelve places, with only real things in them, and one more for everything past that. */
export function tidyChest(v: unknown, real: (k: string) => boolean): Chest {
  const a = Array.isArray(v) ? v : [];
  const read = (s: any): Stored | null => {
     if (!s || typeof s !== 'object' || typeof s.k !== 'string' || !real(s.k)) return null;
    const u = num(s.u, 0, 100), lv = num(s.lv, 0, 10), n = num(s.n, 0, 99); if (s.k === 'fruit' && !n) return null;
    return { k: s.k, ...(u ? { u } : {}), ...(lv ? { lv } : {}), ...(isRune(s.rn) ? { rn: s.rn } : {}), ...(s.k === 'fruit' || (s.k === ARROWS && n > 1) ? { n } : {}) };
  };
  return [...Array.from({ length: CHEST }, (_, i) => read(a[i])), ...a.slice(CHEST).map(read).filter(Boolean)];
}
/** Takes out what's in place i. Extra places close up behind it. */
export const takeFrom = (c: Chest, i: number): void => { if (c.length > CHEST) c.splice(i, 1); else c[i] = null; };
export const chestFree = (c: Chest): number => c.indexOf(null);
export const chestCount = (c: Chest): number => c.filter(Boolean).length;
/** Fruit goes on the stack that's already there, up to max of them: how many move across, and how many stay behind. */
export function pour(from: number, to: number, max: number): { move: number; stay: number } { const move = Math.max(0, Math.min(from, max - to)); return { move, stay: from - move }; }
