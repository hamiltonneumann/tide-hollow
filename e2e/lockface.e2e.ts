// Locked on to an enemy, you face it whichever way you run, and in the air, until you let go.
import { test, expect } from '@playwright/test';
import { D, player, arrive } from './fights';
import { callTrip, camp, landed, publish } from './sail';

test('Lock-on: you face the enemy whichever way you run', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Locky'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2elock', camp('Lock Cove')); await D(page, (D) => { D.game.P.inv[0] = 'sword'; }); await callTrip(page, 'e2elock'); await landed(page, 'Lock Cove');
  await expect.poll(() => D(page, (D) => D.foes.length)).toBe(3);
  await D(page, (D) => { // it stands still and unaware while you run about in front of it
    const f = D.foes[0], m = D.game.me; for (const o of D.foes) { o.o.see = 0; o.pers.agg = 0; o.pers.spd = .01; } D.game.P.eq = 'sword';
    m.pos.set(f.pos.x, m.pos.y, f.pos.z + 5); m.yaw = Math.PI; D.ME.lockF = f; });
  await page.waitForTimeout(1500);
  const off = () => D(page, (D) => { const f = D.foes[0], m = D.game.me, a = Math.atan2(f.pos.x - m.pos.x, f.pos.z - m.pos.z) - m.yaw; return { off: Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), v: Math.hypot(m.wx, m.wz), way: m.c.way || 0, d: Math.hypot(f.pos.x - m.pos.x, f.pos.z - m.pos.z), lock: D.ME.lockF === f, jst: m.c.jst, air: m.c.air }; });
  for (const [key, ways] of [['KeyD', [.9, 2.3]], ['KeyS', [2.2, 3.2]], ['KeyA', [.9, 2.3]]] as const) {
    await D(page, (D) => { const f = D.foes[0], m = D.game.me; m.pos.set(f.pos.x, m.pos.y, f.pos.z + 5); D.game.P.hp = 100; D.ME.stun = 0; }); await page.keyboard.down(key); await page.waitForTimeout(1300); const s = await off();
    await page.screenshot({ path: `test-results/lock-${key}.png` }); console.log(key, JSON.stringify(s));
    if (key === 'KeyS') { await page.keyboard.press('Space'); await page.waitForTimeout(120); await page.keyboard.press('Space'); await page.waitForTimeout(120); const j = await off(); console.log('flip', JSON.stringify(j)); expect(j.jst).toBe('flip'); expect(j.off).toBeLessThan(.35); await page.screenshot({ path: 'test-results/lock-flip.png' }); }
    await page.keyboard.up(key); expect(s.lock).toBe(true); expect(s.v).toBeGreaterThan(1); expect(s.off).toBeLessThan(.35); expect(Math.abs(s.way)).toBeGreaterThan(ways[0]); expect(Math.abs(s.way)).toBeLessThan(ways[1]); await page.waitForTimeout(800);
  }
  // let go, and you face where you run again
  await D(page, (D) => { D.ME.lockF = null; }); await page.keyboard.down('KeyS'); await page.waitForTimeout(1200); expect(Math.abs((await off()).way)).toBeLessThan(.6); await page.keyboard.up('KeyS');
  expect(errors).toEqual([]);
});
