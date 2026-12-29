// Arrows: the first bow brings two packs, each shot uses one, an empty pack leaves the bag, and without any there's no shot.
import { test, expect } from '@playwright/test';
import { D, player, arrive, step } from './fights';

test('a bow uses up arrows, and stops when they run out', async ({ browser }) => {
  test.setTimeout(300_000);
  const { page, ctx, errors } = await player(browser, 'Fletch'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  const packs = () => D(page, (D) => { const P = D.game.P; return [P.inv.filter((k: string) => k === 'arrows').length, P.shot | 0].join(); });
  const shoot = async () => { await D(page, (D) => { D.ME.en = 100; D.ME.tired = false; }); await page.keyboard.down('KeyE'); await step(page, `return D.ME.bowT > .4 || !D.ME.aiming`); await page.keyboard.up('KeyE'); await step(page, `return !D.ME.aiming`); };
  await D(page, (D) => { const P = D.game.P; P.pack = 'brown'; P.inv[0] = 'bow'; P.quiver = false; P.eq = 'bow'; });
  await expect.poll(packs).toBe('2,0'); await expect(page.locator('#ckWn')).toHaveText('Bow ×12');
  await shoot(); await expect.poll(packs).toBe('2,1'); await expect(page.locator('#ckWn')).toHaveText('Bow ×11');
  await page.click('#bBag'); await expect(page.locator('#bag [data-item="arrows"] .cnt')).toHaveText(['5', '6']); await page.screenshot({ path: 'test-results/arrows-bag.png' });
  // a full pack is the one that's dropped, then the open one, and both come back as they were
  await D(page, (D) => { D.dropItem(D.game.P.inv.indexOf('arrows')); }); expect(await packs()).toBe('1,1');
  await D(page, (D) => { D.dropItem(D.game.P.inv.indexOf('arrows')); }); expect(await packs()).toBe('0,0'); expect(await D(page, (D) => D.game.drops.filter((d: any) => d.k === 'arrows').map((d: any) => d.u | 0))).toEqual([0, 1]);
  await step(page, `return true`); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/arrows-ground.png' });
  await shoot(); expect(await packs()).toBe('0,0'); await expect(page.locator('body')).toContainText('out of arrows');
  await D(page, (D) => { D.takeItem('arrows', 5); }); expect(await packs()).toBe('1,5'); await shoot(); await expect.poll(packs).toBe('0,0');
  expect(errors).toEqual([]); await ctx.close();
});
