// The world maker, end to end: hamilton's editor builds, saves and publishes an area; another player visits it from their
// island, fights what was placed there and comes home; and nobody else can open or save anything.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { callTrip, goHome, landed, openSettings } from './sail';

const site = () => test.info().project.use.baseURL!.replace(/\/$/, '');
const call = async (path: string, body: object) => { const r = await fetch(site() + path, { method: 'POST', body: JSON.stringify(body) }); return { status: r.status, ...(await r.json() as any) }; };

/** A signed-in page. An id starting p_e2e keeps it as the player id, and p_e2emaker is in MAKER_IDS (playwright.config.ts). */
async function signedIn(browser: Browser, pid: string, name: string) {
  const { data } = await call('/api/login', { guest_id: pid, epoch: 3 });
  await call('/api/profile', { token: data.token, username: name });
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } }), page = await ctx.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort());
  await page.addInitScript((s) => { localStorage.setItem('th_world', '3'); if (!localStorage.getItem('th_sess')) localStorage.setItem('th_sess', JSON.stringify(s)); }, { pid: data.player_id, token: data.token, username: name, google: false });
  await page.goto('/?debug');
  await expect(page.locator('#bIsles')).toBeVisible();
  return { ctx, page, errors, token: data.token as string };
}
const made = (page: Page) => page.evaluate(() => { const d = (window as any).thMaker.doc(); return { objs: d.objs.length, foes: d.foes.length, npcs: d.npcs.length, start: d.start }; });

test.describe.configure({ timeout: 240_000 }); // drawn without a graphics card, so give it room

