// Meals you make yourself at a campfire (hamilton 2026-12-29): what goes in and what comes out. Plain data and arithmetic,
// shared with the tests; the window you cook in is entities/campfire.ts.
// A meal lives in the fish basket like a cooked fish does, as 'm:<id>', and core/fish.ts treats it as something cooked:
// so it can be carried, eaten, sold and given away wherever a cooked fish can.
import { TONE, soft } from './softart';
import type { Fish } from './fish';
import { CROP_BY } from './farm';

export interface Meal extends Fish {
  /** What it takes: how many raw fish of any everyday kind, and how much fruit. */
  fish: number; fruit: number;
  /** And from the garden (core/farm.ts): how many of each crop. */
  crops?: Record<string, number>;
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
  // from the garden (hamilton 2027-01-02)
  { ...none, k: 'roastcorn', n: 'Roasted corn', rar: 'common', fish: 0, fruit: 0, crops: { corn: 2 }, hp: 85, en: 15, p: 22, tone: 'amber', art: STEAM + `<g transform="rotate(-20 16 20)"><rect x="4" y="15" width="21" height="10" rx="5"/><path d="M25 20h5" stroke-width="3.600"/><path d="M9 18.500v.1M13 18.500v.1M17 18.500v.1M21 18.500v.1M11 21.800v.1M15 21.800v.1M19 21.800v.1" stroke="#fff" stroke-width="2.600"/></g>` },
  { ...none, k: 'gardensoup', n: 'Garden soup', rar: 'common', fish: 0, fruit: 0, crops: { carrot: 2, tomato: 1 }, hp: 90, en: 10, p: 16, tone: 'green', art: STEAM + `<path d="M3.500 15h25c0 7.500-5 13-12.500 13S3.500 22.500 3.500 15z"/><ellipse cx="16" cy="15" rx="12.500" ry="4.300" fill="${TONE.coral[0]}" stroke="${TONE.coral[1]}"/><path d="M11 15v.1M16 16.500v.1M20.500 14.500v.1" stroke="${TONE.amber[0]}" stroke-width="3.200"/>` },
  { ...none, k: 'gardenstew', n: 'Fish and garden stew', rar: 'common', fish: 1, fruit: 0, crops: { carrot: 1, tomato: 2 }, hp: 140, en: 25, p: 22, tone: 'blue', art: STEAM + `<path d="M3.500 15h25c0 7.500-5 13-12.500 13S3.500 22.500 3.500 15z"/><ellipse cx="16" cy="15" rx="12.500" ry="4.300" fill="${TONE.amber[0]}" stroke="${TONE.amber[1]}"/>` + swim(14, 14.500, .55) + `<circle cx="23" cy="15" r="1.800" fill="${TONE.coral[0]}" stroke="${TONE.coral[1]}"/>` },
  { ...none, k: 'pumpkinpie', n: 'Pumpkin pie', rar: 'uncommon', fish: 0, fruit: 1, crops: { pumpkin: 1 }, hp: 170, en: 40, p: 38, tone: 'orange', art: STEAM + `<path d="M5 19h22l-3 8.500H8z" fill="${TONE.sand[0]}" stroke="${TONE.sand[1]}"/><path d="M3.500 19c0-5 5-7.500 12.500-7.500S28.500 14 28.500 19z"/><path d="M10.500 15.500l2 1.500M16 14.500V17M21.500 15.500l-2 1.500" stroke="#fff"/>` },
];
export const MEAL_BY: Record<string, Meal> = Object.fromEntries(MEALS.map(m => [m.k, m]));
export const mealOf = (ware: string): Meal | undefined => ware.startsWith('m:') ? MEAL_BY[ware.slice(2)] : undefined;
export const mealArt = (m: Meal): string => soft(TONE[m.tone], m.art);

/** What goes in the pan: the least valuable fish first. all: every kind of fish. Rare fish and better never go in a meal by themselves: they're worth more grilled or sold.
 *  short: what's missing, or nothing if it can be made. */
export function plan(m: Meal, basket: Record<string, number>, fruit: number, all: Fish[]): { use: Record<string, number>; short: { fish: number; fruit: number; crops?: Record<string, number> } | null } {
  const use: Record<string, number> = {}; let left = m.fish;
  for (const f of all.filter(f => f.rar === 'common' || f.rar === 'uncommon').sort((a, b) => a.p - b.p)) { const n = Math.min(left, basket['f:' + f.k] || 0); if (n > 0) { use['f:' + f.k] = n; left -= n; } }
  const lack: Record<string, number> = {}; for (const [k, n] of Object.entries(m.crops || {})) { const got = Math.min(n, basket['v:' + k] || 0); if (got) use['v:' + k] = got; if (got < n) lack[k] = n - got; }
  const dry = Math.max(0, m.fruit - fruit), bare = Object.keys(lack).length > 0; return { use, short: left || dry || bare ? { fish: left, fruit: dry, ...(bare ? { crops: lack } : {}) } : null };
}
const fishes = (n: number): string => n + ' fish';
/** "2 fish and 1 fruit" */
export const parts = (q: { fish: number; fruit: number; crops?: Record<string, number> }): string => { const all = [q.fish && fishes(q.fish), ...Object.entries(q.crops || {}).map(([k, n]) => n + ' ' + (n === 1 ? CROP_BY[k].n.toLowerCase() : CROP_BY[k].many)), q.fruit && q.fruit + ' fruit'].filter(Boolean); return all.length > 2 ? all.slice(0, -1).join(', ') + ' and ' + all.at(-1) : all.join(' and '); };
