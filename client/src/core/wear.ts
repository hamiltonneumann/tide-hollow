// Weapons wear out (hamilton 2026-12-21): each hit uses one up a little, and at the end it's broken until a blacksmith mends
// it. For every kind of weapon you carry there's a list of how many hits each copy has taken, most worn first; a copy
// that isn't listed is as good as new. You always fight with the most worn one that still works.
export type Wear = Record<string, number[]>;
/** How many hits each weapon lasts. */
export const LIFE: Record<string, number> = { sword: 250, dual: 320, katana: 220, greatsword: 160, cutlass: 260, dagger: 350, bow: 200 };
export const wears = (k: unknown): k is string => typeof k === 'string' && Object.prototype.hasOwnProperty.call(LIFE, k);

const sorted = (l: number[]) => l.filter(v => v > 0).sort((a, b) => b - a);
/** The hits taken by each of n copies, most worn first. */
export const hitsOn = (w: Wear | undefined, k: string, n: number): number[] => { const l = sorted((w && w[k]) || []).slice(0, n); while (l.length < n) l.push(0); return l; };
/** How good each of n copies still is, 1 (new) to 0 (broken), in the same order. */
export const conditions = (w: Wear | undefined, k: string, n: number): number[] => hitsOn(w, k, n).map(v => Math.max(0, 1 - v / LIFE[k]));
/** Every copy you have is broken. */
export const allBroken = (w: Wear | undefined, k: string, n: number): boolean => wears(k) && n > 0 && conditions(w, k, n).every(c => c <= 0);
const set = (w: Wear | undefined, k: string, l: number[]): Wear => { const out = { ...(w || {}) }, s = sorted(l); if (s.length) out[k] = s; else delete out[k]; return out; };

/** One more hit. left is the condition of the copy that took it; null when nothing could. */
export function hitWith(w: Wear | undefined, k: string, n: number): { wear: Wear; left: number | null } {
  const l = wears(k) ? hitsOn(w, k, n) : [], i = l.findIndex(v => v < LIFE[k]); if (i < 0) return { wear: w || {}, left: null };
  l[i]++; return { wear: set(w, k, l), left: Math.max(0, 1 - l[i] / LIFE[k]) };
}
/** Copy number i leaves your bag, and takes its wear with it (as a percentage used, 0 to 100). */
export function takeOut(w: Wear | undefined, k: string, n: number, i: number): { wear: Wear; used: number } {
  if (!wears(k)) return { wear: w || {}, used: 0 }; const l = hitsOn(w, k, n), [v = 0] = l.splice(Math.max(0, Math.min(n - 1, i)), 1); return { wear: set(w, k, l), used: v >= LIFE[k] ? 100 : Math.min(99, Math.ceil(v / LIFE[k] * 100)) };
}
/** One comes into your bag, already used this much. */
export const putIn = (w: Wear | undefined, k: string, used: unknown): Wear => { const u = Math.max(0, Math.min(100, +(used as number) || 0)); return wears(k) && u ? set(w, k, [...((w && w[k]) || []), Math.round(u / 100 * LIFE[k])]) : w || {}; };
/** The most worn one is as good as new again. */
export const mend = (w: Wear | undefined, k: string): Wear => set(w, k, sorted((w && w[k]) || []).slice(1));
/** What mending the most worn one costs, when a fully broken one costs this much. */
export const mendPrice = (w: Wear | undefined, k: string, n: number, full: number): number => { const c = conditions(w, k, n)[0] ?? 1; return full && c < 1 ? Math.max(1, Math.ceil(full * (1 - c))) : 0; };
/** Reads whatever was saved. */
export function tidyWear(v: unknown): Wear {
  const out: Wear = {}; if (!v || typeof v !== 'object') return out;
  for (const k of Object.keys(LIFE)) { const l = (v as any)[k]; if (!Array.isArray(l)) continue; const s = sorted(l.map((x: unknown) => Math.min(LIFE[k], Math.round(+(x as number)) || 0))).slice(0, 30); if (s.length) out[k] = s; }
  return out;
}
