// Fishing further out (hamilton 2026-12-29): a long cast you can walk about with, a fishing dock the pirate ship leaves alone, and
// boats on your own island that you stand up in to fish, out on the deep sea.
import { test, expect, type Page } from '@playwright/test';
import { D, arrive, player, played } from './fights';
import { befriend, stand as aboard } from './sail';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/fishing-${n}.png` });
/** What the action button says, if it's there. */
const label = (p: Page) => p.evaluate(() => { const e = document.getElementById('act')!; return e.classList.contains('hide') ? '' : e.textContent!; });
/** Somewhere on the shore, away from the dock: the angle, and how far out the beach meets the sea. */
const shore = (p: Page) => D(p, (D) => { const g = D.game, f = (a: number) => 1 + .08 * Math.sin(3 * a + g.S.a) + .05 * Math.sin(5 * a + g.S.b) + .03 * Math.sin(2 * a + g.S.c), d = g.dock || g.DOCK0, da = Math.atan2(d.z, d.x);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (Math.abs(Math.atan2(Math.sin(a - da), Math.cos(a - da))) < 1.2) continue; const r = 37.3 * f(a), clear = [4, 2, 0].every(q => !g.trees.some((t: any) => Math.hypot(t.x - Math.cos(a) * (r - q), t.z - Math.sin(a) * (r - q)) < 3)); if (clear) return { a, r }; } return { a: da + Math.PI, r: 37.3 * f(da + Math.PI) }; });
const pole = async (p: Page) => { await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); }); /* in daylight, for the pictures */ await D(p, (D) => { D.game.P.inv = D.game.P.inv.map(() => null); D.takeItem('masterpole'); }); await p.keyboard.press('Digit' + (await D(p, (D) => D.game.P.inv.indexOf('masterpole') as number) + 1)); await expect.poll(() => D(p, (D) => D.game.me.c.heldK)).toBe('masterpole'); };
/** Old enough for every boat, with coins for them. */
const rich = (p: Page) => D(p, (D) => { D.game.P.level = 21; D.game.P.coins = 2000; D.NET.send({ t: 'stats', level: 21, xp: 0 }); });
const stand = (p: Page, x: number, z: number, yaw: number) => D(p, (D, [x, z, yaw]) => { const m = D.game.me; m.wx = m.wz = 0; m.pos.x = x; m.pos.z = z; m.yaw = yaw; D.view.yaw = Math.PI - yaw; D.view.camSnap = true; }, [x, z, yaw]);
const cast = (p: Page, set: () => Promise<unknown>) => expect(async () => { if (!/reel in/.test(await label(p) || '')) { await set(); await p.waitForTimeout(400); await p.keyboard.press('KeyE'); } await expect.poll(() => label(p), { timeout: 4000 }).toContain('reel in'); }).toPass({ timeout: 60_000 });

test('the line lets you walk about, and the water or too long a walk breaks it', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, errors } = await player(browser, 'Walker'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await pole(page);
  const { a, r } = await shore(page), c = Math.cos(a), s = Math.sin(a), out = Math.atan2(c, s), at = (d: number) => stand(page, c * d, s * d, out), nudge = (d: number) => D(page, (D, [x, z]) => { D.game.me.pos.x = x; D.game.me.pos.z = z; }, [c * d, s * d]);
  await cast(page, () => at(r - 1.5)); await page.waitForTimeout(1200); await shot(page, 'long-cast');
  await nudge(r - 5); await page.waitForTimeout(500); expect(await label(page)).toContain('reel in'); await shot(page, 'walked');
  await nudge(r - 9.5); await expect(page.locator('#toasts')).toContainText('Your line broke'); await expect.poll(() => label(page)).not.toContain('reel in');
  await cast(page, () => at(r - 1.5)); await nudge(r + 2); await expect(page.locator('#toasts')).toContainText('Getting in the water');
  expect(errors).toEqual([]);
});

test('a fishing dock and a boat on your own island', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Skipper'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await pole(page);
  const { a, r } = await shore(page), c = Math.cos(a), s = Math.sin(a), out = Math.atan2(c, s), ship = () => D(page, (D) => JSON.stringify(D.game.dock));
  await rich(page); const was = await ship(), send = (k: string, d: number, side: number, rot: number, col: string) => D(page, (D, [k, x, z, rot, c]) => D.NET.send({ t: 'obj', op: 'add', k, x, z, rot, c, buy: 1 }), [k, c * d - s * side, s * d + c * side, rot, col]);
  await send('fishdock', r + 3.5, 0, -a, '#c98d5a'); await send('motorboat', r + 5, 6, -a + Math.PI / 2, '#2ec4b6'); await send('rowboat', r + 4, -5, -a + Math.PI / 2, '#e8705b');
  await expect.poll(() => D(page, (D) => D.game.objList.length)).toBe(3); expect(await ship()).toBe(was); // the ship's dock is still where it was
  await cast(page, () => stand(page, c * (r + 9.5), s * (r + 9.5), out)); expect(await D(page, (D) => D.game.me.c.swim)).toBeFalsy(); await page.waitForTimeout(1200); await shot(page, 'dock');
  await page.keyboard.press('KeyE'); await expect.poll(() => label(page)).not.toContain('reel in');
  // out to sea
  const boat = () => page.evaluate(() => { const b = [...(window as any).thBoats.values()].find((b: any) => b.k.speed > 10); return { x: b.x, z: b.z, r: b.r, who: b.who.length }; });
  await expect(async () => { await stand(page, c * (r + 5) - s * 4.4, s * (r + 5) + c * 4.4, out); await page.waitForTimeout(300); if (!(await boat()).who) await page.keyboard.press('KeyE'); await expect.poll(async () => (await boat()).who, { timeout: 3000 }).toBe(1); }).toPass({ timeout: 60_000 });
  await page.evaluate(() => { (window as any).thDebug.view.camSnap = true; }); await page.keyboard.down('KeyW'); await expect.poll(async () => { const b = await boat(); return Math.hypot(b.x, b.z); }, { timeout: 120_000 }).toBeGreaterThan(60); await page.keyboard.up('KeyW');
  await page.waitForTimeout(2500); await cast(page, async () => {}); await page.waitForTimeout(1300); await shot(page, 'boat');
  expect(await D(page, (D) => D.game.me.c.emote)).toBeNull(); const b0 = await boat(), p0 = await D(page, (D) => [D.game.me.pos.x, D.game.me.pos.z]);
  await page.keyboard.down('KeyS'); await page.waitForTimeout(700); await page.keyboard.up('KeyS'); const p1 = await D(page, (D) => [D.game.me.pos.x, D.game.me.pos.z]), b1 = await boat();
  expect(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])).toBeGreaterThan(.2); expect(Math.hypot(b1.x - b0.x, b1.z - b0.z)).toBeLessThan(1); expect(Math.hypot(p1[0] - b1.x, p1[1] - b1.z)).toBeLessThan(2.4); await shot(page, 'boat-walk');
  // and something bites: it's reeled in and held up, standing in the boat
  await page.evaluate(() => new Promise<void>((done, fail) => { const D = (window as any).thDebug, t0 = performance.now(), T0 = D.game.T, tap = () => { for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code: 'KeyE', bubbles: true })); }; let last = 0; const tick = () => {
    if (D.view.show) return done(); if (performance.now() - t0 > 150_000) return fail(new Error('nothing caught')); const r = document.getElementById('reel'); if (r && r.className !== 'hide') tap(); else if (!/reel in/.test(document.getElementById('act')!.textContent!) && D.game.T - last > 1) { last = D.game.T; tap(); } requestAnimationFrame(tick); }; void T0; tick(); }));
  await expect(page.locator('#catch')).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(1200); await shot(page, 'catch'); await expect(page.locator('#catch')).toBeHidden({ timeout: 60_000 }); expect((await boat()).who).toBe(1);
  await page.waitForTimeout(800); await page.keyboard.press('Space'); await page.waitForTimeout(300); expect((await boat()).who).toBe(1); // a jump with your line out doesn't throw you in
  await page.evaluate(() => { const b: any = [...(window as any).thBoats.values()].find((b: any) => b.k.speed > 10), l = Math.hypot(b.x, b.z); b.x *= 109 / l; b.z *= 109 / l; }); await page.waitForTimeout(1500); await shot(page, 'far-out');
  expect(errors).toEqual([]);
});

test('the dock comes from the construction permit, and a friend sees you fish from your boat', async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await player(browser, 'Builder'), p = A.page; await p.click('#bIsles'); await p.click('#cNew'); await p.locator('#bCreate').click(); await arrive(p); await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); });
  const { a, r } = await shore(p), c = Math.cos(a), s = Math.sin(a), out = Math.atan2(c, s);
  await D(p, (D) => { D.game.P.inv = D.game.P.inv.map(() => null); D.game.P.inv[0] = 'pcons'; D.game.P.coins = 500; D.equip?.('pcons'); }); if (await D(p, (D) => D.game.P.eq) !== 'pcons') { if (!await p.locator('#bag [data-item="pcons"]').isVisible()) await p.click('#bBag'); await p.locator('#bag [data-item="pcons"]').click(); }
  await stand(p, c * (r - 4), s * (r - 4), out); const put = async (k: string, d: number, side: number) => {
    if (!await p.locator('#buildBox').isVisible()) await p.click('#bBuild'); await p.locator(`[data-build="o_${k}"]`).scrollIntoViewIfNeeded(); if (k === 'fishdock') await shot(p, 'list'); await p.locator(`[data-build="o_${k}"]`).click();
    await expect.poll(() => D(p, (D, [x, z]) => { const h = D.game.hp; if (!h) return 'nothing in hand'; h.tx = x; h.tz = z; return h.ok ? 'ok' : h.why; }, [c * d - s * side, s * d + c * side]), { timeout: 20_000 }).toBe('ok');
    await shot(p, 'placing-' + k); await p.keyboard.press('KeyE'); await p.click('#hsYes'); };
  await put('fishdock', r + 3, 0); await p.click('#bBuild'); await expect(p.locator('[data-build="o_fishdock"]')).toBeVisible(); await expect(p.locator('[data-build="o_rowboat"]')).toHaveCount(0); await p.keyboard.press('Escape'); // Sam sells those
  await rich(p); await D(p, (D, [x, z, rot]) => D.NET.send({ t: 'obj', op: 'add', k: 'rowboat', x, z, rot, c: '#e8705b', buy: 1 }), [c * (r + 4) - s * 6, s * (r + 4) + c * 6, -a + Math.PI / 2]); await expect.poll(() => D(p, (D) => D.game.objList.map((o: any) => o.d.k).sort().join())).toBe('fishdock,rowboat');
  await pole(p); const code = await D(p, (D) => D.game.island.code as string), B = await player(browser, 'Buddy'); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page);
  const boat = (q: Page) => q.evaluate(() => { const b: any = [...(window as any).thBoats.values()][0]; return b && { x: b.x, z: b.z, r: b.r, who: b.who.length }; });
  await expect(async () => { const b = await boat(p); if (!b.who) { await stand(p, b.x + s * 1.2, b.z - c * 1.2, out); await p.waitForTimeout(200); await p.keyboard.press('KeyE'); } await expect.poll(async () => (await boat(p)).who, { timeout: 3000 }).toBe(1); }).toPass({ timeout: 60_000 });
  await expect.poll(async () => (await boat(B.page))?.who).toBe(1); await p.keyboard.down('KeyW'); await p.waitForTimeout(4000); await p.keyboard.up('KeyW'); await p.waitForTimeout(2500);
  await cast(p, async () => {}); await p.keyboard.down('KeyS'); await p.waitForTimeout(800); await p.keyboard.up('KeyS'); await p.waitForTimeout(800);
  const [q, w] = [await boat(p), await boat(B.page)]; expect(Math.hypot(q.x - w.x, q.z - w.z)).toBeLessThan(1.2);
  await D(B.page, (D, [x, z]) => { const m = D.game.me; m.pos.x = x; m.pos.z = z; D.view.yaw = Math.PI - Math.atan2(D.game.bots[0].pos.x - x, D.game.bots[0].pos.z - z); D.view.camSnap = true; }, [c * (r - 1) - s * 5, s * (r - 1) + c * 5]); await B.page.waitForTimeout(1200); await shot(B.page, 'friend');
  expect(await D(B.page, (D) => D.game.bots[0].c.emote)).toBeNull();
  // without a pole they sit, and a jump gets them up to walk about, for friends too
  const seen = () => D(B.page, (D) => { const b = D.game.bots[0]; return { em: b.c.emote && b.c.emote.k, x: b.pos.x, z: b.pos.z }; }); await p.keyboard.press('Digit1'); await expect.poll(() => D(p, (D) => D.game.P.eq)).toBeNull(); await expect.poll(async () => (await seen()).em, { timeout: 15_000 }).toBe('sit');
  await p.keyboard.press('Space'); await expect.poll(async () => (await seen()).em, { timeout: 15_000 }).toBeFalsy(); const s0 = await seen(); await p.keyboard.down('KeyW'); await p.waitForTimeout(700); await p.keyboard.up('KeyW'); await p.waitForTimeout(800); const s1 = await seen(), b2 = await boat(B.page); expect(Math.hypot(s1.x - s0.x, s1.z - s0.z)).toBeGreaterThan(.3); expect(Math.hypot(b2.x - w.x, b2.z - w.z)).toBeLessThan(.6);
  expect([...A.errors, ...B.errors]).toEqual([]);
});

test('the boat stand sells boats by level and ties them up at a fishing dock', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, errors } = await player(browser, 'Buyer'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await D(page, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); }); await befriend(page); await aboard(page, 'deck');
  // no fishing dock, no boats: put one up on the beach first
  { const { a, r } = await shore(page), rot = Math.round(-a / (Math.PI / 4)) * (Math.PI / 4); await D(page, (D, [x, z, rot]) => D.NET.send({ t: 'obj', op: 'add', k: 'fishdock', x, z, rot, c: '#c98d5a' }), [Math.cos(rot) * (r + 3), -Math.sin(rot) * (r + 3), rot]); await expect.poll(() => D(page, (D) => D.game.objList.length)).toBe(1); }
  const yard = async () => { await expect(async () => { await D(page, (D) => { const g = D.game, o = g.objList.find((o: any) => o.d.k === 'fishdock').d, d = { x: o.x, z: o.z, c: Math.cos(o.rot), s: Math.sin(o.rot) }, m = g.me; m.wx = m.wz = 0; m.pos.x = d.x - 4.4 * d.c + .4 * d.s; m.pos.z = d.z + 4.4 * d.s + .4 * d.c; m.yaw = Math.atan2(-d.s, -d.c); }); await page.waitForTimeout(500); expect(await label(page)).toContain('buy a boat'); await page.keyboard.press('KeyE'); await expect(page.locator('#mBoats')).toBeVisible({ timeout: 1000 }); }).toPass({ timeout: 60_000 }); }, kinds = () => D(page, (D) => D.game.objList.map((o: any) => o.d.k).sort().join());
  await D(page, (D) => { D.game.P.level = 5; D.game.P.coins = 500; D.NET.send({ t: 'stats', level: 5, xp: 0 }); }); await expect(async () => { await page.keyboard.press('KeyE'); await expect(page.locator('#sailList')).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 40_000 }); await shot(page, 'sam'); await expect(page.locator('[data-yard]')).toHaveCount(0); await page.locator('#sailList').evaluate(() => (document.querySelector('[aria-label="Not now"]') as HTMLElement)?.click());
  await yard(); await page.locator('[data-card="sailboat"]').click(); await expect(page.locator('#mBoats .cfoot .btn')).toBeDisabled(); await expect(page.locator('#mBoats .cfoot')).toContainText('Unlocks at level 8'); await shot(page, 'yard-locked');
  await page.locator('[data-card="rowboat"]').click(); await shot(page, 'yard'); await page.locator('#mBoats .cfoot .btn').click(); await page.waitForTimeout(1300); await shot(page, 'yard-bought'); await expect.poll(kinds).toBe('fishdock,rowboat'); expect(await D(page, (D) => D.game.P.coins)).toBe(420);
  await expect(page.locator('#mBoats .got')).toHaveCount(0, { timeout: 8000 }); await expect(page.locator('#mBoats .cfoot')).toContainText('tied up on your island'); await page.locator('#mBoats .x').click();
  // from the dock you can step straight in
  const near = await page.evaluate(() => { const D = (window as any).thDebug, o = D.game.objList.find((o: any) => o.d.k === 'fishdock').d, d = { x: o.x, z: o.z, c: Math.cos(o.rot), s: Math.sin(o.rot) }, b: any = [...(window as any).thBoats.values()][0], u = (b.x - d.x) * d.c - (b.z - d.z) * d.s, v = (b.x - d.x) * d.s + (b.z - d.z) * d.c, m = D.game.me, w = Math.sign(v) * 1.2; m.wx = m.wz = 0; m.pos.x = d.x + u * d.c + w * d.s; m.pos.z = d.z - u * d.s + w * d.c; m.yaw = Math.atan2(b.x - m.pos.x, b.z - m.pos.z); D.view.yaw = Math.PI - Math.atan2(d.c, -d.s); D.view.camSnap = true; return { u, v }; });
  console.log('tied up at', JSON.stringify(near)); await page.waitForTimeout(1500); await shot(page, 'moored'); await expect(async () => { await page.keyboard.press('KeyE'); await expect.poll(() => page.evaluate(() => ([...(window as any).thBoats.values()][0] as any).who.length), { timeout: 2000 }).toBe(1); }).toPass({ timeout: 30_000 });
  const p0 = await page.evaluate(() => { const b: any = [...(window as any).thBoats.values()][0]; return [b.x, b.z]; }); const off = near.v > 0 ? 'KeyD' : 'KeyA'; /* away from the dock, whichever side it's on */ await page.keyboard.down(off); await expect.poll(() => page.evaluate(([x, z]) => { const b: any = [...(window as any).thBoats.values()][0]; return Math.hypot(b.x - x, b.z - z); }, p0), { timeout: 40_000 }).toBeGreaterThan(8); await page.keyboard.up(off); await shot(page, 'rowing');
  // dug up, it's still yours, and coming back costs nothing
  await D(page, (D) => D.NET.send({ t: 'obj', op: 'lift', id: D.game.objList.find((o: any) => o.d.k === 'rowboat').d.id })); await expect.poll(kinds).toBe('fishdock'); await expect.poll(() => page.evaluate(() => (window as any).thBoats.size)).toBe(0); /* you're out of it */ await aboard(page, 'deck'); await yard(); await page.locator('[data-card="rowboat"]').click(); await expect(page.locator('#mBoats .cfoot .btn')).toHaveText('Bring it here'); await page.locator('#mBoats .cfoot .btn').click(); await expect.poll(kinds).toBe('fishdock,rowboat'); expect(await D(page, (D) => D.game.P.coins)).toBe(420);
  expect(errors).toEqual([]);
});

test('a boot is worth nothing, and the odd ones look the part', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, errors } = await player(browser, 'Angler'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await D(page, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); }); const { a, r } = await shore(page); await stand(page, Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5), Math.atan2(Math.cos(a), Math.sin(a)));
  for (const k of ['boot', 'can', 'crab', 'seahorse', 'axolotl', 'octopus', 'jelly', 'kraken', 'shark', 'clown', 'disco', 'sunfish', 'ghost', 'lantern', 'piranha']) { await page.evaluate((k) => (window as any).thCatch(k), k); await expect(page.locator('#catch')).toBeVisible({ timeout: 10_000 }); await page.waitForTimeout(700); await shot(page, 'odd-' + k); await expect(page.locator('#catch')).toBeHidden({ timeout: 20_000 }); await page.waitForTimeout(900); }
  await D(page, (D) => { D.game.P.fish = { 'f:boot': 1, 'f:kraken': 1, 'f:crab': 2, 'f:clown': 1, 'f:octopus': 1 }; }); await page.evaluate(() => (window as any).thCatch('')); await page.locator('#mFish [data-card="f:boot"]').click(); await shot(page, 'basket'); await page.getByRole('button', { name: 'Throw away the old boot' }).click(); await expect(page.locator('#mFish [data-card="f:boot"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('jump to stand up in a boat, walk about, leap over the side and swim in the deep', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page: p, errors } = await player(browser, 'Leaper'); await p.click('#bIsles'); await p.click('#cNew'); await p.locator('#bCreate').click(); await arrive(p); await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); }); await rich(p);
  const { a, r } = await shore(p), c = Math.cos(a), s = Math.sin(a), out = Math.atan2(c, s), boat = () => p.evaluate(() => { const b: any = [...(window as any).thBoats.values()][0]; return b && { x: b.x, z: b.z, r: b.r, v: b.v, who: b.who.length }; }), me = () => D(p, (D) => { const m = D.game.me; return { x: m.pos.x, z: m.pos.z, swim: !!m.c.swim, em: m.c.emote && m.c.emote.k }; });
  await D(p, (D, [x, z, rot]) => D.NET.send({ t: 'obj', op: 'add', k: 'motorboat', x, z, rot, c: '#2ec4b6', buy: 1 }), [c * (r + 5), s * (r + 5), -a + Math.PI / 2]); await expect.poll(async () => !!await boat()).toBe(true);
  const board = () => expect(async () => { const b = await boat(); if (!b.who) { await stand(p, b.x - s * 1.6, b.z + c * 1.6, out); await p.waitForTimeout(300); await p.keyboard.press('KeyE'); } await expect.poll(async () => (await boat()).who, { timeout: 2500 }).toBe(1); }).toPass({ timeout: 60_000 });
  await board(); await p.evaluate(() => { const b: any = [...(window as any).thBoats.values()][0], l = Math.hypot(b.x, b.z); b.x *= 80 / l; b.z *= 80 / l; }); await D(p, (D, y) => { D.view.yaw = Math.PI - y; D.view.camSnap = true; }, out); await p.waitForTimeout(1200); expect((await me()).em).toBe('sit');
  // up, a walk, and the boat stays put
  await p.keyboard.press('Space'); await played(p, .7); expect((await me()).em).toBeFalsy(); const b0 = await boat(), m0 = await me(); await p.keyboard.down('KeyS'); await played(p, .9); await p.keyboard.up('KeyS'); const m1 = await me(), b1 = await boat(); expect(Math.hypot(m1.x - m0.x, m1.z - m0.z)).toBeGreaterThan(.5); expect(Math.hypot(b1.x - b0.x, b1.z - b0.z)).toBeLessThan(.6); await shot(p, 'stand');
  // the action button puts you back in your seat, however often you press it, and you drive
  for (let i = 0; i < 5; i++) { await p.keyboard.press('KeyE'); await p.waitForTimeout(350); } expect((await boat()).who).toBe(1); await expect.poll(async () => (await me()).em).toBe('sit'); await p.keyboard.down('KeyW'); await expect.poll(async () => { const b = await boat(); return Math.hypot(b.x - b1.x, b.z - b1.z); }, { timeout: 30_000 }).toBeGreaterThan(3); await p.keyboard.up('KeyW'); await p.waitForTimeout(2500);
  // pressing it while you glide doesn't throw you in, and neither does losing the connection for a moment
  await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await p.keyboard.up('KeyW'); await p.keyboard.press('KeyE'); await p.waitForTimeout(400); expect((await boat()).who).toBe(1); expect((await me()).em).toBe('sit');
  await D(p, (D) => D.NET.dropLine()); await expect.poll(() => D(p, (D) => D.NET.live), { timeout: 30_000 }).toBe(true); await p.waitForTimeout(1500); expect((await boat()).who).toBe(1); expect((await me()).em).toBe('sit'); expect((await me()).swim).toBe(false); await p.waitForTimeout(2500);
  // up, and over the side into the deep
  await p.keyboard.press('Space'); await played(p, .5); await p.keyboard.down('KeyD'); await played(p, .9); await p.keyboard.press('Space'); await expect.poll(async () => (await boat()).who).toBe(0); await expect.poll(async () => (await me()).swim).toBe(true); await played(p, 3); await p.keyboard.up('KeyD'); const w = await me(); expect(Math.hypot(w.x, w.z)).toBeGreaterThan(70); { const b = await boat(); expect(Math.hypot(w.x - b.x, w.z - b.z)).toBeGreaterThan(3); } await shot(p, 'deep-swim');
  // beside the beach and lying still, the action button does let you step out
  await board(); await p.evaluate(([x, z, r]) => { const b: any = [...(window as any).thBoats.values()][0]; Object.assign(b, { x, z, r, v: 0 }); }, [c * (r + 3), s * (r + 3), out + Math.PI / 2]); await p.waitForTimeout(1500); await p.keyboard.press('KeyE'); await expect.poll(async () => (await boat()).who, { timeout: 5000 }).toBe(0); expect((await me()).swim).toBe(false);
  expect(errors).toEqual([]);
});
