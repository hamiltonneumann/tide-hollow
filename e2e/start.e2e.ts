// A new player's first minutes: waking up on the beach, the character creator, Thomas's welcome, the town hall, a practice
// build, and the dock that lets the pirate ship land. And an island from before all this, which keeps the dock it always had.
import { pick } from './permit';
import { test, expect, type Browser, type Page } from '@playwright/test';
import { played } from './fights';
import { befriend, call } from './sail';

/** From the menu to naming a new island: on the sea chart once you have one. */
const nameIsland = async (page: Page) => { await expect(page.locator('#signs')).toBeVisible(); if (await page.locator('#bIsles').isVisible()) { await page.click('#bIsles'); await page.click('#cNew'); } else await page.click('#bNew'); };

async function start(browser: Browser, name: string) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug&plants=0');
  await expect(page.locator('#aName')).toBeVisible({ timeout: 150_000 });
  await page.fill('#aName', name); await page.keyboard.press('Enter'); await expect(page.locator('#bNew')).toBeVisible();
  return { ctx, page, errors };
}
const see = (page: Page) => page.evaluate(() => { const D = (window as any).thDebug, g = D.game; return { mode: g.mode, dock: !!g.dock, moored: D.MOOR.decks.length > 0, inv: g.P.inv.filter(Boolean) as string[], hall: !!g.civic.thReady }; });
/** Walks up to Thomas (without the walk) and reads everything he has to say. */
async function hearThomas(page: Page): Promise<string> {
  const bubble = page.locator('#bubble'); let all = '';
  await expect(async () => {
    await page.evaluate(() => { const g = (window as any).thDebug.game, t = g.thomas, h = g.townhall; let ux = 1, uz = 0;
      // at the town hall's door the button goes in instead of talking, and he waits there for as long as you're near: so off the doorstep, and you on his far side
      if (h) { const x = h.x + Math.sin(h.rot || 0) * 2.7, z = h.z + Math.cos(h.rot || 0) * 2.7, d = Math.hypot(t.pos.x - x, t.pos.z - z); if (d < 4.5) { if (d > .1) { ux = (t.pos.x - x) / d; uz = (t.pos.z - z) / d; } t.pos.x = x + ux * 4.5; t.pos.z = z + uz * 4.5; } }
      g.me.pos.x = t.pos.x + ux * 1.3; g.me.pos.z = t.pos.z + uz * 1.3; g.me.wx = g.me.wz = 0; });
    await played(page, .12); /* a slow machine takes longer than that over one frame, and until the next one the button still does what it did where you stood before: at the hall's door, go in */ await page.waitForTimeout(300); await page.keyboard.press('KeyE'); await expect(bubble).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 120_000 });
  for (let i = 0; i < 20 && await bubble.isVisible(); i++) { all += await bubble.textContent() + '\n'; await page.keyboard.press('KeyE'); await page.waitForTimeout(300); }
  await expect(bubble).toBeHidden(); return all;
}

