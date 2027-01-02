// Worlds that open at a level: the padlocks on Sailor Sam's list, the room server turning down a trip, and sailing there once you're ready.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';
import { befriend, call, isle, landed, pickPlace, publish, stand } from './sail';

test('a world stays locked on Sam\'s list until you reach its level', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Climber'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2elockhi', { ...isle('Far Peaks'), lv: 6 }); await publish('e2elocklo', { ...isle('Near Cove'), lv: 3 }); await publish('e2elockno', isle('First Shore'));
  const list = page.locator('#sailList'), row = (id: string) => list.locator(`[data-sail="${id}"]`), shut = (id: string) => list.locator(`[data-shut="${id}"]`);
  const talk = () => expect(async () => { if (!await list.isVisible()) await page.keyboard.press('KeyE'); await expect(list).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 40_000 });
  const level = (shown: number) => D(page, (D, l) => { D.game.P.level = l + 1; D.NET.stats(); }, shown);
  await befriend(page); await stand(page, 'deck'); await level(1); await talk();

  // the open one can be picked; the others say when they unlock, easiest first
  await expect(row('e2elockno')).toBeVisible(); await expect(shut('e2elocklo')).toContainText('Unlocks at level 3'); await expect(shut('e2elockhi')).toContainText('Unlocks at level 6');
  expect(await list.locator('b').allTextContents()).toEqual(expect.arrayContaining(['First Shore', 'Near Cove', 'Far Peaks']));
  const order = (await list.locator('b').allTextContents()); expect(order.indexOf('Near Cove')).toBeLessThan(order.indexOf('Far Peaks'));
  await page.waitForTimeout(1200); await page.screenshot({ path: 'test-results/worldlocks-list.png' });
  await shut('e2elocklo').click(); await expect(page.locator('#bubble')).toContainText('Come back at level 3'); await expect(list).toBeVisible(); await page.waitForTimeout(800); await page.screenshot({ path: 'test-results/worldlocks-tapped.png' });

  // asking the server straight away doesn't get round it
  await D(page, (D) => D.NET.send({ t: 'sail', op: 'call', area: 'e2elocklo' })); await expect(page.locator('#toasts')).toContainText('higher level'); expect(await D(page, (D) => D.AREA.on)).toBe(false);

  // at its level it opens, and only that one
  await page.locator('#bubble .noAns').click(); await expect(list).toBeHidden(); await level(3); await talk(); await expect(row('e2elocklo')).toBeVisible(); await expect(shut('e2elockhi')).toContainText('Unlocks at level 6');
  await pickPlace(page, '[data-sail="e2elocklo"]'); await landed(page, 'Near Cove');
  expect(errors).toEqual([]); await ctx.close();
});

test('the world maker sets the level a world opens at', async ({ browser }) => {
  const { data } = await call('/api/login', { guest_id: 'p_e2emaker', epoch: 3 }); await call('/api/profile', { token: data.token, username: 'Builder' });
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } }), page = await ctx.newPage();
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.addInitScript((s) => { localStorage.setItem('th_world', '3'); localStorage.setItem('th_sess', JSON.stringify(s)); }, { pid: data.player_id, token: data.token, username: 'Builder', google: false });
  await page.goto('/?debug'); await page.click('#bIsles'); await page.click('#cMaker'); await page.locator('.mkst button', { hasText: 'Blank' }).click(); await expect(page.locator('#mkRail')).toBeVisible();
  await page.locator('button.nm').click(); const s = page.locator('label.mkr', { hasText: 'Opens at level' }); await expect(s.locator('output')).toHaveText('Open to everyone');
  await s.locator('input').fill('7'); await expect(s.locator('output')).toHaveText('7'); await s.scrollIntoViewIfNeeded(); await page.screenshot({ path: 'test-results/worldlocks-maker.png' });
  expect(await page.evaluate(() => (window as any).thMaker.packed().lv)).toBe(7); await ctx.close();
});
