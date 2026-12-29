// Level rewards: the window with the track, and each reward doing its thing, for you and for a friend on the island.
import { test, expect } from '@playwright/test';
import { D, player, arrive, step } from './fights';
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('Level rewards: emotes, cape, trail, fireworks, gold name and a statue', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Goldie'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  // before level 5 the new emotes wait
  await page.click('#bChat'); await expect(page.locator('[data-em=cheer]')).toBeDisabled(); await expect(page.locator('[data-em=cheer]')).toContainText('Level 5');
  // every name (and the level a locked one waits for) stays inside its own button, on every size of phone
  for (const [w, h] of [[874, 402], [667, 375], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250); await page.screenshot({ path: `test-results/emotes-${w}.png` });
    expect(await page.locator('#emotes').evaluate(e => [...e.querySelectorAll('.ccard')].flatMap(c => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('b,small')].filter(t => { const g = document.createRange(); g.selectNodeContents(t); const q = g.getBoundingClientRect(); return q.left < r.left + 2 || q.right > r.right - 2; }).map(t => t.textContent); }))).toEqual([]);
    expect(await page.locator('#emotes').evaluate(e => new Set([...e.children].map(c => (c as HTMLElement).offsetTop)).size)).toBe(1);
  }
  // a tap outside closes it, and does nothing else; a tap inside leaves it open
  await page.mouse.click(440, 100); await expect(page.locator('#chatBar')).toBeVisible();
  await page.evaluate(() => { (window as any).got = 0; document.querySelector('#c')!.addEventListener('pointerdown', () => { (window as any).got++; }); });
  await page.mouse.click(600, 330); await expect(page.locator('#chatBar')).toBeHidden(); expect(await page.evaluate(() => (window as any).got)).toBe(0);
  // the button in the corner still opens and closes it
  await page.click('#bChat'); await expect(page.locator('#chatBar')).toBeVisible(); await page.click('#bChat'); await expect(page.locator('#chatBar')).toBeHidden();
  // reaching level 10 says so, and takes you to your cape
  await D(page, (D) => { D.game.P.level = 10; D.game.P.xp = 0; D.gainXP(700); }); await page.screenshot({ path: 'test-results/reward-moment.png' });
  const words = page.locator('#lvUp'); await D(page, (D) => { D.game.P.level = 10; D.game.P.xp = 0; D.game.P.best = 9; D.gainXP(700); });
  await expect(words).toContainText('Cape', { timeout: 60_000 }); await expect(words.locator('.shut', { hasText: 'Blacksmith' })).toContainText('BlacksmithNeeds 1 more world boss'); await words.locator('[data-lv=reward]').click();
  await expect(page.locator('#rwCard')).toContainText('Pick a color to wear it');
  await page.locator('[data-rwc="#e8505b"]').click(); expect(await D(page, (D) => [D.game.P.app.cape, !!D.game.me.c.cape])).toEqual(['#e8505b', true]);
  await page.locator('[data-rw=statue]').click(); await expect(page.locator('#rwCard')).toContainText(/Unlocks at level \d+/); await expect(page.locator('[data-rwc]')).toHaveCount(0);
  for (const [w, h] of [[844, 390], [667, 375], [568, 320]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250); await page.locator('[data-rw=cape]').click(); await page.screenshot({ path: `test-results/rewards-${w}.png` });
    expect(await page.locator('#rwCard').evaluate(e => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth])).toEqual([0, 0]);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  // the traits window has a way in, and back again
  await page.locator('[data-rwback]').click(); await expect(page.locator('#pTr')).toBeVisible(); await page.locator('[data-tr=rewards]').click(); await expect(page.locator('#rwCard')).toBeVisible();
  // level 30: everything
  await D(page, (D) => { D.game.P.level = 31; D.NET.stats(); }); await page.locator('[data-rw=plate]').click(); await page.locator('[data-rwp]').click(); await expect(page.locator('.pb.me')).toHaveClass(/gold/);
  await page.locator('[data-rw=trail]').click(); await page.locator('[data-rwc="#4d9bff"]').click(); expect(await D(page, (D) => D.game.me.c.trail)).toBe('#4d9bff');
  await page.mouse.click(5, 400); await expect(page.locator('#mRewards')).toBeHidden();
  // emotes
  for (const k of ['cheer', 'spin', 'takebow', 'fireworks']) {
    await page.click('#bChat'); expect(await D(page, (D, k) => { document.querySelector<HTMLElement>(`[data-em=${k}]`)!.click(); return D.game.me.c.emote.k; }, k)).toBe(k);
    await page.waitForTimeout(700); await page.screenshot({ path: `test-results/em-${k}.png` });
    if (k === 'fireworks') { await page.waitForTimeout(1100); await page.screenshot({ path: 'test-results/em-burst.png' }); }
    await step(page, `return !D.game.me.c.emote`);
  }
  // a statue, one each: the island server puts your looks on it
  await D(page, (D) => { const p = D.game.me.pos; for (let i = 0; i < 2; i++) D.srv({ t: 'obj', op: 'add', k: 'statue', x: Math.round(p.x) + 2 * i, z: Math.round(p.z) - 2, rot: 0, c: '#e8b53c' }); });
  await expect.poll(() => D(page, (D) => (D.game.civic.objs || []).filter((o: any) => o.k === 'statue').map((o: any) => [o.who, o.look.cape, 'trail' in o.look]))).toEqual([['Goldie', '#e8505b', false]]);
  await D(page, (D) => { D.game.me.pos.x += 2.4; }); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/statue.png' });
  await page.locator('.pb.me').click(); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/passport-gold.png' });
  // a new island starts you at level 0, but what you've earned stays yours, and isn't announced twice
  await page.mouse.click(5, 400); await D(page, (D) => { D.game.P.level = 5; D.game.P.xp = 0; D.gainXP(280); }); await expect(words).toContainText('You\'re level 5!', { timeout: 60_000 }); await expect(words).not.toContainText('emotes'); await expect(async () => { if (await words.count()) await page.mouse.click(60, 200); await expect(words).toHaveCount(0, { timeout: 1000 }); }).toPass({ timeout: 60_000 });
  await page.click('#bChat'); await expect(page.locator('[data-em=fireworks]')).toBeEnabled();
  expect(errors).toEqual([]);
});
