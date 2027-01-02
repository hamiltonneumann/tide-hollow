// Scarecrow test dummies: an island object you can lock on to and hit like an enemy. Beaten, it's back 5 seconds later, and friends see the same one.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive } from './fights';

/** Next to the dummy, on this side of it, with a weapon out. */
const at = (page: Page, dz: number, k: string) => D(page, (D, [dz, k]: any) => { const g = D.game, f = D.dummies[0], m = g.me; g.P.inv[0] = g.P.eq = k; if (k === 'bow') { g.P.inv[1] = 'arrows'; g.P.quiver = true; } m.pos.x = f.pos.x; m.pos.z = f.pos.z + dz; m.yaw = dz > 0 ? Math.PI : 0; D.ME.en = 100; D.ME.stun = 0; D.ME.tired = false; }, [dz, k]);
/** No trees or bushes where the dummy goes: every island has them somewhere else. */
const clear = (page: Page) => D(page, (D) => { const g = D.game, far = (o: any) => Math.hypot(o.x, o.z - 6) > 5; g.trees = g.trees.filter(far); g.colliders = g.colliders.filter(far); });
const dummy = (page: Page) => D(page, (D) => { const f = D.dummies[0]; return f ? { hp: f.hp, st: f.st, t: f.t, up: f.c.g.visible, bar: !f.bar.classList.contains('hide'), locked: D.ME.lockF === f, burn: !!f.burn } : null; });