test('world maker: build, undo, test and publish', async ({ browser }) => {
  test.setTimeout(720_000);
  const { ctx, page, errors } = await signedIn(browser, 'p_e2emaker', 'Builder');
  await page.click('#bIsles'); await page.click('#cMaker');
  await page.locator('.mkst button').first().click();
  await expect(page.locator('#mkRail')).toBeVisible();
  const top = () => page.evaluate(() => Math.max(...(window as any).thMaker.AREA.h));
  const flat = await top();
  // it opens with Select: holding and dragging on the ground moves the view and leaves the land alone
  await expect(page.locator('#mkRail button.on')).toHaveAttribute('data-tool', 'pick');
  const land = () => page.evaluate(() => { const d = (window as any).thMaker.packed(); return JSON.stringify([d.h, d.g, d.w, d.objs]); }), before = await land();
  await page.mouse.move(420, 300); await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.move(470, 330, { steps: 4 }); await page.mouse.up(); expect(await land()).toBe(before);
  await page.evaluate(() => Object.assign((window as any).thMaker.C, { x: 0, z: 0 })); await page.click('[data-tool=land]');
  await page.mouse.move(420, 300); await page.mouse.down(); await expect.poll(top).toBeGreaterThan(flat + .5); await page.mouse.up();
  await page.keyboard.press('Control+z');
  expect(await top()).toBeCloseTo(flat, 3);
  // a bigger size adds land around the edge; undo takes it back
  const cells = () => page.evaluate(() => (window as any).thMaker.doc().n); expect(await cells()).toBe(192);
  await page.click('#mkTop .nm'); await page.click('#mkBody button:text-is("Large")'); await page.click('#mkAsk button:text-is("Flat grass")'); await expect.poll(cells).toBe(288);
  await page.click('#mkTop button:text-is("Undo")'); await expect.poll(cells).toBe(192); expect(await top()).toBeCloseTo(flat, 1); await page.evaluate(() => Object.assign((window as any).thMaker.C, { dist: 34 })); await page.waitForTimeout(500);
  // a ready-made village: it isn't part of the area until it's placed, and one undo takes all of it back
  const objs = () => page.evaluate(() => (window as any).thMaker.packed().objs.length);
  await page.click('[data-tool=build]'); await page.click('#mkBody button:text-is("Small")'); await page.click('#mkBody button:text-is("Shuffle")'); expect(await objs()).toBe(0);
  await page.click('#mkBody button:text-is("Place it here")'); await expect.poll(objs).toBeGreaterThan(15);
  await page.click('#mkBody button:text-is("Save to My builds")'); await expect(page.locator('#toasts')).toContainText('Saved to My builds');
  await page.click('#mkTop button:text-is("Undo")'); await expect.poll(objs).toBe(0); await page.evaluate(() => Object.assign((window as any).thMaker.C, { dist: 34, x: 0, z: 0 })); await page.waitForTimeout(500);
  await page.click('[data-tool=place]'); await page.mouse.click(420, 300);
  await page.click('[data-tool=foe]'); await page.mouse.click(580, 260);
  // one with a body of its own: it comes as a gang, with no weapon or clothes to choose
  await page.selectOption('#mkBody select >> nth=0', 'grubbin'); await expect(page.locator('#mkBody label:has-text("Weapon")')).toHaveCount(0); expect(await page.evaluate(() => { const f = (window as any).thMaker.doc().foes[0]; return [f.k, f.n, f.hp]; })).toEqual(['grubbin', 3, 30]);
  await page.selectOption('#mkBody select >> nth=0', 'bow'); await page.selectOption('#mkBody label:has-text("Weapon") select', '2'); await page.selectOption('#mkBody label:has-text("Come back after") select', '0');
  await page.click('[data-tool=npc]'); await page.mouse.click(560, 460); await page.fill('#mkBody input[type=text]', 'Juniper');
  await page.click('[data-tool=start]'); await page.mouse.click(500, 560);
  await expect.poll(() => made(page)).toMatchObject({ objs: 1, foes: 1, npcs: 1 });
  expect((await made(page)).start.z).not.toBe(0);
  expect(await page.evaluate(() => { const f = (window as any).thMaker.doc().foes[0]; return [f.k, f.lv, f.rs]; })).toEqual(['bow', 2, 0]);
  // try it out: a real player among the real enemies, then back to building
  // someone with a job: a merchant who sells a katana, and an enemy who walks a path
  await page.evaluate(() => { const M = (window as any).thMaker, d = M.doc(); d.npcs[0].work = { job: 'shop', wares: [{ k: 'katana', p: 90 }, ...['dagger', 'bow', 'sword', 'greatsword', 'cutlass', 'pole', 'finepole', 'masterpole', 'satchel', 'backpack', 'bigpack', 'trailpack', 'giantpack'].map(k => ({ k, p: 25 }))], buying: true, buys: [{ k: 'katana', p: 45 }] }; d.foes[0].mv = 'path'; d.foes[0].path = [{ x: 5, z: 5, w: 1 }]; M.changed(); });
  await page.click('#mkTop button:text-is("Test")'); await page.click('#mkAsk button:text-is("From the start")');
  await expect.poll(() => page.evaluate(() => { const D = (window as any).thDebug; return [D.game.mode, D.foes.length, D.foes[0]?.wk].join(); }), { timeout: 90_000 }).toBe('play,1,bow'); // the ship sails in first
  await page.evaluate(() => { const M = (window as any).thMaker; M.openShop([...M.live.values()].find((l: any) => l.kind === 'npc')); });
  const purse = () => page.evaluate(() => { const P = (window as any).thMaker.game.P; return [P.coins, P.inv.includes('katana')].join(); });
  // a tap buys nothing, a finger that starts on a tile scrolls the list without picking it, and holding it down buys
  const katana = page.getByRole('button', { name: /^Buy Katana/ }), list = page.locator('#mShop .shlist'), size = page.viewportSize()!; await page.setViewportSize({ width: 844, height: 390 });
  // too few coins: the button says how many are missing and can't be pressed, while cheaper things still can
  const coins = async (n: number) => { await page.evaluate(n => { (window as any).thMaker.game.P.coins = n; }, n); await page.locator('#mShop').getByRole('button', { name: 'Buy', exact: true }).click(); };
  await coins(30); await expect(katana).toBeDisabled(); await expect(katana).toHaveText(/^Buy\s*90$/); await page.getByRole('button', { name: /^Dagger/ }).click(); await expect(page.getByRole('button', { name: /^Buy Dagger/ })).toBeEnabled(); await page.getByRole('button', { name: /^Katana/ }).click(); await coins(1000); await expect(katana).toBeEnabled();
  await katana.click(); await page.waitForTimeout(1000); expect(await purse()).toBe('1000,false');
  const at = (await page.getByRole('button', { name: /^Bow/ }).boundingBox())!, cdp = await ctx.newCDPSession(page); const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', up = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at.x + at.width / 2, y: at.y + at.height / 2 - up }] });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true }); await Promise.all([finger('touchStart'), ...Array.from({ length: 12 }, (_, i) => finger('touchMove', (i + 1) * 10))]); /* one quick swipe: waiting for the page after each step makes it a long press on a slow machine */ await page.waitForTimeout(1000); await finger('touchEnd'); await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  expect(await list.evaluate(l => l.scrollTop)).toBeGreaterThan(60); await page.waitForTimeout(1000); expect(await purse()).toBe('1000,false');
  await list.evaluate(l => { l.scrollTop = 1e4; }); await expect(page.locator('#mShop .shrow').last()).toBeInViewport({ ratio: 1 }); await expect(katana).toBeVisible();
  await page.setViewportSize(size); await katana.click({ delay: 1100 }); await expect.poll(purse).toBe('910,true');
  await page.locator('#mShop').getByRole('button', { name: 'Sell', exact: true }).click(); await page.getByRole('button', { name: /^Katana/ }).click(); await page.getByRole('button', { name: /^Sell Katana/ }).click({ delay: 1100 }); await expect.poll(purse).toBe('955,false');
  // every merchant has a treasure shovel too, whatever else they sell (it waits until now because there's one pocket)
  await page.locator('#mShop').getByRole('button', { name: 'Buy', exact: true }).click(); await page.getByRole('button', { name: /^Treasure shovel/ }).click(); await page.getByRole('button', { name: /^Buy 1 Treasure shovel/ }).click({ delay: 1100 }); await expect.poll(purse).toBe('925,false'); expect(await page.evaluate(() => (window as any).thMaker.game.P.inv.includes('spade'))).toBe(true);
  await page.locator('#mShop .x').click();
  await page.click('#mkPlay');
  await expect(page.locator('#mkRail')).toBeVisible();
  await page.click('#mkTop button:text-is("Publish")'); await page.click('#mkAsk button:text-is("Publish")');
  await expect(page.locator('#mkTop .st')).toHaveText('Published');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('areas: another player visits, fights, and comes home; only the maker can edit', async ({ browser }) => {
  test.setTimeout(720_000);
  const maker = (await call('/api/login', { guest_id: 'p_e2emaker', epoch: 3 })).data.token;
  await call('/api/profile', { token: maker, username: 'Builder' });
  const foe = { k: 'sword', n: 1, rad: 0, hp: 60, walk: 0, see: 2 }, id = 'e2earea1', old = await call('/api/maker/get', { token: maker, id });
  const doc = { name: 'Test Dell', blurb: 'For testing', n: 384, listed: true, start: { x: 150, z: 140, r: 0 }, /* a huge area, starting far from the middle */ foes: [{ ...foe, i: 'foeback01', x: 150, z: 150, rs: 2 }, { ...foe, i: 'foegone01', x: 164, z: 140, rs: 0 }], objs: [{ i: 'boulder01', k: 'boulder', x: -6, z: 0 }] };
  expect((await call('/api/maker/publish', { token: maker, id, doc, rev: old.data?.rev || 0 })).ok).toBe(true);

  const { ctx, page, errors, token } = await signedIn(browser, 'p_e2evisitor', 'Visitor');
  await expect(page.locator('#cMaker')).toBeHidden();
  for (const p of ['list', 'get', 'save', 'publish', 'delete']) expect((await call('/api/maker/' + p, { token, id, doc, rev: 0 })).status).toBe(403);

  await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click();
  await expect(async () => {
    for (const sel of ['#skip:visible', '#cDone:visible', '.modal:visible button.btn:visible:not(.ghost)']) { const b = page.locator(sel).last(); if (await b.count()) await b.click({ timeout: 8000 }).catch(() => {}); }
    await expect(page.locator('#hud')).toBeVisible({ timeout: 1000 }); await expect(page.locator('.modal:visible')).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 120_000 }); // a slow machine takes over a minute to get you on your feet
  await openSettings(page); await expect(page.locator('#mSet')).toBeVisible(); await expect(page.locator('#setHome')).toBeHidden(); await page.click('#mSet .x'); // the way home is only there when you're away
  await callTrip(page, id); await landed(page, 'Test Dell'); // the sailing alone can take over 20 seconds on a slow machine
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.foes.length), { timeout: 60_000 }).toBe(2);
  expect(await page.evaluate(() => (window as any).thDebug.game.me.pos.x)).toBeCloseTo(150, 0);

  // beat both: one comes back after its 2 seconds, the other never does
  const beat = async (n: number) => {
    await page.evaluate((n) => { const D = (window as any).thDebug, f = D.foes[n], me = D.game.me; f.hp = 1; f.wait = 99; f.tgt = null; me.pos.set(f.pos.x - Math.sin(f.yaw) * 1.6, me.pos.y, f.pos.z - Math.cos(f.yaw) * 1.6); me.yaw = f.yaw; }, n);
    if (!await page.evaluate(() => { const g = (window as any).thDebug.game; if (!g.P.inv.includes('sword')) g.P.inv[0] = 'sword'; return !!g.me.c.swIn; })) await page.keyboard.press('Digit1');
    await expect.poll(() => page.evaluate(() => !!(window as any).thDebug.game.me.c.swIn)).toBe(true);
    await expect(async () => { await page.evaluate((n) => { const D = (window as any).thDebug, f = D.foes[n], me = D.game.me; if (f.st !== 'dead') { me.pos.set(f.pos.x - Math.sin(f.yaw) * 1.6, me.pos.y, f.pos.z - Math.cos(f.yaw) * 1.6); me.yaw = f.yaw; f.hp = 1; } }, n); await page.keyboard.press('KeyE'); await expect.poll(() => page.evaluate((n) => (window as any).thDebug.foes[n].st, n), { timeout: 2500 }).toBe('dead'); }).toPass({ timeout: 30_000 });
  };
  await beat(1); await beat(0);
  expect(await page.evaluate(() => (window as any).thDebug.game.P.life.foes)).toBe(2); // towards your lifetime achievements
  await page.evaluate(() => { const me = (window as any).thDebug.game.me; me.pos.set(130, me.pos.y, 120); });
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.foes[0].st), { timeout: 90_000 }).not.toBe('dead');
  expect(await page.evaluate(() => (window as any).thDebug.foes[1].st)).toBe('dead');

  await goHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).thDebug.foes.length)).not.toBe(2);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('ready-made worlds: opened as a draft, tried out, and hidden from players until published', async ({ browser }) => {
  test.setTimeout(720_000);
  const { ctx, page, errors, token } = await signedIn(browser, 'p_e2emaker', 'Builder');
  for (const a of (await call('/api/maker/list', { token })).data as { id: string; name: string }[]) if (a.name === 'Pirate Bay') await call('/api/maker/delete', { token, id: a.id }); // left by an earlier run
  await page.click('#bIsles'); await page.click('#cMaker'); await expect(page.locator('.mkrw button')).toHaveCount(5);
  await page.locator('.mkrw button', { hasText: 'Pirate Bay' }).click(); await expect(page.locator('#mkRail')).toBeVisible({ timeout: 60_000 }); // a huge world takes a slow machine over 20 seconds to open
  expect(await page.evaluate(() => { const d = (window as any).thMaker.doc(); return [d.name, d.n, d.objs.length > 1500, d.keys.length].join(); })).toBe('Pirate Bay,384,true,4');
  const listed = async () => ((await (await fetch(new URL('/api/areas', page.url()))).json()).data as { name: string }[]).some(a => a.name === 'Pirate Bay');
  const rows = async () => ((await call('/api/maker/list', { token })).data as { name: string }[]).filter(a => a.name === 'Pirate Bay').length;
  await expect.poll(rows).toBe(1); expect(await listed()).toBe(false); // it saved itself as a draft, and players can't see it
  await page.click('#mkTop button:text-is("Test")'); await page.click('#mkAsk button:text-is("From the start")');
  await expect.poll(() => page.evaluate(() => { const D = (window as any).thDebug; return D.game.mode + (D.foes.length > 30); }), { timeout: 180_000 }).toBe('playtrue'); // the ship sails in first
  await page.click('#mkPlay'); await expect(page.locator('#mkRail')).toBeVisible();
  await page.click('#mkTop button:text-is("Publish")'); await page.click('#mkAsk button:text-is("Publish")'); await expect(page.locator('#mkTop .st')).toHaveText('Published');
  expect(await listed()).toBe(true);
  // a newer version can take the place of the one you have, in the same spot on the list, and undo brings yours back
  await page.evaluate(() => { const M = (window as any).thMaker; M.doc().blurb = 'My own words'; M.changed(); });
  await page.click('#mkTop button:text-is("‹ Areas")'); await page.locator('.mkrw button', { hasText: 'Pirate Bay' }).click(); await page.click('#mkAsk button:text-is("Replace mine")'); await expect(page.locator('#mkRail')).toBeVisible();
  const blurb = () => page.evaluate(() => (window as any).thMaker.doc().blurb); await expect.poll(blurb).toContain('Skull Fortress'); expect(await rows()).toBe(1);
  await page.click('#mkTop button:text-is("Undo")'); await expect.poll(blurb).toBe('My own words');
  expect(errors).toEqual([]); await ctx.close();
});

