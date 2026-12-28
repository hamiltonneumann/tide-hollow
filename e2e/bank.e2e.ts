// The bank: nothing without a town hall, from New Constructions to the island, through its door, and your lifetime totals at the counter.
import { test, expect } from '@playwright/test';
import { folkId } from '../client/src/core/villagers';

test('the bank: built, walked into, and it knows what you have done', async ({ page }) => {
  test.setTimeout(480_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Banker'); await page.keyboard.press('Enter'); await page.click('#bNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>;
  const send = (o: object) => page.evaluate((m) => (window as any).thDebug.NET.send(m), o);
  // no town hall yet: the server won't have it
  await send({ t: 'npc_home', npc: 'bank', x: 6, z: 6, rot: 0 }); await page.waitForTimeout(800); expect(await game((g) => !!g.npcHouses.bank)).toBe(false);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => game((g) => !!g.townhall)).toBe(true);
  // from New Constructions into your pockets, for a level 8 with four villagers (e2e/unlocks.e2e.ts has the locks). Then it's a new island again
  const guests = ['a', 'b', 'c', 'd'].map((k) => folkId('somewhere', k)); for (const g of guests) await send({ t: 'folk', op: 'join', v: { id: g, name: 'Guest', app: {}, s: 1 } }); await expect.poll(() => game((g) => Object.keys(g.civic.folk || {}).length)).toBe(4); await game((g) => { g.P.level = 9; });
  await page.evaluate(() => { document.getElementById('twNew')!.click(); document.getElementById('mTown')!.classList.remove('hide'); });
  await page.locator('[data-pick="bank"]').click(); await page.locator('[data-take="bank"]').click(); expect(await game((g) => g.P.inv.includes('bank'))).toBe(true); await page.screenshot({ path: 'test-results/bank-constructions.png' });
  await game((g) => { g.P.level = 1; }); for (const g of guests) await send({ t: 'folk', op: 'leave', id: g }); await expect.poll(() => game((g) => Object.keys(g.civic.folk || {}).length)).toBe(0);
  await page.locator('#mTown [data-close]').click();
  // held, moved to a free spot, turned once, and built
  await page.keyboard.press('Digit' + (1 + await game((g) => g.P.inv.indexOf('bank')))); await expect.poll(() => game((g) => g.hp?.kind)).toBe('bank');
  await page.evaluate(async () => { const g = (window as any).thDebug.game, frame = () => new Promise(r => requestAnimationFrame(r)); for (let r = 6; r < 24; r += 3) for (let a = 0; a < 6.3; a += 6.3 / (r * 2 + 1)) { g.hp.tx = Math.cos(a) * r; g.hp.tz = Math.sin(a) * r; await frame(); await frame(); if (g.hp.ok) return; } });
  await page.locator('#bRot').click(); await expect.poll(() => game((g) => g.hp.ok)).toBe(true);
  await page.keyboard.press('KeyE'); await expect(page.locator('#mHouse')).toContainText('Build the bank here?'); await page.locator('#hsYes').click();
  await expect.poll(() => game((g) => !!g.npcHouses.bank + ',' + g.P.inv.includes('bank'))).toBe('true,false');
  const at = await game((g) => { const h = g.npcHouses.bank; return [h.x, h.z, h.rot]; }), front = (out: number) => page.evaluate(([x, z, r, o]) => { const m = (window as any).thDebug.game.me; m.pos.set(x + Math.sin(r) * o, m.pos.y, z + Math.cos(r) * o); }, [...at, out]);
  expect(at[2]).toBeCloseTo(Math.PI / 2, 1);
  await game((g) => { g.P.eq = null; }); await front(5.5); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/bank-outside.png' });
  // some of a life lived: spending, earning, and levels
  const before = await game((g) => ({ ...g.P.life }));
  await page.evaluate(() => { const d = (window as any).thDebug; d.gainCoins(300); d.gainCoins(-120); d.gainXP(100); });
  expect(await game((g) => [g.P.life.earned, g.P.life.spent, g.P.life.levels > 0].join())).toBe(`${(before.earned || 0) + 300},${(before.spent || 0) + 120},true`);
  // straight in through the door. On a slow machine you can still be on your way in when the wait runs out, so only knock again from outside
  const inside = () => game((g) => g.indoor?.h.npc);
  const knock = () => expect(async () => {
    if (await inside() !== 'bank') {
      await front(2.6); const act = page.locator('#act'); await expect(act).toContainText(/enter the bank|pick up/, { timeout: 5000 });
      if ((await act.textContent())!.includes('pick up')) { await page.keyboard.press('KeyE'); await expect(act).toContainText('enter the bank', { timeout: 5000 }); } // something washed up right on the doorstep, and that comes first
      await page.keyboard.press('KeyE');
    }
    await expect.poll(inside, { timeout: 10_000 }).toBe('bank');
  }).toPass({ timeout: 120_000 });
  await knock();
  await page.waitForTimeout(2500); await page.screenshot({ path: 'test-results/bank-inside.png' });
  // nobody to help you until a villager is the banker (hamilton 2026-12-28)
  const card = page.locator('#mBank'), counter = async (says: string) => expect(async () => { await game((g) => { g.me.pos.set(1000, g.me.pos.y, -.4); g.me.yaw = Math.PI; }); await expect(page.locator('#act')).toContainText(says, { timeout: 5000 }); }).toPass({ timeout: 120_000 });
  await counter('look for the banker'); await page.keyboard.press('KeyE'); await expect(page.locator('#toasts')).toContainText('Nobody works here yet'); await expect(card).toBeHidden();
  await page.evaluate(() => { const m = (window as any).thDebug.game.me; m.pos.z = 5.6; }); await expect.poll(() => game((g) => !g.indoor), { timeout: 20_000 }).toBe(true); await page.waitForTimeout(600);
  const id = folkId('somewhere', 'bella'); await send({ t: 'folk', op: 'join', v: { id, name: 'Bella', app: { race: 'cat' }, s: 1 } }); await expect.poll(() => game((g) => Object.keys(g.civic.folk || {}).length)).toBe(1);
  await send({ t: 'hall', op: 'call' }); await expect(page.locator('#hbJob')).toBeVisible({ timeout: 30_000 }); await page.click('#hbJob'); await page.locator('[data-jobfor]').click(); await page.locator('[data-job="bank"]').click();
  await expect.poll(() => game((g) => (Object.values(g.civic.folk)[0] as any).job)).toBe('bank'); await page.click('#hbEnd'); await expect.poll(() => game((g) => !g.hall && !g.indoor)).toBe(true); await page.waitForTimeout(600);
  await knock(); await page.waitForTimeout(2500); await page.screenshot({ path: 'test-results/bank-worker.png' });
  await expect(async () => { await game((g) => { g.me.pos.set(1000, g.me.pos.y, -.4); g.me.yaw = Math.PI; }); await expect(page.locator('#act')).toContainText('ask Bella for your records', { timeout: 5000 }); await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 120_000 });
  await expect(card.locator('[data-deed=spent]')).toContainText('120'); await expect(card.locator('[data-deed=spent]')).toContainText('Silver at 1,000'); await expect(card.locator('[data-deed=foes]')).toContainText('Bronze at 10');
  // a finished tier unlocks its reward when it's pressed, and the next one stays locked
  const tier = (deed: string, t: number) => card.locator(`[data-deed=${deed}] [data-tier="${t}"]`);
  await expect(card.locator('.muted').first()).toContainText('ready'); await expect(tier('earned', 0)).toHaveClass(/ready/); await expect(tier('earned', 1)).toHaveClass(/locked/); await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test-results/bank-achievements.png' }); await tier('earned', 0).click(); await expect(card).toContainText('Unlocked: banker\'s trousers and spats!'); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/bank-unlocked.png' });
  await card.getByRole('button', { name: 'Wear it now' }).click(); await expect(card.getByRole('button', { name: 'You\'re using it' })).toBeDisabled(); expect(await game((g) => [g.P.won.join(), g.P.app.pants, g.P.app.shoes].join(' '))).toBe('earned:0 banker spats');
  await card.getByRole('button', { name: 'Back' }).click(); await expect(tier('earned', 0)).toHaveClass(/won/);
  await tier('earned', 1).click(); await expect(card).toContainText('300 of 2,500'); await expect(card.getByRole('button', { name: 'Wear it now' })).toHaveCount(0); await card.getByRole('button', { name: 'Back' }).click();
  await card.locator('[data-close]').click(); await page.waitForTimeout(600); await page.screenshot({ path: 'test-results/bank-counter.png' });
  // the shovel's message takes it down again, and it can be built somewhere else
  await send({ t: 'npc_home', op: 'lift', npc: 'bank' }); await expect.poll(() => game((g) => !!g.npcHouses.bank + ',' + !!g.indoor)).toBe('false,false');
  // saved with your profile
  await page.reload(); await expect.poll(() => page.evaluate(() => (window as any).thDebug?.game.P.life?.spent)).toBe((before.spent || 0) + 120); expect(await game((g) => g.P.won.join() + ' ' + g.P.app.pants)).toBe('earned:0 banker');
  expect(errors).toEqual([]);
});
