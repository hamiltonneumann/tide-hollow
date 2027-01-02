// Things on the ground glow in the colour of their rarity, and from Uncommon up a beam stands over them.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('dropped things glow by rarity', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Glow'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const lit = () => D(page, (D) => D.dropsLit()), programs = () => D(page, (D) => D.stage.R.info.programs.length); expect(await lit()).toBe(0);
  // what a thing's rarity is: a weapon's upgrades, a backpack's or a pole's own, and nothing for the rest
  const had = await programs(); await D(page, (D) => { const m = D.game.me.pos; [['sword', 0], ['sword', 1], ['katana', 2], ['bow', 3], ['titanpack', 0], ['map', 0]].forEach(([k, lv], i) => D.addDrop({ id: 'glow' + i, k, lv, x: m.x - 4 + i * 1.6, z: m.z - 3 })); });
  expect(await D(page, (D) => D.game.drops.map((d: any) => d.rk).join())).toBe('0,1,2,3,3,0'); await expect.poll(lit).toBe(6);
  await page.waitForTimeout(700); await page.screenshot({ path: 'test-results/drops.png' });
  // the light's program was made with the place, so the first drop doesn't stop the game to make it
  expect(await D(page, (D) => D.stage.R.info.programs.filter((p: any) => /aKind/.test(D.stage.R.getContext().getShaderSource(p.vertexShader))).length)).toBe(1); console.log('programs', had, await programs());
  // picked up, its light goes with it; one about to wash away blinks along with its light
  await D(page, (D) => { D.game.drops.find((d: any) => d.id === 'glow1').exp = performance.now() - 1; }); await expect.poll(lit).toBe(5);
  expect(errors).toEqual([]);
});
