// End-to-end checks of the real game in a browser: sign up, make an island, play, leave and
// come back; two players on one island; and sound. Each test fails on any uncaught page error.
import { test, expect, type Page, type Browser } from '@playwright/test';
import { callTrip, camp, docked, landed, pickPlace, publish, stand, goHome, atHome, isle } from './sail';

async function open(page: Page, path = '/') {
  const errors: string[] = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('page error:', e.message); });
  page.on('websocket', (ws) => { ws.on('close', () => console.log('socket closed:', new URL(ws.url()).pathname)); ws.on('socketerror', (e) => console.log('socket error:', e)); });
  // keep the tests offline from Google
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto(path);
  return errors;
}

async function signUp(page: Page, name: string) {
  await expect(page.locator('#aName')).toBeVisible({ timeout: 60_000 }); // a second player loads while the first one's game is drawing on the same machine
  await page.fill('#aName', name);
  await page.keyboard.press('Enter');
  await expect(page.locator('#bNew')).toBeVisible();
}

/** Clicks through arrival (waking up on the beach and the character creator on a first visit, and any closing dialog) until the HUD shows.
 *  A new world starts everyone with nothing: tests that need a sword call giveSword. */
async function arrive(page: Page) {
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) {
      const b = page.locator(sel).last();
      if (await b.count()) await b.click({ timeout: 20_000 }).catch(() => {});
    }
    await expect(page.locator('#title')).toBeHidden({ timeout: 1000 });
    await expect(page.locator('#custom')).toBeHidden({ timeout: 1000 });
    await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 });
    await expect(page.locator('.modal:visible')).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 150_000 }).catch(async (e) => {
    // say what was on screen: the CI log is often all there is to go on
    const seen = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 500)).catch(() => 'page gone');
    throw new Error(`${(e as Error).message}\n\nOn screen: ${seen}`);
  });
}

/** Puts a sword in the first pocket. */
const giveSword = (page: Page) => page.evaluate(() => { const D = (window as any).thDebug; if (!D.game.P.inv.includes('sword')) D.game.P.inv[0] = 'sword'; });

async function newIsland(page: Page) {
  await page.click('#bNew');
  await page.locator('#bCreate').click();
  await arrive(page);
}

async function walk(page: Page, keys = ['w', 'a', 's', 'd']) {
  for (const k of keys) { await page.keyboard.down(k); await page.waitForTimeout(700); await page.keyboard.up(k); }
}
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('sign up, make an island, play, leave and rejoin', async ({ page }) => {
  test.setTimeout(300_000); // a slow CI machine can take minutes over the first arrival
  const errors = await open(page);
  await signUp(page, 'Tester');
  await newIsland(page);
  await walk(page);
  for (const k of ['e', 'Escape', 'm', 'Escape']) { await page.keyboard.press(k); await page.waitForTimeout(400); }

  // "Leave island" sits in the passport; its handler is a document-level click listener
  await page.locator('[data-go="leave"]').first().dispatchEvent('click');
  await page.locator('#bLeave').click();
  await expect(page.locator('#title')).toBeVisible();

  await page.click('#bIsles'); const recent = page.locator('#recent button:visible').first();
  await expect(recent).toBeVisible();
  await recent.click();
  await arrive(page);
  await walk(page, ['w']);
  expect(errors).toEqual([]);
});

/** One of two players on the same machine: thin grass (the game's own lowest setting), because these tests are about playing together. */
async function player(browser: Browser, name: string, path = '/?plants=0') {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  const net = { binIn: 0, binOut: 0, kinds: new Set<string>() };
  page.on('websocket', (ws) => {
    ws.on('framereceived', (f) => { if (typeof f.payload === 'string') net.kinds.add(JSON.parse(f.payload).t); else net.binIn++; });
    ws.on('framesent', (f) => { if (typeof f.payload !== 'string') net.binOut++; });
  });
  const errors = await open(page, path);
  await signUp(page, name);
  return { page, net, errors, ctx };
}

