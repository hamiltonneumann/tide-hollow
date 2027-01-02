// Weapon rarity: a blacksmith takes a sword from common to rare for coins and crystals, its colour shows everywhere, it keeps its level when
// dropped and picked up again, it's greyed out where weapons aren't allowed, and tough enemies carry better weapons and hit harder with them.
import { test, expect } from '@playwright/test';
import { callTrip, landed, publish } from './sail';

test('a blacksmith takes a sword as far as rare, and enemies carry rare ones too', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Smithy'); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  await publish('e2erarity', { name: 'Forge Field', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, foes: [{ i: 'toughfoe1', k: 'sword', n: 8, rad: 3, hp: 600, walk: 0, see: 2, x: 22, z: 22 }], zones: [{ i: 'calmzone1', x: -22, z: -22, rad: 8, k: 'peace', text: '' }], objs: [], npcs: [{ i: 'smithy001', x: 0, z: 2, name: 'Ida', app: {}, say: ['Hot work!'], act: 'stand', work: { job: 'smith', wares: [], up: 60, upMax: 3 } }] });
  await callTrip(page, 'e2erarity'); await landed(page, 'Forge Field');
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>;
  await game((g) => { g.P.inv[0] = 'sword'; g.P.inv[1] = null; g.P.up = {}; g.P.eq = null; g.P.coins = 500; g.me.pos.set(0, g.me.pos.y, .6); });
  const shop = page.locator('#mShop'), row = shop.locator('.shbig'), slot = page.locator('#bag [data-item="sword"]');
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(shop).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
  // each step costs coins and crystals, the second far more than the first, and Rare is as far as a blacksmith goes
  const reopen = async () => { await shop.locator('[data-close]').click(); await expect(async () => { await page.keyboard.press('KeyE'); await expect(shop).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 }); };
  await expect(row).toContainText('Makes it Uncommon'); await expect(row).toContainText('0 of 2 crystals'); await expect(row.locator('button')).toBeDisabled(); await expect(row.locator('button')).toHaveText('Upgrade400'); await page.screenshot({ path: 'test-results/rarity-short.png' });
  await game((g) => { g.P.finds = { 't:crystal': 9 }; }); await reopen(); await expect(row.locator('i')).toHaveAttribute('data-r', '0'); await row.locator('button').click({ delay: 1100 });
  await expect(row).toContainText('Makes it Rare'); await expect(row).toContainText('7 of 8 crystals'); await expect(row.locator('button')).toBeDisabled(); expect(await game((g) => g.P.coins)).toBe(100);
  await game((g) => { g.P.finds = { 't:crystal': 9 }; g.P.coins = 2600; }); await reopen(); await page.screenshot({ path: 'test-results/rarity-ready.png' }); await row.locator('button').click({ delay: 1100 });
  await expect(row).toContainText('Rare, +30% damage'); await expect(row).toContainText('only come from bosses'); await expect(row.locator('button')).toBeDisabled(); expect(await game((g) => [g.P.coins, g.P.finds['t:crystal'], g.P.up.sword].join())).toBe('100,1,2');
  await page.screenshot({ path: 'test-results/rarity-smith.png' }); await shop.locator('[data-close]').click();
  await game((g) => { g.P.up = { sword: 3 }; }); // the rest with a Legendary one, as if a boss had left it
  // in the bag, in the hand, and by its name
  await page.click('#bBag'); await expect(slot).toHaveAttribute('data-r', '3'); await expect(slot).toHaveAttribute('title', 'Legendary Sword'); expect(await slot.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('rgb(255, 226, 122)'); // gold, not the paper the other buttons have
  await slot.click(); await expect(page.locator('#ckWr')).toHaveText('Legendary'); await expect(page.locator('#bBag')).toHaveAttribute('data-r', '3');
  await expect.poll(() => game((g) => g.me.c.rk)).toBe(3);
  await page.waitForTimeout(800); await page.screenshot({ path: 'test-results/rarity-hand.png' });
  // dropped, its level goes with it, and comes back when it's picked up
  await page.evaluate(() => { const D = (window as any).thDebug; D.dropItem(D.game.P.inv.indexOf('sword')); });
  expect(await game((g) => [g.P.up.sword | 0, g.drops[0]?.lv].join())).toBe('0,3');
  await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/rarity-ground.png' });
  await page.evaluate(() => { const D = (window as any).thDebug; D.pickUp(D.game.drops[0]); });
  await expect.poll(() => game((g) => [g.P.inv.includes('sword'), g.P.up.sword | 0].join())).toBe('true,3');
  // where weapons aren't allowed it's put away and greyed out in the bag, without a word; tapping it only makes it shake
  const eq = () => game((g) => g.P.eq || ''), faded = () => slot.evaluate((e) => +getComputedStyle(e).opacity < .5), go = (x: number, z: number) => page.evaluate(([x, z]) => { const m = (window as any).thDebug.game.me; m.pos.x = x; m.pos.z = z; }, [x, z]);
  const openBag = async () => { if (!(await page.locator('#bag').isVisible())) await page.click('#bBag'); await expect(slot).toBeVisible(); };
  await game((g) => { g.P.inv[1] = 'axe'; }); await openBag(); expect(await faded()).toBe(false);
  if (await eq() !== 'sword') await slot.click(); await expect.poll(eq).toBe('sword');
  await page.evaluate(() => { (window as any).said = []; new MutationObserver(() => (window as any).said.push(document.body.innerText)).observe(document.body, { childList: true, subtree: true, characterData: true }); });
  await go(-22, -22); await expect.poll(eq).toBe('');
  await openBag(); await expect.poll(faded).toBe(true); await expect(slot).toHaveAttribute('aria-disabled', 'true');
  expect(await page.locator('#bag [data-item="axe"]').evaluate((e) => getComputedStyle(e).opacity)).toBe('1'); // only weapons
  await page.screenshot({ path: 'test-results/calm-bag.png' });
  await slot.click({ force: true }); await expect(slot).toHaveClass(/nope/); await page.waitForTimeout(500); await expect(slot).toBeVisible(); expect(await eq()).toBe('');
  expect(await page.evaluate(() => (window as any).said.filter((t: string) => /weapons? (stay|in this)|peaceful place/i.test(t)).length)).toBe(0);
  await go(0, -6); await expect.poll(eq).toBe('sword'); await openBag(); await expect.poll(faded).toBe(false); await expect(slot).not.toHaveAttribute('aria-disabled', 'true');
  // tough enemies: none common, and each hits as much harder as its weapon is better
  const foes = await page.evaluate(() => (window as any).thDebug.foes.map((f: any) => [f.lv, f.c.rk])); expect(foes.length).toBe(8);
  for (const [lv, rk] of foes) { expect(lv).toBeGreaterThan(0); expect(rk).toBe(lv); }
  expect(errors).toEqual([]);
});