/** Takes something out of your pockets with its number key. */
async function hold(page: Page, k: string) {
  await page.keyboard.press('Digit' + (1 + await page.evaluate((k) => (window as any).thDebug.game.P.inv.indexOf(k), k)));
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.P.eq)).toBe(k);
}
/** Where a spot on the ground is on the screen just now. */
const onScreen = (page: Page, x: number, z: number) => page.evaluate(([x, z]) => { const D = (window as any).thDebug, v = D.game.me.pos.clone().set(x, .4, z).project(D.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [x, z]);
/** Builds what you're holding with the real tool: point, click, yes. nudge: how far to step east if it can't go there. */
async function buildAt(page: Page, x: number, z: number, nudge = 0) {
  await page.waitForTimeout(1500); let n = 0; // the camera rises
  await expect(async () => {
    const at = await onScreen(page, x + nudge * (n++ % 5), z); await page.mouse.move(at[0], at[1]); await page.waitForTimeout(400); await page.mouse.click(at[0], at[1]);
    await expect(page.locator('#mHouse')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 120_000 });
  await page.screenshot({ path: `test-results/start-build-${Math.round(x)}.png` }); await page.click('#hsYes');
}

test('a new player wakes on the beach, meets Thomas, learns to build, and makes the dock the ship lands at', async ({ browser }) => {
  test.setTimeout(720_000); // GitHub's slowest machines draw about one frame a second, and the game only moves on by a twentieth of a second in each
  const { ctx, page, errors } = await start(browser, 'Castaway');
  await page.click('#bNew'); await page.click('#bCreate');
  // waking up, then the creator opens by itself
  await expect(page.locator('#lids')).toBeVisible({ timeout: 150_000 }); await expect(page.locator('#say')).toBeVisible({ timeout: 150_000 });
  await page.screenshot({ path: 'test-results/start-wake.png' });
  await expect(page.locator('#custom')).toBeVisible({ timeout: 150_000 }); await expect(page.locator('#lids')).toBeHidden();
  await page.click('#cDone'); await expect(page.locator('#hud')).toBeVisible();
  await page.screenshot({ path: 'test-results/start-beach.png' });
  expect(await see(page)).toEqual({ mode: 'play', dock: false, moored: false, inv: [], hall: false });
  // Thomas: a backpack, and once it's on, the camera and the map
  expect(await hearThomas(page)).toContain('starter backpack');
  expect(await hearThomas(page)).toContain('Put your backpack on');
  await page.click('#bBag'); await page.locator('#bag [data-item=backpack]').click();
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.P.pack)).toBeTruthy();
  // the town hall comes first, and no exploring yet
  expect(await hearThomas(page)).toContain('needs a town hall'); await expect.poll(async () => (await see(page)).hall).toBe(true);
  expect((await see(page)).inv.sort()).toEqual(['townhall']); expect(await page.evaluate(() => (window as any).thDebug.game.P.tools)).toEqual(['camera', 'map']); // they take no place
  expect(await hearThomas(page)).toContain('Build the town hall first');
  await hold(page, 'townhall');
  // somewhere with room for it: every island's trees are in different places
  await page.evaluate(() => { const g = (window as any).thDebug.game, clear = (x: number, z: number) => Math.min(...g.colliders.map((c: any) => Math.hypot(c.x - x, c.z - z) - (c.r || 0))); let best = -1, at = [0, 0];
    for (let x = -14; x <= 14; x++) for (let z = -14; z <= 14; z++) if (clear(x, z) > best) { best = clear(x, z); at = [x, z]; }
    for (const t of [...g.trees]) if (Math.abs(t.x - at[0]) < 6 && Math.abs(t.z - at[1]) < 9) { g.trees.splice(g.trees.indexOf(t), 1); const i = g.colliders.indexOf(t); if (i >= 0) g.colliders.splice(i, 1); }
    (window as any).__spot = at; g.me.pos.x = at[0]; g.me.pos.z = at[1] + 6; g.me.wx = g.me.wz = 0; });
  let [hx, hz] = await page.evaluate(() => (window as any).__spot as number[]);
  await buildAt(page, hx, hz); await expect.poll(() => page.evaluate(() => !!(window as any).thDebug.game.civic.th)).toBe(true);
  [hx, hz] = await page.evaluate(() => { const t = (window as any).thDebug.game.townhall; return [t.x, t.z]; }); // where it really went: a click while the camera is still rising can land a step or two away
  // learning to build: no dock until something has been made with a permit
  expect(await hearThomas(page)).toContain('practise building'); expect((await see(page)).inv).not.toContain('dock');
  expect(await hearThomas(page)).toContain('Take a building permit'); expect((await see(page)).inv).not.toContain('dock');
  // in at the door, over to the permit desk (4.9, -1.4 in the hall), and out again with a permit
  const at = (x: number, z: number) => page.evaluate(([x, z]) => { const m = (window as any).thDebug.game.me; m.pos.x = x; m.pos.z = z; m.wx = m.wz = 0; }, [x, z]), indoor = () => page.evaluate(() => !!(window as any).thDebug.game.indoor);
  await expect(async () => { if (!await indoor()) { await at(hx, hz + 3.4); await page.waitForTimeout(300); await page.keyboard.press('KeyE'); } await expect.poll(indoor, { timeout: 10_000 }).toBe(true); }).toPass({ timeout: 120_000 });
  await expect(async () => { await at(1200 + 4.9, .2); await page.waitForTimeout(300); await page.keyboard.press('KeyE'); await expect(page.locator('#mTown')).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 120_000 });
  await expect(page.locator('#twTitle')).toHaveText('Thomas, town clerk'); /* until a villager has the job */ await page.click('#twPermits'); await expect(page.locator('#twPermits')).toContainText('You have it'); await page.locator('.pget').click();
  await expect(async () => { if (await indoor()) await at(1200, 6.4); await expect.poll(indoor, { timeout: 10_000 }).toBe(false); }).toPass({ timeout: 120_000 });
  /* it comes out in your hand by itself */ await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.P.eq)).toBe('pbuild'); await pick(page, 'path');
  await page.waitForTimeout(1500);
  await expect(async () => { const at = await onScreen(page, hx + 2.5, hz + 5.5); await page.mouse.click(at[0], at[1]); await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.gOv.size), { timeout: 2000 }).toBeGreaterThan(0); }).toPass({ timeout: 120_000 });
  // now the dock; put away by mistake, he has it again
  expect(await hearThomas(page)).toContain('needs a dock'); expect((await see(page)).inv).toContain('dock'); expect((await see(page)).dock).toBe(false);
  await page.evaluate(() => { const D = (window as any).thDebug; D.dropItem(D.game.P.inv.indexOf('dock')); });
  expect((await see(page)).inv).not.toContain('dock');
  expect(await hearThomas(page)).toContain('needs a dock'); expect(await hearThomas(page)).toContain('The dock is in your pockets');
  // build it on the beach, with the real tool: hold it, point, click, yes
  await page.evaluate(() => { const g = (window as any).thDebug.game; g.me.pos.x = g.DOCK0.x - 4; g.me.pos.z = 0; g.me.wx = g.me.wz = 0; g.me.yaw = Math.PI / 2; });
  await hold(page, 'dock'); await buildAt(page, await page.evaluate(() => (window as any).thDebug.game.DOCK0.x), 0, .7); // on some islands the grass reaches a little further, so step toward the sea until it fits
  await expect.poll(async () => (await see(page)).dock).toBe(true);
  await expect.poll(async () => (await see(page)).moored, { timeout: 120_000 }).toBe(true);
  await page.screenshot({ path: 'test-results/start-ship.png' });
  // still there after leaving, and nobody wakes on the beach twice
  await page.locator('[data-go="leave"]').first().dispatchEvent('click'); await page.click('#bLeave');
  await page.click('#bPlay');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 150_000 }); await expect(page.locator('#custom')).toBeHidden();
  await expect.poll(async () => (await see(page)).moored).toBe(true);
  expect(errors).toEqual([]); await ctx.close();
});

