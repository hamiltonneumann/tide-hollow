// Meals you make yourself at a campfire (hamilton 2026-12-29): what goes in and what comes out. Plain data and arithmetic,
// shared with the tests; the window you cook in is entities/campfire.ts.
// A meal lives in the fish basket like a cooked fish does, as 'm:<id>', and core/fish.ts treats it as something cooked:
// so it can be carried, eaten, sold and given away wherever a cooked fish can.
import { TONE, soft } from './softart';
import type { Fish } from './fish';

export interface Meal extends Fish {
  /** What it takes: how many raw fish of any everyday kind, and how much fruit. */
  fish: number; fruit: number;
  tone: keyof typeof TONE; art: string;
}
const STEAM = '<path d="M12 8.500c-1.500-2 1.500-2.500 0-5M19.500 8.500c-1.500-2 1.500-2.500 0-5" fill="none" stroke-width="2"/>', PLATE = `<ellipse cx="16" cy="25" rx="13.500" ry="4" fill="#fff" stroke="${TONE.steel[1]}"/>`;
const swim = (x: number, y: number, k = 1, c = TONE.brown): string => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c[0]}" stroke="${c[1]}"><path d="M5 0c1.500-3 3-4 5-4-.7 3-.7 5 0 8-2 0-3.500-1-5-4z"/><ellipse rx="7.500" ry="4.500"/><path d="M-1-2l-1.500 4M2.500-2 1 2" stroke="#fff" stroke-width="1.800"/></g>`;
const none = { w: 'any' as const, c: ['#c98a4a', '#eec07e', '#9a5f2e'] as [string, string, string], len: 1, fat: 1 };
export const MEALS: Meal[] = [
  { ...none, k: 'bakedfruit', n: 'Baked fruit', rar: 'common', fish: 0, fruit: 2, hp: 80, en: 0, p: 4, tone: 'coral', art: STEAM + `<path d="M16 13c-2.500-2-10-1.300-10 5.500 0 5 3.200 8.500 6.500 8.500 1.400 0 2-.6 3.500-.6s2.100.6 3.500.6c3.300 0 6.500-3.500 6.500-8.500 0-6.800-7.500-7.500-10-5.500z"/><path d="M8 17.500c3 3 5-1 8 1.500s5-1.500 8-.5" fill="none" stroke="${TONE.amber[0]}" stroke-width="3.200"/>` },
  { ...none, k: 'skewers', n: 'Fish skewers', rar: 'common', fish: 2, fruit: 0, hp: 75, en: 10, p: 10, tone: 'brown', art: '<path d="M3 10h26M3 22h26" stroke-width="2.600"/>' + swim(14, 10) + swim(14, 22) },
  { ...none, k: 'chowder', n: 'Campfire chowder', rar: 'common', fish: 2, fruit: 1, hp: 110, en: 20, p: 14, tone: 'teal', art: STEAM + `<path d="M3.500 15h25c0 7.500-5 13-12.500 13S3.500 22.500 3.500 15z"/><ellipse cx="16" cy="15" rx="12.500" ry="4.300" fill="${TONE.sand[0]}"/>` + swim(15, 14.500, .62) },
  { ...none, k: 'glazed', n: 'Fruit-glazed fish', rar: 'common', fish: 1, fruit: 2, hp: 130, en: 15, p: 13, tone: 'orange', art: PLATE + swim(14.500, 18, 1.350, TONE.orange) + `<circle cx="7" cy="25" r="2.500" fill="${TONE.coral[0]}" stroke="${TONE.coral[1]}"/><circle cx="25" cy="25" r="2.500" fill="${TONE.green[0]}" stroke="${TONE.green[1]}"/>` },
  { ...none, k: 'campfeast', n: 'Campfire feast', rar: 'uncommon', fish: 4, fruit: 2, hp: 250, en: 60, p: 40, tone: 'amber', art: PLATE + swim(12, 13, 1.050) + swim(17, 20.500, 1.150, TONE.orange) + `<circle cx="26" cy="13.500" r="3.200" fill="${TONE.coral[0]}" stroke="${TONE.coral[1]}"/><circle cx="6" cy="22.500" r="2.800" fill="${TONE.green[0]}" stroke="${TONE.green[1]}"/>` },
];
export const MEAL_BY: Record<string, Meal> = Object.fromEntries(MEALS.map(m => [m.k, m]));
export const mealOf = (ware: string): Meal | undefined => ware.startsWith('m:') ? MEAL_BY[ware.slice(2)] : undefined;
export const mealArt = (m: Meal): string => soft(TONE[m.tone], m.art);

/** What goes in the pan: the least valuable fish first. all: every kind of fish. Rare fish and better never go in a meal by themselves: they're worth more grilled or sold.
 *  short: what's missing, or nothing if it can be made. */
export function plan(m: Meal, basket: Record<string, number>, fruit: number, all: Fish[]): { use: Record<string, number>; short: { fish: number; fruit: number } | null } {
  const use: Record<string, number> = {}; let left = m.fish;
  for (const f of all.filter(f => f.rar === 'common' || f.rar === 'uncommon').sort((a, b) => a.p - b.p)) { const n = Math.min(left, basket['f:' + f.k] || 0); if (n > 0) { use['f:' + f.k] = n; left -= n; } }
  const dry = Math.max(0, m.fruit - fruit); return { use, short: left || dry ? { fish: left, fruit: dry } : null };
}
const fishes = (n: number): string => n + ' fish';
/** "2 fish and 1 fruit" */
export const parts = (q: { fish: number; fruit: number }): string => [q.fish && fishes(q.fish), q.fruit && q.fruit + ' fruit'].filter(Boolean).join(' and ');
