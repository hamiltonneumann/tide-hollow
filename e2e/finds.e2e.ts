// Little treasures on a home island: things washed up on the beach, others in the woods, lying there until you reach down for them.
import { test, expect } from '@playwright/test';

test('seashells and the like lie on the beach, and only the action button picks one up', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort()); await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Comber', { timeout: 150_000 }); await page.keyboard.press('Enter');
  await page.click('#bNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 });
  const near = () => page.evaluate(() => (window as any).thDebug.findsNear() as { k: string; x: number; z: number; on: string }[]);
  const go = (x: number, z: number) => page.evaluate(([x, z]) => { const m = (window as any).thDebug.game.me; m.pos.x = x; m.pos.z = z; m.wx = m.wz = 0; }, [x, z]);
  await go(0, 0); await expect.poll(async () => (await near()).length, { timeout: 60_000 }).toBeGreaterThan(4);
  const all = await near(), sea = ['t:shell', 't:seastar', 't:float', 't:bottle', 't:pearl'];
  for (const f of all) expect(sea.includes(f.k) ? f.on : 'inland', f.k).toBe(sea.includes(f.k) ? 'beach' : 'inland');
  const one = all.find((f) => sea.includes(f.k))!; expect(one).toBeTruthy();
  const have = () => page.evaluate((k) => (window as any).thDebug.game.P.finds?.[k] || 0, one.k), had = await have();
  // walking onto it isn't enough: it waits for the action button
  await go(one.x, one.z); await expect(page.locator('#act')).toContainText('pick up', { timeout: 60_000 }); const t = () => page.evaluate(() => (window as any).thDebug.game.T), t0 = await t(); await expect.poll(async () => await t() - t0, { timeout: 60_000 }).toBeGreaterThan(1); expect(await have()).toBe(had);
  await page.keyboard.press('KeyE'); await expect.poll(have, { timeout: 60_000 }).toBe(had + 1);
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.P.xp)).toBeGreaterThan(3); // a treasure is worth some XP
  expect((await near()).some((f) => Math.hypot(f.x - one.x, f.z - one.z) < .1)).toBe(false);
  expect(errors).toEqual([]);
});