test('two players meet on one island', async ({ browser }) => {
  test.setTimeout(480_000); // two browsers on a software renderer are slow on CI
  const A = await player(browser, 'Alpha');
  await newIsland(A.page);
  const B = await player(browser, 'Bravo'); // only now: two title screens drawing at once starve a slow machine
  const code = await A.page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('th_islands') || '{}')).find((k) => k !== 'DEMO'));
  expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  await B.page.click('#bJoin');
  await B.page.fill('#iCode', code!);
  await B.page.click('#bGo');
  await arrive(B.page);
  await walk(B.page, ['d']);
  await walk(A.page, ['w']);

  await expect(A.page.locator('body')).toContainText('Bravo');
  await expect.poll(() => A.net.binIn).toBeGreaterThan(0);
  // keep A moving until B hears it: a slow renderer can miss a single short walk
  await expect(async () => {
    if (!B.net.binIn) await walk(A.page, ['s', 'w']);
    expect(B.net.binIn).toBeGreaterThan(0);
  }).toPass({ timeout: 60_000 });
  expect(A.net.binOut).toBeGreaterThan(0);
  expect(B.net.binOut).toBeGreaterThan(0);
  expect([...A.net.kinds]).toContain('join');
  expect(A.errors).toEqual([]);
  expect(B.errors).toEqual([]);
  await A.ctx.close(); await B.ctx.close();
});

