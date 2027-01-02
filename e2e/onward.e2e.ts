// Out in a world, Sailor Sam waits until you say where to next: your own island, by name, or another world.
import { test, expect, type Page } from '@playwright/test';
import { atHome, callTrip, isle, landed, pickPlace, publish, stand } from './sail';

test('in a new world Sam stays put, then takes you on to another world or home, whichever you pick', async ({ browser }) => {
  test.setTimeout(720_000);
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort()); await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Rover', { timeout: 60_000 }); await page.keyboard.press('Enter');
  await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 });
  await publish('e2eleft', isle('Left Bay')); await publish('e2eright', isle('Right Bay'));
  const home = await page.evaluate(() => (window as any).thDebug.game.island.name), here = () => page.evaluate(() => { const D = (window as any).thDebug; return [D.AREA.on ? D.AREA.doc.name : '', D.game.mode, D.MOOR.decks.length > 0 && !D.MOOR.away].join(); });
  await callTrip(page, 'e2eleft'); await landed(page, 'Left Bay');
  // you start on deck beside Sam: talking to him only talks, and the places to go are right there beside him
  const list = page.locator('#sailList'), ask = async (p: Page) => expect(async () => { await p.keyboard.press('KeyE'); await expect(list).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 60_000 });
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(page.locator('#bubble')).toContainText('Where to next?', { timeout: 2000 }); }).toPass({ timeout: 40_000 });
  await ask(page); expect(await here()).toBe('Left Bay,play,true');
  await expect(page.locator('html')).toHaveClass(/\btalking\b/); await expect(list.locator('.ans').first()).toContainText(home);
  await expect(list.locator('[data-sail="e2eleft"]')).toHaveCount(0); await page.screenshot({ path: 'test-results/where-next.png' });
  await page.waitForTimeout(400); await page.getByRole('button', { name: 'Stay here' }).click(); await expect(list).toBeHidden(); expect(await here()).toBe('Left Bay,play,true'); // saying no means staying
  await ask(page); await pickPlace(page, '[data-sail="e2eright"]'); await landed(page, 'Right Bay');
  await ask(page); await pickPlace(page, '.ans.home'); await atHome(page);
  expect(errors).toEqual([]); await ctx.close();
});

test('friends out in a world sail on together, and whoever is ashore stays', async ({ browser }) => {
  test.setTimeout(600_000);
  const player = async (name: string) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort()); await page.goto('/?debug&plants=0'); await page.fill('#aName', name, { timeout: 120_000 }); await page.keyboard.press('Enter'); return { ctx, page, errors };
  };
  const enter = async (p: Page) => { await p.locator('#skip').click({ timeout: 150_000 }); /* one tap can take a minute with two games drawing on a slow machine */ await p.click('#cDone', { timeout: 60_000 }); await expect(p.locator('#hud')).toBeVisible({ timeout: 60_000 }); };
  const A = await player('Hosta'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await enter(A.page);
  const B = await player('Guesto'), code = await A.page.evaluate(() => (window as any).thDebug.NET.code); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await enter(B.page);
  await publish('e2eleft', isle('Left Bay')); await publish('e2eright', isle('Right Bay'));
  // asks again until it's heard: the game says you're aboard on its next frame, which a slow machine can take seconds over, and until then the server doesn't listen
  const call = (id: string) => expect(async () => { await A.page.evaluate((id) => (window as any).thDebug.NET.send({ t: 'sail', op: 'call', area: id }), id); await expect(A.page.locator('#sailBar')).toBeVisible({ timeout: 4000 }); }).toPass({ timeout: 60_000 });
  const go = A.page.locator('#sailGo'), to = async (id: string, title: string) => { // A asks, both are aboard, A sets sail
    await call(id); await expect(B.page.locator('#sailTo')).toHaveText('Sailing to ' + title);
    await expect(A.page.locator('#sailTxt')).toHaveText('Aboard: You and Guesto'); await go.click(); await landed(A.page, title); await landed(B.page, title);
  };
  await stand(A.page, 'deck'); await stand(B.page, 'deck'); await to('e2eleft', 'Left Bay'); await to('e2eright', 'Right Bay');
  // B walks off, and A sails on alone
  await B.page.evaluate(() => { const D = (window as any).thDebug, m = D.game.me; m.pos.x = m.pos.z = 0; }); await call('e2eleft');
  await expect(A.page.locator('#sailTxt')).toHaveText('Aboard: You'); await go.click(); await landed(A.page, 'Left Bay');
  expect(await B.page.evaluate(() => (window as any).thDebug.AREA.doc.name)).toBe('Right Bay');
  expect([...A.errors, ...B.errors]).toEqual([]); await A.ctx.close(); await B.ctx.close();
});
