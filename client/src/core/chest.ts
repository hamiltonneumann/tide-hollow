// The chest in your own house (hamilton 2026-12-28): twelve places for things you'd rather not carry. It belongs to the island
// like everything you carry there (P.chest is part of the island's kit), and being knocked out never touches it. Plain rules,
// shared with the tests; the window and the chest you walk up to are in ui/chest.ts.
import { isRune, type Rune } from './runes';
export const CHEST = 12;
/** One thing in the chest. A weapon brings its wear (u, 0 to 100 used) and its upgrades (lv) and its rune (rn); fruit is a stack (n). */
export interface Stored { k: string; u?: number; lv?: number; rn?: Rune; n?: number }
export type Chest = (Stored | null)[];

const num = (v: unknown, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(Number(v)) || 0));
/** Reads whatever was saved: always twelve places, with only real things in them. */
export function tidyChest(v: unknown, real: (k: string) => boolean): Chest {
  const a = Array.isArray(v) ? v : [];
  return Array.from({ length: CHEST }, (_, i) => {
    const s = a[i]; if (!s || typeof s !== 'object' || typeof s.k !== 'string' || !real(s.k)) return null;
    const u = num(s.u, 0, 100), lv = num(s.lv, 0, 10), n = num(s.n, 0, 99); if (s.k === 'fruit' && !n) return null;
    return { k: s.k, ...(u ? { u } : {}), ...(lv ? { lv } : {}), ...(isRune(s.rn) ? { rn: s.rn } : {}), ...(s.k === 'fruit' ? { n } : {}) };
  });
}
export const chestFree = (c: Chest): number => c.indexOf(null);
export const chestCount = (c: Chest): number => c.filter(Boolean).length;
/** Fruit goes on the stack that's already there, up to max of them: how many move across, and how many stay behind. */
export function pour(from: number, to: number, max: number): { move: number; stay: number } { const move = Math.max(0, Math.min(from, max - to)); return { move, stay: from - move }; }