test('sound plays once you are on an island', async ({ page }) => {
  // count every sound the game starts (each sound effect and loop is one buffer source)
  await page.addInitScript(() => {
    (window as any).__src = 0;
    const o = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function (this: AudioContext) { (window as any).__src++; return o.call(this); };
  });
  const errors = await open(page);
  await signUp(page, 'Listener');
  await newIsland(page);
  await walk(page, ['w', 'd', 's', 'a', 'w']);
  await expect.poll(() => page.evaluate(() => (window as any).__src), { timeout: 30_000 }).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('sword: draw, sneak up behind a stranger and strike', async ({ browser }) => {
  test.setTimeout(360_000); // a dock to build and a ship to wait for, before the trip and the fight
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug');
  await signUp(page, 'Blade');
  await newIsland(page);
  // a new world starts with empty pockets and no backpack
  expect(await page.evaluate(() => { const P = (window as any).thDebug.game.P; return [P.inv.filter(Boolean).length, P.pack]; })).toEqual([0, null]);
  // nobody to fight at home: alone on the island, picking a place sets sail at once
  expect(await page.evaluate(() => (window as any).thDebug.foes.length)).toBe(0);
  await publish('e2ecamp1', camp('Camp Cove'));
  await giveSword(page);
  await callTrip(page, 'e2ecamp1');
  await landed(page, 'Camp Cove');
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.foes.length)).toBe(3);
  // stand 2.5 m behind the first stranger, facing its back, then draw and swing
  await page.evaluate(() => { const D = (window as any).thDebug, f = D.foes[0], me = D.game.me; f.wait = 99; f.tgt = null;
    me.pos.set(f.pos.x - Math.sin(f.yaw) * 2.5, me.pos.y, f.pos.z - Math.cos(f.yaw) * 2.5); me.yaw = f.yaw; });
  // the sword is in the first pocket: hold it to draw it, then the action button swings
  await page.keyboard.press('Digit1');
  await expect.poll(() => page.evaluate(() => !!(window as any).thDebug.game.me.c.swIn)).toBe(true);
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => Math.min(...(window as any).thDebug.foes.map((f: any) => f.hp)))).toBeLessThan(60);
  // XP fills the XP bar, not the health bar
  await page.evaluate(() => (window as any).thDebug.gainXP(3));
  // the health bar matches the health numbers (it used to show XP)
  const [hp, hpMax] = (await page.locator('#hud .pb.me .bar.hp i').textContent())!.split('/').map(Number);
  expect(hpMax).toBe(100); // no class head start any more: everyone starts at 100
  expect(parseFloat(await page.locator('#hud .pb.me .bar.hp b').evaluate((b) => (b as HTMLElement).style.width))).toBeCloseTo(hp / hpMax * 100, 0);
  expect(parseFloat(await page.locator('#hud .pb.me .bar:not(.hp) b').evaluate((b) => (b as HTMLElement).style.width))).toBeGreaterThan(0);
  // a dropped sword lies on the ground
  await page.evaluate(() => { const D = (window as any).thDebug; D.orbit(D.game.me, 2.2, 3); D.dropItem(D.game.P.inv.indexOf('sword')); });
  await expect.poll(() => page.evaluate(() => { const d = (window as any).thDebug.game.drops.find((q: any) => q.k === 'sword'); let n = 0; d && d.it.traverse((o: any) => { if (o.isMesh) n++; }); return n; })).toBeGreaterThan(3);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/sword-drop.png' });
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.me.c.swBack.visible)).toBe(false);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('duel: Sailor Sam gives you a cutlass, teaches each move, and only then takes you sailing', async ({ browser }) => {
  test.setTimeout(540_000);
  const { ctx, page, errors } = await player(browser, 'Rookie', '/?debug&plants=0');
  await newIsland(page); await publish('e2ecamp3', camp('Duel Bay'));
  const who = page.locator('#duelWho'), says = page.locator('#bubble'), next = page.locator('#act'), P = () => page.evaluate(() => { const p = (window as any).thDebug.game.P; return { cut: p.inv.filter((k: string) => k === 'cutlass').length, hp: p.hp ?? 100, pal: !!p.samPal, wear: p.wear?.cutlass?.length | 0 }; });
  const ready = async (title: string) => { await expect(next).toContainText('I\'m ready', { timeout: 40_000 }); await page.waitForTimeout(550); await page.keyboard.press('KeyE'); await expect(who).toContainText(title); };
  // does a move again and again until Sam moves on to his next page
  const until = async (move: () => Promise<void>) => { for (const t = Date.now(); Date.now() - t < 150_000 && !await says.isVisible();) await move(); await expect(says).toBeVisible(); };
  await stand(page, 'deck');
  await expect(async () => { await page.keyboard.press('KeyE'); await expect(says.locator('.snm')).toHaveText('Sailor Sam', { timeout: 2000 }); }).toPass({ timeout: 40_000 });
  await expect(page.locator('#sailList')).toBeHidden();
  const read = async (t: string) => { while (!(await says.textContent())!.includes(t)) { await page.waitForTimeout(600); await page.keyboard.press('KeyE'); } }; // turns pages until this one
  await read('duel me'); expect((await P()).cut).toBe(1);
  await page.waitForTimeout(600); await page.keyboard.press('KeyE');
  await ready('1 of 5: Shield');
  // standing there does nothing for you: Sam hits, but it costs no health
  await expect(page.locator('#duelTxt')).toContainText('He got you', { timeout: 60_000 }); /* his first swing takes 30 or 40 frames, which a machine with no graphics card can need over 20 seconds for */ await expect(page.locator('#duelPips .on')).toHaveCount(0); expect((await P()).hp).toBe(100);
  await page.keyboard.down('KeyE'); await expect(says).toBeVisible({ timeout: 180_000 }); /* two blocks take about 120 frames, and that machine can draw fewer than 2 a second */ await page.keyboard.up('KeyE');
  await ready('2 of 5: Energy'); await until(async () => { await page.keyboard.press('KeyE'); await page.waitForTimeout(60); });
  await ready('3 of 5: Attack'); await until(async () => { await page.keyboard.press('KeyE'); await page.waitForTimeout(150); });
  await ready('4 of 5: Jump dodge'); await until(async () => { await page.keyboard.press('Space'); await page.waitForTimeout(250); });
  await ready('5 of 5: Jump attack'); expect((await P()).pal).toBe(false);
  await until(async () => { await page.keyboard.press('Space'); await page.waitForTimeout(150); if (!await says.isVisible()) await page.keyboard.press('KeyE'); await page.waitForTimeout(900); }); // (E would turn his next page)
  // friends now: he explains sailing, then opens his list
  await expect(says).toContainText('friends');
  await read('Ready for your first'); await page.waitForTimeout(600); await page.keyboard.press('KeyE');
  await expect(page.locator('#sailList')).toBeVisible(); await expect(page.locator('#duelCard')).toBeHidden();
  expect(await P()).toEqual({ cut: 1, hp: 100, pal: true, wear: 0 });
  await pickPlace(page, '[data-sail="e2ecamp3"]'); await landed(page, 'Duel Bay');
  expect((await P()).cut).toBe(1);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('co-op: friends board the ship, sail together and fight the same strangers; whoever stays ashore stays home', async ({ browser }) => {
  test.setTimeout(1_200_000); // five minutes on a good machine, over twelve on GitHub's slowest
  const A = await player(browser, 'Hosta', '/?debug&plants=0');
  await newIsland(A.page);
  const B = await player(browser, 'Guesto', '/?debug&plants=0'); // only now: a second title screen drawing on the same slow machine kept the first player's clicks from landing
  const code = await A.page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('th_islands') || '{}')).find((k) => k !== 'DEMO'));
  await B.page.click('#bJoin');
  await B.page.fill('#iCode', code!);
  await B.page.click('#bGo');
  await arrive(B.page);
  // A calls a trip: B hears about it wherever they are, and A can see who's aboard
  await publish('e2ecamp2', { ...isle('Shared Shore'), finds: [{ i: 'findspot', x: -12, z: 0, rad: 0, n: 1, k: 't:shell', back: 60 }], zones: [{ i: 'calmzone', x: -12, z: -14, rad: 6, k: 'peace' }] });
  const crew = (p: Page) => p.locator('#sailTxt');
  await callTrip(A.page, 'e2ecamp2');
  await expect(B.page.locator('#sailTo')).toHaveText('Sailing to Shared Shore');
  await expect(B.page.locator('#sailBtns')).toBeHidden();
  await expect(crew(A.page)).toHaveText('Aboard: You');
  // only from the deck can A set sail
  await stand(A.page, 'dock'); await expect(A.page.locator('#sailGo')).toBeDisabled();
  await stand(A.page, 'deck'); await expect(A.page.locator('#sailGo')).toBeEnabled();
  await stand(B.page, 'deck');
  await expect(crew(A.page)).toHaveText('Aboard: You and Guesto');
  await expect(crew(B.page)).toContainText('aboard');
  await A.page.screenshot({ path: 'test-results/ship-crew.png' });
  await A.page.click('#sailGo');
  await expect.poll(() => A.page.evaluate(() => (window as any).thDebug.game.mode)).toBe('film'); // you watch it sail
  await landed(A.page, 'Shared Shore'); await landed(B.page, 'Shared Shore');
  for (const p of [A.page, B.page]) expect(await p.evaluate(() => (window as any).thDebug.game.P.life?.trips)).toBe(1); // it counts at the bank
  // both came in on the ship, now tied up at a dock, and they walk ashore from it
  for (const p of [A.page, B.page]) {
    const deck = () => p.evaluate(() => { const D = (window as any).thDebug, on = (q: any) => D.MOOR.decks.length === 2 && !D.MOOR.away && q.y > 1 && Math.hypot(q.x - D.MOOR.x, q.z - D.MOOR.z) < 6; return [D.game.me, ...D.game.bots].map((b: any) => on(b.pos)).join(); });
    await expect.poll(deck, { timeout: 60_000 }).toBe('true,true');
  }
  await A.page.screenshot({ path: 'test-results/ship-landed.png' });
  await A.page.evaluate(() => { const D = (window as any).thDebug, l = D.AREA.land, p = D.MOOR; D.view.yaw = D.view.inYaw = Math.atan2(-l.c, -l.s); D.game.me.pos.x = p.x; D.game.me.pos.z = p.z; });
  await A.page.keyboard.down('KeyW');
  await expect.poll(() => A.page.evaluate(() => { const D = (window as any).thDebug, l = D.AREA.land, q = D.game.me.pos; return (q.x - l.x) * l.c - (q.z - l.z) * l.s < 13 && !D.game.me.c.swim; }), { timeout: 90_000, intervals: [200] }).toBe(true); // down the gangplank and onto the dock
  await A.page.keyboard.up('KeyW');
  // neither had a weapon: Sam gave them each a cutlass as they left, already in hand
  for (const p of [A.page, B.page]) expect(await p.evaluate(() => { const P = (window as any).thDebug.game.P; return [P.inv.filter((k: string) => k === 'cutlass').length, P.eq]; })).toEqual([1, 'cutlass']);
  // each finds their own seashell in the same spot, and weapons go away in the peaceful place and come back out after it
  const go = (p: Page, x: number, z: number) => p.evaluate(([x, z]) => { const m = (window as any).thDebug.game.me; m.pos.x = x; m.pos.z = z; }, [x, z]), mine = (p: Page) => p.evaluate(() => { const P = (window as any).thDebug.game.P; return [P.finds?.['t:shell'] || 0, P.eq || ''].join(); });
  // about one run in twenty the seashell isn't offered, and nobody knows why yet: this says where they stood and what lay there
  const stateOf = (p: Page) => p.evaluate(() => { const D = (window as any).thDebug, m = D.game.me; return JSON.stringify({ mode: D.game.mode, T: D.game.T, pos: m.pos, sit: !!m.sit, cl: !!m.cl, hp: D.game.P.hp, eq: D.game.P.eq, finds: D.findsNear?.(), foes: D.foes.map((f: any) => [f.pos.x, f.pos.z]) }); });
  for (const p of [A.page, B.page]) { expect(await mine(p)).toBe('0,cutlass'); await go(p, -12, 0); await expect(p.locator('#act')).toContainText('pick up seashell').catch(async (e) => { console.log('no seashell:', await stateOf(p)); throw e; }); expect(await mine(p)).toBe('0,cutlass'); await p.keyboard.press('KeyE'); await expect.poll(() => mine(p)).toBe('1,cutlass'); await go(p, -12, -14); await expect.poll(() => mine(p)).toBe('1,'); await go(p, 0, 0); await expect.poll(() => mine(p)).toBe('1,cutlass'); }
  const foesOf = (p: Page) => p.evaluate(() => (window as any).thDebug.foes.map((f: any) => [f.pos.x, f.pos.z, f.hp]));
  // B follows A's strangers: same places
  await expect(async () => {
    const [a, b] = [await foesOf(A.page), await foesOf(B.page)];
    expect(b.length).toBe(a.length);
    for (let i = 0; i < a.length; i++) expect(Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1])).toBeLessThan(1.5);
  }).toPass({ timeout: 30_000 });
  // B sneaks up and strikes: A sees the damage
  await B.page.evaluate(() => { const D = (window as any).thDebug, f = D.foes[0], me = D.game.me;
    me.pos.set(f.pos.x - Math.sin(f.yaw) * 2.2, me.pos.y, f.pos.z - Math.cos(f.yaw) * 2.2); me.yaw = f.yaw; });
  await expect.poll(() => B.page.evaluate(() => !!(window as any).thDebug.game.me.c.swIn)).toBe(true);
  // the host keeps that stranger standing still (on a slow machine it can wander off between B's step and B's swing)
  await A.page.evaluate(() => { const f = (window as any).thDebug.foes[0]; f.wait = 999; f.tgt = null; });
  await expect(async () => {
    await B.page.evaluate(() => { const D = (window as any).thDebug, f = D.foes[0], me = D.game.me;
      me.pos.set(f.pos.x - Math.sin(f.yaw) * 2.2, me.pos.y, f.pos.z - Math.cos(f.yaw) * 2.2); me.yaw = f.yaw; });
    await B.page.keyboard.press('KeyE');
    await expect.poll(async () => Math.min(...(await foesOf(A.page)).map((f: number[]) => f[2])), { timeout: 4_000 }).toBeLessThan(60);
  }).toPass({ timeout: 30_000 });
  await A.page.evaluate(() => (window as any).thDebug.gainXP(5));
  // what they earned comes home with them
  const kit = (p: Page) => p.evaluate(() => { const P = (window as any).thDebug.game.P; return { inv: P.inv.filter(Boolean), coins: P.coins | 0, xp: P.xp, level: P.level, finds: P.finds }; }), had = await kit(A.page);
  // and they see both halves of the trip: the ship leaving that shore, then coming in to their own dock with them on deck
  const film = (p: Page, area: boolean) => expect.poll(() => p.evaluate(() => { const D = (window as any).thDebug; return D.game.mode + D.AREA.on; }), { timeout: 60_000, intervals: [100] }).toBe('film' + area);
  for (const p of [A.page, B.page]) {
    await goHome(p); await film(p, true); await film(p, false); if (p === A.page) await p.screenshot({ path: 'test-results/ship-home.png' }); await atHome(p);
    expect(await p.evaluate(() => { const D = (window as any).thDebug, q = D.game.me.pos; return D.MOOR.decks.length === 2 && !D.MOOR.away && Math.hypot(q.x - D.MOOR.x, q.z - D.MOOR.z) < 6; })).toBe(true);
  }
  expect(await kit(A.page)).toEqual(had);
  expect((await foesOf(A.page)).length).toBe(0);
  // this time B calls the trip and A stays on the dock: only B goes
  await expect.poll(() => B.page.evaluate(() => (window as any).thDebug.game.party.length)).toBe(2);
  await stand(A.page, 'dock'); await callTrip(B.page, 'e2ecamp2');
  await expect(crew(A.page)).toContainText('Guesto is going on an adventure');
  await B.page.click('#sailGo'); await landed(B.page, 'Shared Shore');
  await expect(A.page.locator('#sailBar')).toBeHidden();
  await expect.poll(() => A.page.evaluate(() => { const D = (window as any).thDebug; return [D.AREA.on, D.game.party.length].join(); })).toBe('false,1');
  expect(A.errors).toEqual([]);
  expect(B.errors).toEqual([]);
  await A.ctx.close(); await B.ctx.close();
});

