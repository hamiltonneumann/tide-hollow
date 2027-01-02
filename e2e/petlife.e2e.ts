// Your animal has a mind of its own: it goes its own way for a bit, sleeps in its bed at home, and has a fruit any time, after any wild one.
import { test, expect, type Page } from '@playwright/test';

const D = <T>(page: Page, f: (D: any) => T): Promise<T> => page.evaluate(`(${f})(window.thDebug)`) as Promise<T>;
const life = (page: Page) => D(page, d => d.wild().pals[0]) as Promise<{ life: string; meal: number; y: number; x: number; z: number }>;
async function start(page: Page) {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.goto('/?debug&plants=0'); await page.fill('#aName', 'Ranger'); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => { for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); } await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 }); }).toPass({ timeout: 60_000 });
  await D(page, d => { d.game.P.pet = { k: 'fox', c: 0, n: 'Maple', r: 1, j: 'feral' }; }); await expect.poll(() => D(page, d => d.wild().pals.length)).toBe(1); return errors;
}

test('it does as it likes, and comes back to you', async ({ page }) => {
  test.setTimeout(300_000); const errors = await start(page);
  for (const w of ['sniff', 'zoom', 'nap'] as const) {
    await page.evaluate(w => (window as any).thDebug.petDo(w), w); await expect.poll(async () => (await life(page)).life, { timeout: 60_000, intervals: [100] }).toContain(w); await page.evaluate(() => (window as any).thDebug.petDo('greet')); // nobody to greet, so nothing new
    if (w !== 'nap') await expect.poll(async () => (await life(page)).life, { timeout: 60_000 }).toBe('');
  }
  await page.waitForTimeout(6000); await page.screenshot({ path: 'test-results/pet-nap.png' }); expect(errors).toEqual([]);
});

test('a fruit for fun, but a wild animal comes first', async ({ page }) => {
  test.setTimeout(300_000); const errors = await start(page), act = page.locator('#act'), fruit = () => D(page, d => d.game.P.fruit);
  await D(page, d => { const g = d.game; g.P.fruit = 5; g.P.inv[1] = 'fruit'; g.P.eq = 'fruit'; });
  await expect(act).toContainText('feed Maple', { timeout: 60_000 }); await page.keyboard.press('KeyE'); await expect.poll(fruit).toBe(4); await expect(act).toContainText('Maple is eating'); await page.keyboard.press('KeyE'); expect(await fruit()).toBe(4);
  await expect.poll(async () => (await life(page)).meal, { timeout: 60_000 }).toBeLessThanOrEqual(0);
  await D(page, d => { const g = d.game, o = d.wild().here[0]; g.me.pos.x = o.x + 1.2; g.me.pos.z = o.z; }); // one comes up: now it's theirs
  await expect(act).toContainText(/give the|is eating/, { timeout: 60_000 }); expect(errors).toEqual([]);
});

test('it jumps up on a rock and waits there', async ({ page }) => {
  test.setTimeout(300_000); const errors = await start(page); await page.evaluate(() => (window as any).thDebug.petDo('rock'));
  await expect(async () => { // somewhere with a rock about
    for (const [x, z] of [[8, 0], [0, 8], [-8, 0], [0, -8], [13, 13], [-13, 13], [-13, -13], [13, -13], [18, 0], [0, 18], [-18, 0], [0, -18]]) { if ((await life(page)).life) return; await page.evaluate(([x, z]) => { const m = (window as any).thDebug.game.me; m.pos.x = x; m.pos.z = z; }, [x, z]); await expect.poll(async () => (await life(page)).life, { timeout: 9000, intervals: [200] }).toContain('rock').catch(() => {}); } throw new Error('no rock');
  }).toPass({ timeout: 200_000 });
  await expect.poll(async () => (await life(page)).life, { timeout: 60_000, intervals: [100] }).toBe('rock:there'); await page.waitForTimeout(2500); await page.screenshot({ path: 'test-results/pet-rock.png' }); expect(errors).toEqual([]);
});

test('at home it sleeps in its bed, or at the foot of yours', async ({ page }) => {
  test.setTimeout(300_000); const errors = await start(page), send = (o: object) => page.evaluate(o => (window as any).thDebug.NET.send(o), o);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => D(page, d => !!d.game.townhall)).toBe(true);
  await expect(async () => { for (const [x, z] of [[8, 8], [10, -4], [0, 10], [12, 4]]) { await send({ t: 'house_take' }); await send({ t: 'house', x, z, rot: 0 }); await page.waitForTimeout(700); if (await D(page, d => Object.keys(d.game.houses).length)) return; } throw new Error('nowhere to build'); }).toPass({ timeout: 60_000 });
  const visit = async (shot: string, put: object[] | null) => {
    await page.evaluate(put => { const g = (window as any).thDebug.game, h = Object.values(g.houses)[0] as any; if (put) g.P.home = { put }; g.me.pos.x = h.x + Math.sin(h.rot) * 2.6; g.me.pos.z = h.z + Math.cos(h.rot) * 2.6; g.me.wx = g.me.wz = 0; }, put);
    await expect(page.locator('#act')).toContainText('enter home', { timeout: 30_000 }); await page.keyboard.press('KeyE'); await page.locator('#enGo').click(); await expect.poll(() => D(page, d => !!d.game.indoor), { timeout: 30_000 }).toBe(true);
    await expect.poll(async () => (await life(page)).life, { timeout: 90_000 }).toBe('bed:there'); await page.waitForTimeout(6000); await page.screenshot({ path: `test-results/pet-${shot}.png` }); return life(page);
  };
  const B = { k: 'bed', x: -3.2, z: -3.6, r: 0 }, C = { k: 'chest', x: -1.2, z: -4.35, r: 0 };
  const own = await visit('basket', [B, C, { k: 'petbed', x: 1, z: -2, r: 0 }]); expect(own.x).toBeCloseTo(1001, 1); expect(errors).toEqual([]);
  // without one of its own, it's yours: put the basket away and go in again
  await D(page, d => { const g = d.game; g.me.pos.x = g.RM.x; g.me.pos.z = g.RM.z + g.RM.D / 2 + .2; }); await expect.poll(() => D(page, d => !!d.game.indoor), { timeout: 30_000 }).toBe(false); await page.waitForTimeout(1500);
  const yours = await visit('foot', [B, C]); expect(yours.x).toBeLessThan(998); expect(yours.y).toBeGreaterThan(own.y + .3); expect(errors).toEqual([]);
});
