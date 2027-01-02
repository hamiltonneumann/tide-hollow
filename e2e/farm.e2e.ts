// Farming at home: build a garden bed and a campfire, plant carrots, water them as they get thirsty, pick them, and cook with them. A friend sees what grows.
import { test, expect } from '@playwright/test';
import { D, arrive, player } from './fights';
import { findSpot, pick, takeOut } from './permit';
import { CROP_BY } from '../client/src/core/farm';

test('You can plant, water, pick and cook what you grow', async ({ browser }) => {
  test.setTimeout(1_200_000); const q = CROP_BY.carrot;
  const { page, ctx, errors } = await player(browser, 'Farmer'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const act = page.locator('#act'), shot = (n: string) => page.screenshot({ path: `test-results/farm-${n}.png` }), code = await D(page, (D) => D.game.island.code);
  const beside = (k: string) => D(page, (D, k) => { const o = D.game.objList.find((e: any) => e.d.k === k).d, m = D.game.me; m.pos.x = o.x; m.pos.z = o.z + 1.35; m.wx = m.wz = 0; m.yaw = Math.PI; }, k), mine = () => D(page, (D) => ({ ...D.game.P.fish }) as Record<string, number>), kinds = () => D(page, (D) => (D.game.civic.objs || []).map((o: any) => o.k).sort().join());
  // both go up from the construction permit
  await D(page, (D) => { D.game.P.fish = {}; });
  for (const [k, now] of [['o_plot', 'plot'], ['o_campfire', 'campfire,plot']]) { await takeOut(page, 'pcons'); await pick(page, k); await findSpot(page); if (k === 'o_plot') await shot('placing'); await D(page, (D) => { const h = D.game.hp; if (!h.ok) throw new Error(h.why); document.getElementById('hsYes')!.click(); }); await expect.poll(kinds).toBe(now); }
  await page.waitForTimeout(500); await page.keyboard.press('KeyQ'); await expect.poll(() => D(page, (D) => D.game.P.eq || '')).toBe(''); await D(page, (D) => { D.game.P.coins = 50; }); // the permit put away
  // seeds cost coins, once they're in the ground
  await expect(async () => { await beside('plot'); await expect(act).toContainText('plant something', { timeout: 2000 }); await expect(page.locator('.atag:not(.hide)')).toHaveText('Plant', { timeout: 2000 }); }).toPass({ timeout: 60_000 }); await page.keyboard.press('KeyE');
  const seeds = page.locator('#mSeeds'); await expect(seeds).toBeVisible(); await shot('seeds'); await seeds.locator('[data-card="carrot"]').click(); await seeds.getByRole('button', { name: 'Plant for' }).click();
  await expect.poll(() => D(page, (D) => D.game.P.coins)).toBe(50 - q.seed);
  for (let i = 0; i < q.waters; i++) { await expect(act).toContainText('water the carrots', { timeout: q.mins * 6e4 + 60_000 }); if (!i) await shot('thirsty'); await page.keyboard.press('KeyE'); await expect(act).toContainText('look at the carrots'); }
  // a friend sees it growing
  const b = await player(browser, 'Friend'); await b.page.click('#bIsles'); await b.page.click(`[data-code=\"${code}\"]`); await arrive(b.page); expect(await D(b.page, (D) => D.game.civic.objs.find((o: any) => o.k === 'plot').crop.k)).toBe('carrot'); await b.ctx.close();
  await expect(act).toContainText('pick the carrots', { timeout: q.mins * 6e4 + 60_000 }); await shot('ripe'); await page.keyboard.press('KeyE'); await expect.poll(mine).toEqual({ 'v:carrot': q.gives }); await expect(act).toContainText('plant something');
  // into the pot
  await D(page, (D) => { D.game.P.fish['v:tomato'] = 1; }); await beside('campfire'); await expect(act).toContainText('cook'); await page.keyboard.press('KeyE'); const pan = page.locator('#mCook'); await pan.locator('[data-card="m:gardensoup"]').click(); await shot('cook'); await pan.locator('.cfoot').getByRole('button', { name: 'Cook' }).click();
  await expect.poll(mine).toEqual({ 'v:carrot': q.gives - 2, 'm:gardensoup': 1 });
  expect(errors).toEqual([]); await ctx.close();
});
