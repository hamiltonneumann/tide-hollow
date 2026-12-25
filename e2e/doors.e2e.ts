// Going through a door: the screen on the way says where you're going, and the text is gone afterwards.
import { test, expect } from '@playwright/test';

test('in and out of the town hall, with a line of text each way', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.goto('/?plants=0&debug'); await page.fill('#aName', 'Tester', { timeout: 60_000 }); await page.keyboard.press('Enter'); await page.click('#bNew'); await page.click('#bCreate');
  await expect(async () => {
    for (const s of ['#skip:visible', '#cDone:visible']) { const b = page.locator(s); if (await b.count()) await b.click({ timeout: 5000 }).catch(() => {}); }
    await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  const game = (js: string) => page.evaluate(`(() => { const g = window.thDebug.game, NET = window.thDebug.NET; return ${js}; })()`), text = page.locator('#fadeTxt'), cover = page.locator('#fadeBlk');
  await game(`(NET.send({ t: 'thomas_th' }), NET.send({ t: 'townhall', x: -6, z: -6 }))`); await expect.poll(() => game('!!g.townhall')).toBe(true);
  await expect(async () => { await game('(g.me.pos.x = -6, g.me.pos.z = -3)'); await page.waitForTimeout(300); await page.keyboard.press('KeyE'); await expect(text).toHaveText('Stepping into the town hall…', { timeout: 1500 }); }).toPass({ timeout: 60_000 });
  await page.screenshot({ path: 'test-results/door-in.png' }); await expect.poll(() => game('!!g.indoor')).toBe(true); await expect(cover).not.toHaveClass(/\bon\b/); await expect(text).toHaveText('');
  await game('(g.me.pos.x = g.RM.x, g.me.pos.z = g.RM.z + 40)'); // out over the doormat, or past it
  await expect(text).toHaveText('Heading back outside…'); await page.screenshot({ path: 'test-results/door-out.png' });
  await expect.poll(() => game('!!g.indoor')).toBe(false); await expect(cover).not.toHaveClass(/\bon\b/); await expect(text).toHaveText('');
  expect(errors).toEqual([]);
});
