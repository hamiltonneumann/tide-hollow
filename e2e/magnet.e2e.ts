// Coins and XP hop out and fly to you, and keep up with you when you run off.
import { test, expect } from '@playwright/test';
import { D, player, arrive, frames } from './fights';
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('coins and XP fly to you, even while you run away', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Magnet'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);

  // out of reach they lie where they fell
  await D(page, (D) => { const m = D.game.me.pos; D.game.P.coins = 0; D.game.P.xp = 0; D.spawnCoins(m.x + 14, m.y + 1, m.z, 3); }); const t0 = await D(page, (D) => D.game.T);
  await frames(page, new Function('D', `return D.game.T > ${t0} + 1.5`) as any); expect(await D(page, (D) => [D.orbs.length, D.game.P.coins].join())).toBe('3,0');
  await D(page, (D) => { for (const o of D.orbs) o.g.parent.remove(o.g); D.orbs.length = 0; });

  // a dozen coins and five XP shards, stopped in mid-air for a picture (the game's clock runs on while it's paused, so this lot isn't timed)
  const spill = () => D(page, (D) => { const m = D.game.me.pos; D.spawnCoins(m.x + 1.5, m.y + 1, m.z + 1, 12); D.spawnShards(m.x + 1.5, m.y + 1, m.z + 1, 20); D.t0 = D.game.T; });
  await spill(); await frames(page, (D) => D.orbs.filter((o: any) => (o.fly || o.dart) && (o.fly || o.dart).t / (o.fly || o.dart).T > .4).length > 3 && (D.game.paused = true)); await page.screenshot({ path: 'test-results/magnet.png' }); await D(page, (D) => { D.game.paused = false; });
  await frames(page, (D) => !D.orbs.length); expect(await D(page, (D) => [D.game.P.coins, D.game.P.xp].join())).toBe('12,20');

  // the same again without stopping: all of it is in well before two seconds are up
  await D(page, (D) => { D.game.P.coins = 0; D.game.P.xp = 0; }); await spill(); const took = await frames(page, (D) => !D.orbs.length && D.game.T - D.t0); console.log('all in after', took, 'game seconds'); expect(took).toBeLessThan(2);
  expect(await D(page, (D) => [D.game.P.coins, D.game.P.xp].join())).toBe('12,20');

  // running faster than anyone can doesn't shake them off once they're on their way
  await D(page, (D) => { const m = D.game.me.pos; D.spawnCoins(m.x + 2, m.y + 1, m.z, 6); }); await frames(page, (D) => D.orbs.length > 0 && D.orbs.every((o: any) => o.fly));
  await frames(page, (D) => { D.game.me.pos.x -= .4; return !D.orbs.length; }, 20_000); expect(await D(page, (D) => D.game.P.coins)).toBe(18);
  expect(errors).toEqual([]);
});
