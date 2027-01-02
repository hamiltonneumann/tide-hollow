// Cooking at a campfire: walk up to one, grill what you caught, make a meal from fish and fruit, and eat it there.
import { test, expect } from '@playwright/test';
import { D, arrive, player } from './fights';
import { MEALS } from '../client/src/core/meals';
import { callTrip, camp, landed, publish } from './sail';

test('you can cook fish and make meals at a campfire', async ({ browser }) => {
  test.setTimeout(720_000);
  await publish('e2ecampfire', { ...camp('Campfire Camp'), foes: [], objs: [{ i: 'fire0001', k: 'campfire', x: 5, z: 0, r: 0, s: 1 }, { i: 'fire0002', k: 'pirateflame', x: -8, z: 0, r: 0, s: 1 }] });
  const { page, ctx, errors } = await player(browser, 'Cookie'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await callTrip(page, 'e2ecampfire'); await landed(page, 'Campfire Camp'); await arrive(page);
  const shot = (n: string) => page.screenshot({ path: `test-results/campfire-${n}.png` }), act = page.locator('#act'), box = page.locator('#mCook'), card = (k: string) => box.locator(`[data-card="${k}"]`), go = (n: string) => box.locator('.cfoot').getByRole('button', { name: n });
  const stand = (x: number, z: number) => D(page, (D, [x, z]) => { const m = D.game.me; m.pos.x = x; m.pos.z = z; m.wx = m.wz = 0; m.yaw = Math.PI / 2; }, [x, z]), basket = () => D(page, (D) => D.game.P.fish as Record<string, number>);
  await D(page, (D) => { const P = D.game.P; P.fish = {}; P.eq = null; P.inv = P.inv.map(() => null); P.fruit = 0; });

  // away from it there's nothing to press; beside it there is, even with nothing to cook, and the window says what meals take
  await stand(0, 0); await expect(act).not.toContainText('cook'); await stand(3.4, 0); await expect(act).toContainText('cook'); await expect(page.locator('.atag:not(.hide)')).toHaveText('Cook'); await page.waitForTimeout(4000); await shot('beside');
  await page.keyboard.press('KeyE'); await expect(box).toBeVisible(); await expect(box.locator('.ccard.lack')).toHaveCount(MEALS.length); await card('m:chowder').click(); await expect(box.locator('.cfoot')).toContainText('You need 2 fish and 1 fruit more'); await expect(go('Cook')).toBeDisabled(); await shot('empty');
  await box.locator('[data-close]').click();

  await D(page, (D) => { const P = D.game.P; P.fish = { 'f:sardine': 3, 'f:salmon': 2, 'f:goldcarp': 1 }; P.inv[0] = 'fruit'; P.fruit = 3; P.hp = 40; });
  await page.keyboard.press('KeyE'); await card('f:sardine').click(); await shot('fish'); await go('Cook sardine').click(); await expect(card('f:sardine')).toHaveClass(/hot/); await shot('sizzling');
  await expect(box.locator('.ccard.on')).toHaveAttribute('data-card', 'c:sardine'); expect(await basket()).toMatchObject({ 'f:sardine': 2, 'c:sardine': 1 });
  await card('f:salmon').click(); await go('Cook all 2').click(); await expect.poll(basket).toMatchObject({ 'c:salmon': 2 });
  // closing the window while it sizzles calls it off
  await card('m:chowder').click(); await expect(box.locator('.cfoot')).toContainText('Uses sardine ×2, fruit'); await shot('meal'); await box.evaluate((b) => { b.querySelector<HTMLElement>('.cfoot .btn')!.click(); b.querySelector<HTMLElement>('[data-close]')!.click(); }); /* at once: a slow machine takes a second between two clicks */ await expect(box).toBeHidden(); await page.waitForTimeout(1500); expect((await basket())['f:sardine']).toBe(2);
  await page.keyboard.press('KeyE'); await card('m:chowder').click(); await go('Cook').click(); await expect.poll(basket).toEqual({ 'f:goldcarp': 1, 'c:sardine': 1, 'c:salmon': 2, 'm:chowder': 1 });
  expect(await D(page, (D) => D.game.P.fruit)).toBe(2); await shot('made');
  const hp = await D(page, (D) => D.game.P.hp); await go('Eat').click(); await expect.poll(() => D(page, (D) => D.game.P.hp)).toBeGreaterThan(hp); expect((await basket())['m:chowder']).toBeUndefined();
  // the last of your fruit leaves your bag
  await card('m:bakedfruit').click(); await go('Cook').click(); await expect.poll(basket).toMatchObject({ 'm:bakedfruit': 1 }); expect(await D(page, (D) => [D.game.P.fruit, D.game.P.inv.includes('fruit')])).toEqual([0, false]);
  await box.locator('[data-close]').click();
  await stand(-6.2, 0); await expect(act).toContainText('cook'); await shot('bonfire');
  // tapping the fire itself does the same
  const tag = (await page.locator('.atag:not(.hide)').boundingBox())!; await page.mouse.click(tag.x + tag.width / 2, tag.y + tag.height + 45); await expect(box).toBeVisible(); await box.locator('[data-close]').click();
  // what you made is in your basket for later
  await page.click('#bBag'); await page.locator('#bag [data-item="basket"]').click(); await expect(page.locator('#mFish [data-card="m:bakedfruit"]')).toBeVisible(); await shot('basket');
  expect(errors).toEqual([]); await ctx.close();
});
