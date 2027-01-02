// The two permits: checked out with one tap each, held as a paper, a list to pick from, one thing after another without going back,
// and a camera that goes up but keeps the angle you had.
import { expect, test } from '@playwright/test';
import { arrive, D, player, played } from './fights';
import { findSpot, pick, takeOut } from './permit';

test('check out a permit, pick from its list, place, and carry on, with the camera the way round you had it', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, ctx, errors } = await player(browser, 'Builder'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o), shot = (n: string) => page.screenshot({ path: `test-results/permits-${n}.png` }), list = page.locator('#buildBox');
  await D(page, (D) => { const P = D.game.P; P.gotKit = P.metThomas = true; P.inv = P.inv.map(() => null); });
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -8, z: -8 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  // the desk: one tap takes a permit, another hands it back
  await D(page, (D) => D.openTown()); const inv = () => D(page, (D) => D.game.P.inv.filter(Boolean).join()); await expect(page.locator('#mTown')).toBeVisible(); await shot('desk');
  const show = page.locator('.pget'), desk = () => D(page, (D) => D.openTown());
  await page.click('#twPermits'); expect(await inv()).toBe('pbuild'); await expect(show).toBeVisible(); await page.waitForTimeout(1500); await shot('stamped'); await expect(show).toHaveCount(0); await expect(page.locator('#mTown')).toBeHidden();
  // out here it's in your hand straight away, with its list up
  await expect(list).toBeVisible(); expect(await D(page, (D) => D.game.P.eq)).toBe('pbuild'); await page.keyboard.press('KeyQ');
  await desk(); await expect(page.locator('#twPermits')).toHaveClass(/have/); await page.click('#twNew'); expect(await inv()).toBe('pbuild,pcons'); await show.click({ timeout: 4000 }).catch(() => {}); /* it goes by itself after a moment */ await expect(show).toHaveCount(0); await page.keyboard.press('KeyQ');
  await desk(); await shot('desk-taken'); await page.click('#twNew'); expect(await inv()).toBe('pbuild'); await expect(page.locator('#mTown')).toBeVisible(); await page.click('#twNew'); await show.click({ timeout: 4000 }).catch(() => {}); /* it goes by itself after a moment */ await expect(list).toBeVisible(); await page.keyboard.press('KeyQ');
  // somewhere open, looking off to one side
  const cam = () => D(page, (D) => { const c = D.cam.position, m = D.game.me.pos; return { a: Math.atan2(c.x - m.x, c.z - m.z), y: c.y - m.y }; });
  await D(page, (D) => { const g = D.game; let best = -1, at = [0, 0]; for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) { const d = Math.min(...g.colliders.map((c: any) => Math.hypot(c.x - x, c.z - z) - (c.r || 0))); if (d > best) { best = d; at = [x, z]; } } g.me.pos.x = at[0]; g.me.pos.z = at[1]; g.me.wx = g.me.wz = 0; D.view.yaw = 1.9; D.view.tilt = -.4; });
  await played(page, 2.5); const low = await cam(); await shot('before');
  await takeOut(page, 'pbuild'); await played(page, 3.5); const high = await cam(); await shot('building-list');
  expect(await D(page, (D) => D.view.yaw)).toBeCloseTo(1.9, 5); await expect.poll(async () => { const a = (await cam()).a - low.a; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }).toBeLessThan(.1); // a slow machine's camera takes a while to come to rest
  expect(high.y).toBeGreaterThan(low.y + 4); expect(await D(page, (D) => D.game.me.c.heldK)).toBe('permit');
  // a path, a few cells along; then a fence straight after, from the same permit
  await pick(page, 'path'); await expect(list).toBeHidden(); await page.waitForTimeout(400); await page.mouse.move(380, 150); await page.mouse.down(); await page.mouse.move(520, 160, { steps: 6 }); await page.mouse.up();
  await expect.poll(() => D(page, (D) => D.game.gOv.size)).toBeGreaterThan(2); await shot('path'); const laid = await D(page, (D) => D.game.gOv.size);
  await page.click('#bBuild'); await expect(list).toBeVisible(); await pick(page, 'fence'); await page.waitForTimeout(400); await page.mouse.move(400, 100); await page.mouse.down(); await page.mouse.move(520, 105, { steps: 6 }); await page.mouse.up();
  await expect.poll(() => D(page, (D) => D.game.fenceMap.size)).toBeGreaterThan(1); expect(await D(page, (D) => D.game.gOv.size)).toBe(laid); await shot('fence');
  // rocks: placed, and dug up again, and so are the island's own
  const rocks = () => D(page, (D) => D.game.treeEd.add.filter((a: any) => a[2] === 'rock').length); await page.click('#bBuild'); await pick(page, 'rock'); await page.waitForTimeout(400); await page.mouse.move(520, 220); await page.mouse.down(); await page.mouse.move(600, 222, { steps: 6 }); await page.mouse.up(); await expect.poll(rocks).toBeGreaterThan(0); await page.waitForTimeout(700); await shot('rocks');
  const many = await rocks(); await page.mouse.click(600, 222); await expect.poll(rocks).toBe(many - 1);
  const own = () => D(page, (D) => D.rocks.filter((r: any) => !r.put).length), had = await own(); expect(had).toBeGreaterThan(0); await D(page, (D) => { const r = D.rocks.find((q: any) => !q.put), g = D.game; g.me.pos.x = r.x; g.me.pos.z = r.z + 3; g.me.wx = g.me.wz = 0; }); await played(page, 2.5); await page.click('#bBuild'); await pick(page, 'shovel'); await page.waitForTimeout(400);
  const [rx, ry] = await D(page, (D) => { const m = D.game.me.pos, r = D.rocks.filter((q: any) => !q.put).sort((a: any, b: any) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0], v = m.clone().set(r.x, m.y, r.z).project(D.cam); return [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight]; }); await shot('own-rock'); await page.mouse.click(rx, ry); await expect.poll(own).toBe(had - 1);
  // the right mouse button still turns the camera
  await page.mouse.move(300, 200); await page.mouse.down({ button: 'right' }); await page.mouse.move(400, 200, { steps: 5 }); await page.mouse.up({ button: 'right' }); expect(Math.abs(await D(page, (D) => D.view.yaw) - 1.9)).toBeGreaterThan(.2); expect(await D(page, (D) => D.game.fenceMap.size)).toBeGreaterThan(1);
  // the other permit: two flags one after the other, then the home, which leaves the list
  await page.keyboard.press('KeyQ'); await expect(page.locator('#bBuild')).toBeHidden(); await takeOut(page, 'pcons'); await page.waitForTimeout(800); await shot('construction-list');
  await pick(page, 'bank'); await expect(page.locator('#bbSay .now')).toContainText('Level 0 of 8'); await expect(list).toBeVisible(); await shot('locked');
  await pick(page, 'o_flag'); for (const n of [1, 2]) { await findSpot(page, 3); await page.keyboard.press('KeyE'); await page.click('#hsYes'); await expect.poll(() => D(page, (D) => D.game.objList.length)).toBe(n); await expect.poll(() => D(page, (D) => D.game.hp?.kind)).toBe('o_flag'); }
  await page.click('#bBuild'); expect(await D(page, (D) => !!D.game.hp)).toBe(false); await pick(page, 'house'); await expect.poll(() => D(page, (D) => D.game.hp?.kind)).toBe('house'); await findSpot(page); await page.waitForTimeout(500); await shot('home');
  await page.keyboard.press('KeyE'); await page.click('#hsYes'); await expect.poll(() => D(page, (D) => Object.keys(D.game.houses).length)).toBe(1); await expect(list).toBeVisible(); await expect(list.locator('[data-build="house"]')).toHaveCount(0); expect(await inv()).toBe('pbuild,pcons');
  // put away: the camera comes down again
  await page.locator('#bbX').click(); await expect(list).toBeHidden(); await page.keyboard.press('KeyQ'); await played(page, 3.5); expect((await cam()).y).toBeLessThan(high.y - 3); expect(await D(page, (D) => D.game.me.c.heldK)).toBeNull();
  expect(errors).toEqual([]); await ctx.close();
});
