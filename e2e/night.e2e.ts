// After dark: fireflies come out around you, and lamps light the ground. And the camera leaves you alone while you stand on the dock.
import { test, expect } from '@playwright/test';
import { stand } from './sail';

test('fireflies come out at night, not by day or in the rain, and the camera holds still on the dock', async ({ browser }) => {
  test.setTimeout(720_000); // two and a half minutes on a quick machine, over four on GitHub's slowest
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort()); await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Nightowl', { timeout: 60_000 }); await page.keyboard.press('Enter');
  await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 });
  // the island's clock and rain, held where the test wants them; counted from the true hour, as the one last drawn can be out of date on a slow machine
  const sky = (hour: number, rain: number) => page.evaluate(([h, r]) => { const D = (window as any).thDebug, w = window as any; clearInterval(w.hold); w.hour ??= Math.floor(D.TOD.hr) - D.TOD.shift; D.TOD.shift = h - w.hour; w.hold = setInterval(() => { D.WX.k.r = r; }, 10); }, [hour, rain]);
  const flies = () => page.evaluate(() => (window as any).thDebug.fireflies());
  await page.evaluate(() => { const m = (window as any).thDebug.game.me; m.pos.x = m.pos.z = 0; m.wx = m.wz = 0; });
  await sky(12, 0); await expect.poll(async () => (await flies()).out, { timeout: 60_000 }).toBe(0);
  await sky(23, 0); await expect.poll(async () => (await flies()).out, { timeout: 60_000 }).toBeGreaterThan(25); await expect.poll(async () => (await flies()).lit, { timeout: 60_000 }).toBeGreaterThan(4);
  await page.screenshot({ path: 'test-results/fireflies.png' });
  // a lamp post lights the ground around it, by night only
  const lit = () => page.evaluate(() => (window as any).thDebug.lampsLit()), none = await lit();
  await page.evaluate(() => { const D = (window as any).thDebug, m = D.game.me; for (const [x, z] of [[4, 0], [-4, 2], [2, 5]]) D.NET.send({ t: 'obj', op: 'add', id: 'otest' + x + z + 'abc', k: 'lamp', x: m.pos.x + x, z: m.pos.z + z, rot: 0, c: '#3a2342' }); });
  await expect.poll(lit, { timeout: 60_000 }).toBeGreaterThan(none); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/lamps.png' });
  await sky(23, 1); await expect.poll(async () => (await flies()).out, { timeout: 90_000 }).toBe(0);
  // standing on the dock: where the camera is, from you, doesn't change
  await sky(12, 0); await expect.poll(lit, { timeout: 60_000 }).toBe(0); await stand(page, 'dock'); const from = () => page.evaluate(() => { const D = (window as any).thDebug, p = D.game.me.pos, c = D.cam.position; return [c.x - p.x, c.y - p.y, c.z - p.z]; });
  // let it catch up with the jump to the dock first, by the game's own clock: on a slow machine two looks can land on the same frame, and it seems still before it has moved
  const t = () => page.evaluate(() => (window as any).thDebug.game.T), pass = async (s: number) => { const t0 = await t(); await expect.poll(async () => await t() - t0, { timeout: 90_000 }).toBeGreaterThan(s); };
  await pass(3); const was = await from(); await pass(5);
  const now = await from(); expect(Math.hypot(...now.map((v, i) => v - was[i]))).toBeLessThan(.15);
  expect(errors).toEqual([]); await ctx.close();
});
