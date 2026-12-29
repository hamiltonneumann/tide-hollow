// Fishing further out (hamilton 2026-12-29): a long cast you can walk about with, a fishing dock the pirate ship leaves alone, and
// boats on your own island that you stand up in to fish, out on the deep sea.
import { test, expect, type Page } from '@playwright/test';
import { D, arrive, player } from './fights';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/fishing-${n}.png` });
/** What the action button says, if it's there. */
const label = (p: Page) => p.evaluate(() => { const e = document.getElementById('act')!; return e.classList.contains('hide') ? '' : e.textContent!; });
/** Somewhere on the shore, away from the dock: the angle, and how far out the beach meets the sea. */
const shore = (p: Page) => D(p, (D) => { const g = D.game, f = (a: number) => 1 + .08 * Math.sin(3 * a + g.S.a) + .05 * Math.sin(5 * a + g.S.b) + .03 * Math.sin(2 * a + g.S.c), d = g.dock || g.DOCK0, da = Math.atan2(d.z, d.x);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (Math.abs(Math.atan2(Math.sin(a - da), Math.cos(a - da))) < 1.2) continue; const r = 37.3 * f(a), clear = [4, 2, 0].every(q => !g.trees.some((t: any) => Math.hypot(t.x - Math.cos(a) * (r - q), t.z - Math.sin(a) * (r - q)) < 3)); if (clear) return { a, r }; } return { a: da + Math.PI, r: 37.3 * f(da + Math.PI) }; });
const pole = async (p: Page) => { await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); }); /* in daylight, for the pictures */ await D(p, (D) => { D.game.P.inv = D.game.P.inv.map(() => null); D.takeItem('masterpole'); }); await p.keyboard.press('Digit' + (await D(p, (D) => D.game.P.inv.indexOf('masterpole') as number) + 1)); await expect.poll(() => D(p, (D) => D.game.me.c.heldK)).toBe('masterpole'); };
const stand = (p: Page, x: number, z: number, yaw: number) => D(p, (D, [x, z, yaw]) => { const m = D.game.me; m.wx = m.wz = 0; m.pos.x = x; m.pos.z = z; m.yaw = yaw; D.view.yaw = Math.PI - yaw; D.view.camSnap = true; }, [x, z, yaw]);
const cast = (p: Page, set: () => Promise<unknown>) => expect(async () => { if (!/reel in/.test(await label(p) || '')) { await set(); await p.waitForTimeout(400); await p.keyboard.press('KeyE'); } await expect.poll(() => label(p), { timeout: 4000 }).toContain('reel in'); }).toPass({ timeout: 60_000 });

test('the line lets you walk about, and the water or too long a walk breaks it', async ({ browser }) => {
  test.setTimeout(400_000);
  const { page, errors } = await player(browser, 'Walker'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page); await pole(page);
  const { a, r } = await shore(page), c = Math.cos(a), s = Math.sin(a), out = Math.atan2(c, s), at = (d: number) => stand(page, c * d, s * d, out), nudge = (d: number) => D(page, (D, [x, z]) => { D.game.me.pos.x = x; D.game.me.pos.z = z; }, [c * d, s * d]);
  await cast(page, () => at(r - 1.5)); await page.waitForTimeout(1200); await shot(page, 'long-cast');
  await nudge(r - 5); await page.waitForTimeout(500); expect(await label(page)).toContain('reel in'); await shot(page, 'walked');
  await nudge(r - 9.5); await expect(page.locator('#toasts')).toContainText('Your line broke'); expect(await label(page)).not.toContain('reel in');
  await cast(page, () => at(r - 1.5)); await nudge(r + 2); await expect(page.locator('#toasts')).toContainText('Getting in the water');
  expect(errors).toEqual([]);
});

test('a fishing dock and a boat on your own island', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Skipper'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page); await pole(page);
  const { a, r } = await shore(page), c = Math.cos(a), s = Math.sin(a), out = Math.atan2(c, s), ship = () => D(page, (D) => JSON.stringify(D.game.dock));
  const was = await ship(), send = (k: string, d: number, side: number, rot: number, col: string) => D(page, (D, [k, x, z, rot, c]) => D.NET.send({ t: 'obj', op: 'add', k, x, z, rot, c }), [k, c * d - s * side, s * d + c * side, rot, col]);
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
  await page.waitForTimeout(800); await page.keyboard.press('Space'); await expect(page.locator('#toasts')).toContainText('Too far out to swim'); expect((await boat()).who).toBe(1);
  await page.evaluate(() => { const b: any = [...(window as any).thBoats.values()].find((b: any) => b.k.speed > 10), l = Math.hypot(b.x, b.z); b.x *= 109 / l; b.z *= 109 / l; }); await page.waitForTimeout(1500); await shot(page, 'far-out');
  expect(errors).toEqual([]);
});

test('they come from the construction permit, and a friend sees you fish from your boat', async ({ browser }) => {
  test.setTimeout(300_000);
  const A = await player(browser, 'Builder'), p = A.page; await p.click('#bNew'); await p.locator('#bCreate').click(); await arrive(p); await D(p, (D) => { D.TOD.shift = 11 - Math.floor(D.TOD.hr); });
  const { a, r } = await shore(p), c = Math.cos(a), s = Math.sin(a), out = Math.atan2(c, s);
  await D(p, (D) => { D.game.P.inv = D.game.P.inv.map(() => null); D.game.P.inv[0] = 'pcons'; D.equip?.('pcons'); }); if (await D(p, (D) => D.game.P.eq) !== 'pcons') { if (!await p.locator('#bag [data-item="pcons"]').isVisible()) await p.click('#bBag'); await p.locator('#bag [data-item="pcons"]').click(); }
  await stand(p, c * (r - 4), s * (r - 4), out); const put = async (k: string, d: number, side: number) => {
    if (!await p.locator('#buildBox').isVisible()) await p.click('#bBuild'); await p.locator(`[data-build="o_${k}"]`).scrollIntoViewIfNeeded(); if (k === 'fishdock') await shot(p, 'list'); await p.locator(`[data-build="o_${k}"]`).click();
    await expect.poll(() => D(p, (D, [x, z]) => { const h = D.game.hp; if (!h) return 'nothing in hand'; h.tx = x; h.tz = z; return h.ok ? 'ok' : h.why; }, [c * d - s * side, s * d + c * side]), { timeout: 20_000 }).toBe('ok');
    await shot(p, 'placing-' + k); await p.keyboard.press('KeyE'); await p.click('#hsYes'); };
  await put('fishdock', r + 3, 0); await put('rowboat', r + 4, 6); await expect.poll(() => D(p, (D) => D.game.objList.map((o: any) => o.d.k).sort().join())).toBe('fishdock,rowboat');
  await pole(p); const code = await D(p, (D) => D.game.island.code as string), B = await player(browser, 'Buddy'); await B.page.click('#bJoin'); await B.page.fill('#iCode', code); await B.page.locator('#bGo').click(); await arrive(B.page);
  const boat = (q: Page) => q.evaluate(() => { const b: any = [...(window as any).thBoats.values()][0]; return b && { x: b.x, z: b.z, r: b.r, who: b.who.length }; });
  await expect(async () => { const b = await boat(p); if (!b.who) { await stand(p, b.x + s * 1.2, b.z - c * 1.2, out); await p.waitForTimeout(200); await p.keyboard.press('KeyE'); } await expect.poll(async () => (await boat(p)).who, { timeout: 3000 }).toBe(1); }).toPass({ timeout: 60_000 });
  await expect.poll(async () => (await boat(B.page))?.who).toBe(1); await p.keyboard.down('KeyW'); await p.waitForTimeout(4000); await p.keyboard.up('KeyW'); await p.waitForTimeout(2500);
  await cast(p, async () => {}); await p.keyboard.down('KeyS'); await p.waitForTimeout(800); await p.keyboard.up('KeyS'); await p.waitForTimeout(800);
  const [q, w] = [await boat(p), await boat(B.page)]; expect(Math.hypot(q.x - w.x, q.z - w.z)).toBeLessThan(1.2);
  await D(B.page, (D, [x, z]) => { const m = D.game.me; m.pos.x = x; m.pos.z = z; D.view.yaw = Math.PI - Math.atan2(D.game.bots[0].pos.x - x, D.game.bots[0].pos.z - z); D.view.camSnap = true; }, [c * (r - 1) - s * 5, s * (r - 1) + c * 5]); await B.page.waitForTimeout(1200); await shot(B.page, 'friend');
  expect(await D(B.page, (D) => D.game.bots[0].c.emote)).toBeNull(); expect([...A.errors, ...B.errors]).toEqual([]);
});