test('A scarecrow dummy takes a beating and stands up again', async ({ browser }) => {
  test.setTimeout(1_200_000);
  const { page, errors } = await player(browser, 'Tester'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await clear(page);
  const code = await D(page, (D) => D.game.island.code), send = (o: object) => D(page, (D, o) => D.NET.send(o), o);
  await send({ t: 'obj', op: 'add', k: 'dummy', x: 0, z: 6, rot: 0, c: '#5b8def' });
  await expect.poll(async () => (await dummy(page))?.hp).toBe(150);
  // its health shows before you touch it
  await at(page, 2.6, 'sword'); await expect.poll(async () => (await dummy(page))!.bar).toBe(true); await page.waitForTimeout(2500); await page.screenshot({ path: 'test-results/dummy-ready.png' });
  // a swing locks on, hurts it, and doesn't wear the blade out
  const wear = await D(page, (D) => JSON.stringify(D.game.P.wear || {}));
  await expect(async () => { await at(page, 1.6, 'sword'); await page.keyboard.press('KeyE'); await page.waitForTimeout(500); const d = (await dummy(page))!; expect(d.hp).toBeLessThan(150); expect(d.locked).toBe(true); }).toPass({ timeout: 60_000 }); await page.screenshot({ path: 'test-results/dummy-hit.png' });
  expect(await D(page, (D) => JSON.stringify(D.game.P.wear || {}))).toBe(wear);
  // a friend sees the same dummy, and their blow counts here too
  const b = await player(browser, 'Friend'); await b.page.click('#bIsles'); await b.page.click(`[data-code=\"${code}\"]`); await arrive(b.page);
  await expect.poll(async () => (await dummy(b.page))?.st).toBe('idle'); await expect.poll(async () => (await dummy(page))!.hp, { timeout: 40_000 }).toBe(150); // left alone, it recovers
  await expect(async () => { await at(b.page, 1.6, 'sword'); await b.page.keyboard.press('KeyE'); await expect.poll(async () => (await dummy(page))!.hp, { timeout: 3000 }).toBeLessThan(150); }).toPass({ timeout: 60_000 }); await b.page.close();
  // beaten: it bursts, pays nothing, and stands again five seconds later
  const coins = await D(page, (D) => [D.game.P.coins, D.game.P.xp].join()); await D(page, (D) => { D.dummies[0].hp = 5; D.dummies[0].dummy.hitT = D.game.T; });
  await expect(async () => { if ((await dummy(page))!.st !== 'dead') { await at(page, 1.6, 'sword'); await page.keyboard.press('KeyE'); } await expect.poll(async () => (await dummy(page))!.st, { timeout: 2500 }).toBe('dead'); }).toPass({ timeout: 60_000 }); await page.screenshot({ path: 'test-results/dummy-burst.png' });
  expect(await dummy(page)).toMatchObject({ up: false, bar: false });
  let last = 0; await expect.poll(async () => { const d = (await dummy(page))!; if (d.st === 'dead') last = d.t; return d.st; }, { timeout: 400_000, intervals: [100] }).toBe('idle'); expect(last).toBeGreaterThan(3); expect(last).toBeLessThanOrEqual(5.1);
  expect(await dummy(page)).toMatchObject({ hp: 150, up: true }); expect(await D(page, (D) => [D.game.P.coins, D.game.P.xp].join())).toBe(coins);
  // an arrow
  await expect(async () => { await at(page, 6, 'bow'); await page.waitForTimeout(300); await page.keyboard.down('KeyE'); await page.waitForTimeout(1200); await page.keyboard.up('KeyE'); await expect.poll(async () => (await dummy(page))!.hp, { timeout: 3000 }).toBeLessThan(150); }).toPass({ timeout: 90_000 }); await page.screenshot({ path: 'test-results/dummy-bow.png' });
  // and it can be picked up again
  await D(page, (D) => D.NET.send({ t: 'obj', op: 'lift', id: D.game.objList[0].d.id })); await expect.poll(() => D(page, (D) => D.dummies.length)).toBe(0);
  expect(errors).toEqual([]);
});

test('Every ability works on a scarecrow dummy', async ({ browser }) => {
  test.setTimeout(1_200_000);
  const { page, errors } = await player(browser, 'Abel'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  // on the construction permit's list from the start, and placed like anything else on it
  await D(page, (D) => { const g = D.game; g.P.inv[0] = 'pcons'; g.P.coins = 100; g.me.pos.x = 0; g.me.pos.z = 2; g.me.yaw = 0; }); await clear(page); await page.keyboard.press('Digit1'); await page.locator('[data-build="o_dummy"]').click();
  await expect.poll(() => D(page, (D) => D.game.hp?.obj)).toBe('dummy'); await D(page, (D) => { D.game.hp.tx = 0; D.game.hp.tz = 6; });
  await expect.poll(() => D(page, (D) => D.game.hp.ok || D.game.hp.why)).toBe(true); await page.waitForTimeout(1200); await page.screenshot({ path: 'test-results/dummy-placing.png' });
  await page.keyboard.press('KeyE'); await expect(page.locator('#mHouse')).toContainText('Build the scarecrow dummy here?'); await page.locator('#hsYes').click(); await expect.poll(async () => (await dummy(page))?.hp).toBe(150);
  await D(page, (D) => { D.game.P.inv[1] = 'sword'; }); await page.keyboard.press('Digit2'); await expect.poll(() => D(page, (D) => D.game.P.eq + !!D.game.hp)).toBe('swordfalse'); // the permit goes back in the bag
  const fresh = () => D(page, (D) => { const f = D.dummies[0]; f.hp = 100000; f.o.hp = 100000; f.dummy.hitT = -1e9; f.burn = null; f.slow = f.frz = f.frzT = f.down = f.floorT = 0; D.ME.lockF = null; D.game.P.set.autoLock = true; });
  const pops = () => page.evaluate(() => { const w = window as any; if (!w.seen) { w.seen = new Set(); new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n: any) => n.classList?.contains('ft') && w.seen.add(n.textContent)))).observe(document.getElementById('app')!, { childList: true }); } const s = [...w.seen]; w.seen.clear(); return s as string[]; });
  /** Swings until these words come up over it, or what they do shows. */
  const until = async (dz: number, what: (seen: string[]) => Promise<boolean> | boolean, act = async () => { await page.keyboard.press('KeyE'); }) => { await pops(); const seen: string[] = []; await expect(async () => { await at(page, dz, 'sword'); await page.waitForTimeout(80); await act(); await page.waitForTimeout(450); seen.push(...await pops()); expect(await what(seen)).toBe(true); }).toPass({ timeout: 90_000, intervals: [50] }); };
  const shot = (n: string) => page.screenshot({ path: `test-results/dummy-${n}.png` });
  // from behind, before it knows you're there; from the front it isn't one
  await fresh(); await until(-1.6, (s) => s.includes('Sneak attack!')); await shot('sneak');
  await fresh(); await until(1.6, (s) => s.some((t) => /^\d+$/.test(t))); expect(await D(page, (D) => 100000 - D.dummies[0].hp)).toBeLessThan(40);
  // the four elements
  for (const r of ['fire', 'ice', 'wind', 'earth']) { await fresh(); await D(page, (D, r) => { D.game.P.rune = { sword: r }; }, r); await until(1.6, () => D(page, (D, r) => { const f = D.dummies[0]; return r === 'fire' ? !!f.burn : r === 'ice' ? f.slow > 0 : f.hp < 100000; }, r)); await shot(r); }
  await fresh(); await D(page, (D) => { D.game.P.rune = { sword: 'fire' }; }); await until(1.6, () => D(page, (D) => !!D.dummies[0].burn)); const hp = (await dummy(page))!.hp; await D(page, (D) => { D.game.me.pos.z += 6; }); await expect.poll(async () => (await dummy(page))!.hp).toBeLessThan(hp);
  // Heavy finish knocks it flat, and it gets up again
  await fresh(); await D(page, (D) => { D.game.P.rune = {}; D.game.P.tr = { str: 5 }; }); await until(1.6, (s) => s.includes('Knocked down!'), async () => { for (let i = 0; i < 9; i++) { await D(page, (D) => { D.ME.en = 100; D.ME.tired = false; }); await page.keyboard.press('KeyE'); await page.waitForTimeout(130); } }); await shot('floored'); await expect.poll(() => D(page, (D) => D.dummies[0].down <= 0)).toBe(true);
  // First strike, on one nobody has touched
  await fresh(); await D(page, (D) => { D.game.P.tr = { acc: 5 }; }); await until(1.6, (s) => s.includes('Critical!'));
  // the jump attack
  await fresh(); await D(page, (D) => { D.game.P.tr = {}; }); await until(1.6, () => D(page, (D) => D.ME.move === 4 && D.dummies[0].hp < 100000), async () => { await page.keyboard.press('Space'); await page.waitForTimeout(160); await page.keyboard.press('KeyE'); await page.waitForTimeout(400); }); await shot('slam');
  expect(errors).toEqual([]);
});
