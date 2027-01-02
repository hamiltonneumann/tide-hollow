// Wild animals: one is won over with food, follows its friend about (and onto a friend's screen), and there's only ever one.
import { test, expect, type Page } from '@playwright/test';

async function signUp(page: Page, name: string) {
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0'); await page.fill('#aName', name); await page.keyboard.press('Enter');
}
const intoGame = (page: Page, timeout = 60_000) => expect(async () => {
  for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click().catch(() => {}); }
  await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
}).toPass({ timeout });
const wild = (page: Page) => page.evaluate(() => (window as any).thDebug.wild()) as Promise<{ here: { id: string; k: string; x: number; z: number; st: string; h: number; on: string }[]; pals: { id: string; k: string; x: number; z: number; sat: boolean }[] }>;
/** Stands right by an animal, without a sound. Turning up from nowhere counts as running, and twice in a row startles it, so this waits on the
 *  game's own clock: a second since the last time, and until the animal has stopped running. A slow machine draws one or two frames a second, each worth 0.05 of a second in the game. */
const sneak = (page: Page, id: string) => page.waitForFunction((id) => {
  const w = window as any, D = w.thDebug, q = D.wild().here.find((o: any) => o.id === id), m = D.game.me; if (!q || q.st === 'eat') return true;
  if (q.st === 'run' || D.game.T - (w.hopT ?? -9) < 1) return false; if (Math.hypot(q.x - m.pos.x, q.z - m.pos.z) < 1.8) return true;
  m.pos.x = q.x + 1.1; m.pos.z = q.z; m.wx = m.wz = 0; w.hopT = D.game.T; return false;
}, id, { timeout: 90_000 });
async function feed(page: Page, id: string, hearts: number) {
  await expect(async () => {
    const h = (await wild(page)).here.find(w => w.id === id)?.h ?? 3; if (h < hearts) { await sneak(page, id); await page.keyboard.press('KeyE'); }
    expect((await wild(page)).here.find(w => w.id === id)?.h ?? 3).toBeGreaterThanOrEqual(hearts);
  }).toPass({ timeout: 180_000, intervals: [1000] });
}

const petName = (page: Page) => page.evaluate(() => (window as any).thDebug.game.P.pet?.n || '') as Promise<string>;
/** A new island, with somebody already at your heels if you say who. */
async function island(page: Page, pet?: { k: string; c: number; n: string }): Promise<string[]> {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, 'Ranger'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await intoGame(page);
  if (pet) { await page.evaluate((p) => { (window as any).thDebug.game.P.pet = p; }, pet); await expect.poll(() => petName(page)).toBe(pet.n); }
  return errors;
}
/** Plenty of what they all like, and two different animals to give it to. */
async function pocketful(page: Page) {
  await page.evaluate(() => { const g = (window as any).thDebug.game; g.P.fruit = 5; g.P.inv[1] = 'fruit'; g.P.fish = { 'f:perch': 5 }; g.P.eq = null; });
  await expect.poll(async () => (await wild(page)).here.length, { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
  const [one, two] = (await wild(page)).here; expect(one.k).not.toBe(two.k); return [one, two];
}

test('a wild animal: food, a name, and it follows you', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await island(page), [one] = await pocketful(page);
  // two presents of what it likes best and it's a friend
  expect((await wild(page)).here.every(w => !w.on)).toBe(true); // a wild one wears nothing that says what it's good at
  await feed(page, one.id, 2); await page.screenshot({ path: 'test-results/wild-fed.png' });
  expect(await page.evaluate(() => { const P = (window as any).thDebug.game.P; return P.fruit + P.fish['f:perch']; })).toBe(9);
  await page.waitForTimeout(2500); await feed(page, one.id, 3);
  // it finishes eating first, and its hearts fill in: 3.4 seconds on the game's own clock, about 68 frames, and a busy computer with no graphics card can take over half a second for each
  const name = page.locator('#petName'); await expect(name).toBeVisible({ timeout: 90_000 }); await name.fill('Biscuit'); await page.click('#petYes');
  await expect.poll(() => petName(page)).toBe('Biscuit');
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.P.level)).toBeGreaterThan(1); // XP for making a friend, once its naming card is closed
  expect((await wild(page)).here.some(w => w.id === one.id)).toBe(false); expect((await wild(page)).pals.map(p => p.id + p.k)).toEqual(['me' + one.k]);
  // it keeps up, and sits down once you stop: a few seconds on the game's own clock, which runs several times slower where there's no graphics card
  const gap = async () => { const p = (await wild(page)).pals[0], m = await page.evaluate(() => { const g = (window as any).thDebug.game.me.pos; return [g.x, g.z]; }); return Math.hypot(p.x - m[0], p.z - m[1]); };
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
  await expect.poll(gap, { timeout: 60_000 }).toBeLessThan(2.6); await expect.poll(async () => (await wild(page)).pals[0].sat, { timeout: 75_000 }).toBe(true); await page.screenshot({ path: 'test-results/wild-pet.png' });
  expect(errors).toEqual([]);
});