test('player traits: level up, spend skill points by holding Spend', async ({ browser }) => {
  test.setTimeout(240_000); // GitHub's slowest machines need just over two minutes
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }); const page = await ctx.newPage();
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.goto('/?debug');
  await signUp(page, 'Trait');
  await newIsland(page);
  // two levels up: two points, and the new-points dot on the passport card
  await page.evaluate(() => { const D = (window as any).thDebug; D.gainXP(1e4); });
  const lv = await page.evaluate(() => (window as any).thDebug.game.P.level);
  expect(lv).toBeGreaterThan(1);
  await expect(page.locator('#hud .pb.me .nb')).toBeVisible();
  await page.locator('#hud .pb.me').click();
  await expect(page.locator('#pTraits .nb')).toBeVisible();
  await page.locator('#pTraits').click();
  await expect(page.locator('#pTr')).toBeVisible();
  await expect(page.locator('.trCard')).toHaveCount(5);
  await expect(page.locator('.trLeft b')).toHaveText(String(lv - 1));
  await page.locator('[data-add=hp]').click();
  await page.locator('[data-add=str]').click();
  // the bottom shows the trait you picked: what it gives you, and what's next
  await expect(page.locator('.trCard.on')).toHaveAttribute('data-card', 'str');
  await expect(page.locator('.trNext')).toContainText('Heavy finish at 5');
  await page.locator('[data-add=luck]').click(); await page.locator('[data-sub=luck]').click();
  await expect(page.locator('[data-sub=luck]')).toBeDisabled();
  await page.locator('[data-card=hp] .trSel').click();
  await expect(page.locator('.trHave')).toContainText('110 max health'); await expect(page.locator('.trNext')).toContainText('120 max health'); await expect(page.locator('.trNext')).toContainText('Second wind at 5');
  // nothing is cut off, on this phone or a smaller one
  for (const [width, height] of [[667, 375], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(400); await page.screenshot({ path: `test-results/traits-${width}.png` });
    expect(await page.evaluate(() => { const c = document.querySelector('#pTr')!; return c.scrollHeight - c.clientHeight; }), `at ${width} by ${height}`).toBeLessThanOrEqual(1);
  }
  await page.screenshot({ path: 'test-results/traits.png' });
  // tapping outside with points staged asks first instead of closing
  await page.mouse.click(5, 300);
  await expect(page.locator('#mTraits')).toBeVisible();
  await expect(page.locator('[data-tr=discard]')).toBeVisible();
  // a quick tap on Spend does nothing: it has to be held until it fills
  const spendBtn = page.locator('[data-tr=spend]');
  await spendBtn.click();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as any).thDebug.game.P.tr)).toEqual({});
  await spendBtn.hover(); await page.mouse.down(); await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/traits-hold.png' });
  await page.waitForTimeout(700); await page.mouse.up();
  const P = await page.evaluate(() => { const P = (window as any).thDebug.game.P; return { tr: P.tr, hpMax: P.hpMax }; });
  expect(P.tr).toMatchObject({ hp: 1, str: 1 });
  expect(P.hpMax).toBe(110); // 100, +10 for the point spent
  await expect(page.locator('.trLeft b')).toHaveText(String(lv - 3));
  // spent for good: it survives a reload
  await page.reload();
  await expect.poll(() => page.evaluate(() => (window as any).thDebug && (window as any).thDebug.game.P.tr)).toMatchObject({ hp: 1, str: 1 });
  expect(errors).toEqual([]);
  await ctx.close();
});

