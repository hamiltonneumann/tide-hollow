// Building costs coins: prices on the list, paid as something goes up, free again once it's been dug up, and nothing for your own house.
import { expect, test } from '@playwright/test';
import { arrive, D, player } from './fights';
import { findSpot, pick, takeOut } from './permit';
import { PRICES } from '../client/src/core/prices';

test('building costs coins, moving things doesn\'t, and the first things are free', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, ctx, errors } = await player(browser, 'Payer'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o), shot = (n: string) => page.screenshot({ path: `test-results/costs-${n}.png` }), coins = () => D(page, (D) => D.game.P.coins || 0);
  const tile = (k: string) => page.locator(`#buildBox [data-build="${k}"]`), set = (n: number) => D(page, (D, n) => { D.game.P.coins = n; D.renderHUD?.(); }, n), objs = () => D(page, (D) => (D.game.civic.objs || []).map((o: any) => o.k).join());
  const build = async () => { await findSpot(page); await page.keyboard.press('KeyE'); await expect(page.locator('#mHouse')).toBeVisible(); };
  await D(page, (D) => { const P = D.game.P; P.gotKit = P.metThomas = true; P.inv = P.inv.map(() => null); }); await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -8, z: -8 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  // no coins at all, like everybody at first: your house, Thomas's and the dock can still go up
  expect(await coins()).toBe(0); await takeOut(page, 'pcons', false); for (const k of ['house', 'npchome', 'dock']) { await expect(tile(k)).toContainText('Free'); await expect(tile(k)).not.toHaveClass(/shut/); }
  await expect(tile('o_bridge')).toHaveClass(/dear/); await pick(page, 'o_flag'); await expect(page.locator('#bbSay .now')).toContainText(`You need ${PRICES.flag} more coins`); await expect(page.locator('#buildBox')).toBeVisible(); await shot('broke');
  await pick(page, 'house'); await build(); await page.click('#hsYes'); await expect.poll(() => D(page, (D) => !!D.game.houses[D.game.P.id] || Object.keys(D.game.houses).length > 0)).toBe(true); expect(await coins()).toBe(0);
  // enough for one flag and a bit
  await set(PRICES.flag + 4); await expect(tile('o_flag')).not.toHaveClass(/dear/); await shot('list'); await pick(page, 'o_flag'); await build(); await expect(page.locator('#hsYes')).toContainText(String(PRICES.flag)); await shot('confirm');
  await page.click('#hsYes'); await expect.poll(objs).toBe('flag'); expect(await coins()).toBe(4); await expect(page.locator('#buildBox')).toBeVisible(); await expect(tile('o_flag')).toHaveClass(/dear/); // can't pay for another, so back to the list
  // dug up, it goes back up for free, and gives no coins
  // (with Dig up on the same permit, so there's no swapping)
  await D(page, (D) => { const o = D.game.civic.objs[0], m = D.game.me; m.pos.x = o.x - 2; m.pos.z = o.z; m.wx = m.wz = 0; }); await pick(page, 'shovel'); await expect(page.locator('#buildBox')).toBeHidden(); await page.waitForTimeout(2500); await shot('dig');
  await expect(async () => { const at = await D(page, (D) => { const o = D.game.civic.objs[0], v = D.game.me.pos.clone().set(o.x, .4, o.z).project(D.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); await page.mouse.click(at[0], at[1]); await page.getByRole('button', { name: 'Pick it up' }).click({ timeout: 3000 }); }).toPass({ timeout: 60_000 });
  await page.waitForTimeout(300); await page.click('#bBuild'); await expect.poll(objs).toBe(''); await expect(tile('o_flag')).toContainText('Free'); expect(await coins()).toBe(4);
  await pick(page, 'o_flag'); await build(); await page.click('#hsYes'); await expect.poll(objs).toBe('flag'); expect(await coins()).toBe(4); await expect.poll(() => D(page, (D) => D.game.civic.spare.flag || 0)).toBe(0);
  // a path: a coin a square, until they run out
  await page.keyboard.press('KeyQ'); await takeOut(page, 'pbuild', false); await shot('ground'); await expect(tile('shovel')).not.toContainText('Free'); await pick(page, 'path'); await page.waitForTimeout(2500);
  await page.mouse.move(330, 120); await page.mouse.down(); await page.mouse.move(560, 130, { steps: 12 }); await page.mouse.up(); await expect.poll(() => D(page, (D) => D.game.gOv.size)).toBe(4); expect(await coins()).toBe(0); await shot('path');
  // the island says no to an object: the coins come back
  await page.keyboard.press('KeyQ'); await set(50); await takeOut(page, 'pcons', false); await pick(page, 'o_flagpole'); await build();
  await D(page, (D) => { const o = D.game.civic.objs[0], h = D.game.hp; h.x = o.x; h.z = o.z; h.ok = true; document.getElementById('hsYes')!.click(); return D.game.P.coins; }); // on top of the flag, as if a friend had just put it there
  await expect(page.locator('body')).toContainText(`You got your ${PRICES.flagpole} coins back`); expect(await coins()).toBe(50); expect(await objs()).toBe('flag');
  expect(errors).toEqual([]); await ctx.close();
});
