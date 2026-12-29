// Menus that hold still (client/src/ui/room.ts): takes down where everything in a menu is, and says what moved or changed size since.
import { expect, type Page } from '@playwright/test';

/** Clicks these one after the other, then gives the box of each thing that sel finds, by name: its id or what it's for, or else its place in the row.
 *  All in one go, because a slow machine takes seconds over every trip to the page. */
const boxes = (p: Page, sel: string, clicks: string[]) => p.evaluate(([sel, clicks]) => {
  for (const c of clicks) { const b = document.querySelector<HTMLElement>(c); if (!b) throw new Error('nothing to click: ' + c); b.click(); }
  const out: Record<string, number[]> = {};
  document.querySelectorAll<HTMLElement>(sel).forEach((e, i) => { const d = e.dataset, r = e.getBoundingClientRect(); if (r.width) out[e.id || d.add || d.sub || d.card || d.pick || d.build || d.tr || e.className.split(' ')[0] + i] = [r.left, r.top, r.width, r.height]; });
  return out;
}, [sel, clicks] as const);
/** Remembers the menu as it is now. What comes back clicks something in it, and checks that everything still there is where it was. */
export async function still(page: Page, sel: string) {
  await page.addStyleTag({ content: '.modal *{transition:none!important;animation:none!important}' }); const was = await boxes(page, sel, []); expect(Object.keys(was).length).toBeGreaterThan(1);
  return async (what: string, ...clicks: string[]) => {
    const now = await boxes(page, sel, clicks), moved = Object.keys(was).filter(k => now[k] && now[k].some((v, i) => Math.abs(v - was[k][i]) >= 1)).map(k => `${k}: ${was[k].map(Math.round)} to ${now[k].map(Math.round)}`);
    expect(moved, `${what}, at ${page.viewportSize()!.width} wide`).toEqual([]);
  };
}