test('running gathers momentum, and swimming until your energy is gone drowns you', async ({ browser }) => {
  test.setTimeout(900_000); const slow = { timeout: 240_000 }; // GitHub's slowest machines draw about one frame a second, and the game only moves on a twentieth of a second in each: the 5 seconds before you drown take 100 frames
  const { ctx, page, errors } = await player(browser, 'Swimmer', '/?debug&plants=0');
  await newIsland(page); await docked(page);
  // every frame of a run along the dock: how long since setting off (in game time), and how fast
  await page.evaluate(() => { const D = (window as any).thDebug, g = D.game, d = g.dock, log: number[][] = (window as any).__run = []; g.me.pos.x = d.x + 1 * d.c; g.me.pos.z = d.z - 1 * d.s; g.me.wx = g.me.wz = 0; let t0 = -1;
    (function f() { const v = Math.hypot(g.me.wx, g.me.wz); if (t0 < 0 && v > .3) t0 = g.T; if (t0 >= 0 && v > .3) log.push([g.T - t0, v]); requestAnimationFrame(f); })(); });
  await page.keyboard.down('w');
  await expect.poll(() => page.evaluate(() => Math.max(0, ...(window as any).__run.map((r: number[]) => r[1]))), slow).toBeGreaterThan(5.7);
  await page.keyboard.up('w');
  const run: number[][] = await page.evaluate(() => (window as any).__run);
  expect(Math.max(...run.filter((r) => r[0] < .5).map((r) => r[1]))).toBeLessThan(3.6);
  expect(run.find((r) => r[1] > 5.7)![0]).toBeGreaterThan(1.2);
  // into the water, out past the beach on the far side from the dock
  const wet = () => page.evaluate(() => { const D = (window as any).thDebug, m = D.game.me; return { swim: !!m.c.swim, en: D.ME.en, ko: D.ME.ko, r: Math.hypot(m.pos.x, m.pos.z) }; });
  await page.evaluate(() => { const D = (window as any).thDebug, m = D.game.me, d = D.game.dock; m.pos.x = -d.c * 60; m.pos.z = d.s * 60; m.wx = m.wz = 0; D.ME.en = 100; D.ME.tired = false; D.game.P.xp = 10; });
  await expect.poll(async () => (await wet()).swim, slow).toBe(true);
  await expect.poll(async () => (await wet()).en, slow).toBeLessThan(99);
  // everything that's said, kept: a notice is only up for a moment
  await page.evaluate(() => { (window as any).__said = ''; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) (window as any).__said += n.textContent + '\n'; }).observe(document.querySelector('#app')!, { childList: true, subtree: true }); (window as any).thDebug.ME.en = 1; });
  const said = () => page.evaluate(() => (window as any).__said as string);
  await expect.poll(said, slow).toContain('Going under');
  await page.screenshot({ path: 'test-results/going-under.png' });
  await expect.poll(said, slow).toContain('drowned');
  await page.screenshot({ path: 'test-results/drowned.png' });
  // then you wake up on dry land, rested, like after any knockout
  await expect.poll(async () => { const w = await wet(); return !w.swim && w.ko <= 0 && w.en === 100; }, slow).toBe(true);
  expect(await page.evaluate(() => { const P = (window as any).thDebug.game.P; return P.hp === (P.hpMax || 100); })).toBe(true);
  expect(errors).toEqual([]);
  await ctx.close();
});
