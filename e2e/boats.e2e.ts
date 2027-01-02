// A boat on land stays where it is, whatever you push. One in the water sails.
import { test, expect } from '@playwright/test';
import { befriend, callTrip, isle, landed, publish } from './sail';

test('boats drive on water, and not on land', async ({ browser }) => {
  test.setTimeout(720_000);
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort()); await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Skipper', { timeout: 120_000 }); await page.keyboard.press('Enter');
  await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 });
  await publish('e2eboats', { ...isle('Boat Bay'), foes: [], objs: [{ i: 'dryboat', k: 'rowboat', x: 6, z: 0 }, { i: 'wetboat', k: 'rowboat', x: -44, z: -44 }] });
  await befriend(page); await callTrip(page, 'e2eboats'); await landed(page, 'Boat Bay');
  const boat = (id: string) => page.evaluate((id) => { const b = (window as any).thBoats.get(id); return b && { x: b.x, z: b.z, r: b.r, in: b.who.length }; }, id);
  const board = async (id: string) => {
    await expect.poll(async () => !!(await boat(id)), { timeout: 60_000 }).toBe(true);
    await expect(async () => { await page.evaluate((id) => { const b = (window as any).thBoats.get(id), m = (window as any).thDebug.game.me; m.pos.x = b.x + 1.3; m.pos.z = b.z; m.wx = m.wz = 0; }, id); await page.keyboard.press('KeyE'); await expect.poll(async () => (await boat(id)).in, { timeout: 3000 }).toBe(1); }).toPass({ timeout: 60_000 });
  };
  const push = async (key: string) => { await page.keyboard.down(key); await page.waitForTimeout(4000); await page.keyboard.up(key); };
  await board('dryboat'); const was = await boat('dryboat'); for (const k of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) await push(k);
  expect(await boat('dryboat')).toEqual(was);
  await page.waitForTimeout(600); await page.keyboard.press('Space'); await expect.poll(async () => (await boat('dryboat')).in, { timeout: 20_000 }).toBe(0); // and you can still get out
  await board('wetboat'); const at = await boat('wetboat'), far = async () => { const b = await boat('wetboat'); return Math.hypot(b.x - at.x, b.z - at.z); };
  await expect(async () => { for (const k of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) { await push(k); if (await far() > 1) break; } expect(await far()).toBeGreaterThan(1); }).toPass({ timeout: 120_000 });
  expect(errors).toEqual([]); await ctx.close();
});