// the fresh start of 2026-12-30: nothing from before it comes back, from the device or from the sheet, and the world maker's account can still build
test('everyone starts over: progress, looks and islands from before are gone, the world maker stays', async ({ browser }) => {
  const sheet = async (action: string, data: object) => (await (await fetch('http://127.0.0.1:8790/', { method: 'POST', body: JSON.stringify({ action, data }) })).json()).data;
  const pid = 'p_e2eold' + Date.now().toString(36); /* new each run: starting over happens once per account */ await sheet('login', { google_sub: 'guest:' + pid });
  await sheet('savePlayer', { player_id: pid, username: 'Oldtimer', level: 12, xp: 50, home_island_code: 'AAAA-2222' }); await sheet('saveLook', { player_id: pid, head: 'round', skin: '#123456' });
  const code = (await sheet('createIsland', { name: 'Old Cove', owner_id: pid })).island_code;
  // the page from before asks to sign in: told to open the game again
  expect((await call('/api/login', { guest_id: pid })).error).toContain('updated');
  const ctx = await browser.newContext(), page = await ctx.newPage(), errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort());
  await page.goto('/api/health');
  await page.evaluate(([pid, code]) => { const put = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v)), kit = { level: 12, coins: 900, inv: ['katana', null], beat: ['shogun'] };
    put('th_world', 2); put('th_player', { ...kit, id: pid, username: 'Oldtimer', app: { head: 'round' }, invV: 4, kitCode: code, kits: { [code]: kit, 'BBBB-3333': kit }, mine: { kit, at: code }, best: 11, friends: [{ id: 'p_abcd', name: 'Pal' }], set: { sound: false } });
    put('th_islands', { [code]: { code, name: 'Old Cove', seed: 5, owner: pid, items: [] } }); put('th_kits_old', { kits: { [code]: kit } }); put('th_sess', { pid, token: pid + '.9999999999999.x', username: 'Oldtimer', google: false }); put('th_photos', [{ src: 'data:,' }]); put('th_mk', { id: 'draft1', rev: 1, doc: { name: 'Draft' } });
  }, [pid, code]);
  await page.goto('/?plants=0&debug'); await expect(page.locator('#aName')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#aName')).toHaveValue('');
  const P = await page.evaluate(() => { const g = (window as any).thDebug.game.P, had = (k: string) => localStorage.getItem(k) !== null; return { lv: g.level, coins: g.coins || 0, kits: Object.keys(g.kits || {}).length, best: g.best || 0, inv: g.inv.filter(Boolean).length, beat: (g.beat || []).length, friends: (g.friends || []).length, sound: g.set.sound, isles: Object.keys(JSON.parse(localStorage.getItem('th_islands') || '{}')).length, gone: ['th_sess', 'th_kits_old'].some(had), photos: JSON.parse(localStorage.getItem('th_photos')!).length, draft: had('th_mk') }; });
  expect(P).toEqual({ lv: 1, coins: 0, kits: 0, best: 0, inv: 0, beat: 0, friends: 0, sound: false, isles: 0, gone: false, photos: 1, draft: true });
  // the same account signs in again
  const r = await call('/api/login', { guest_id: pid, epoch: 3 }); expect([r.data.player_id, r.data.username, r.data.level, r.data.xp, r.data.app]).toEqual([pid, '', 1, 0, null]);
  const m = await call('/api/login', { guest_id: 'p_e2emaker', epoch: 3 }); expect((await call('/api/maker/me', { token: m.data.token })).data.maker).toBe(true);
  expect((await (await fetch('http://127.0.0.1:8787/api/island/' + code)).json()).data).toBe(null);
  // only the first time: what they do from now on is kept
  await sheet('savePlayer', { player_id: pid, username: 'Newname', level: 3, xp: 5 });
  const again = await call('/api/login', { guest_id: pid, epoch: 3 }); expect([again.data.username, again.data.level]).toEqual(['Newname', 3]);
  expect(errors).toEqual([]); await ctx.close();
});

