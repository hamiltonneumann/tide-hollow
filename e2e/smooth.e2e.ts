// Walking behind trees: they turn see-through without the graphics chip having to be given anything new, which froze the game for a frame or two each time.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';

test('A tree in front of you turns see-through without a freeze', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Walker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await page.waitForTimeout(1500);
  await page.evaluate(() => { const P = WebGL2RenderingContext.prototype, was = P.linkProgram; (window as any).__made = 0; (window as any).__had = (window as any).thDebug.stage.R.info.programs.map((p: any) => p.cacheKey); P.linkProgram = function (p) { (window as any).__made++; return was.call(this, p); }; });
  const faded = (i: number) => D(page, (D, i) => { let n = 0; D.game.trees[i].g.traverse((o: any) => { if (o.isMesh && [o.material].flat()[0].opacity < .9) n++; }); return n; }, i);
  // one with leaves and one without, twice each: the second time used to be as slow as the first
  const trees = await D(page, (D) => [D.game.trees.findIndex((t: any) => t.lod), D.game.trees.findIndex((t: any) => !t.lod)].filter((i: number) => i >= 0)); expect(trees.length).toBeGreaterThan(0);
  for (const i of [...trees, ...trees]) {
    await expect(async () => { await D(page, (D, i) => { const t = D.game.trees[i], m = D.game.me, c = D.cam.position, d = Math.hypot(m.pos.x - c.x, m.pos.z - c.z) || 1; m.pos.x = t.x + (m.pos.x - c.x) / d * 1.6; m.pos.z = t.z + (m.pos.z - c.z) / d * 1.6; m.wx = m.wz = 0; }, i); await expect.poll(() => faded(i), { timeout: 6000 }).toBeGreaterThan(0); }).toPass({ timeout: 90_000 });
    // and out to where it's 10 steps ahead: the middle of the island won't do, because this tree may stand right there
    await D(page, (D, i) => { const t = D.game.trees[i], m = D.game.me, c = D.cam.position, d = Math.hypot(m.pos.x - c.x, m.pos.z - c.z) || 1, x = t.x - (m.pos.x - c.x) / d * 10, z = t.z - (m.pos.z - c.z) / d * 10; m.pos.x = x; m.pos.z = z; m.wx = m.wz = 0; }, i); await expect.poll(() => faded(i), { timeout: 60_000 }).toBe(0);
  }
  const fresh = await page.evaluate(() => (window as any).thDebug.stage.R.info.programs.filter((p: any) => !(window as any).__had.includes(p.cacheKey)).map((p: any) => p.name + ' ' + p.cacheKey.slice(0, 300) + ' … ' + p.cacheKey.slice(-160)));
  expect(await page.evaluate(() => (window as any).__made), 'made on the way: ' + fresh.join('\n')).toBe(0); expect(errors).toEqual([]); await ctx.close();
});

test('The pirate ship is ready to draw before you ever see it', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Lookout'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  // three.js listens for a shape being thrown away from the moment it has sent it to the graphics chip
  const waiting = await D(page, (D) => { let all = 0, unsent = 0; D.MOOR.rig.parent.traverse((o: any) => { if (o.isMesh) { all++; if (!o.geometry._listeners?.dispose?.length) unsent++; } }); return { all, unsent }; });
  expect(waiting.all).toBeGreaterThan(5); expect(waiting.unsent).toBe(0); expect(errors).toEqual([]); await ctx.close();
});
