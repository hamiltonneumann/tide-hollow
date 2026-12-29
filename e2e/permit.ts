// Building with a permit, for the tests: holding one, and picking something from the list that comes with it.
import { expect, type Page } from '@playwright/test';

/** Gets a permit out (it's put in your pockets first if it isn't there), and waits for its list. rich: with the coins to build anything (building costs money, core/prices.ts). */
export async function takeOut(page: Page, paper: 'pbuild' | 'pcons', rich = true): Promise<void> {
  if (rich) await page.evaluate(() => { const P = (window as any).thDebug.game.P; P.coins = Math.max(P.coins || 0, 9000); });
  const n = await page.evaluate((k) => { const P = (window as any).thDebug.game.P; let i = P.inv.indexOf(k); if (i < 0) { i = P.inv.slice(0, 2).findIndex((q: any) => !q); if (i < 0) i = 0; P.inv[i] = k; } return i; }, paper);
  if (await page.evaluate((k) => (window as any).thDebug.game.P.eq === k, paper)) await page.locator('#bBuild').click(); else await page.keyboard.press('Digit' + (n + 1));
  await expect(page.locator('#buildBox')).toBeVisible();
}
export const pick = (page: Page, k: string) => page.locator(`#buildBox [data-build="${k}"]`).click();
/** Moves what's being placed to the first spot it fits. */
export const findSpot = (page: Page, from = 6) => page.evaluate(async (from) => { const g = (window as any).thDebug.game, frame = () => new Promise(r => requestAnimationFrame(r)); for (let r = from; r < 24; r += 3) for (let a = 0; a < 6.3; a += 6.3 / (r * 2 + 1)) { g.hp.tx = Math.cos(a) * r; g.hp.tz = Math.sin(a) * r; await frame(); await frame(); if (g.hp.ok) return; } }, from);
