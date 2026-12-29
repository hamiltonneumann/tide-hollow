// The settings button that takes the chat button's place, and windows that close when you tap outside them.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('Settings take the chat button\'s place, and a tap outside closes every window', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Tapper'), hidden = (s: string) => expect(page.locator(s)).toBeHidden(), shown = (s: string) => expect(page.locator(s)).toBeVisible();
  // the menu's cards
  for (const b of ['#bNew', '#bJoin']) { await page.click(b); await shown('#tcard'); await page.mouse.click(200, 200); await hidden('#tcard'); await shown('#bNew'); }
  await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  // chat: the settings sit exactly where its button was
  const at = await page.locator('#bChat').boundingBox(); await page.click('#bChat'); await shown('#chatBar'); await hidden('#bChat');
  await expect.poll(() => page.locator('#bChatSet').boundingBox()).toEqual(at); await page.screenshot({ path: 'test-results/chat-settings.png' });
  await page.click('#bChatSet'); await shown('#mSet'); await hidden('#chatBar'); await hidden('#bChatSet'); await page.mouse.click(5, 200); await hidden('#mSet'); await shown('#bChat');
  await page.click('#bChat'); await page.mouse.click(600, 330); await hidden('#chatBar'); await shown('#bChat'); await hidden('#bChatSet');
  // the bag: a tap outside closes it and swings at nothing, unless it's set to stay open
  await page.evaluate(() => { (window as any).got = 0; document.querySelector('#c')!.addEventListener('pointerdown', () => { (window as any).got++; }); });
  await page.click('#bBag'); await shown('#bag'); await page.mouse.click(600, 200); await hidden('#bag'); expect(await page.evaluate(() => (window as any).got)).toBe(0);
  await page.click('#bBag'); await shown('#bag'); await page.click('#bBag'); await hidden('#bag');
  await D(page, (D) => { D.game.P.set.keepBag = true; }); await page.click('#bBag'); await page.mouse.click(600, 200); await shown('#bag'); await D(page, (D) => { D.game.P.set.keepBag = false; }); await page.click('#bBag'); await hidden('#bag');
  // every window there is
  for (const id of await page.evaluate(() => [...document.querySelectorAll('.modal')].map((m) => m.id))) {
    await page.evaluate((id) => { document.getElementById(id)!.classList.remove('hide'); (window as any).thDebug.game.paused = true; }, id); await page.mouse.click(3, 200); await expect(page.locator('#' + id), id).toBeHidden();
  }
  // a drag that begins inside a window and ends outside leaves it open
  await page.click('#bChat'); await page.click('#bChatSet'); await page.locator('#setAim').scrollIntoViewIfNeeded(); const s = (await page.locator('#setAim').boundingBox())!;
  await page.mouse.move(s.x + 9, s.y + s.height / 2); await page.mouse.down(); await page.mouse.move(3, 200, { steps: 4 }); await page.mouse.up(); await shown('#mSet');
  expect(errors).toEqual([]);
});
