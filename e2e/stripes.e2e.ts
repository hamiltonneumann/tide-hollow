// Color stripes: a store has a set on some days, it's yours once bought, and the wardrobe shows the rest greyed out with how to get them.
import { test, expect } from '@playwright/test';
import { callTrip, landed, publish } from './sail';
import { stripeToday, STRIPES } from '../client/src/core/stripes';

test('color stripes: from a store, from a level, and in the wardrobe', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Stripy'); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  // a merchant who has some today: the name decides
  const now = new Date(); let i = 0; while (!stripeToday(`e2estripes/merchant${i}`, now, () => false)) i++; const id = stripeToday(`e2estripes/merchant${i}`, now, () => false), s = STRIPES[id];
  await publish('e2estripes', { name: 'Market Field', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, foes: [], zones: [], objs: [], npcs: [{ i: `merchant${i}`, x: 0, z: 2, name: 'Odo', app: {}, say: [], act: 'stand', work: { job: 'shop', wares: [{ k: 'sword', p: 40 }, { k: 'backpack', p: 30 }] } }] });
  await callTrip(page, 'e2estripes'); await landed(page, 'Market Field');
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>, shot = (n: string) => page.screenshot({ path: `test-results/stripes-${n}.png` });
  await game((g) => { g.P.eq = null; g.P.coins = 500; g.me.pos.set(0, g.me.pos.y, .6); });
  const shop = page.locator('#mShop'), tile = shop.locator(`.shrow[aria-label^="${s.n} stripes"]`), big = shop.locator('.shbig');
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(shop).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
  await tile.click(); await expect(big).toContainText('Only here today'); await shot('store'); await big.locator('button').click({ delay: 1100 });
  await expect(big.locator('button')).toContainText('Owned'); expect(await game((g) => [g.P.coins, g.P.stripes.join()].join())).toBe(`${500 - s.p!},${id}`); await expect(shop.locator('.got')).toHaveCount(0); await shop.locator('[data-close]').click();
  // two levels: the first set that comes with one
  await page.evaluate(() => { const d = (window as any).thDebug; while (d.game.P.level < 3) d.gainXP(50); }); await expect(page.locator('#lvUp')).toContainText('Meadow stripes', { timeout: 30_000 }); await shot('level'); await page.waitForTimeout(900); await expect(async () => { if (await page.locator('#lvUp').count()) await page.keyboard.press('Enter'); await expect(page.locator('#lvUp')).toHaveCount(0, { timeout: 1500 }); }).toPass({ timeout: 60_000 });
  // the wardrobe: both are there, marked new, and the rest say how to get them
  await expect(async () => { if (await page.locator('#custom').isVisible()) return; if (!await page.locator('#pCustom').isVisible()) await page.locator('.pb.me').click({ timeout: 20_000 }); await page.locator('#pCustom').click({ timeout: 20_000 }); await expect(page.locator('#custom')).toBeVisible({ timeout: 20_000 }); }).toPass({ timeout: 90_000 }); // opening it takes GitHub's slowest machines longer than a click likes to wait
  await page.click('#cmOutfit'); await page.locator('#ctabs [data-tab="4"]').click(); const mine = page.locator('#crows [data-k="bpal"]'); await expect(mine).toHaveCount(2); await expect(mine.locator('.nb')).toHaveCount(2); await shot('wardrobe');
  await page.locator('[data-how="shogun"]').click(); await expect(page.locator('#toasts')).toContainText('Shogun: beat Shogun Takeda'); await shot('locked');
  await page.locator(`#crows [data-v="${id}"]`).click(); await expect(mine.locator('.nb')).toHaveCount(1); expect(await game((g) => [g.P.app.topC, g.P.app.botC, g.P.app.shoeC].join())).toBe(s.c.join()); await shot('worn');
  expect(errors).toEqual([]);
});
