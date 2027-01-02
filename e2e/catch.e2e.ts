// Catching a fish: it's held up to the camera for a few seconds with its name, and then you're back at the water. And no fish is let go.
import { test, expect, type Page } from '@playwright/test';
import { D, arrive, frames, player } from './fights';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/catch-${n}.png` });
/** Casts, hooks and reels until something is landed, pressing the way a player would. */
const land = (page: Page) => expect(async () => {
  const s = await page.evaluate(() => new Promise<string>((done) => { // every frame, so a slow machine doesn't miss the bite
    const D = (window as any).thDebug, t0 = performance.now(), press = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true })), lift = () => dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', bubbles: true })); let out = -1; // the game's clock when the line went out
    const tick = () => { const r = document.getElementById('reel'), on = r && r.className !== 'hide'; if (D.view.show) return done('landed'); if (performance.now() - t0 > 60_000) return done('no bite: ' + JSON.stringify([D.game.mode, D.game.paused, D.game.P.eq, D.game.me.pos, D.game.me.c.swim, r?.className, document.getElementById('act')!.textContent, document.getElementById('toasts')!.textContent]));
      if (out < 0 || !on && D.game.T - out > 12) { D.game.me.yaw = Math.PI; /* picking up a shell first turns them round */ press(); lift(); out = D.game.T; } else if (on) { press(); lift(); } requestAnimationFrame(tick); }; tick();
  })); expect(s).toBe('landed');
}).toPass({ timeout: 300_000 });

/** On the beach on the north side with a pole, looking out to sea with the camera behind them: out until they'd swim, and a step back. */
async function beach(page: Page): Promise<void> {
  await D(page, (D) => { D.game.P.inv = D.game.P.inv.map(() => null); D.takeItem('masterpole'); }); await page.click('#bBag'); await page.locator('#bag [data-item="masterpole"]').click();
  await frames(page, (D) => { const m = D.game.me; m.wx = m.wz = 0; m.yaw = Math.PI; if (m.c.swim) { m.pos.z += 1.3; return true; } D.out = (D.out || -25) - .25; m.pos.x = 0; m.pos.z = D.out; return false; }); // counted apart from where they are, or a tree in the way would push them back for good
  await expect.poll(() => D(page, (D) => D.game.me.c.heldK)).toBe('masterpole');
}

test('a catch is held up to the camera, and then you face the water again', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Angler'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await beach(page);
  const far = () => D(page, (D) => D.cam.position.distanceTo(D.game.me.pos) as number);
  const was = await far(), had = await D(page, (D) => Object.values(D.game.P.fish || {}).reduce((s: number, n: any) => s + n, 0) as number);
  await land(page); await expect(page.locator('#catch')).toBeVisible(); await expect(page.locator('#catch small')).toContainText('You caught a');
  await expect.poll(far, { timeout: 30_000, intervals: [50] }).toBeLessThan(5); expect(was).toBeGreaterThan(9); await shot(page, 'held');
  await expect(page.locator('#catch')).toBeHidden({ timeout: 90_000 }); await expect.poll(far, { timeout: 60_000 }).toBeGreaterThan(9);
  await expect.poll(() => D(page, (D) => Math.abs(Math.sin((D.game.me.yaw - Math.PI) / 2)))).toBeLessThan(.05);
  expect(await D(page, (D) => Object.values(D.game.P.fish).reduce((s: number, n: any) => s + n, 0))).toBe(had + 1);
  // it's yours to eat or cook, not to throw back
  if (!await page.locator('#bag [data-item="basket"]').isVisible()) await page.click('#bBag'); await page.locator('#bag [data-item="basket"]').click(); const box = page.locator('#mFish'); await expect(box).toBeVisible(); await expect(box.locator('.ccard')).toHaveCount(1); await expect(box.locator('.cfoot')).toContainText('Eat'); await shot(page, 'basket'); await expect(box).not.toContainText('Let go');
  expect(errors).toEqual([]);
});

test('a friend sees you hold it up, without their camera moving in', async ({ browser }) => {
  test.setTimeout(900_000);
  const A = await player(browser, 'Angler'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page); const code = await D(A.page, (D) => D.game.island.code as string);
  const B = await player(browser, 'Buddy'); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await beach(A.page);
  await D(B.page, (D) => { const m = D.game.me; m.pos.x = 2.5; m.pos.z = -22; m.wx = m.wz = 0; }); await expect.poll(() => D(B.page, (D) => D.game.bots[0]?.c.heldK), { timeout: 60_000 }).toBe('masterpole');
  const seen = frames(B.page, (D) => D.game.bots[0]?.c.show && !D.view.show); await land(A.page); expect(await seen).toBe(true); await shot(B.page, 'friend');
  await frames(B.page, (D) => !D.game.bots[0].c.show); expect([...A.errors, ...B.errors]).toEqual([]);
});
