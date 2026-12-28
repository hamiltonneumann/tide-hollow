// The map of a new land starts as blank paper: it's painted in where you and your friends go, and is still there next time.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { callTrip, goHome, isle, landed, publish, stand } from './sail';

const errors: string[] = [];
async function join(browser: Browser, name: string, code?: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0'); await page.fill('#aName', name); await page.keyboard.press('Enter');
  if (code) { await page.click('#bJoin'); await page.fill('#iCode', code); await page.click('#bGo'); } else { await page.click('#bNew'); await page.locator('#bCreate').click(); }
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 120_000 });
  return page;
}
const go = (p: Page, x: number, z: number) => p.evaluate(([x, z]) => { const m = (window as any).thDebug.game.me; m.pos.x = x; m.pos.z = z; }, [x, z]);
/** Which of these spots are painted on the map this player has saved. The area is 96 m across, on a 64 by 64 map. */
const painted = (p: Page, spots: number[][]) => p.evaluate((spots) => {
  const P = JSON.parse(localStorage.getItem('th_player')!), m = Object.entries(P.maps || {}).find(([k]) => k.endsWith('/e2epaint'))?.[1] as { b: string } | undefined; if (!m) return 'none';
  const s = atob(m.b), at = (v: number) => Math.floor((v / 96 + .5) * 64); return spots.map(([x, z]) => { const i = at(z) * 64 + at(x); return s.charCodeAt(i >> 3) >> (i & 7) & 1; }).join('');
}, spots);
/** Opens the paper map, and waits for the new parts to be painted in. */
async function look(p: Page, path: string) {
  await p.evaluate(() => { const g = (window as any).thDebug.game; if (!g.P.inv.includes('map')) g.P.inv[1] = 'map'; });
  const open = () => p.evaluate(() => !!(window as any).thDebug.game.mapOpen); // a slow machine can take a while to raise it, and pressing M again would put it away
  await expect(async () => { if (!await open()) await p.keyboard.press('KeyM'); await expect.poll(() => p.evaluate(() => { const g = (window as any).thDebug.game; return g.mapOpen && g.me.c.mapW > .97; }), { timeout: 15_000 }).toBe(true); }).toPass({ timeout: 120_000 });
  await p.waitForTimeout(5000); await p.screenshot({ path }); await p.keyboard.press('KeyM');
}

test('a new land\'s map is painted in by the whole crew, and remembered', async ({ browser }) => {
  test.setTimeout(720_000); errors.length = 0;
  const a = await join(browser, 'Painter'), code = await a.evaluate(() => (window as any).thDebug.game.island.code), b = await join(browser, 'Friend', code);
  await publish('e2epaint', { ...isle('Blank Bay'), foes: [] });
  await callTrip(a, 'e2epaint'); await stand(b, 'deck'); await expect(a.locator('#sailTxt')).toHaveText('Aboard: You and Friend');
  await a.click('#sailGo'); for (const p of [a, b]) await landed(p, 'Blank Bay');
  // one goes west and the other east: both maps get both, and nobody's has the north
  const spots = [[-20, 8], [20, 8], [0, -30]];
  await go(a, -20, 8); await go(b, 20, 8);
  for (const p of [a, b]) await expect.poll(() => painted(p, spots), { timeout: 60_000 }).toBe('110');
  await look(a, 'test-results/map-painted.png');
  // home and back again: still painted, still blank in the north until someone goes there
  await goHome(a); await expect.poll(() => a.evaluate(() => { const D = (window as any).thDebug; return !D.AREA.on && !!D.game.dock; }), { timeout: 120_000 }).toBe(true);
  await callTrip(a, 'e2epaint'); /* nobody else ashore to wait for, so Sam sets off */ await landed(a, 'Blank Bay');
  await a.waitForTimeout(1500); expect(await painted(a, spots)).toBe('110');
  await go(a, 0, -30); await expect.poll(() => painted(a, spots), { timeout: 60_000 }).toBe('111');
  await look(a, 'test-results/map-painted-more.png');
  expect(errors).toEqual([]);
  for (const c of browser.contexts()) await c.close(); // or both games keep running, and slow down the next test
});
