// Doors you can go through open a crack as you walk up, and shut behind you. Locked ones, and buildings that lead nowhere, stay shut.
import { test, expect, type Page } from '@playwright/test';
import { callTrip, camp, landed, publish } from './sail';

async function start(page: Page): Promise<string[]> {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && /WebGL|shader|THREE/i.test(m.text())) errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.goto('/?plants=0&debug'); await page.fill('#aName', 'Tester', { timeout: 60_000 }); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.click('#bCreate');
  await expect(async () => {
    for (const s of ['#skip:visible', '#cDone:visible']) { const b = page.locator(s); if (await b.count()) await b.click({ timeout: 5000 }).catch(() => {}); }
    await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  return errors;
}
const go = (page: Page, x: number, z: number) => page.evaluate(([a, b]) => { const m = (window as any).thDebug.game.me; m.pos.x = a; m.pos.z = b; m.wx = m.wz = 0; m.yaw = Math.PI; }, [x, z]);
/** How far each door near you is open. */
const ajar = (page: Page) => page.evaluate(() => (window as any).thDebug.ajar() as number[]);

test('the town hall opens a crack when you walk up, and shuts when you leave', async ({ page }) => {
  const errors = await start(page); await page.evaluate(() => { const N = (window as any).thDebug.NET; N.send({ t: 'thomas_th' }); N.send({ t: 'townhall', x: -6, z: -6 }); });
  await expect.poll(() => page.evaluate(() => !!(window as any).thDebug.game.townhall)).toBe(true);
  await go(page, -6, 6); await expect.poll(() => ajar(page)).toEqual([]);
  await go(page, -6, -1.5); await expect.poll(() => ajar(page)).toEqual([1]); await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/ajar-hall.png' });
  await go(page, -6, 6); await expect.poll(() => ajar(page)).toEqual([]); expect(errors).toEqual([]);
});

test('in an area, only the ways in that are open to you', async ({ page }) => {
  test.setTimeout(600_000); // four doors: a slow machine runs out of the usual two minutes
  await publish('e2eajar', { ...camp('Ajar Street'), foes: [], objs: [{ i: 'ajshop01', k: 'shop_goods', x: -12, z: -8 }, { i: 'ajhome01', k: 'house', x: 0, z: -8, to: 'home' }, { i: 'ajlock01', k: 'house', x: 12, z: -8, to: 'home', l: { k: 'coin', n: 5 } }, { i: 'ajnone01', k: 'house', x: 24, z: -8 }] });
  const errors = await start(page); await callTrip(page, 'e2eajar'); await landed(page, 'Ajar Street');
  for (const [x, n, open] of [[-12, 'shop', [1]], [0, 'house', [1]], [12, 'locked', []], [24, 'nowhere', []]] as const) {
    await go(page, x, -3.4); await page.waitForTimeout(1500); await expect.poll(() => ajar(page), { message: n }).toEqual(open); await page.screenshot({ path: `test-results/ajar-${n}.png` });
  }
  expect(errors).toEqual([]);
});