test('a new island: a new player starts with nothing, and after that everything comes along', async ({ browser }) => {
  test.setTimeout(600_000);
  const { ctx, page, errors } = await start(browser, 'Starter');
  const back = () => page.evaluate(() => { const g = (window as any).thDebug.game; return [g.mode, !!g.me?.c.swBack.visible, !!g.P.app.sword, !!g.A?.sword].join(); });
  const begin = async () => { await nameIsland(page); await page.locator('#bCreate').click(); await expect(page.locator('#skip')).toBeVisible({ timeout: 150_000 }); };
  const play = async () => { await page.locator('#skip').click(); await expect(page.locator('#custom')).toBeVisible({ timeout: 150_000 }); };
  const done = async () => { await page.click('#cDone'); await expect(page.locator('#custom')).toBeHidden({ timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 150_000 }); };
  await begin(); expect(await back()).toBe('intro,false,false,false'); await play(); await done();
  // a cutlass, as Sam gives it: now it shows
  await page.evaluate(() => (window as any).thDebug.gainCoins(40));
  await page.evaluate(() => { (window as any).thDebug.game.P.inv[0] = 'cutlass'; }); await expect.poll(back).toMatch(/^play,true,true/);
  // and some rank and money
  const rank = () => page.evaluate(() => { const P = (window as any).thDebug.game.P; return [P.level, P.xp, P.coins | 0].join(); });
  await page.evaluate(() => { const D = (window as any).thDebug; D.gainXP(500); D.game.P.coins = 90; }); const had = await rank(); expect(had).not.toMatch(/^1,/);
  await page.locator('[data-go="leave"]').first().dispatchEvent('click'); await page.click('#bLeave');
  // the next island: it's all there, from the beach on
  await begin(); expect(await back()).toMatch(/^intro,true,true/); await play();
  await page.screenshot({ path: 'test-results/start-creator.png' });
  await done(); expect(await back()).toMatch(/^play,true,true/);
  expect(await page.evaluate(() => (window as any).thDebug.game.P.life.earned)).toBe(40); // your lifetime totals carry on
  expect(await rank()).toBe(had);
  expect(errors).toEqual([]); await ctx.close();
});

test('Sailor Sam teaches you once, and knows you on every island after that', async ({ browser }) => {
  test.setTimeout(600_000);
  const { ctx, page, errors } = await start(browser, 'Twice'), pal = () => page.evaluate(() => !!(window as any).thDebug.game.P.samPal);
  const fresh = async () => { await nameIsland(page); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 150_000 }); };
  await fresh(); await befriend(page);
  // Thomas knows you too: a new island's mayor hears about the town hall straight away, and it's in their pockets
  await page.evaluate(() => { const P = (window as any).thDebug.game.P; P.metThomas = P.gotKit = true; P.pack = 'brown'; });
  await page.locator('[data-go="leave"]').first().dispatchEvent('click'); await page.click('#bLeave');
  await fresh(); expect(await pal()).toBe(true); expect(await hearThomas(page)).toContain('Every island needs a town hall'); await expect.poll(async () => (await see(page)).inv).toContain('townhall');
  expect(errors).toEqual([]); await ctx.close();
});

test('placing the dock with one thumb still walking: lifting that thumb always stops you', async ({ browser }) => {
  test.setTimeout(180_000);
  const { ctx, page, errors } = await start(browser, 'Runner');
  await page.click('#bNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 150_000 });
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
  test.setTimeout(600_000);
  const { ctx, page, errors } = await start(browser, 'Turner'), ev = (f: (D: any) => unknown) => page.evaluate(`(${f})(window.thDebug)`) as Promise<any>;
  await page.click('#bNew'); await page.locator('#bCreate').click(); await page.locator('#skip').click({ timeout: 60_000 }); await page.click('#cDone', { timeout: 60_000 }); await expect(page.locator('#hud')).toBeVisible({ timeout: 150_000 });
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
