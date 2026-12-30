// Arrows: the first bow brings two packs, each shot uses one, an empty pack leaves the bag, and without any there's no shot.
import { test, expect } from '@playwright/test';
import { D, player, arrive, step } from './fights';

test('a bow uses up arrows, and stops when they run out', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, ctx, errors } = await player(browser, 'Fletch'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  const packs = () => D(page, (D) => { const P = D.game.P; return [P.inv.filter((k: string) => k === 'arrows').length, P.shot | 0].join(); });
  const shoot = async () => { await D(page, (D) => { D.ME.en = 100; D.ME.tired = false; }); await D(page, (D) => { D.ME.bowT = 0; (window as any).pull0 = D.game.T; }); await page.keyboard.down('KeyE'); await step(page, `return D.ME.bowT > .4 || !D.ME.aiming && D.game.T > window.pull0 + .3`); await page.keyboard.up('KeyE'); await step(page, `return !D.ME.aiming`); };
  await D(page, (D) => { const P = D.game.P; P.pack = 'brown'; P.inv[0] = 'bow'; P.quiver = false; P.eq = 'bow'; });
  await expect.poll(packs).toBe('2,0'); await expect(page.locator('#ckWn')).toHaveText('Bow ×12');
  await shoot(); await expect.poll(packs).toBe('2,1'); await expect(page.locator('#ckWn')).toHaveText('Bow ×11');
  await page.click('#bBag'); await expect(page.locator('#bag [data-item="arrows"] .cnt')).toHaveText(['5', '6']); await page.screenshot({ path: 'test-results/arrows-bag.png' });
  // a full pack is the one that's dropped, then the open one, and both come back as they were
  await D(page, (D) => { D.dropItem(D.game.P.inv.indexOf('arrows')); }); expect(await packs()).toBe('1,1');
  await D(page, (D) => { D.dropItem(D.game.P.inv.indexOf('arrows')); }); expect(await packs()).toBe('0,0'); expect(await D(page, (D) => D.game.drops.filter((d: any) => d.k === 'arrows').map((d: any) => d.u | 0))).toEqual([0, 1]);
  await step(page, `return true`); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/arrows-ground.png' });
  const said = expect(page.locator('body')).toContainText('out of arrows', { timeout: 90_000 }); await shoot(); expect(await packs()).toBe('0,0'); await said; // it's gone again in a moment, so watch for it from before the shot
  await D(page, (D) => { D.takeItem('arrows', 5); }); expect(await packs()).toBe('1,5'); await shoot(); await expect.poll(packs).toBe('0,0');
  // with a full bag, a pack with some gone is still picked up when its arrows fit in the open one, and a whole one isn't
  const full = async (u: number) => {
    const old = await D(page, (D, u) => { const P = D.game.P; P.pack = null; P.inv[1] = 'arrows'; P.shot = u; const had = D.game.drops.map((d: any) => d.id); D.dropItem(1); return had; }, u) as string[];
    await expect.poll(() => D(page, (D, had) => D.game.drops.filter((d: any) => !had.includes(d.id)).length, old)).toBe(1);
    await D(page, (D, had) => { const P = D.game.P; for (let i = 0; i < 6; i++) P.inv[i] ||= 'sword'; /* your pockets, with no backpack on */ P.inv[1] = 'arrows'; P.shot = 4; D.pickUp(D.game.drops.find((d: any) => !had.includes(d.id))); }, old);
  };
  await full(3); await expect.poll(() => D(page, (D) => D.game.P.shot)).toBe(1); await full(0); await page.waitForTimeout(500); expect(await D(page, (D) => D.game.P.shot)).toBe(4);
  expect(errors).toEqual([]); await ctx.close();
});
