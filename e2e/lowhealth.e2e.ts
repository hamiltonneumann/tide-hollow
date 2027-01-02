// The red glow around the screen when you're nearly knocked out.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';

test('The screen edges warn you when your health is low', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Faint'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const glow = page.locator('#lowHp'), strength = () => glow.evaluate((e) => +(e as HTMLElement).style.opacity), /** a blow, or a meal, that leaves you with this much */ hp = (n: number) => D(page, (D, n) => { const P = D.game.P, was = P.hp ?? 100; if (n < was) D.hurtMe(was - n, 0, 0); else D.healMe(n - was); }, n), snap = async (n: string) => { await page.waitForTimeout(900); await page.screenshot({ path: `test-results/lowhealth-${n}.png` }); };
  await page.evaluate(() => { const D = (window as any).thDebug, h = Math.floor(D.TOD.hr) - D.TOD.shift; D.TOD.shift = 12 - h; setInterval(() => { D.WX.k.r = 0; }, 10); }); // broad daylight, where red shows least
  await hp(60); await page.waitForTimeout(500); expect(await strength()).toBe(0); await snap('well');
  // it comes on under 30%, stronger the less there is
  await hp(28); await expect.poll(strength).toBeGreaterThan(.4); const first = await strength(); await snap('low');
  await hp(5); await expect.poll(strength).toBeGreaterThan(first); await snap('worst');
  expect(await glow.evaluate((e) => e.firstElementChild!.getAnimations().length)).toBe(1);
  // it's never in the way of a tap, and the health card stays on top
  expect(await page.evaluate(() => [...document.elementsFromPoint(10, 200)].some((e) => e.closest('#lowHp')))).toBe(false);
  // nobody is after you: it settles, but doesn't go
  await expect.poll(strength, { timeout: 200_000 }).toBeLessThan(.7); expect(await strength()).toBeGreaterThan(0); await snap('settled');
  // and goes once you've eaten
  await hp(80); await expect.poll(strength).toBe(0); await expect(glow).not.toHaveClass(/on/);
  expect(errors).toEqual([]); await ctx.close();
});
