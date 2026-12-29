// Attacking an enemy locks on to it, then to the next of the group. Tapping the ring lets go until your next attack, and a setting switches it off.
import { test, expect } from '@playwright/test';
import { D, player, arrive, face, hold } from './fights';
import { openSettings, callTrip, camp, landed, publish } from './sail';

test('Auto lock-on: your attack locks on, and moves to the next one', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Auto'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2eauto', camp('Auto Cove')); await D(page, (D) => { D.game.P.inv[0] = 'sword'; }); await callTrip(page, 'e2eauto'); await landed(page, 'Auto Cove');
  await expect.poll(() => D(page, (D) => D.foes.length)).toBe(3);
  await D(page, (D) => { for (const o of D.foes) { o.o.see = 0; o.pers.agg = 0; o.pers.spd = .01; o.hp = o.o.hp = 5000; } });
  const lock = () => D(page, (D) => D.foes.indexOf(D.ME.lockF)), swing = async (i: number) => { await face(page, i, 'sword'); await hold(page, 'sword'); await face(page, i, 'sword'); await page.keyboard.press('KeyE'); };
  expect(await lock()).toBe(-1); await swing(0); await expect.poll(lock).toBeGreaterThan(-1); const one = await lock(); await page.waitForTimeout(700); await page.screenshot({ path: 'test-results/auto-lock.png' });
  // tap it to let go: it stays off until the next swing
  await expect(async () => { const at = await D(page, (D) => { const f = D.ME.lockF; if (!f) return null; const v = f.pos.clone(); v.y += 1; v.project(D.cam); const r = document.querySelector('canvas')!.getBoundingClientRect(); return { x: r.left + (v.x * .5 + .5) * r.width, y: r.top + (-v.y * .5 + .5) * r.height }; }); if (at) await page.mouse.click(at.x, at.y); expect(await lock()).toBe(-1); }).toPass();
  await page.waitForTimeout(1500); expect(await lock()).toBe(-1); await swing(one); await expect.poll(lock).toBeGreaterThan(-1);
  // beaten: on to the next, and to nobody once they're all down
  const two = await lock(); await D(page, (D) => { const f = D.ME.lockF; for (const o of D.foes) if (o !== f) { o.pos.x = f.pos.x + 2; o.pos.z = f.pos.z + D.foes.indexOf(o); } f.st = 'dead'; f.t = 0; });
  await expect.poll(lock).not.toBe(two); const three = await lock(); expect(three).toBeGreaterThan(-1); await page.waitForTimeout(900); await page.screenshot({ path: 'test-results/auto-next.png' });
  // the same when it's really your blade that beats it, not only when it's gone
  await D(page, (D, i) => { const f = D.foes[i]; f.hp = 1; f.block = 0; f.dodge = 0; const o = D.foes.find((q: any) => q !== f); o.st = 'idle'; o.t = 0; o.hp = 5000; o.c.g.visible = true; o.pos.x = f.pos.x + 3; o.pos.z = f.pos.z; }, three);
  await expect(async () => { if (await D(page, (D, i) => D.foes[i].st, three) !== 'dead') await swing(three); expect(await D(page, (D, i) => D.foes[i].st, three)).toBe('dead'); }).toPass({ timeout: 90_000 }); await expect.poll(lock).not.toBe(three); expect(await lock()).toBeGreaterThan(-1);
  await D(page, (D) => { for (const o of D.foes) { o.st = 'dead'; o.t = 0; } }); await expect.poll(lock).toBe(-1);
  // the bow locks on to whoever the arrow reaches
  await D(page, (D) => { const g = D.game, f = D.foes[0], m = g.me; for (const o of D.foes) { o.st = 'idle'; o.hp = 5000; o.pos.x = f.pos.x + D.foes.indexOf(o) * 6; } g.P.inv[0] = g.P.eq = 'bow'; g.P.inv[1] = 'arrows'; g.P.quiver = true; m.pos.set(f.pos.x, m.pos.y, f.pos.z + 6); m.yaw = Math.PI; D.ME.en = 100; D.ME.stun = 0; D.ME.tired = false; });
  await page.waitForTimeout(800); expect(await lock()).toBe(-1); await expect(async () => { await page.keyboard.down('KeyE'); await page.waitForTimeout(1500); await page.keyboard.up('KeyE'); await expect.poll(lock, { timeout: 3000 }).toBeGreaterThan(-1); }).toPass({ timeout: 60_000 }); await page.screenshot({ path: 'test-results/auto-bow.png' });
  await D(page, (D) => { D.ME.lockF = null; });
  // switched off: a swing locks on to nobody
  await D(page, (D) => { for (const o of D.foes) { o.st = 'idle'; o.hp = 5000; } });
  await openSettings(page); await expect(page.locator('#setLock')).toBeChecked(); await page.locator('label:has(#setLock)').scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/auto-setting.png' });
  await page.locator('label:has(#setLock)').click(); await expect(page.locator('#setLock')).not.toBeChecked(); await page.locator('#mSet .x').click(); await swing(0); await page.waitForTimeout(900); expect(await lock()).toBe(-1);
  expect(await D(page, (D) => D.game.P.set.autoLock)).toBe(false); expect(errors).toEqual([]);
});
