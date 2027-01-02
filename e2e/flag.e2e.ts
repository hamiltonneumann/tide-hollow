// The island's flag: painted at the easel in the town hall, seen by everyone, kept, and flown from the ship and flagpoles.
import { pick, takeOut } from './permit';
import { test, expect, type Browser, type Page } from '@playwright/test';

const errors: string[] = [];
async function join(browser: Browser, name: string, code?: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0'); await page.fill('#aName', name); await page.keyboard.press('Enter');
  if (code) { await page.click('#bIsles'); await page.click(`[data-code=\"${code}\"]`); } else { await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); }
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 120_000 });
  return page;
}
const game = <T>(page: Page, f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>;
const send = (page: Page, o: object) => page.evaluate((m) => (window as any).thDebug.NET.send(m), o);
/** What the ship's mainsail and flag are made of: how many carry the painted flag. */
const flown = (page: Page) => page.evaluate(() => { let n = 0; (window as any).thDebug.MOOR.rig.traverse((o: any) => { if (o.userData.ownFlag && !o.visible && o.userData.painted.visible) n++; }); return n; });

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('a flag painted in the town hall flies for everyone', async ({ browser }) => {
  test.setTimeout(900_000); errors.length = 0;
  const a = await join(browser, 'Painter'), code = await game(a, (g) => g.island.code), b = await join(browser, 'Friend', code);
  await send(a, { t: 'thomas_th' }); await send(a, { t: 'townhall', x: -6, z: -6 }); await expect.poll(() => game(a, (g) => !!g.townhall)).toBe(true);
  // in through the door, and over to the easel
  await expect(async () => { await game(a, (g) => { if (!g.indoor) { g.me.pos.x = -6; g.me.pos.z = -3; } }); await a.waitForTimeout(300); if (!await game(a, (g) => !!g.indoor)) await a.keyboard.press('KeyE'); await expect.poll(() => game(a, (g) => !!g.indoor), { timeout: 4000 }).toBe(true); }).toPass({ timeout: 120_000 });
  await expect(async () => { await game(a, (g) => { g.me.pos.x = g.RM.x + 4.7; g.me.pos.z = g.RM.z + 3.3; }); await a.waitForTimeout(300); await a.keyboard.press('KeyE'); await expect(a.locator('#mFlag')).toBeVisible({ timeout: 2500 }); }).toPass({ timeout: 120_000 });
  // a plain ground, a stroke across it, and one too many undone
  await a.click('[data-fs="7"]'); await a.click('[data-fi="2"]'); await a.click('[data-ft="m"]');
  const r = (await a.locator('#flCv').boundingBox())!, at = (u: number, v: number) => [r.x + r.width * u, r.y + r.height * v] as const;
  await a.mouse.move(...at(.1, .5)); await a.mouse.down(); await a.mouse.move(...at(.9, .5)); await a.mouse.up();
  await a.click('[data-ft="fill"]'); await a.click('[data-fi="9"]'); await a.mouse.click(...at(.5, .1)); await a.click('#flUndo');
  await a.screenshot({ path: 'test-results/flag-painter.png' }); await a.click('#flSave'); await expect(a.locator('#mFlag')).toBeHidden();
  // both see it: 24 or so squares long, two tall, and nothing blue
  const inks = (p: Page) => game(p, (g) => { const f: string = g.civic.flag || ''; return [f.length, f.split('2').length - 1 > 40, f.includes('9')].join(); });
  for (const p of [a, b]) { await expect.poll(() => inks(p), { timeout: 40_000 }).toBe('600,true,false'); expect(await flown(p)).toBe(2); }
  // out of the hall, and a flagpole from the construction permit's list
  await expect(async () => { await game(a, (g) => { if (g.indoor) { g.me.pos.x = g.RM.x; g.me.pos.z = g.RM.z + 6.4; } }); await expect.poll(() => game(a, (g) => !g.indoor), { timeout: 30_000 }).toBe(true); }).toPass({ timeout: 180_000 });
  await takeOut(a, 'pcons'); await pick(a, 'o_flagpole'); await expect.poll(() => game(a, (g) => g.hp?.obj)).toBe('flagpole'); await a.keyboard.press('KeyQ'); expect(await game(a, (g) => !g.hp && !g.P.eq)).toBe(true);
  await send(a, { t: 'obj', op: 'add', k: 'flagpole', x: 2, z: 2, rot: 0, c: '#fffaf0' }); await send(a, { t: 'obj', op: 'add', k: 'flag', x: 4, z: 3, rot: 0, c: '#a8703f' });
  for (const p of [a, b]) await expect.poll(() => game(p, (g) => g.objList.map((o: any) => o.d.k).join()), { timeout: 40_000 }).toBe('flagpole,flag');
  // a visitor can't change it, and nor can nonsense
  await send(b, { t: 'flag', flag: '9'.repeat(600) }); await send(a, { t: 'flag', flag: 'z'.repeat(600) }); await a.waitForTimeout(1500); expect(await inks(a)).toBe('600,true,false');
  // it's still there the next time somebody comes
  await b.close(); const c = await join(browser, 'Later', code); expect(await inks(c)).toBe('600,true,false'); expect(await flown(c)).toBe(2);
  expect(errors).toEqual([]);
});
