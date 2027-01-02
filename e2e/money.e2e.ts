// Coins from one player to another: handed over, and put on the ground.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive } from './fights';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/money-${n}.png` });
const coins = (p: Page) => D(p, (D) => D.game.P.coins || 0) as Promise<number>;
const put = (p: Page, x: number) => D(p, (D, x) => { const m = D.game.me; m.pos.x = x; m.pos.z = 0; m.yaw = Math.PI / 2; m.wx = m.wz = 0; }, x);

test('two players: give coins, and drop them on the ground', async ({ browser }) => {
  test.setTimeout(900_000);
  const A = await player(browser, 'Hosti'), B = await player(browser, 'Guesti'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await D(A.page, (D) => { D.gainCoins(300 - (D.game.P.coins || 0)); }); await D(B.page, (D) => { D.gainCoins(5 - (D.game.P.coins || 0)); });
  // by tapping your coins at the top
  await A.page.click('#hud .money'); await expect(A.page.locator('#mMoney')).toBeVisible(); await A.page.click('#mnQuick [data-n="100"]'); await expect(A.page.locator('#mnN')).toHaveValue('100'); await shot(A.page, 'window');
  await A.page.click('#mnTo [data-give]'); await expect.poll(() => coins(B.page)).toBe(105); expect(await coins(A.page)).toBe(200); await expect(A.page.locator('#mMoney')).toBeHidden(); await shot(B.page, 'given');
  // from their passport, any number you type, but never more than you have
  await A.page.click('#hud .pb.mini'); await expect(A.page.locator('#pGive')).toBeVisible(); await shot(A.page, 'passport'); await A.page.click('#pGive'); await A.page.fill('#mnN', '9999'); await A.page.locator('#mnN').blur(); await expect(A.page.locator('#mnN')).toHaveValue('200'); await A.page.fill('#mnN', '37');
  await A.page.click('#mnTo [data-give]'); await expect.poll(() => coins(B.page)).toBe(142); expect(await coins(A.page)).toBe(163);
  // someone who has just left: you keep them
  await D(A.page, (D) => { D.NET.send({ t: 'give', i: 'x', to: 'p_nobody', n: 5 }); }); await A.page.waitForTimeout(500); expect(await coins(A.page)).toBe(163);
  // on the ground: they lie there for both, whoever dropped them doesn't take them by standing there, and a friend gets them by walking over
  await put(B.page, 12); await put(A.page, 0); await A.page.click('#hud .money'); await A.page.click('#mnQuick [data-n="50"]'); await A.page.click('#mnDrop'); await expect.poll(() => D(B.page, (D) => D.game.drops.filter((d: any) => d.k === 'coins').map((d: any) => d.n).join())).toBe('50'); expect(await coins(A.page)).toBe(113);
  await A.page.waitForTimeout(1500); await shot(A.page, 'dropped'); expect(await coins(A.page)).toBe(113); await put(B.page, 1.3); await expect.poll(() => coins(B.page)).toBe(192); await expect.poll(() => D(A.page, (D) => D.game.drops.length)).toBe(0); expect(await coins(A.page)).toBe(113);
  // and you can take your own back
  await put(B.page, 12); await D(A.page, (D) => { D.openMoney(); }); await A.page.click('#mnQuick [data-n="all"]'); await A.page.click('#mnDrop'); await expect.poll(() => coins(A.page)).toBe(0); await D(A.page, (D) => { D.pickUp(D.game.drops.find((d: any) => d.k === 'coins')); });
  await expect.poll(async () => await coins(A.page) + await coins(B.page)).toBe(305); await A.page.waitForTimeout(3000); expect(await coins(A.page) + await coins(B.page)).toBe(305);
  // fruit too: a friend sees the one you put down, and has it by walking over it
  await put(B.page, 12); await put(A.page, 0); for (const p of [A.page, B.page]) await D(p, (D) => { const P = D.game.P; P.inv[0] = P.inv[1] = null; P.fruit = 0; }); await D(A.page, (D) => { const P = D.game.P; P.inv[0] = 'fruit'; P.fruit = 2; D.dropItem(0); });
  const lying = (p: Page) => D(p, (D) => D.game.drops.map((d: any) => d.k).join()), fruit = (p: Page) => D(p, (D) => D.game.P.inv.includes('fruit') ? D.game.P.fruit : 0);
  await expect.poll(() => lying(B.page)).toBe('fruit'); expect(await fruit(A.page)).toBe(1); await A.page.waitForTimeout(1500); await shot(B.page, 'fruit'); await put(B.page, 1.3);
  await expect.poll(() => fruit(B.page)).toBe(1); await expect.poll(() => lying(A.page)).toBe(''); expect(await fruit(A.page)).toBe(1);
  // nothing to give
  await D(A.page, (D) => { D.gainCoins(-D.game.P.coins); D.openMoney(); }); await expect(A.page.locator('#mnDrop')).toBeDisabled(); await shot(A.page, 'none');
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
