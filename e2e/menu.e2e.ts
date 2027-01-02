// The title screen's island list, deleting an island, and the loading screen on the way to one.
import { test, expect, type Page } from '@playwright/test';

const names = (page: Page) => page.locator('#recent [data-code] span').allTextContents();
async function start(page: Page): Promise<string[]> {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.goto('/?plants=0&debug'); await page.fill('#aName', 'Tester', { timeout: 60_000 }); await page.keyboard.press('Enter');
  await expect(page.locator('#bIsles')).toBeVisible(); return errors;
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
/** From the menu to naming a new island: on the sea chart once you have one. */
const nameIsland = async (page: Page) => { await page.click('#bIsles'); await page.click('#cNew'); };
async function make(page: Page, name: string) { await nameIsland(page); await page.fill('#iName', name); await page.click('#bCreate'); await ashore(page); await leave(page); }

test('one island each: yours is first on the list, with a loading screen on the way there', async ({ page }) => {
  const errors = await start(page); await make(page, 'First'); expect(await names(page)).toEqual(['First']);
  // the phone's storage is full to the brim (photos do that): the list still has to work
  await page.evaluate(() => { let n = 1 << 20, s = ''; for (; n >= 1;) try { localStorage.setItem('fill', s + 'x'.repeat(n)); s += 'x'.repeat(n); } catch { n >>= 1; } });
  await page.click('#bIsles'); await expect(page.locator('#cNew')).toBeHidden(); await page.click('#recent .big [data-code]');
  await expect(page.locator('#loadTxt')).toHaveText('Rowing to First…'); await ashore(page); await leave(page);
  expect(await names(page)).toEqual(['First']); expect(errors).toEqual([]);
});

test('deleting an island shows it is working until the server answers', async ({ page }) => {
  const errors = await start(page); await make(page, 'Goner');
  let answer = () => {}, tries = 0; const held = new Promise<void>(r => { answer = r; });
  await page.route('**/delete', async r => { if (++tries === 1) { await held; await r.fulfill({ status: 503, json: { ok: false, error: 'busy' } }); } else await r.continue(); });
  await page.click('#bIsles'); await page.click('#recent .idel'); await page.click('#dGo');
  await expect(page.locator('#dBusy')).toBeVisible(); await expect(page.locator('#dBusy')).toContainText('Deleting Goner'); await expect(page.locator('#dGo')).toBeDisabled();
 
  await page.mouse.click(5, 200); await expect(page.locator('#mDel')).toBeVisible(); // it can't be tapped away half done
  answer(); await expect(page.locator('#dErr')).toContainText('Could not delete it'); await expect(page.locator('#dBusy')).toBeHidden();
  await page.click('#dGo'); await expect(page.locator('#mDel')).toBeHidden(); await expect(page.locator('#recentWrap')).toBeVisible(); await expect(page.locator('#cNew')).toBeVisible(); await expect(page.locator('#recent .isle')).toHaveCount(0); await expect(page.locator('.toast', { hasText: 'Goner was deleted' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the menu: play first, every button on screen, one card at a time', async ({ page }) => {
  test.slow(); // four screen sizes, the big ones drawn without a graphics card
  const errors = await start(page); await expect(page.locator('#tcard')).toBeHidden(); await expect(page.locator('#signs button:visible')).toHaveCount(2);
  await make(page, 'Coral Hollow'); await expect(page.locator('#islesInfo')).toContainText('Coral Hollow');
  for (const size of [{ width: 667, height: 375 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size); await page.waitForTimeout(700); let under = 0;
    for (const s of ['#bIsles', '#bMe']) { const b = (await page.locator(s).boundingBox())!; expect(b.x).toBeGreaterThan(size.width * .5); expect(b.x + b.width).toBeLessThan(size.width); expect(b.height).toBeGreaterThanOrEqual(44); expect(b.y).toBeGreaterThan(under); under = b.y + b.height; expect(under).toBeLessThan(size.height); }
   
  }
  await page.click('#bIsles'); await expect(page.locator('#signs')).toBeHidden();
  await expect(page.locator('#recent [data-code]')).toHaveCount(1); await page.locator('#recentWrap [data-back]').click(); await expect(page.locator('#recentWrap')).toBeHidden();
  await page.click('#bIsles'); await page.click('#recent .big [data-code]'); await expect(page.locator('#loadTxt')).toHaveText('Rowing to Coral Hollow…'); await ashore(page);
  expect(errors).toEqual([]);
});

test('the menu\'s camera moves and visits other places, on a phone set to reduce motion too', async ({ page }) => {
  test.slow(); await page.emulateMedia({ reducedMotion: 'reduce' }); const errors = await start(page);
  const cam = () => page.evaluate(() => { const c = (window as any).thDebug.stage.cam.position; return { x: c.x, z: c.z }; }), a = await cam(), far = async () => { const b = await cam(); return Math.hypot(b.x - a.x, b.z - a.z); };
  await expect.poll(far, { timeout: 60_000 }).toBeGreaterThan(.3); // it glides
  await expect.poll(far, { timeout: 90_000 }).toBeGreaterThan(12); // and then it's somewhere else
  expect(errors).toEqual([]);
});

test('the sea chart: every island drawn from the game, all on screen, and the menu\'s own town back after it', async ({ page }) => {
  test.slow(); const errors = await start(page), world = await page.evaluate(() => localStorage.getItem('th_world'));
  // your own, and four open ones, one of them with a long name
  const isle = (name: string, i: number, owner = 'someone') => ({ code: 'ABCD-000' + i, name, seed: 77123 + i * 911, owner, n: i, who: ['Ana', 'Bo', 'Cy', 'Di'].slice(0, i) });
  await page.route('**/api/isles', r => r.fulfill({ json: { ok: true, data: { mine: isle('Coral Hollow', 0), live: [isle('Mango Bay', 1), isle('Driftwood', 2), isle('Pelican Point Harbour', 3), isle('Kelp Key', 4)], friends: [], open: false, max: 4 } } }));
  await page.addInitScript((world) => {
    const own = JSON.parse(localStorage.getItem('th_sess')!).pid; localStorage.setItem('th_world', world!); localStorage.setItem('th_islands', JSON.stringify({ 'ABCD-0000': { code: 'ABCD-0000', name: 'Coral Hollow', seed: 77123, owner: own, created: 1, items: [] } }));
    localStorage.setItem('th_town', JSON.stringify({ v: 1, code: 'ABCD-0000', name: 'Coral Hollow', seed: 77123, owner: own, members: [], civic: {}, at: 5 }));
  }, world);
  await page.reload(); await page.click('#bIsles', { timeout: 60_000 }); await expect.poll(() => names(page)).toEqual(['Coral Hollow', 'Mango Bay', 'Driftwood', 'Pelican Point Harbour', 'Kelp Key']);
  await page.click('#recent .big [data-code]'); await expect(page.locator('.toast', { hasText: 'Four islands are open already' })).toBeVisible();
  // trees and shadows make a picture of hundreds of colours. the plain drawing before it has a handful
  const colours = () => page.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>('#recent canvas')].map(c => { const d = c.getContext('2d')!.getImageData(c.width * .3 | 0, c.height * .3 | 0, c.width * .4 | 0, c.height * .4 | 0).data, s = new Set<number>(); for (let i = 0; i < d.length; i += 16) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size > 150; }));
  await expect.poll(colours, { timeout: 90_000 }).toEqual([true, true, true, true, true]);
  const town = () => page.evaluate(() => (window as any).thDebug.game.island?.code); await expect.poll(town, { timeout: 60_000 }).toBe('ABCD-0000');
  for (const size of [{ width: 667, height: 375 }, { width: 1024, height: 768 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size); await page.waitForTimeout(500); const boxes: { x: number; y: number; width: number; height: number }[] = [];
    for (const b of await page.locator('#recentWrap button:visible').all()) { const q = (await b.boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.width).toBeLessThanOrEqual(size.width); expect(q.y + q.height).toBeLessThanOrEqual(size.height); expect(q.height).toBeGreaterThanOrEqual(43.9); boxes.push(q); }
    expect(boxes.length).toBe(7); for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) expect(a.x + a.width <= b.x + .5 || b.x + b.width <= a.x + .5 || a.y + a.height <= b.y + .5 || b.y + b.height <= a.y + .5).toBe(true); // nothing on top of anything
  }
  await page.screenshot({ path: 'test-results/sea-chart.png' });
  await page.click('#cBack'); await expect(page.locator('#signs')).toBeVisible(); expect(await town()).toBe('ABCD-0000');
  expect(errors).toEqual([]);
});

test('your name in the menu opens the game settings, and they stick', async ({ page }) => {
  const errors = await start(page), sound = page.locator('#setSound');
  await page.click('#bMe'); await expect(page.locator('#bOut')).toBeVisible(); await page.screenshot({ path: 'test-results/menu-account.png' });
  await page.click('#bMeSet'); await expect(page.locator('#mSet')).toBeVisible(); await expect(sound).toBeChecked();
  await expect(page.locator('#mSet [data-go="leave"]')).toBeHidden(); await expect(page.locator('#mSet [data-go="share"]')).toBeHidden(); // there's no island to leave or share
  await page.locator('label:has(#setSound)').click(); await expect(sound).not.toBeChecked(); await page.screenshot({ path: 'test-results/menu-settings.png' });
  await page.locator('#mSet .x').click(); await expect(page.locator('#mSet')).toBeHidden();
  await page.reload(); await page.click('#bMe', { timeout: 60_000 }); await page.click('#bMeSet'); await expect(sound).not.toBeChecked();
  expect(errors).toEqual([]);
});
