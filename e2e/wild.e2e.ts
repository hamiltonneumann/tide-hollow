// Wild animals: one is won over with food, follows its friend about (and onto a friend's screen), and there's only ever one.
import { test, expect, type Page } from '@playwright/test';

async function signUp(page: Page, name: string) {
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0'); await page.fill('#aName', name); await page.keyboard.press('Enter');
}
const intoGame = (page: Page) => expect(async () => {
  for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
  await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
}).toPass({ timeout: 60_000 });
const wild = (page: Page) => page.evaluate(() => (window as any).thDebug.wild()) as Promise<{ here: { id: string; k: string; x: number; z: number; st: string; h: number }[]; pals: { id: string; k: string; x: number; z: number; sat: boolean }[] }>;
/** Stands right by an animal, without a sound. */
const sneak = async (page: Page, id: string) => { const q = (await wild(page)).here.find(w => w.id === id)!; await page.evaluate(([x, z]) => { const g = (window as any).thDebug.game; g.me.pos.x = x; g.me.pos.z = z; g.me.wx = g.me.wz = 0; }, [q.x + 1.1, q.z] as const); };
async function feed(page: Page, id: string, hearts: number) {
  await expect(async () => {
    const h = (await wild(page)).here.find(w => w.id === id)?.h ?? 3; if (h < hearts) { await sneak(page, id); await page.waitForTimeout(350); await page.keyboard.press('KeyE'); }
    expect((await wild(page)).here.find(w => w.id === id)?.h ?? 3).toBeGreaterThanOrEqual(hearts);
  }).toPass({ timeout: 60_000, intervals: [1000] });
}

test('a wild animal: food, a name, following, a friend sees it, and only ever one', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, 'Ranger'); await page.click('#bNew'); await page.locator('#bCreate').click(); await intoGame(page);
  await page.evaluate(() => { const g = (window as any).thDebug.game; g.P.fruit = 5; g.P.inv[1] = 'fruit'; g.P.fish = { 'f:perch': 5 }; g.P.eq = null; });
  await expect.poll(async () => (await wild(page)).here.length, { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
  const [one, two] = (await wild(page)).here; expect(one.k).not.toBe(two.k);
  // two presents of what it likes best and it's a friend
  await feed(page, one.id, 2); await page.screenshot({ path: 'test-results/wild-fed.png' });
  expect(await page.evaluate(() => { const P = (window as any).thDebug.game.P; return P.fruit + P.fish['f:perch']; })).toBe(9);
  await page.waitForTimeout(2500); await feed(page, one.id, 3);
  const name = page.locator('#petName'); await expect(name).toBeVisible({ timeout: 30_000 }); await name.fill('Biscuit'); await page.click('#petYes');
  await expect(page.locator('#petChip')).toContainText('Biscuit');
  expect((await wild(page)).here.some(w => w.id === one.id)).toBe(false); expect((await wild(page)).pals.map(p => p.id + p.k)).toEqual(['me' + one.k]);
  // it keeps up, and sits down once you stop: a few seconds on the game's own clock, which runs several times slower where there's no graphics card
  const gap = async () => { const p = (await wild(page)).pals[0], m = await page.evaluate(() => { const g = (window as any).thDebug.game.me.pos; return [g.x, g.z]; }); return Math.hypot(p.x - m[0], p.z - m[1]); };
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
  await expect.poll(gap, { timeout: 60_000 }).toBeLessThan(2.6); await expect.poll(async () => (await wild(page)).pals[0].sat, { timeout: 75_000 }).toBe(true); await page.screenshot({ path: 'test-results/wild-pet.png' });
  // a friend on the island sees it too
  const code = await page.evaluate(() => (window as any).thDebug.game.island.code), ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), pal = await ctx.newPage();
  await signUp(pal, 'Guest'); await pal.click('#bJoin'); await pal.fill('#iCode', code); await pal.locator('#bGo').click(); await intoGame(pal);
  await expect.poll(async () => (await wild(pal)).pals.map(p => p.k), { timeout: 30_000 }).toEqual([one.k]); await ctx.close();
  // another one wants to come: first no, then yes, and there's still only one
  for (const yes of [false, true]) {
    await feed(page, two.id, 3); await expect(page.locator('#mPet')).toContainText('only travel with one', { timeout: 30_000 }); await page.click(yes ? '#petYes' : '#petNo');
    if (!yes) { expect((await wild(page)).pals[0].k).toBe(one.k); await expect(page.locator('#petChip')).toContainText('Biscuit'); }
  }
  await expect(name).toBeVisible(); await page.click('#petYes'); await expect.poll(async () => (await wild(page)).pals.map(p => p.k)).toEqual([two.k]);
  // and it's still there after a reload; then goodbye
  await page.reload(); await expect.poll(() => page.evaluate(() => (window as any).thDebug?.game.P.pet?.k)).toBe(two.k);
  await page.locator('#recent [data-code]').first().click(); await intoGame(page); await expect(page.locator('#petChip')).toBeVisible({ timeout: 30_000 });
  await page.click('#petChip'); await page.click('#petNo'); await page.click('#petYes'); await expect(page.locator('#petChip')).toHaveCount(0); expect((await wild(page)).pals).toEqual([]);
  expect(errors).toEqual([]);
});
