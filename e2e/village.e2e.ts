// A villager given a job at a town meeting: their shop, picked and placed, with them behind the counter; and their house, with them at home.
import { test, expect } from '@playwright/test';
import { atHome, folkId, shopKey, skillOf } from '../client/src/core/villagers';

test.use({ timezoneId: 'Asia/Tokyo' }); // daylight in the pictures, whenever this usually runs
let vid = ''; // somebody who's a cook on this island, and a Rare one

test('a villager gets a job, a shop with them in it, and a furnished house they are sometimes in', async ({ page }) => {
  test.setTimeout(420_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Mayor'); await page.keyboard.press('Enter'); await page.click('#bNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click({ timeout: 8000 }).catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 90_000 });
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>, send = (o: object) => page.evaluate((m) => (window as any).thDebug.NET.send(m), o);
  // moved, and the game has drawn a few frames since: until then the action button still says what it did at the last spot
  const go = (x: number, z: number) => page.evaluate(async ([a, b]) => { const m = (window as any).thDebug.game.me; m.pos.x = a; m.pos.z = b; m.wx = m.wz = 0; for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); }, [x, z]);
  const shot = (n: string) => page.screenshot({ path: `test-results/village-${n}.png` });
  /** Turns the shared clock to a time when someone is in, or out, and stays so for nearly five minutes: a slow machine takes a while to get to their door. */
  const clock = async (id: string, home: boolean) => { let s = Math.floor(Date.now() / 1000); while ([0, 70, 140, 210, 280].some((k) => atHome(id, s + k) !== home)) s += 5; await page.evaluate((t) => { const skew = t * 1000 - Date.now(); Object.defineProperty((window as any).thDebug.NET, 'skew', { configurable: true, get: () => skew, set: () => {} }); }, s); }; // kept, even if the game reconnects and hears the real time
  await game((g) => { g.P.gotKit = true; g.P.metThomas = true; g.P.coins = 100; g.P.inv = g.P.inv.map(() => null); });
  { const isle = await game((g) => g.island.code); for (let i = 0; ; i++) { vid = folkId('somewhere', 'bella' + i); const s = skillOf(vid, isle); if (s.t === 'cook' && s.r === 2 && s.at === 4) break; } }
  await send({ t: 'folk', op: 'join', v: { id: vid, name: 'Bella', app: { race: 'cat' }, s: 1, h: 4 } }); await expect.poll(() => game((g) => Object.keys(g.civic.folk).length)).toBe(1);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -8, z: -8 }); await expect.poll(() => game((g) => !!g.townhall)).toBe(true); await clock(vid, false);

  // no job outside a meeting; at one, the mayor picks
  await send({ t: 'folk', op: 'job', id: vid, job: 'cook' }); await send({ t: 'hall', op: 'call' }); await expect(page.locator('#hbJob')).toBeVisible({ timeout: 30_000 });
  expect(await game((g) => (Object.values(g.civic.folk)[0] as any).job || '')).toBe(''); await shot('meeting');
  await page.click('#hbJob'); await page.locator('[data-jobfor]').click(); await expect(page.locator('#pkList [data-job]')).toHaveCount(2); await expect(page.locator('#pkList')).toContainText('Cook'); await shot('jobs'); // what she's good at, or the town hall desk
  await page.locator('[data-job="cook"]').click(); await expect.poll(() => game((g) => (Object.values(g.civic.folk)[0] as any).job)).toBe('cook'); await page.click('#hbEnd'); await expect.poll(() => game((g) => !g.hall && !g.indoor)).toBe(true);

  // the shop, from New Constructions, with a look picked while placing it. A kitchen takes level 5 and two villagers (e2e/unlocks.e2e.ts), so somebody else is here for a moment
  const guest = folkId('e2e', 'guest'); await send({ t: 'folk', op: 'join', v: { id: guest, name: 'Guest', app: {}, s: 1 } }); await expect.poll(() => game((g) => Object.keys(g.civic.folk).length)).toBe(2); await game((g) => { g.P.level = 6; });
  await page.waitForTimeout(600); await page.evaluate(() => { document.getElementById('twNew')!.click(); document.getElementById('mTown')!.classList.remove('hide'); });
  await expect(page.locator('#twConsItems')).toContainText('Bella\'s Kitchen'); await shot('constructions');
  await page.locator(`[data-pick="shop:${vid}"]`).click(); await page.locator(`[data-take="shop:${vid}"]`).click(); expect(await game((g) => g.P.inv.includes('vilshop'))).toBe(true); await page.locator('#mTown [data-close]').click();
  await send({ t: 'folk', op: 'leave', id: guest }); await expect.poll(() => game((g) => Object.keys(g.civic.folk).length)).toBe(1); await game((g) => { g.P.level = 6; });
  // somewhere there's room for it
  const site = async () => { for (const [x, z] of [[6, 6], [8, -2], [2, 8], [-2, 10], [12, 4], [0, 0], [10, 10], [-10, 6], [4, -12], [14, -6]]) { const ok = await page.evaluate(([a, b]) => { const g = (window as any).thDebug.game; g.me.pos.x = a; g.me.pos.z = b + 9; g.hp.tx = a; g.hp.tz = b; return new Promise<boolean>((r) => setTimeout(() => { if (g.hp) { g.hp.tx = a; g.hp.tz = b; } setTimeout(() => r(!!g.hp?.ok && g.hp.x === a && g.hp.z === b), 250); }, 250)); }, [x, z]); if (ok) return [x, z]; } throw new Error('no room'); };
  await page.keyboard.press('Digit' + (1 + await game((g) => g.P.inv.indexOf('vilshop')))); await expect.poll(() => game((g) => g.hp?.kind)).toBe('vilshop');
  await site(); await page.locator('.cbLook', { hasText: 'Samurai' }).click(); await expect(page.locator('.cbLook.on')).toHaveText('Samurai'); await game((g) => { g.me.pos.z = g.hp.tz + 5; }); await page.waitForTimeout(1200); await shot('placing');
  // somebody out for a walk can wander onto the spot in the meantime: then find another
  await expect(async () => { if (!await game((g) => g.hp?.ok)) await site(); await page.keyboard.press('KeyE'); await page.locator('#hsYes').click({ timeout: 4000 }); }).toPass({ timeout: 90_000 }); await expect.poll(() => game((g) => Object.values(g.npcHouses).map((h: any) => h.trade + h.v).join())).toBe('cooksamurai');
  expect(await game((g) => g.P.inv.includes('vilshop'))).toBe(false);
  const shop = await game((g) => { const h: any = Object.values(g.npcHouses)[0]; return { x: h.x, z: h.z }; });
  // a treasure can turn up right on the doorstep, and the button offers that first: pick it up, then go in
  const enter = () => expect(async () => {
    if (!await game((g) => !!g.indoor)) { await go(shop.x, shop.z + 2.8); await expect(page.locator('#act')).toContainText(/enter Bella's Kitchen|pick up/, { timeout: 5000 }); await page.keyboard.press('KeyE'); }
    await expect.poll(() => game((g) => g.indoor?.h.shop || ''), { timeout: 6000 }).toBe(vid);
  }).toPass({ timeout: 90_000 });
  await go(shop.x, shop.z + 5); await page.waitForTimeout(1500); await shot('shop'); await enter(); await page.waitForTimeout(1600); await shot('inside');
  await go(1400, .2); await page.waitForTimeout(6500); await shot('counter'); await expect(page.locator('#act')).toContainText('trade with Bella'); await page.keyboard.press('KeyE'); await expect(page.locator('#mShop').getByRole('button', { name: /^Hot soup/ })).toBeVisible(); await expect(page.locator('#mShop .skill')).toHaveAttribute('data-stars', '1'); await expect(page.getByRole('button', { name: /^Ramen/ })).toHaveCount(0); await shot('menu');
  await page.getByRole('button', { name: /^Green tea/ }).click(); await page.getByRole('button', { name: /^Eat Green tea/ }).click({ delay: 1100 }); await expect.poll(() => game((g) => g.P.coins)).toBe(95); await page.locator('#mShop [data-close]').click();
  await go(1400, 4.6); await expect.poll(() => game((g) => !g.indoor), { timeout: 20_000 }).toBe(true); expect(await game((g) => g.me.pos.x < 900)).toBe(true);

  // close friends now: her shop says how good she is, and has more to eat
  await page.evaluate((i) => { (window as any).thDebug.game.civic.folk[i].top = 5; }, vid); await enter(); await page.waitForTimeout(1600);
  await go(1400, .2); await expect(page.locator('#act')).toContainText('trade with Bella'); await page.keyboard.press('KeyE'); await expect(page.locator('#mShop .skill')).toHaveAttribute('data-stars', '3'); await expect(page.getByRole('button', { name: /^Ramen/ })).toBeVisible(); await expect(page.getByRole('button', { name: /^Island feast/ })).toHaveCount(0); await shot('menu-rare');
  await page.locator('#mShop [data-close]').click(); await go(1400, 4.6); await expect.poll(() => game((g) => !g.indoor), { timeout: 20_000 }).toBe(true);

  // her house: furnished, and she's in it when the clock says so
  await game((g) => { g.P.inv[0] = 'vilhome'; }); await page.keyboard.press('Digit1'); await expect.poll(() => game((g) => g.hp?.kind)).toBe('vilhome'); await site();
  await expect(async () => { if (!await game((g) => g.hp?.ok)) await site(); await page.keyboard.press('KeyE'); await page.locator('#hsYes').click({ timeout: 4000 }); }).toPass({ timeout: 90_000 }); // same again if somebody wanders onto it
  await expect.poll(() => page.evaluate((i) => !!(window as any).thDebug.game.npcHouses[i], vid)).toBe(true);
  const visit = async (id: string) => { const h = await page.evaluate((i) => { const q = (window as any).thDebug.game.npcHouses[i]; return { x: q.x, z: q.z }; }, id); await go(h.x, h.z + 2.6); await expect(async () => { const t = await page.locator('#act').textContent({ timeout: 2000 }); if (t?.includes('pick up')) await page.keyboard.press('KeyE'); /* something can wash up on the doorstep */ expect(t).toContain('enter home'); }).toPass({ timeout: 20_000 }); await page.keyboard.press('KeyE'); await page.locator('#enGo').click(); await expect.poll(() => game((g) => g.indoor?.h.npc || '')).toBe(id); await page.waitForTimeout(1500); };
  const leave = async () => { await go(1000, 5.4); await expect.poll(() => game((g) => !g.indoor), { timeout: 20_000 }).toBe(true); await page.waitForTimeout(500); };
  const bella = () => page.evaluate(() => { const D = (window as any).thDebug, v = D.villagers()[0]; return { room: v.x > 900, seen: v.seen }; });
  await clock(vid, false); await visit(vid); await shot('house-empty'); expect((await bella()).room).toBe(false); await leave();
  await clock(vid, true); await visit(vid); expect(await bella()).toEqual({ room: true, seen: true }); await shot('house-home');
  { const v = await page.evaluate(() => (window as any).thDebug.villagers()[0]); await go(v.x + .9, v.z + 1.2); await expect(page.locator('#act')).toContainText('talk to Bella'); await page.keyboard.press('KeyE'); await expect(page.locator('#bubble')).toContainText('Bella'); }
  await leave(); await expect.poll(async () => (await bella()).seen).toBe(false); // in, so not out walking
  await clock(vid, false); await expect.poll(bella).toEqual({ room: false, seen: true });

  // Thomas has a house too
  await send({ t: 'npc_home', npc: 'thomas', x: shop.x, z: shop.z - 8, rot: 0 }); await send({ t: 'npc_home', npc: 'thomas', x: -14, z: 6, rot: 0 }); await expect.poll(() => game((g) => !!g.npcHouses.thomas)).toBe(true);
  await game((g) => { g.P.gotSuit = true; g.P.ward = { ...g.P.ward, shirt: ['buttonup'] }; }); await send({ t: 'house_take' }); await clock('thomas', true); await visit('thomas'); await shot('thomas');
  expect(await game((g) => [g.thomas.in, g.thomas.pos.x > 900, g.thomas.c.g.visible].join())).toBe('true,true,true'); await leave(); expect(await game((g) => g.thomas.c.g.visible)).toBe(false);
  await clock('thomas', false); await expect.poll(() => game((g) => g.thomas.c.g.visible && g.thomas.pos.x < 900)).toBe(true);

  // a post at the town hall: her shop stays but closes, and she's behind the permit desk
  await send({ t: 'hall', op: 'call' }); await expect(page.locator('#hbJob')).toBeVisible({ timeout: 30_000 }); await page.click('#hbJob'); await page.locator('[data-jobfor]').click();
  await expect(page.locator('[data-job="bank"]')).toHaveCount(0); await page.locator('[data-job="hall"]').scrollIntoViewIfNeeded(); await expect(page.locator('[data-job="hall"]')).toContainText('Their shop closes'); await shot('posts'); await page.locator('[data-job="hall"]').click();
  await expect.poll(() => game((g) => Object.keys(g.npcHouses).sort().join())).toBe([vid, 's_cook', 'thomas'].sort().join()); await page.waitForTimeout(800); await shot('clerk-meeting'); await page.click('#hbEnd'); await expect.poll(() => game((g) => !g.hall && !g.indoor)).toBe(true); await page.waitForTimeout(800);
  { const t = await game((g) => ({ x: g.townhall.x, z: g.townhall.z })); await go(t.x, t.z + 3.4); } await expect(page.locator('#act')).toContainText('enter town hall'); await page.keyboard.press('KeyE'); await page.locator('#enGo').click({ timeout: 4000 }).catch(() => {});
  await expect.poll(() => game((g) => !!g.indoor?.h.townhall)).toBe(true); await go(1204.9, .2); await expect(page.locator('#act')).toContainText('ask Bella about permits'); await page.waitForTimeout(2500); await shot('clerk');
  await page.keyboard.press('KeyE'); await expect(page.locator('#mTown')).toBeVisible(); await page.locator('#mTown [data-close]').click(); await go(1200, 6.4); await expect.poll(() => game((g) => !g.indoor), { timeout: 20_000 }).toBe(true);

  // she moves away, and her house goes with her
  expect(await page.evaluate((k) => k in (window as any).thDebug.game.civic.npc, shopKey(vid))).toBe(false); await send({ t: 'folk', op: 'leave', id: vid }); await expect.poll(() => game((g) => Object.keys(g.npcHouses).sort().join())).toBe('s_cook,thomas');
  expect(errors).toEqual([]);
});
