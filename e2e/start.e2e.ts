// A new player's first minutes: waking up on the beach, the character creator, Thomas's welcome, and building the dock that
// lets the pirate ship land. And an island from before all this, which keeps the dock it always had.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { befriend, call, stand } from './sail';

async function start(browser: Browser, name: string) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await expect(page.locator('#aName')).toBeVisible({ timeout: 60_000 });
  await page.fill('#aName', name); await page.keyboard.press('Enter'); await expect(page.locator('#bNew')).toBeVisible();
  return { ctx, page, errors };
}
const see = (page: Page) => page.evaluate(() => { const D = (window as any).thDebug, g = D.game; return { mode: g.mode, dock: !!g.dock, moored: D.MOOR.decks.length > 0, inv: g.P.inv.filter(Boolean) as string[], hall: !!g.civic.thReady }; });
/** Walks up to Thomas (without the walk) and reads everything he has to say. */
async function hearThomas(page: Page): Promise<string> {
  const bubble = page.locator('#bubble'); let all = '';
  await expect(async () => {
    await page.evaluate(() => { const g = (window as any).thDebug.game, t = g.thomas; g.me.pos.x = t.pos.x + 1.3; g.me.pos.z = t.pos.z; g.me.wx = g.me.wz = 0; });
    await page.waitForTimeout(300); await page.keyboard.press('KeyE'); await expect(bubble).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 40_000 });
  for (let i = 0; i < 20 && await bubble.isVisible(); i++) { all += await bubble.textContent() + '\n'; await page.keyboard.press('KeyE'); await page.waitForTimeout(300); }
  await expect(bubble).toBeHidden(); return all;
}

