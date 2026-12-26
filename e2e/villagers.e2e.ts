// Making friends with someone in an area, inviting them home, building their house, and asking them to leave.
import { test, expect } from '@playwright/test';
import { befriend, callTrip, atHome, goHome, landed, publish } from './sail';

test('a villager: presents, the invitation, a house on the island, and leaving', async ({ page }) => {
  test.setTimeout(360_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Mayor'); await page.keyboard.press('Enter'); await page.click('#bNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  await publish('e2evillage', { name: 'Friendly Cove', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, foes: [], objs: [], npcs: [{ i: 'bellacat1', x: 0, z: 2, name: 'Bella', app: { race: 'cat' }, say: ['Hello there!'], act: 'stand' }, { i: 'shopkeep1', x: 6, z: 2, name: 'Shop', app: {}, say: ['Buy!'], act: 'stand', work: { job: 'shop', wares: [{ k: 'backpack', p: 5 }] } }] });
  await befriend(page); await callTrip(page, 'e2evillage'); await landed(page, 'Friendly Cove');
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>;
  await game((g) => { g.P.inv[1] = 'fruit'; g.P.fruit = 5; g.P.eq = null; g.me.pos.set(0, g.me.pos.y, .6); });
  const card = page.locator('#vilPane'), give = page.locator('#vGive'), invite = page.locator('#vInvite');
  // her own line first, then the card
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
  await expect(card).toContainText('Bella'); await expect(card.locator('.vhearts')).toHaveAttribute('aria-label', '0 of 5 hearts');
  // a stranger might say yes, but probably won't: the dice are fixed here, first for a no
  const dice = (n: number | null) => page.evaluate((n) => { const w = window as any; w.realDice ||= Math.random; Math.random = n === null ? w.realDice : () => n; }, n);
  await expect(invite).toContainText('10%'); await dice(.99); await invite.click(); await expect(invite).toBeDisabled(); await dice(null); expect(await game((g) => (g.P.guests || []).length)).toBe(0);
  // one text box each: her no floats over her head, and talking to her again takes it away before the big one opens
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('#says .say, #bubble:not(.hide)')].filter(e => e.textContent!.includes('Bella')).map(e => e.id || 'over'));
  await expect.poll(boxes).toEqual(['over']); await page.screenshot({ path: 'test-results/villager-no.png' }); await page.keyboard.press('KeyE'); await expect(page.locator('#bubble')).toBeVisible(); expect(await boxes()).toEqual(['bubble']); await page.screenshot({ path: 'test-results/villager-again.png' });
  await page.keyboard.press('KeyE'); await expect(page.locator('#bubble')).toBeHidden(); expect(await boxes()).toEqual(['over']);
  // no close button: walking off puts it away. Then four presents of different kinds, each really leaving your things
  await expect(card.locator('button')).toHaveCount(2);
  const gifts: { k: string; n: number; left: number }[] = [{ k: 'fruit', n: 2, left: 3 }, { k: 'coins', n: 20, left: 80 }, { k: 't:shell', n: 2, left: 1 }, { k: 'sword', n: 1, left: 0 }];
  for (const [i, w] of gifts.entries()) {
    await game((g) => { g.me.pos.z = -7; }); await expect(card).toBeHidden({ timeout: 15_000 });
    await page.evaluate((w) => { const g = (window as any).thDebug.game, P = g.P; P.fruit = 5; P.coins = 100; P.finds = { 't:shell': 3 }; if (w.k === 'sword') { P.inv[2] = 'sword'; P.eq = 'sword'; } (Object.values(P.pals)[0] as any).want = { k: w.k, n: w.n }; g.me.pos.z = .6; }, w);
    await expect(async () => { await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 40_000 });
    await expect(card.locator('.vwant')).toContainText(`${w.n}/${w.n}`); await page.screenshot({ path: `test-results/villager-want-${i}.png` }); await give.click(); if (i === 1) { await expect(page.locator('.giftHeart').first()).toBeAttached(); await page.screenshot({ path: 'test-results/villager-joy.png' }); } await expect(card.locator('.vhearts')).toHaveAttribute('aria-label', i + 1 + ' of 5 hearts');
    expect(await page.evaluate((k) => { const P = (window as any).thDebug.game.P; return k === 'fruit' ? P.fruit : k === 'coins' ? P.coins : k === 'sword' ? P.inv.filter((q: any) => q === k).length : P.finds[k] || 0; }, w.k)).toBe(w.left);
  }
  expect(await game((g) => g.P.eq)).toBe(null);
  await page.screenshot({ path: 'test-results/villager-card.png' }); expect(await game((g) => !g.paused)).toBe(true); { const b = (await card.boundingBox())!; expect(b.width).toBeLessThan(300); expect(b.height).toBeLessThan(130); }
  await expect(invite).toContainText('85%'); await dice(.5); await invite.click(); await dice(null); await expect(card).toBeHidden(); expect(await game((g) => g.P.guests.map((q: any) => q.name))).toEqual(['Bella']);
  // home again: she moves in, and roams
  await goHome(page); await atHome(page);
  await expect.poll(() => game((g) => Object.values(g.civic.folk || {}).map((v: any) => v.name + v.h).join()), { timeout: 60_000 }).toBe('Bella3');
  await expect.poll(() => game((g) => [g.P.guests.length, g.P.folkIds.length].join())).toBe('0,1');
  // she walks about, and can be talked to
  await game((g) => { g.P.eq = null; });
  const spot = () => page.evaluate(() => { const v = (window as any).thDebug.villagers()[0]; return v ? [v.x, v.z] : null; });
  await expect.poll(spot).not.toBeNull(); const first = await spot();
  await expect.poll(async () => { const q = await spot(); return Math.hypot(q![0] - first![0], q![1] - first![1]); }, { timeout: 90_000 }).toBeGreaterThan(1);
  const visit = () => expect(async () => {
    const q = (await spot())!; await page.evaluate(([x, z]) => { (window as any).thDebug.game.me.pos.set(x + 1.2, (window as any).thDebug.game.me.pos.y, z); }, q);
    await page.waitForTimeout(400); await page.keyboard.press('KeyE'); await expect(card).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 60_000 });
  await visit();
  // a present at home goes by way of the island: everyone sees it land, and she keeps the new heart
  await page.locator('#bBag').click(); await expect(card).toBeHidden(); await page.locator('#bBag').click();
  await game((g) => { const w = (Object.values(g.civic.folk)[0] as any).want, P = g.P; P.coins = 500; P.finds = { ...P.finds, [w.k]: 5 }; P.inv[1] = 'fruit'; P.fruit = 5; if (!['coins', 'fruit'].includes(w.k) && !w.k.startsWith('t:')) P.inv[2] = w.k; });
  await visit(); await give.click(); await expect(card.locator('.vhearts')).toHaveAttribute('aria-label', '4 of 5 hearts', { timeout: 20_000 }); await expect(give).toHaveCount(0); expect(await game((g) => (Object.values(g.civic.folk)[0] as any).h)).toBe(4);
  await page.screenshot({ path: 'test-results/villager-home.png' }); await page.locator('#bBag').click(); await expect(card).toBeHidden(); await page.locator('#bBag').click(); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/villager-walk.png' });
  // the town hall, then her house
  const send = (o: object) => page.evaluate((m) => (window as any).thDebug.NET.send(m), o), id = await game((g) => Object.keys(g.civic.folk)[0]);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => game((g) => !!g.townhall)).toBe(true);
  await page.evaluate(() => { document.getElementById('twFolk')!.click(); document.getElementById('mTown')!.classList.remove('hide'); });
  await expect(page.locator('#twVilItems')).toContainText('Bella'); await page.screenshot({ path: 'test-results/villager-hall.png' });
  await game((g) => { g.P.inv = g.P.inv.map((k: any) => (k === 'fruit' ? null : k)); g.P.fruit = 0; }); // room for the house
  await page.locator('[data-vhouse]').click(); expect(await game((g) => g.P.inv.includes('vilhome'))).toBe(true);
  await page.locator('#mTown [data-close]').click();
  await send({ t: 'npc_home', npc: id, x: 6, z: 6, rot: 0 });
  await expect.poll(() => game((g) => Object.keys(g.npcHouses).length + ',' + g.P.inv.includes('vilhome'))).toBe('1,false'); // the permit goes once the house is up
  await game((g) => { g.me.pos.set(6, g.me.pos.y, 13); }); await page.locator('#mTown').evaluate((m) => m.classList.add('hide')); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/villager-house.png' });
  // asked to leave: she goes, and so does the house
  await page.evaluate(() => { document.getElementById('twFolk')!.click(); document.getElementById('mTown')!.classList.remove('hide'); });
  await page.locator('[data-vout]').click(); await page.locator('#dGo').click();
  await expect.poll(() => game((g) => Object.keys(g.civic.folk).length + ',' + Object.keys(g.npcHouses).length)).toBe('0,0');
  expect(errors).toEqual([]);
});
