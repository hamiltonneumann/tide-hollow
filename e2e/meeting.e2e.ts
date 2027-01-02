// A town meeting: everyone who lives on the island has a seat, whatever they were doing, and goes back to their day afterwards.
import { test, expect } from '@playwright/test';
import { atHome, folkId } from '../client/src/core/villagers';

test('every villager comes to a town meeting, and leaves when it ends', async ({ page }) => {
  test.setTimeout(1_200_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await page.fill('#aName', 'Mayor'); await page.keyboard.press('Enter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click({ timeout: 8000 }).catch(() => {}); }
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 90_000 });
  const game = <T>(f: (g: any) => T) => page.evaluate(`(${f})(window.thDebug.game)`) as Promise<T>, send = (o: object) => page.evaluate((m) => (window as any).thDebug.NET.send(m), o);
  const people = () => page.evaluate(() => (window as any).thDebug.villagers() as { name: string; x: number; z: number; seen: boolean }[]);
  /** How many are in the hall, in view, each in a place of their own. */
  const seated = async () => new Set((await people()).filter((v) => v.seen && v.x > 1190 && v.x < 1210).map((v) => v.x.toFixed(1) + ',' + v.z.toFixed(1))).size;
  const call = async () => { await send({ t: 'hall', op: 'call' }); await expect.poll(() => game((g) => g.hall?.phase), { timeout: 30_000 }).toBe('meet'); };
  const end = async () => { await page.click('#hbEnd'); await expect.poll(() => game((g) => !g.hall && !g.indoor)).toBe(true); };
  await game((g) => { g.P.gotKit = true; g.P.metThomas = true; });

  const names = ['Bella', 'Rex', 'Clover', 'Moss', 'Tilly', 'Bruno', 'Pip'], races = ['cat', 'dog', 'rabbit', 'frog', 'mouse', 'bear', 'chicken'], id = (n: string) => folkId('somewhere', n.toLowerCase());
  for (const [i, n] of names.slice(0, 6).entries()) await send({ t: 'folk', op: 'join', v: { id: id(n), name: n, app: { race: races[i] }, s: [1, 1.1, .85, 1, .8, 1.2][i] } });
  await expect.poll(async () => (await people()).length).toBe(6);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -8, z: -8 }); await expect.poll(() => game((g) => !!g.townhall)).toBe(true);

  // one of them is at home, out of sight, when it's called
  await send({ t: 'npc_home', npc: id('Bella'), x: 8, z: 8, rot: 0 }); await expect.poll(() => game((g) => Object.keys(g.npcHouses).length)).toBe(1);
  let s = Math.floor(Date.now() / 1000); while ([0, 70, 140, 210].some((k) => !atHome(id('Bella'), s + k))) s += 5; await page.evaluate((t) => { const skew = t * 1000 - Date.now(); Object.defineProperty((window as any).thDebug.NET, 'skew', { configurable: true, get: () => skew, set: () => {} }); }, s); // kept, even if the game reconnects and hears the real time
  // she walks home first: up to 25 seconds in the game, however long a slow machine takes over those
  const from = await game((g) => g.T); await expect.poll(async () => !(await people()).find((v) => v.name === 'Bella')!.seen ? 'in' : (await game((g) => g.T)) - from > 40 ? 'still out' : 'walking', { timeout: 600_000 }).not.toBe('walking');
  expect((await people()).find((v) => v.name === 'Bella')!.seen).toBe(false);
  await call(); await expect.poll(seated).toBe(6); await page.waitForTimeout(2500); await page.screenshot({ path: 'test-results/meeting-everyone.png' });

  // the clerk leaves the desk for it, someone who moves in gets a seat, and someone asked to leave gives theirs up
  await send({ t: 'folk', op: 'job', id: id('Rex'), job: 'hall' }); await send({ t: 'folk', op: 'join', v: { id: id('Pip'), name: 'Pip', app: { race: 'chicken' }, s: 1 } }); await expect.poll(seated).toBe(7);
  await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/meeting-seven.png' });
  await send({ t: 'folk', op: 'leave', id: id('Moss') }); await expect.poll(seated).toBe(6); expect((await people()).length).toBe(6);

  // over: nobody is left behind in the hall
  await end(); await expect.poll(async () => (await people()).filter((v) => v.x > 900).length).toBe(0); await expect.poll(async () => (await people()).filter((v) => v.seen).length).toBeGreaterThan(3);
  await page.waitForTimeout(1500); await page.screenshot({ path: 'test-results/meeting-after.png' });
  expect(errors).toEqual([]);
});
