// The title screen's island list, deleting an island, and the loading screen on the way to one.
import { test, expect, type Page } from '@playwright/test';

const names = (page: Page) => page.locator('#recent [data-code] span').allTextContents();
async function start(page: Page): Promise<string[]> {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.goto('/?plants=0&debug'); await page.fill('#aName', 'Tester', { timeout: 60_000 }); await page.keyboard.press('Enter');
  await expect(page.locator('#bNew')).toBeVisible(); return errors;
}
/** Through whatever greets a new arrival, until you can play. */
async function ashore(page: Page) {
  await expect(async () => {
    for (const s of ['#skip:visible', '#cDone:visible']) { const b = page.locator(s); if (await b.count()) await b.click({ timeout: 5000 }).catch(() => {}); }
    await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 }); await expect(page.locator('#load')).toBeHidden({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
}
async function leave(page: Page) {
  await page.locator('[data-go="leave"]').first().dispatchEvent('click'); await page.locator('#bLeave').click(); await expect(page.locator('#title')).toBeVisible();
}
async function make(page: Page, name: string) { await page.click('#bNew'); await page.fill('#iName', name); await page.click('#bCreate'); await ashore(page); await leave(page); }

test('the island you visited last is at the top of the menu, with a loading screen on the way there', async ({ page }) => {
  const errors = await start(page); await make(page, 'First'); await make(page, 'Second');
  expect(await names(page)).toEqual(['Second', 'First']);
  // the phone's storage is full to the brim (photos do that): the list still has to move, new islands included
  await page.evaluate(() => { let n = 1 << 20, s = ''; for (; n >= 1;) try { localStorage.setItem('fill', s + 'x'.repeat(n)); s += 'x'.repeat(n); } catch { n >>= 1; } });
  await expect(page.locator('#bPlay')).toHaveText('Play Second'); await page.click('#bIsles');
  await page.locator('#recent [data-code]', { hasText: 'First' }).click();
  await expect(page.locator('#load')).toBeVisible(); await expect(page.locator('#loadTxt')).toHaveText('Rowing to First…');
  await ashore(page); await leave(page);
  expect(await names(page)).toEqual(['First', 'Second']);
  await make(page, 'Third'); expect(await names(page)).toEqual(['Third', 'First', 'Second']);
  expect(errors).toEqual([]);
});

test('deleting an island shows it is working until the server answers', async ({ page }) => {
  const errors = await start(page); await make(page, 'Goner');
  let answer = () => {}, tries = 0; const held = new Promise<void>(r => { answer = r; });
  await page.route('**/delete', async r => { if (++tries === 1) { await held; await r.fulfill({ status: 503, json: { ok: false, error: 'busy' } }); } else await r.continue(); });
  await page.click('#bIsles'); await page.click('#recent .idel'); await page.click('#dGo');
  await expect(page.locator('#dBusy')).toBeVisible(); await expect(page.locator('#dBusy')).toContainText('Deleting Goner'); await expect(page.locator('#dGo')).toBeDisabled();
  await page.screenshot({ path: 'test-results/deleting.png' });
  await page.mouse.click(5, 200); await expect(page.locator('#mDel')).toBeVisible(); // it can't be tapped away half done
  answer(); await expect(page.locator('#dErr')).toContainText('Could not delete it'); await expect(page.locator('#dBusy')).toBeHidden();
  await page.click('#dGo'); await expect(page.locator('#mDel')).toBeHidden(); await expect(page.locator('#recentWrap')).toBeHidden(); await expect(page.locator('#bPlay')).toBeHidden(); await expect(page.locator('#bIsles')).toBeHidden(); await expect(page.locator('.toast', { hasText: 'Goner was deleted' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the signpost: every board is a button you can press, one card at a time', async ({ page }) => {
  const errors = await start(page); await expect(page.locator('#bPlay')).toBeHidden(); await expect(page.locator('#tcard')).toBeHidden(); // a new account has no island yet
  await make(page, 'Coral Hollow');
  for (const size of [{ width: 844, height: 390 }, { width: 667, height: 375 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size); const box = async (s: string) => (await page.locator(s).boundingBox())!; await expect.poll(async () => { const b = await box('#bPlay'); return b.x > 0 && b.y > 0 && b.width > 100; }).toBe(true); await page.waitForTimeout(500);
    let under = 0; for (const s of ['#bPlay', '#bIsles', '#bNew', '#bJoin']) { const b = await box(s); expect(b.x).toBeGreaterThan(0); expect(b.x + b.width).toBeLessThan(size.width * .62); expect(b.height).toBeGreaterThan(38); expect(b.y).toBeGreaterThan(under - b.height * .25); under = b.y + b.height; expect(under).toBeLessThan(size.height); }
    await page.screenshot({ path: `test-results/signpost-${size.width}.png` });
  }
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500);
  await page.click('#bJoin'); await expect(page.locator('#tJoin')).toBeVisible(); await page.click('#bNew'); await expect(page.locator('#tNew')).toBeVisible(); await expect(page.locator('#tJoin')).toBeHidden();
  await page.screenshot({ path: 'test-results/signpost-new.png' }); await page.locator('#tNew [data-back]').click(); await expect(page.locator('#tcard')).toBeHidden();
  await page.click('#bIsles'); await page.screenshot({ path: 'test-results/signpost-isles.png' }); await page.click('#bMe'); await expect(page.locator('#bOut')).toBeVisible(); await expect(page.locator('#recentWrap')).toBeHidden(); await page.click('#bMe'); await expect(page.locator('#tcard')).toBeHidden();
  await page.click('#bPlay'); await expect(page.locator('#loadTxt')).toHaveText('Rowing to Coral Hollow…'); await ashore(page);
  expect(errors).toEqual([]);
});