test('world maker: a shop comes with its keeper, and players walk in to trade', async ({ browser }) => {
  const { ctx, page, errors } = await signedIn(browser, 'p_e2emaker', 'Builder');
  await page.click('#bIsles'); await page.click('#cMaker'); await page.locator('.mkst button', { hasText: 'Blank' }).click(); await expect(page.locator('#mkRail')).toBeVisible();
  const see = () => page.evaluate(() => { const d = (window as any).thMaker.doc(); return { objs: d.objs.map((o: any) => [o.k, o.v, o.t]), npcs: d.npcs.map((n: any) => [n.work?.job, n.in ? d.objs.findIndex((o: any) => o.i === n.in) : -1]) }; });
  await page.click('[data-tool=place]'); await page.click('.mkchips button:text-is("Shops")'); await page.mouse.click(420, 300);
  await expect.poll(async () => (await see()).npcs).toEqual([['smith', 0]]); expect((await see()).objs[0]).toEqual(['shop_smith', 'cosy', expect.stringMatching(/^\w+'s Forge$/)]);
  // a merchant who stands about gets a shop of their own, and undo takes it back
  await page.evaluate(() => { const M = (window as any).thMaker; M.doc().npcs.push({ ...JSON.parse(JSON.stringify(M.doc().npcs[0])), i: 'odo01', name: 'Odo', x: 14, z: 6, in: undefined, act: 'stand', work: { job: 'shop', wares: [{ k: 'dagger', p: 25 }], buying: false, buys: [] } }); M.changed(); M.select({ k: 'npc', i: 'odo01' }); });
  await page.click('#mkBody button:text-is("Give them a shop")'); await expect.poll(async () => (await see()).npcs).toEqual([['smith', 0], ['shop', 1]]); expect((await see()).objs[1]).toEqual(['shop_goods', 'cosy', 'Odo\'s Goods']);
  await page.click('#mkTop button:text-is("Undo")'); await expect.poll(async () => (await see()).npcs).toEqual([['smith', 0], ['shop', -1]]);
  // taking a shop away leaves its keeper on the doorstep
  await page.evaluate(() => { const M = (window as any).thMaker; M.select({ k: 'obj', i: M.doc().objs[0].i }); }); await page.keyboard.press('Delete'); await expect.poll(async () => (await see()).npcs).toEqual([['smith', -1], ['shop', -1]]);
  await page.click('#mkTop button:text-is("Undo")'); await expect.poll(async () => (await see()).npcs).toEqual([['smith', 0], ['shop', -1]]);
  // in through the door, trade over the anvil, and out again
  await page.click('#mkTop button:text-is("Test")'); await page.click('#mkAsk button:text-is("From the start")'); await expect.poll(() => page.evaluate(() => (window as any).thDebug.game.mode), { timeout: 90_000 }).toBe('play');
  await page.evaluate(() => { const G = (window as any).thDebug.game, o = (window as any).thMaker.doc().objs[0], r = o.r || 0; G.me.pos.x = o.x + Math.sin(r) * 2; G.me.pos.z = o.z + Math.cos(r) * 2; });
  await expect(page.locator('#act')).toContainText('Forge'); await page.evaluate(() => (document.querySelector('#act') as HTMLElement).click()); await expect(page.locator('#loadTxt')).toHaveText(/^Stepping into \w+'s Forge…$/);
  const inside = () => page.evaluate(() => { const D = (window as any).thDebug; return !!D.game.indoor && D.AREA.shop !== ''; }); await expect.poll(inside).toBe(true);
  await page.evaluate(() => { (window as any).thDebug.game.me.pos.z = .3; }); await expect(page.locator('#act')).toContainText('talk to');
  await expect(async () => { await page.evaluate(() => (document.querySelector('#act') as HTMLElement).click()); await expect(page.locator('#mShop')).toBeVisible({ timeout: 1500 }); }).toPass(); await page.click('#mShop .x');
  await page.evaluate(() => { (window as any).thDebug.game.me.pos.z = 4.55; }); await expect.poll(inside).toBe(false);
  expect(await page.evaluate(() => { const G = (window as any).thDebug.game, o = (window as any).thMaker.doc().objs[0]; return [Math.hypot(G.me.pos.x - o.x, G.me.pos.z - o.z) < 4, G.me.pos.y > -2, G.colliders.some((c: any) => c.x > 900)]; })).toEqual([true, true, false]);
  expect(errors).toEqual([]); await ctx.close();
});

test('testing an area: a shot uses up an arrow there too', async ({ browser }) => {
  const { ctx, page, errors } = await signedIn(browser, 'p_e2emaker', 'Builder'); await page.setViewportSize({ width: 844, height: 390 });
  await page.click('#bIsles'); await page.click('#cMaker'); await page.locator('.mkst button').first().click(); await expect(page.locator('#mkRail')).toBeVisible();
  await page.evaluate(() => (window as any).thMaker.test(true)); await expect.poll(() => page.evaluate(() => { const D = (window as any).thDebug; return D.AREA.test && D.game.mode === 'play'; }), { timeout: 90_000 }).toBe(true);
  await page.evaluate(() => { const D = (window as any).thDebug, P = D.game.P; P.inv[0] = 'bow'; P.inv[1] = 'arrows'; P.shot = 0; P.quiver = true; P.eq = 'bow'; });
  await expect(page.locator('#ckWn')).toHaveText('Bow ×6'); await page.keyboard.down('KeyE'); await expect.poll(() => page.evaluate(() => (window as any).thDebug.ME.bowT > .4)).toBe(true); await page.keyboard.up('KeyE');
  await expect(page.locator('#ckWn')).toHaveText('Bow ×5'); expect(errors).toEqual([]); await ctx.close();
});
