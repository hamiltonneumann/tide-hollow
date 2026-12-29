// What cooks sell (hamilton 2026-12-29: it goes in your inventory, and you eat it when you like). Plain data, shared with the tests.
// A bought dish lives in the food basket (core/fish.ts) as 'b:<dish>', or 'b:<dish>:<health>:<energy>' from a cook in the
// world maker who gives it numbers of its own. It counts as something cooked, like a campfire meal ('m:<id>').
import type { Fish } from './fish';

export const DISHES: Record<string, { n: string; p: number; hp: number; en: number }> = {
  bread: { n: 'Fresh bread', p: 3, hp: 20, en: 0 }, soup: { n: 'Hot soup', p: 6, hp: 40, en: 0 }, stew: { n: 'Hearty stew', p: 12, hp: 80, en: 0 }, roast: { n: 'Roast dinner', p: 20, hp: 100, en: 20 },
  sushi: { n: 'Sushi', p: 10, hp: 50, en: 10 }, ramen: { n: 'Ramen', p: 12, hp: 60, en: 15 }, tea: { n: 'Green tea', p: 5, hp: 10, en: 20 }, chowder: { n: 'Fish chowder', p: 11, hp: 60, en: 10 }, beans: { n: 'Cowboy beans', p: 8, hp: 45, en: 10 }, pie: { n: 'Berry pie', p: 9, hp: 35, en: 15 }, cake: { n: 'Honey cake', p: 8, hp: 25, en: 20 }, feast: { n: 'Island feast', p: 35, hp: 250, en: 60 },
};
const bowl = (inside: string, rim = '#e8505b') => `<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 15h24c0 7-5 12-12 12S4 22 4 15z" fill="${rim}"/><ellipse cx="16" cy="15" rx="12" ry="4" fill="${inside}"/><path d="M12 8c-1-2 1-2 0-4M17 8c-1-2 1-2 0-4" fill="none" stroke-width="1.6"/></svg>`;
const art = (d: string) => `<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
const FOOD: Record<string, string> = {
  bread: art('<path d="M5 19c-2-6 3-10 11-10s13 4 11 10c0 3-1 5-3 5H8c-2 0-3-2-3-5z" fill="#d9a05a"/><path d="M11 13l2 4M16 12l2 4M21 13l1 4" fill="none" stroke="#fbe3b5"/>'), soup: bowl('#ff9f43', '#4d9bff'), stew: bowl('#8a5a34'), ramen: bowl('#ffe08a', '#c8323c'), beans: bowl('#a8452e', '#8a94a3'), chowder: bowl('#fff1d0', '#2fa79a'),
  roast: art('<ellipse cx="16" cy="24" rx="13" ry="4" fill="#c3ccd8"/><path d="M8 20c-1-7 4-11 9-10 6 0 9 5 7 10-3 3-13 3-16 0z" fill="#c8742c"/><path d="M24 13l4-4" stroke-width="4"/><circle cx="28" cy="8" r="2" fill="#fff6e2"/>'),
  sushi: art('<rect x="5" y="15" width="22" height="9" rx="4" fill="#fffaf0"/><path d="M4 15c2-6 22-6 24 0-2 3-22 3-24 0z" fill="#ff8a5c"/><path d="M10 11l2 5M16 10l2 6M22 11l1 4" stroke="#ffd9c7" stroke-width="1.6"/><path d="M14 16h5v8h-5z" fill="#2f5d3a"/>'),
  tea: art('<path d="M7 11h17v8c0 5-3 8-8 8s-9-3-9-8z" fill="#7fb35a"/><path d="M24 13c5-1 5 7 0 7" fill="none"/><ellipse cx="15.5" cy="11" rx="8.5" ry="2.6" fill="#c9e59a"/><path d="M12 6c-1-2 1-2 0-3M17 6c-1-2 1-2 0-3" fill="none" stroke-width="1.6"/>'),
  feast: art('<ellipse cx="16" cy="25" rx="14" ry="4" fill="#ffc93c"/><path d="M7 23c-1-8 3-13 9-13s10 5 9 13c-4 3-14 3-18 0z" fill="#e8505b"/><path d="M11 18c1-3 2-4 4-5" fill="none" stroke="#ffd9c7"/><circle cx="6" cy="22" r="3" fill="#7bd389"/><circle cx="26" cy="22" r="3" fill="#ff9f43"/><path d="M16 10V6M13 4l3 2 3-2" fill="none"/>'),
  pie: art('<path d="M5 18h22l-3 8H8z" fill="#d9a05a"/><path d="M4 18c0-6 5-9 12-9s12 3 12 9z" fill="#f2c987"/><path d="M11 13l2 2M16 12v3M21 13l-2 2" stroke="#8f2f6b"/>'),
  cake: art('<path d="M5 15h22v11H5z" fill="#ffe08a"/><path d="M5 15c0-5 22-5 22 0v2c-2 3-4 0-6 1s-3 2-5 0-3 1-5 0-4 1-6-1z" fill="#fffaf0"/><circle cx="16" cy="8" r="2.6" fill="#e8505b"/>'),
};

/** How it's kept once it's yours. */
export function dishWare(q: { k: string; hp?: number; en?: number }): string { const d = DISHES[q.k], hp = q.hp || 0, en = q.en || 0; return 'b:' + q.k + (d && d.hp === hp && d.en === en ? '' : `:${hp}:${en}`); }
/** The dish behind 'b:soup'. It sells for about a third of its price new, like gear does. */
export function dishOf(ware: string): Fish | undefined {
  const m = /^b:([a-z]+)(?::(\d{1,4}):(\d{1,3}))?$/.exec(ware), d = m && Object.hasOwn(DISHES, m[1]) ? DISHES[m[1]] : null; if (!m || !d) return undefined;
  return { k: m[1], n: d.n, rar: 'common', w: 'any', c: ['#c98a4a', '#eec07e', '#9a5f2e'], len: 1, fat: 1, hp: m[2] ? Math.min(1000, +m[2]) : d.hp, en: m[3] ? Math.min(600, +m[3]) : d.en, p: Math.max(1, Math.floor(d.p / 3)) };
}
export const dishArt = (d: Fish): string => FOOD[d.k];
