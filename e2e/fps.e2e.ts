// The frame rate counter: off until it's switched on in the settings, and remembered.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';
import { openSettings } from './sail';

test('The FPS counter is switched on in the settings, and shows a freeze', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Counter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const box = page.locator('#fps'), worst = async () => parseInt(await page.locator('#fpsW').textContent() || '0');
  await expect(box).toBeHidden();
  await openSettings(page); await expect(page.locator('#setFps')).not.toBeChecked(); await page.locator('label:has(#setFps)').click(); await expect(box).toBeVisible();
  await page.waitForTimeout(600); await page.screenshot({ path: 'test-results/fps-settings.png' }); await page.locator('#mSet .x').click();
  await expect.poll(async () => parseInt(await page.locator('#fpsN').textContent() || '0')).toBeGreaterThan(0);
  // a freeze shows up, however slow this machine is otherwise
  await page.evaluate(() => { const t = performance.now(); while (performance.now() - t < 3000); }); await expect.poll(worst).toBeGreaterThanOrEqual(3000); await expect(box).toHaveClass(/froze/);
  await page.screenshot({ path: 'test-results/fps-on.png' });
  // it never takes a tap, and it's still on the next time
  expect(await page.evaluate(() => { const r = document.querySelector('#fps')!.getBoundingClientRect(); return document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).some((e) => e.closest('#fps')); })).toBe(false);
  expect(await D(page, (D) => D.game.P.set.fps)).toBe(true); await page.reload(); await expect(box).toBeVisible({ timeout: 60_000 });
  expect(errors).toEqual([]); await ctx.close();
});