test('a new player wakes on the beach, meets Thomas, and builds the dock the ship lands at', async ({ browser }) => {
  test.setTimeout(300_000);
  const { ctx, page, errors } = await start(browser, 'Castaway');
  await page.click('#bNew'); await page.click('#bCreate');
  // waking up, then the creator opens by itself
  await expect(page.locator('#lids')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#say')).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: 'test-results/start-wake.png' });
  await expect(page.locator('#custom')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#lids')).toBeHidden();
  await page.click('#cDone'); await expect(page.locator('#hud')).toBeVisible();
  await page.screenshot({ path: 'test-results/start-beach.png' });
  expect(await see(page)).toEqual({ mode: 'play', dock: false, moored: false, inv: [], hall: false });
  // Thomas: a backpack, and once it's on, the camera, the map and the dock
  expect(await hearThomas(page)).toContain('starter backpack');
  expect(await hearThomas(page)).toContain('Put your backpack on');
  await page.click('#bBag'); await page.locator('#bag [data-item=backpack]').click();
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.P.pack)).toBeTruthy();
  expect(await hearThomas(page)).toContain('we don\'t have a dock');
  expect((await see(page)).inv.sort()).toEqual(['camera', 'dock', 'map']);
  // no town hall and no exploring until it's built
  expect(await hearThomas(page)).toContain('The dock is in your pockets'); expect((await see(page)).hall).toBe(false);
  // put away by mistake: he has it again
  await page.evaluate(() => { const D = (window as any).thDebug; D.dropItem(D.game.P.inv.indexOf('dock')); });
  expect((await see(page)).inv).not.toContain('dock');
  expect(await hearThomas(page)).toContain('still needs a dock'); expect((await see(page)).inv).toContain('dock');
  // build it on the beach, with the real tool: hold it, point, click, yes
  await page.evaluate(() => { const g = (window as any).thDebug.game; g.me.pos.x = g.DOCK0.x - 4; g.me.pos.z = 0; g.me.wx = g.me.wz = 0; g.me.yaw = Math.PI / 2; });
  await page.keyboard.press('Digit' + (1 + await page.evaluate(() => (window as any).thDebug.game.P.inv.indexOf('dock'))));
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.hp?.kind)).toBe('dock');
  await page.waitForTimeout(1500); // the camera rises
  await expect(async () => {
    const at = await page.evaluate(() => { const D = (window as any).thDebug, g = D.game, v = g.me.pos.clone().set(g.DOCK0.x, .4, 0).project(D.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
    await page.mouse.move(at[0], at[1]); await page.waitForTimeout(400); await page.mouse.click(at[0], at[1]);
    await expect(page.locator('#mHouse')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 40_000 });
  await page.screenshot({ path: 'test-results/start-placing.png' });
  await page.click('#hsYes');
  await expect.poll(async () => (await see(page)).dock).toBe(true);
  await expect.poll(async () => (await see(page)).moored, { timeout: 120_000 }).toBe(true);
  await page.screenshot({ path: 'test-results/start-ship.png' });
  // the town hall comes next
  expect(await hearThomas(page)).toContain('Sailor Sam'); await expect.poll(async () => (await see(page)).hall).toBe(true);
  // still there after leaving, and nobody wakes on the beach twice
  await page.locator('[data-go="leave"]').first().dispatchEvent('click'); await page.click('#bLeave');
  await page.locator('#recent button[data-code]').first().click();
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#custom')).toBeHidden();
  await expect.poll(async () => (await see(page)).moored).toBe(true);
  expect(errors).toEqual([]); await ctx.close();
});

test('an island from before keeps its dock, its ship and its player', async ({ browser }) => {
  const { ctx, page, errors } = await start(browser, 'Oldtimer');
  // made straight in the sheet, as every island was before new ones started without a dock
  const sheet = async (action: string, data: object) => (await (await fetch('http://127.0.0.1:8790/', { method: 'POST', body: JSON.stringify({ action, data }) })).json()).data;
  const pid = await page.evaluate(() => (window as any).thDebug.NET.pid), code = (await sheet('createIsland', { name: 'Old Cove', owner_id: pid })).island_code;
  await sheet('introDone', { island_code: code, player_id: pid });
  expect((await call('/api/islands/live', { codes: [code] })).ok).toBe(true);
  await page.click('#bJoin'); await page.fill('#iCode', code); await page.click('#bGo');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#custom')).toBeHidden();
  const s = await see(page); expect([s.mode, s.dock, s.moored]).toEqual(['play', true, true]);
  expect(errors).toEqual([]); await ctx.close();
});

test('a new island starts with nothing on your back, whatever you carried on the last one', async ({ browser }) => {
  test.setTimeout(300_000);
  const { ctx, page, errors } = await start(browser, 'Starter');
  const back = () => page.evaluate(() => { const g = (window as any).thDebug.game; return [g.mode, !!g.me?.c.swBack.visible, !!g.P.app.sword, !!g.A?.sword].join(); });
  const begin = async () => { await page.click('#bNew'); await page.locator('#bCreate').click(); await expect(page.locator('#skip')).toBeVisible({ timeout: 60_000 }); };
  const play = async () => { await page.locator('#skip').click(); await expect(page.locator('#custom')).toBeVisible({ timeout: 60_000 }); };
  const done = async () => { await page.click('#cDone'); await expect(page.locator('#custom')).toBeHidden({ timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 }); };
  await begin(); expect(await back()).toBe('intro,false,false,false'); await play(); await done();
  // a cutlass, as Sam gives it: now it shows
  await page.evaluate(() => { (window as any).thDebug.game.P.inv[0] = 'cutlass'; }); await expect.poll(back).toMatch(/^play,true,true/);
  // and some rank and money, which stay behind too
  const rank = () => page.evaluate(() => { const P = (window as any).thDebug.game.P; return [P.level, P.xp, P.coins | 0].join(); });
  await page.evaluate(() => { const D = (window as any).thDebug; D.gainXP(500); D.game.P.coins = 90; }); const had = await rank(); expect(had).not.toMatch(/^1,/);
  const first = await page.evaluate(() => (window as any).thDebug.game.island.code);
  await page.locator('[data-go="leave"]').first().dispatchEvent('click'); await page.click('#bLeave');
  // the next island: gone on the beach, in the creator, and after it
  await begin(); expect(await back()).toMatch(/^intro,false,false/); await play(); expect(await back()).toBe('custom,false,false,false');
  await page.screenshot({ path: 'test-results/start-creator.png' });
  await done(); expect(await back()).toMatch(/^play,false,false/);
  expect(await rank()).toBe('1,0,0'); await expect(page.locator('#hud .pb.me')).toContainText('Lv 0');
  expect(await page.evaluate((c) => { const k = (window as any).thDebug.game.P.kits[c]; return [k.level, k.xp, k.coins].join(); }, first)).toBe(had); // still there for when you go back
  expect(errors).toEqual([]); await ctx.close();
});

test('Sailor Sam teaches you on every new island, even if he has taught you on another', async ({ browser }) => {
  test.setTimeout(300_000);
  const { ctx, page, errors } = await start(browser, 'Twice'), pal = () => page.evaluate(() => !!(window as any).thDebug.game.P.samPal);
  const fresh = async () => { await page.click('#bNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 }); };
  await fresh(); await befriend(page);
  await page.locator('[data-go="leave"]').first().dispatchEvent('click'); await page.click('#bLeave');
  await fresh(); expect(await pal()).toBe(false);
  await stand(page, 'deck'); const says = page.locator('#bubble');
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(says.locator('.snm')).toHaveText('Sailor Sam', { timeout: 2000 }); }).toPass({ timeout: 40_000 });
  await expect(async () => { if (!(await says.textContent())!.includes('duel me')) await page.keyboard.press('KeyE'); await expect(says).toContainText('duel me', { timeout: 1000 }); }).toPass({ timeout: 60_000 });
  await expect(page.locator('#mSail')).toBeHidden(); expect(await page.evaluate(() => (window as any).thDebug.game.P.inv.includes('cutlass'))).toBe(true);
  expect(errors).toEqual([]); await ctx.close();
});

test('placing the dock with one thumb still walking: lifting that thumb always stops you', async ({ browser }) => {
  test.setTimeout(180_000);
  const { ctx, page, errors } = await start(browser, 'Runner');
  await page.click('#bNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 });
  const touch = (type: string, id: number, x: number, y: number) => page.evaluate(([type, id, x, y]) => { document.querySelector('canvas')!.dispatchEvent(new PointerEvent(type as string, { pointerId: id as number, pointerType: 'touch', clientX: x as number, clientY: y as number, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 })); }, [type, id, x, y] as (string | number)[]);
  const stick = page.locator('#stickL'), dragging = () => page.evaluate(() => (window as any).thDebug.game.hp?.drag?.id ?? 0);
  await page.evaluate(() => { (window as any).thDebug.game.P.inv[0] = 'dock'; }); await page.keyboard.press('Digit1');
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.hp?.kind)).toBe('dock');
  // small words say what a tap does, or why the dock can't go there
  const hint = page.locator('#placeHint'), aim = (x: number) => page.evaluate((x) => { const g = (window as any).thDebug.game; g.hp.tx = x; g.hp.tz = g.DOCK0.z; g.hp.rot = 0; }, x), shore = await page.evaluate(() => (window as any).thDebug.game.DOCK0.x);
  await aim(shore); await expect(hint).toHaveText(/^(Tap|Click) to confirm$/); await page.screenshot({ path: 'test-results/place-hint.png' });
  await aim(0); await expect(hint).not.toContainText('confirm'); await expect(hint).toBeVisible();
  for (const last of ['pointerup', 'pointercancel']) {
    await touch('pointerdown', 11, 80, 250); await touch('pointermove', 11, 40, 250); await expect(stick).toBeVisible();
    await touch('pointerdown', 12, 300, 200); await touch('pointermove', 12, 250, 200); expect(await dragging()).toBe(12); // the other finger drags the dock
    await touch(last, 11, 40, 250); await expect(stick).toBeHidden(); expect(await dragging()).toBe(12); // no more walking, and the dock is still in hand
    await touch('pointerup', 12, 250, 200); expect(await dragging()).toBe(0);
  }
  await page.keyboard.press('KeyQ'); await expect(hint).toBeHidden(); // put away
  expect(errors).toEqual([]); await ctx.close();
});

test('the town hall turns before you build it, and its door is where it faces', async ({ browser }) => {
  test.setTimeout(240_000);
  const { ctx, page, errors } = await start(browser, 'Turner'), ev = (f: (D: any) => unknown) => page.evaluate(`(${f})(window.thDebug)`) as Promise<any>;
  await page.click('#bNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 60_000 });
  await ev((D) => { D.NET.send({ t: 'thomas_th' }); }); await expect.poll(() => ev((D) => D.game.P.inv.includes('townhall'))).toBe(true);
  // it starts out facing you, and the turn button takes it round
  await ev((D) => { const g = D.game; g.me.pos.x = g.me.pos.z = 0; g.me.wx = g.me.wz = 0; });
  await page.keyboard.press('Digit' + (1 + await ev((D) => D.game.P.inv.indexOf('townhall'))));
  await expect(page.locator('#bRot')).toBeVisible();
  const rot = () => ev((D) => { const h = D.game.hp; return Math.round(((h.rot / (Math.PI / 2)) % 4 + 4) % 4); }); expect(await rot()).toBe(0);
  for (let i = 1; i <= 5; i++) { await page.click('#bRot'); expect(await rot()).toBe(i % 4); } // all the way round, and once more
  // a clear spot for it, then build
  await page.evaluate(async () => { const g = (window as any).thDebug.game, frame = () => new Promise(r => requestAnimationFrame(r)); for (let r = 0; r < 24; r += 3) for (let a = 0; a < 6.3; a += 6.3 / (r * 2 + 1)) { g.hp.tx = Math.cos(a) * r; g.hp.tz = Math.sin(a) * r; await frame(); await frame(); if (g.hp.ok) return; } });
  expect(await ev((D) => D.game.hp.ok)).toBe(true); await page.screenshot({ path: 'test-results/hall-turning.png' });
  await page.evaluate(() => (document.querySelector('#hsYes') as HTMLElement).click());
  await expect.poll(() => ev((D) => !!D.game.townhall)).toBe(true);
  const door = await ev((D) => { const h = D.game.townhall, s = Math.sin(h.rot), c = Math.cos(h.rot); D.game.me.pos.x = h.x + s * 3.2; D.game.me.pos.z = h.z + c * 3.2; D.game.me.wx = D.game.me.wz = 0; D.game.me.yaw = h.rot + Math.PI; D.view.yaw = D.view.inYaw = -h.rot; return [Math.round(((h.rot / (Math.PI / 2)) % 4 + 4) % 4), Math.abs(D.game.civic.th.rot - h.rot) < .01]; });
  expect(door).toEqual([1, true]); await page.waitForTimeout(1200); await page.screenshot({ path: 'test-results/hall-turned.png' });
  await expect(page.locator('#act')).toContainText('enter town hall'); await page.keyboard.press('KeyE');
  await expect.poll(() => ev((D) => D.game.indoor?.h === D.game.townhall && !!D.game.indoor), { timeout: 30_000 }).toBe(true);
  expect(errors).toEqual([]); await ctx.close();
});
