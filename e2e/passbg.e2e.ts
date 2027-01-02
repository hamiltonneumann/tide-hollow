// Passport backgrounds: the picker under the clothes icon, locked ones saying how to get them, and the one you pick showing in your passport.
import { test, expect } from '@playwright/test';

test('passport backgrounds: pick one, see it in your passport, and unlock more', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Snappy'); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>, shot = (n: string) => page.screenshot({ path: `test-results/passbg-${n}.png` });
  const pass = page.locator('#pPhoto'), bg = page.locator('#cbg');
  const passport = () => expect(async () => { if (!await pass.isVisible()) await page.locator('.pb.me').click({ timeout: 20_000 }); await expect(pass).toBeVisible({ timeout: 20_000 }); }).toPass({ timeout: 90_000 });
  const custom = async () => { await passport(); await page.locator('#pCustom').click({ timeout: 20_000 }); await expect(page.locator('#custom')).toBeVisible({ timeout: 20_000 }); };
  await passport(); await expect(pass).toHaveAttribute('data-bg', 'beach'); await page.waitForTimeout(500); await shot('beach');
  // two to start with, below the clothes, and the rest say how to get them
  await custom(); const a = (await page.locator('#cmOutfit').boundingBox())!, b = (await page.locator('#cmPass').boundingBox())!; expect(b.y).toBeGreaterThanOrEqual(a.y + a.height); expect(b.y + b.height).toBeLessThan(390);
  await page.click('#cmPass'); await expect(page.locator('#crows [data-k=bg]')).toHaveCount(2); await expect(page.locator('#crows [data-bghow]')).toHaveCount(18); await shot('picker');
  await page.locator('[data-bghow=castle]').click(); await expect(page.locator('#toasts')).toContainText('Black castle: beat The Black King'); await expect(bg).toHaveAttribute('data-bg', 'beach'); await shot('locked');
  await page.locator('#crows [data-v=meadow]').click(); await expect(bg).toHaveAttribute('data-bg', 'meadow'); await page.click('#cRand'); await expect(bg).toHaveAttribute('data-bg', 'meadow'); await page.click('#cDone');
  await passport(); await expect(pass).toHaveAttribute('data-bg', 'meadow'); expect(await game((g) => g.P.app.bg)).toBe('meadow'); await page.locator('#mPass').click({ position: { x: 4, y: 200 } });
  // level 3 brings one, marked new, and the picker opens on it
  await page.evaluate(() => { const d = (window as any).thDebug; while (d.game.P.level < 4) d.gainXP(50); }); expect(await game((g) => g.P.wNew.includes('bg:sunset'))).toBe(true);
  await expect(page.locator('#lvUp')).toContainText('Sunset bay', { timeout: 30_000 }); await page.locator('#lvUp li', { hasText: 'Sunset bay' }).scrollIntoViewIfNeeded(); await shot('level'); await page.waitForTimeout(900); await expect(async () => { if (await page.locator('#lvUp').count()) await page.keyboard.press('Enter'); await expect(page.locator('#lvUp')).toHaveCount(0, { timeout: 1500 }); }).toPass({ timeout: 60_000 });
  await custom(); await page.click('#cmPass'); await expect(page.locator('#cmPass .nb')).toHaveCount(1); await page.locator('#crows [data-v=sunset]').click(); await expect(page.locator('#cmPass .nb')).toHaveCount(0); await expect(bg).toHaveAttribute('data-bg', 'sunset'); await shot('sunset');
  // everything unlocked still fits the panel and its tiles
  await game((g) => { g.P.best = 30; g.P.beat = ['takeda', 'blackfin', 'king', 'silkmaw', 'hollow']; g.P.life = { friends: 99, footwins: 99, chests: 99, trips: 99, fish: 99, foes: 999, earned: 99999 }; });
  await page.locator('#crows [data-v=meadow]').click(); await expect(page.locator('#crows [data-k=bg]')).toHaveCount(20); await page.locator('#crows [data-v=space]').click(); await shot('all');
  expect(await page.locator('#crows').evaluate((e) => [...e.querySelectorAll('.ccell')].filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent))).toEqual([]);
  await page.click('#cDone'); await passport(); await expect(pass).toHaveAttribute('data-bg', 'space'); await page.waitForTimeout(500); await shot('space');
  expect(errors).toEqual([]);
});
