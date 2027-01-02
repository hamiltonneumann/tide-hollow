// Your house has a bed and a chest from the start: putting things away, taking them out again, and them still being there later.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive } from './fights';

const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/chest-${n}.png` });
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one
test('your house: a bed to lie on and a chest for twelve things', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Homebody'); await page.addInitScript(() => { const s = document.createElement('style'); s.textContent = '#mission,#mTask,#toasts{visibility:hidden}'; addEventListener('DOMContentLoaded', () => document.head.append(s)); }); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o), act = page.locator('#act'), box = page.locator('#mChest'), say = page.locator('#chSay');
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  await expect(async () => { for (const [x, z] of [[8, 8], [10, -4], [0, 10], [12, 4]]) { await send({ t: 'house_take' }); await send({ t: 'house', x, z, rot: 0 }); await page.waitForTimeout(700); if (await D(page, (D) => Object.keys(D.game.houses).length)) return; } throw new Error('nowhere to build'); }).toPass({ timeout: 60_000 });
  await D(page, (D) => { const P = D.game.P; P.level = 1; P.inv = P.inv.map(() => null); P.pack = 'brown'; P.inv[0] = 'sword'; P.inv[1] = 'sword'; P.inv[2] = 'spade'; P.inv[3] = 'fruit'; P.fruit = 4; P.up = { sword: 2 }; P.wear = { sword: [100] }; P.eq = null; });
  const inside = () => D(page, (D) => !!D.game.indoor);
  const goIn = () => expect(async () => {
    if (!await inside()) { await D(page, (D) => { const g = D.game, h = Object.values(g.houses)[0] as any; g.me.pos.x = h.x + Math.sin(h.rot) * 2.6; g.me.pos.z = h.z + Math.cos(h.rot) * 2.6; g.me.wx = g.me.wz = 0; }); await expect(act).toContainText('enter home', { timeout: 5000 }); await page.keyboard.press('KeyE'); await page.locator('#enGo').click({ timeout: 5000 }); }
    await expect.poll(inside, { timeout: 10_000 }).toBe(true);
  }).toPass({ timeout: 120_000 });
  const at = (x: number, z: number, says: string) => expect(async () => { await D(page, (D, [x, z]) => { const m = D.game.me; m.pos.x = 1000 + x; m.pos.z = z; m.yaw = Math.PI; m.wx = m.wz = 0; }, [x, z]); await expect(act).toContainText(says, { timeout: 5000 }); }).toPass({ timeout: 90_000 });
  await goIn(); await page.waitForTimeout(1500); await shot(page, 'room'); await at(-1.2, -3.3, 'open your chest'); await page.waitForTimeout(1200); await shot(page, 'near');
  await page.keyboard.press('KeyE'); await expect(box).toBeVisible(); await expect(page.locator('#chN')).toHaveText('0 of 12'); await expect(page.locator('#chIn .slot')).toHaveCount(12);
  // the upgraded sword goes in with its upgrades and its wear, and the plain one stays plain
  const state = () => D(page, (D) => { const P = D.game.P; return JSON.stringify([(P.chest || []).filter(Boolean), P.inv.filter(Boolean), P.fruit, P.up.sword || 0, (P.wear.sword || []).length]); });
  await page.locator('[data-in="0"]').click(); await expect(say).toHaveText('Sword put away'); expect(await state()).toBe('[[{"k":"sword","u":40,"lv":2}],["sword","spade","fruit"],4,0,0]');
  await page.locator('[data-in="3"]').click(); await page.locator('[data-in="2"]').click(); await expect(page.locator('#chN')).toHaveText('3 of 12'); expect(await state()).toBe('[[{"k":"sword","u":40,"lv":2},{"k":"fruit","n":4},{"k":"spade"}],["sword"],0,0,0]'); await page.waitForTimeout(500); await shot(page, 'open');
  // still there after leaving the game
  await box.locator('[data-close]').click(); await expect(box).toBeHidden(); await page.waitForTimeout(500); await page.reload(); await expect.poll(() => D(page, (D) => D.game.P.chest.filter(Boolean).length).catch(() => 0), { timeout: 90_000 }).toBe(3);
  await page.click('#bIsles'); await page.click('#recent .big [data-code]'); await arrive(page); await goIn(); await at(-1.2, -3.3, 'open your chest'); await page.keyboard.press('KeyE'); await expect(box).toBeVisible();
  // fruit joins what you carry, and what doesn't fit stays
  await D(page, (D) => { const P = D.game.P; P.inv[1] = null; P.inv[4] = 'fruit'; P.fruit = 3; }); await page.locator('[data-out="1"]').click(); expect(await D(page, (D) => D.game.P.fruit + ',' + D.game.P.chest[1].n)).toBe('5,2');
  await page.locator('[data-out="1"]').click(); await expect(say).toHaveText('You can only carry 5 fruit');
  // taken out again, the sword is as it was
  await page.locator('[data-out="0"]').click(); await expect(say).toHaveText('Sword in your bag'); expect(await D(page, (D) => [D.game.P.up.sword, D.game.P.wear.sword.join(), D.game.P.chest[0]].join('|'))).toBe('2|100|');
  // a full chest takes no more, and full pockets take nothing out
  await D(page, (D) => { D.game.P.chest = D.game.P.chest.map(() => ({ k: 'spade' })); D.game.P.inv[0] = 'dagger'; }); await page.locator('#chBag .slot.full').first().click(); await expect(say).toHaveText('The chest is full'); await shot(page, 'full');
  await D(page, (D) => { D.game.P.inv = D.game.P.inv.map(() => 'dagger'); }); await page.locator('[data-out="5"]').click(); await expect(say).toHaveText('You have no room for it');
  // building things belong outside
  await D(page, (D) => { D.game.P.chest = D.game.P.chest.map(() => null); D.game.P.inv[0] = 'pbuild'; });
  await box.locator('[data-close]').click(); await at(-1.2, -3.3, 'open your chest'); await page.keyboard.press('KeyE'); await page.locator('[data-in="0"]').click(); await expect(say).toContainText('belongs outside'); expect(await D(page, (D) => D.game.P.inv[0])).toBe('pbuild'); await box.locator('[data-close]').click();
  // and there's a bed
  await at(-2.1, -2.5, 'lie down'); await page.keyboard.press('KeyE'); await expect(act).toContainText('get up'); await page.waitForTimeout(2500); await shot(page, 'bed'); expect(errors).toEqual([]);
});
