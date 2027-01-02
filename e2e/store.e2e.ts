// A store: a few of each thing a day, sold out until tomorrow, a little celebration for every deal, and selling your own
// things to a store that's rare enough for them.
import { test, expect, type Page } from '@playwright/test';
import { callTrip, landed, publish } from './sail';

type Who = (i: string, x: number, name: string, work: object) => object;
/** A player with 500 coins and empty pockets, in a world with these people in it. */
async function visit(page: Page, people: (who: Who) => object[]) {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Shopper'); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  const who = (i: string, x: number, name: string, work: object) => ({ i, x, z: 2, name, app: {}, say: [], act: 'stand', work });
  await publish('e2estore', { name: 'Market Field', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, foes: [], zones: [], objs: [], npcs: people(who) });
  await callTrip(page, 'e2estore'); await landed(page, 'Market Field');
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>, shot = (n: string) => page.screenshot({ path: `test-results/store-${n}.png` });
  await game((g) => { g.P.inv.fill(null); g.P.pack = null; g.P.packInv = null; g.P.eq = null; g.P.coins = 500; g.me.pos.set(0, g.me.pos.y, .6); });
  const shop = page.locator('#mShop'), tile = (n: string) => shop.locator('.shrow', { has: page.locator(`xpath=self::*[starts-with(@aria-label, "${n}")]`) }), big = shop.locator('.shbig'), purse = () => game((g) => g.P.coins);
  const open = async () => expect(async () => { await page.keyboard.press('KeyE'); await expect(shop).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
  const hold = () => big.locator('.btn').click({ delay: 1100 });
  return { errors, game, shot, shop, tile, big, purse, open, hold };
}

test('a store sells out until tomorrow, celebrates each deal, and buys what you own', async ({ page }) => {
  test.setTimeout(720_000);
  const { errors, game, shot, shop, tile, big, purse, open, hold } = await visit(page, who => [who('merchant1', 0, 'Odo', { job: 'shop', wares: [{ k: 'sword', p: 40 }, { k: 'finepole', p: 60 }, { k: 'backpack', p: 30 }, { k: 'o:pirate', p: 80 }] }), who('cook00001', 14, 'Berta', { job: 'cook', wares: [{ k: 'bread', p: 3, hp: 20 }, { k: 'stew', p: 12, hp: 80 }] })]);

  // whatever's picked, the button and the picture stay where they are
  { await open(); const spot = async () => JSON.stringify([await big.boundingBox(), await big.locator('.btn').boundingBox(), await big.locator('i').first().boundingBox()]); await tile('Sword').click(); const first = await spot(); for (const n of ['Pirate', 'Treasure shovel']) { await tile(n).click(); expect(await spot()).toBe(first); } await shot('shovel'); await game((g) => { g.P.coins = 10; }); await shop.getByRole('button', { name: 'Buy', exact: true }).click(); await tile('Treasure shovel').click(); expect(await spot()).toBe(first); await expect(big.locator('.btn')).toBeDisabled(); await expect(big.locator('.btn')).toHaveText(/^Buy\s*30$/); await shot('poor'); await game((g) => { g.P.coins = 500; }); await shop.locator('[data-close]').click(); }

  // one sword a day: it's yours with a cheer, and then sold out, whatever you do, until tomorrow
  await open(); await tile('Sword').click(); await expect(big).toContainText('1 left today'); await shot('stock'); await hold();
  await expect(shop.locator('.got')).toContainText('SwordIn your pocketPurchased'); await shot('bought'); await expect.poll(purse).toBe(460); expect(await game((g) => g.P.inv.filter((k: string) => k === 'sword').length)).toBe(1);
  await expect(big.locator('button')).toBeDisabled(); await expect(big.locator('button')).toContainText('Sold out'); await expect(big).toContainText('New stock in'); await expect(shop.locator('.got, .chr')).toHaveCount(0); await expect(shop.locator('.shc')).toHaveText('460'); await shot('sold-out');
  await tile('Treasure shovel').click(); await expect(big).toContainText('3 left today'); await hold(); await shop.locator('.got').click(); await expect(shop.locator('.got')).toHaveCount(0, { timeout: 2000 }); await expect(shop).toBeVisible(); /* a tap puts the card away, not the store */ await expect(big).toContainText('2 left today'); await expect.poll(purse).toBe(430);
  // arrows are at every merchant, five packs a day
  await shop.locator('[data-close]').click(); await game((g) => { g.P.coins += 8; g.P.inv[1] = null; }); await open(); await tile('Arrows').click(); await expect(big).toContainText('5 left today'); await shot('arrows'); await hold(); await expect(big).toContainText('4 left today'); await expect.poll(purse).toBe(430); expect(await game((g) => g.P.inv.includes('arrows'))).toBe(true); await shop.locator('.got').click(); await game((g) => { g.P.inv[g.P.inv.indexOf('arrows')] = null; });
  // clothes have no limit, only the one you own
  await tile('Pirate').click(); await expect(big).not.toContainText('left today'); await hold(); await expect(big.locator('button')).toContainText('Owned');
  await shop.locator('[data-close]').click(); await open(); await expect(tile('Sword')).toContainText('Sold out');
  await game((g) => { g.P.stock.d--; }); await shop.locator('[data-close]').click(); await open(); await expect(tile('Sword')).toContainText('1 left');

  // pockets full: nothing that needs a place can be bought, but clothes still can, and a backpack goes straight on
  await shop.locator('[data-close]').click(); await game((g) => { g.P.pack = null; g.P.packInv = null; g.P.inv.fill('camera'); g.P.coins = 500; }); await open();
  await tile('Sword').click(); await expect(big.locator('.btn')).toBeDisabled(); await expect(big.locator('.btn')).toHaveText('Pockets full'); await shot('full'); await tile('Treasure shovel').click(); await expect(big.locator('.btn')).toBeDisabled();
  await tile('Starter backpack').click(); await expect(big.locator('.btn')).toBeEnabled(); await hold(); await expect(shop.locator('.got')).toContainText('On your back'); await shop.locator('.got').click(); await tile('Sword').click(); await expect(big.locator('.btn')).toBeEnabled();

  // selling: this store is Uncommon (it sells a fine pole), so it takes a Trail backpack but not a Giant one, and never the camera, the map, a key or a permit
  await shop.locator('[data-close]').click();
  await game((g) => { g.P.inv.fill(null); g.P.pack = 'giant'; Object.assign(g.P.inv, ['camera', 'map', 'pbuild', 'pcons', 'trailpack', 'giantpack', 'katana']); g.P.up = { katana: 3 }; g.P.wear = {}; g.P.fruit = 0; g.P.coins = 0; g.P.finds = {}; g.P.fish = { 'f:bass': 2, 'c:bass': 1, 'f:tuna': 1 }; });
  await open(); await shop.getByRole('button', { name: 'Sell', exact: true }).click(); await shot('sell');
  for (const n of ['Camera', 'Map', 'Shovel', 'House']) await expect(tile(n)).toHaveCount(0);
  for (const n of ['Giant backpack', 'Legendary Katana']) await expect(tile(n)).toContainText('store');
  await expect(tile('Bass')).toContainText('8'); await expect(tile('Cooked bass')).toContainText('12'); // cooked is worth more
  await tile('Trail backpack').click(); await hold(); await expect(shop.locator('.chr')).toContainText('Sold'); await expect(shop.locator('.got')).toHaveCount(0); await shot('sold'); await expect.poll(() => game((g) => [g.P.coins, g.P.inv.includes('trailpack')].join())).toBe('53,false');
  for (const n of ['Bandana', 'Striped']) await expect(shop.locator(`.shrow[aria-label*="${n}"]`)).toHaveCount(0); // clothes are yours for good
  await shop.getByRole('button', { name: 'Buy', exact: true }).click(); await expect(tile('Pirate')).toContainText('Owned');
  await shop.locator('[data-close]').click();
  // every weapon has a tile of its own, and - and + pick how many of the rest
  await game((g) => { g.P.inv.fill(null); Object.assign(g.P.inv, ['katana', 'sword', 'katana']); g.P.up = { katana: 1 }; g.P.rune = { katana: 'fire' }; g.P.wear = { katana: [60] }; g.P.coins = 0; g.P.finds = {}; g.P.fish = { 'f:bass': 6 }; });
  await open(); await shop.getByRole('button', { name: 'Sell', exact: true }).click(); await expect(shop.locator('.shrow[aria-label*="Katana"]')).toHaveCount(2); await tile('Uncommon Katana').click(); await expect(big).toContainText('Uncommon, fire rune'); await shot('sell-weapons');
  await tile('Katana').click(); await hold(); await expect.poll(() => game((g) => [g.P.inv[0], g.P.inv[2], g.P.up.katana, g.P.rune.katana].join())).toBe('katana,,1,fire'); await expect(shop.locator('.chr')).toHaveCount(0);
  const had = await purse(); await tile('Bass').click(); for (let i = 0; i < 3; i++) await big.getByRole('button', { name: 'One more Bass' }).click(); await big.getByRole('button', { name: 'One less Bass' }).click(); await expect(big.locator('.btn')).toContainText('24'); await shot('sell-many');
  await big.locator('.btn').click({ delay: 1100 }); await expect(shop.locator('.chr')).toContainText('Sold 3'); await expect.poll(() => game((g) => g.P.fish['f:bass'])).toBe(3); expect(await purse()).toBe(had + 24);
  // packs of arrows go full ones first, and the open one is worth what's left in it
  await shop.locator('[data-close]').click(); await game((g) => { g.P.inv.fill(null); g.P.inv[0] = 'arrows'; g.P.bundles = 3; g.P.shot = 3; g.P.coins = 0; }); await open(); await shop.getByRole('button', { name: 'Sell', exact: true }).click(); await tile('Arrows').click();
  await big.getByRole('button', { name: 'One more Arrows' }).click(); await expect(big.locator('.btn')).toContainText('4'); await big.getByRole('button', { name: 'One more Arrows' }).click(); await expect(big.locator('.btn')).toContainText('5'); await big.locator('.btn').click({ delay: 1100 });
  await expect.poll(() => game((g) => [g.P.coins, g.P.inv.includes('arrows'), g.P.shot].join())).toBe('5,false,0'); await expect(shop.locator('.chr')).toHaveCount(0);
  // and when buying: as many as are left today, unless you can't pay for them or have no room
  await game((g) => { g.P.coins = 100; }); await shop.getByRole('button', { name: 'Buy', exact: true }).click(); await tile('Treasure shovel').click(); const more = big.getByRole('button', { name: 'One more Treasure shovel' });
  await expect(big).toContainText('1 of 3 left today'); await more.click(); await more.click(); await expect(big).toContainText('3 of 3 left today'); await expect(more).toBeDisabled(); await expect(big.locator('.btn')).toContainText('90'); await shot('buy-many');
  await big.getByRole('button', { name: 'One less Treasure shovel' }).click(); await hold(); await expect(shop.locator('.got')).toContainText('Treasure shovel ×2'); await shop.locator('.got').click(); await expect.poll(purse).toBe(40); expect(await game((g) => g.P.inv.filter((k: string) => k === 'spade').length)).toBe(2); await expect(big).toContainText('1 left today');
  await shop.locator('[data-close]').click();
  expect(errors).toEqual([]);
});

test('a blacksmith buys what belongs in a smithy, and a cook buys nothing', async ({ page }) => {
  test.setTimeout(600_000);
  const { errors, game, shot, shop, tile, big, purse, open, hold } = await visit(page, who => [who('smith0001', 0, 'Hilda', { job: 'smith', wares: [{ k: 'sword', p: 40 }] }), who('cook00001', 14, 'Berta', { job: 'cook', wares: [{ k: 'bread', p: 3, hp: 20 }] })]);
  await game((g) => { g.P.pack = 'giant'; Object.assign(g.P.inv, ['katana', 'bow', 'sword', 'trailpack', 'pole', 'spade', 'camera']); g.P.up = { katana: 2, sword: 3 }; g.P.rune = {}; g.P.wear = {}; g.P.fish = { 'f:bass': 2 }; g.P.finds = { 't:crystal': 3, 't:runeice': 1, 't:pearl': 1 }; g.P.coins = 0; });
  await open(); await expect(tile('Sharpen your katana')).toHaveCount(1); await shop.getByRole('button', { name: 'Sell', exact: true }).click(); await shot('smith');
  for (const n of ['Rare Katana', 'Bow', 'Treasure shovel', 'Crystal']) await expect(tile(n)).toHaveCount(1); await expect(shop.locator('.shrow[aria-label*="rune" i]')).toHaveCount(1); for (const n of ['Trail', 'Bass', 'Pearl', 'Camera']) await expect(shop.locator(`.shrow[aria-label*="${n}" i]`)).toHaveCount(0);
  await expect(tile('Legendary Sword')).toContainText('Legendary store'); await tile('Bow').click(); await hold(); await expect.poll(() => game((g) => g.P.inv.includes('bow'))).toBe(false); await expect.poll(purse).toBe(20); await expect(big).toBeVisible();
  await shop.locator('[data-close]').click(); await game((g) => { g.me.pos.x = 14; }); await expect(page.locator('#act')).toContainText('Berta', { timeout: 60_000 }); await open(); await expect(big).toContainText('Fresh bread'); await expect(shop.getByRole('button', { name: 'Sell', exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a meal from a cook goes in your food basket, to eat when you like', async ({ page }) => {
  test.setTimeout(600_000);
  const { errors, game, shot, shop, tile, big, open, hold } = await visit(page, who => [who('cook00001', 0, 'Berta', { job: 'cook', wares: [{ k: 'bread', p: 3, hp: 20 }, { k: 'stew', p: 12, hp: 80 }] })]);
  await game((g) => { g.P.hp = 10; }); await expect(page.locator('#act')).toContainText('Berta', { timeout: 60_000 }); await open(); await tile('Fresh bread').click(); await expect(big).toContainText('5 left today'); await big.getByRole('button', { name: 'One more Fresh bread' }).click(); await hold(); await expect(shop.locator('.got')).toContainText('In your food basket'); await shot('meal'); await expect(big).toContainText('3 left today');
  expect(await game((g) => [g.P.fish['b:bread'], g.P.hp < 25].join())).toBe('2,true'); await expect(shop.locator('.got')).toHaveCount(0, { timeout: 30_000 }); // in the basket, not eaten
  await shop.locator('[data-close]').click(); await game((g) => { g.P.hp = 10; }); await page.click('#bBag'); await page.locator('[data-item=basket]').click(); await page.locator('#mFish [data-card="b:bread"]').click(); await shot('basket'); await page.locator('#mFish').getByRole('button', { name: 'Eat fresh bread' }).click(); await expect.poll(() => game((g) => g.P.fish['b:bread'])).toBe(1); expect(await game((g) => g.P.hp)).toBeGreaterThanOrEqual(30);
  expect(errors).toEqual([]);
});
