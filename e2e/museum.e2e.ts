// The museum: built from the permit, walked into, something given at the desk and at a stand, and a friend sees it there.
import { test, expect } from '@playwright/test';
import { D, arrive, player } from './fights';
import { findSpot, pick, takeOut } from './permit';
import { EXHIBITS } from '../client/src/core/museum';

test('the museum: built, filled up, and a friend sees it', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, ctx, errors } = await player(browser, 'Curator'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const act = page.locator('#act'), shot = (n: string) => page.screenshot({ path: `test-results/museum-${n}.png` }), code = await D(page, (D) => D.game.island.code), send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o);
  await send({ t: 'museum', k: 'f:salmon' }); // nowhere to put it yet
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true); await D(page, (D) => { D.game.P.level = 9; });
  await takeOut(page, 'pcons'); await pick(page, 'museum'); await findSpot(page); await page.keyboard.press('KeyE'); await expect(page.locator('#mHouse')).toContainText('Build the museum here?'); await page.locator('#hsYes').click(); await expect.poll(() => D(page, (D) => !!D.game.npcHouses.museum)).toBe(true);
  const front = (p: typeof page, out: number) => D(p, (D, o) => { const g = D.game, h = g.npcHouses.museum; g.P.eq = null; g.me.pos.x = h.x + Math.sin(h.rot) * o; g.me.pos.z = h.z + Math.cos(h.rot) * o; g.me.wx = g.me.wz = 0; }, out);
  const enter = (p: typeof page) => expect(async () => { if (await D(p, (D) => D.game.indoor?.h.npc) !== 'museum') { await front(p, 2.6); await expect(p.locator('#act')).toContainText('enter the museum', { timeout: 5000 }); await p.keyboard.press('KeyE'); } await expect.poll(() => D(p, (D) => D.game.indoor?.h.npc), { timeout: 10_000 }).toBe('museum'); }).toPass({ timeout: 120_000 });
  await front(page, 5.5); await page.waitForTimeout(2500); await shot('outside'); await enter(page); await page.waitForTimeout(3000); await shot('hall');
  const at = (x: number, z: number, says: string) => expect(async () => { await D(page, (D, [x, z]) => { const m = D.game.me; m.pos.x = 1600 + x; m.pos.z = z; m.wx = m.wz = 0; m.yaw = Math.PI; }, [x, z]); await expect(act).toContainText(says, { timeout: 4000 }); }).toPass({ timeout: 60_000 });
  // at the desk: only what it hasn't got, and it leaves your bag
  await D(page, (D) => { D.game.P.fish = { 'f:salmon': 2, 'c:koi': 1, 'f:tuna': 1 }; D.game.P.finds = { 't:shell': 3 }; }); await at(0, -.7, 'donate to the museum'); await page.keyboard.press('KeyE'); const box = page.locator('#mMuseum'); await expect(box.locator('.ccard')).toHaveCount(3); await shot('desk');
  await box.locator('[data-card="f:salmon"]').click(); await box.getByRole('button', { name: 'Donate' }).click(); await expect(box.locator('.ccard')).toHaveCount(2); await expect.poll(() => D(page, (D) => D.game.P.fish)).toEqual({ 'f:salmon': 1, 'c:koi': 1, 'f:tuna': 1 }); await page.keyboard.press('Escape'); if (await box.isVisible()) await box.locator('.x').click();
  // at a stand
  await at(-11.3, -3.3, 'donate your seashell'); await page.keyboard.press('KeyE'); await expect.poll(() => D(page, (D) => D.game.P.finds)).toEqual({ 't:shell': 2 }); await expect(act).toContainText('look at the seashell');
  // and the rest, for the picture
  for (const k of EXHIBITS) await send({ t: 'museum', k }); await expect.poll(() => D(page, (D) => D.museum().length), { timeout: 60_000 }).toBe(EXHIBITS.length);
  for (const [n, x] of [['relics', -16], ['nature', -8], ['rivers', 8], ['ocean', 16]] as const) { await D(page, (D, x) => { D.game.me.pos.x = 1600 + x; D.game.me.pos.z = 2.6; }, x); await page.waitForTimeout(3500); await shot(n); }
  const b = await player(browser, 'Friend'); await b.page.click('#bIsles'); await b.page.click(`[data-code=\"${code}\"]`); await arrive(b.page); await enter(b.page); expect(await D(b.page, (D) => D.museum().length)).toBe(EXHIBITS.length); expect(await D(b.page, (D) => D.game.civic.museum['f:salmon'].n)).toBe('Curator');
  await expect.poll(() => D(b.page, (D) => Math.round(D.game.bots[0]?.pos.x / 100))).toBe(16); // and the two of you are in the same room
  expect([...errors, ...b.errors]).toEqual([]); await b.ctx.close(); await ctx.close();
});