test('an animal finishes a bite before it takes another, and you never eat its fruit', async ({ page }) => {
  test.setTimeout(720_000);
  const errors = await island(page); await pocketful(page); const one = (await wild(page)).here[0], act = page.locator('#act');
  // hurt, with only fruit, and holding it: just what made you eat it yourself
  const hungry = () => page.evaluate(() => { const g = (window as any).thDebug.game; g.P.fish = {}; g.P.eq = 'fruit'; g.P.hp = 5; }); await hungry();
  const fruit = () => page.evaluate(() => (window as any).thDebug.game.P.fruit) as Promise<number>, st = async () => (await wild(page)).here.find(w => w.id === one.id)?.st, eating = () => page.evaluate(() => (window as any).thDebug.game.me.c.act?.k) as Promise<string | undefined>;
  // a press from inside the page, so that a look and a press can happen between two frames
  await page.evaluate(() => { (window as any).pressE = () => { for (const k of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(k, { code: 'KeyE', bubbles: true, cancelable: true })); }; });
  // with no animal about, you do eat one
  await expect(async () => {
    await page.evaluate(() => { const D = (window as any).thDebug, here = D.wild().here, m = D.game.me; let far = -1; for (let i = 0; i < 24; i++) { const x = Math.cos(i * .2618) * 16, z = Math.sin(i * .2618) * 16, d = Math.min(...here.map((w: any) => Math.hypot(w.x - x, w.z - z))); if (d > far) { far = d; m.pos.x = x; m.pos.z = z; } } m.wx = m.wz = 0; (window as any).hopT = D.game.T; });
    await page.waitForTimeout(350); await hungry(); await page.evaluate(() => (window as any).pressE()); await expect.poll(fruit, { timeout: 40_000 }).toBe(4);
  }).toPass({ timeout: 120_000 }); await expect.poll(eating).toBeUndefined(); await page.evaluate(() => { (window as any).thDebug.game.P.fruit = 5; });
  // a few steps away it's still the animal's: nothing is eaten, and it says why
  await page.evaluate((id) => { const D = (window as any).thDebug, q = D.wild().here.find((w: any) => w.id === id), m = D.game.me; m.pos.x = q.x + 3.2; m.pos.z = q.z; m.wx = m.wz = 0; (window as any).hopT = D.game.T; }, one.id); await page.waitForTimeout(300); await hungry();
  await page.keyboard.press('KeyE'); await expect(page.locator('body')).toContainText('This fruit is for the'); expect(await eating()).toBeUndefined(); expect(await fruit()).toBe(5);
  // one goes to the animal, and however often you press while it eats, no other leaves your hand
  await expect(async () => { if (await st() !== 'eat') { await sneak(page, one.id); await page.keyboard.press('KeyE'); } expect(await st()).toBe('eat'); }).toPass({ timeout: 180_000, intervals: [1000] }); await expect(act).toContainText('is eating');
  // looking and pressing happen in one go: otherwise the bite can end in between, and the next fruit is thrown quite rightly
  const press = () => page.evaluate((id) => {
    const D = (window as any).thDebug, g = D.game, st = () => D.wild().here.find((w: any) => w.id === id)?.st, was = st(), had = g.P.fruit; if (was !== 'eat') return null;
    g.P.hp = 5; (window as any).pressE(); return { had, left: g.P.fruit, act: g.me.c.act?.k ?? '', st: st() };
  }, one.id);
  let n = 0; for (let q = await press(); q; q = await press()) { expect(q).toEqual({ had: 4, left: 4, act: '', st: 'eat' }); if (n++ === 1) await page.screenshot({ path: 'test-results/wild-eating.png' }); await page.waitForTimeout(60); }
  expect(n).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});

test('a friend on the island sees the animal that follows you', async ({ page, browser }) => {
  test.setTimeout(600_000);
  const errors = await island(page, { k: 'fox', c: 0, n: 'Biscuit' });
  const code = await page.evaluate(() => (window as any).thDebug.game.island.code), ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), pal = await ctx.newPage(); pal.on('pageerror', (e) => errors.push(e.message));
  // two games drawn at once on one machine: getting in takes a good while longer
  await signUp(pal, 'Guest'); await pal.click('#bIsles'); await pal.click(`[data-code=\"${code}\"]`); await intoGame(pal, 150_000);
  await expect.poll(async () => (await wild(pal)).pals.map(p => p.k), { timeout: 30_000 }).toEqual(['fox']); await ctx.close();
  expect(errors).toEqual([]);
});

test('only ever one animal follows you: a swap, a reload, and goodbye', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await island(page), [one, two] = await pocketful(page), name = page.locator('#petName');
  await page.evaluate((k) => { (window as any).thDebug.game.P.pet = { k, c: 0, n: 'Biscuit' }; }, one.k); await expect.poll(() => petName(page)).toBe('Biscuit');
  // another one wants to come: first no, then yes, and there's still only one
  for (const yes of [false, true]) {
    await feed(page, two.id, 3); await expect(page.locator('#mPet')).toContainText('only travel with one', { timeout: 90_000 }); await expect(page.locator('#mPet .rareTag')).toHaveCount(0); /* nothing tells you how rare it is until it's yours */ await page.click(yes ? '#petYes' : '#petNo');
    if (!yes) { expect((await wild(page)).pals[0].k).toBe(one.k); await expect.poll(() => petName(page)).toBe('Biscuit'); }
  }
  await expect(name).toBeVisible(); await page.click('#petYes'); await expect.poll(async () => (await wild(page)).pals.map(p => p.k)).toEqual([two.k]);
  // and it's still there after a reload; then goodbye
  await page.reload(); await expect.poll(() => page.evaluate(() => (window as any).thDebug?.game.P.pet?.k)).toBe(two.k);
  await page.click('#bIsles'); await page.click('#recent .big [data-code]'); await intoGame(page); await expect.poll(async () => (await wild(page)).pals.length, { timeout: 30_000 }).toBe(1);
  await page.click('#hud .pb.me'); await page.click('#pPaw'); await page.locator('#ppFree').hover(); await page.mouse.down(); await expect(page.locator('#mPetPass')).toBeHidden({ timeout: 30_000 }); await page.mouse.up(); await page.click('#hud .pb.me'); await expect(page.locator('#pPhoto')).toBeVisible(); await expect(page.locator('#pPaw')).toBeHidden(); await page.keyboard.press('Escape'); expect((await wild(page)).pals).toEqual([]);
  expect(errors).toEqual([]);
});
