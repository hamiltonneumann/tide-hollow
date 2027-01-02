// Getting a key: it's held up to the camera with its name, like a catch. One from an enemy waits until the fight is over.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, frames, near } from './fights';
import { callTrip, landed, publish } from './sail';

const doc = { name: 'Key Field', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], keys: [{ i: 'crypt1', n: 'Crypt key', c: '#ffc93c' }, { i: 'tower1', n: 'Old lighthouse key', c: '#4d9bff' }],
  chests: [{ i: 'keychest1', x: 0, z: 3, r: 3.14, coins: 0, item: 'k:crypt1' }], foes: [{ i: 'keyfoe1', k: 'sword', n: 1, rad: 0, hp: 40, walk: 0, see: 4, x: 24, z: 0, drops: [{ k: 'k:tower1', p: 100 }] }] };
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/keyget-${n}.png` });

test('a key is held up to the camera, and one from an enemy waits for the end of the fight', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, errors } = await player(browser, 'Keya'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ekeys', doc); await callTrip(page, 'e2ekeys'); await landed(page, 'Key Field');
  const far = () => D(page, (D) => D.cam.position.distanceTo(D.game.me.pos) as number), card = page.locator('#catch'), keys = () => D(page, (D) => Object.keys(D.game.P.keys || {}).sort().join());
  await D(page, (D) => { const m = D.game.me; D.game.P.eq = null; m.pos.x = 0; m.pos.z = 1.6; m.wx = m.wz = 0; }); await expect(page.locator('#act')).toContainText('open chest', { timeout: 30_000 });
  await page.keyboard.press('KeyE'); await expect.poll(keys).toBe('crypt1'); // yours at once
  await expect(card).toBeVisible({ timeout: 60_000 }); await expect(card).toContainText('You got a key'); await expect(card.locator('b')).toHaveText('Crypt key!'); await expect.poll(far, { timeout: 30_000, intervals: [50] }).toBeLessThan(5); await shot(page, 'chest');
  await expect(card).toBeHidden({ timeout: 90_000 }); await expect.poll(far, { timeout: 60_000 }).toBeGreaterThan(7);
  // an enemy's: never while anybody is after you
  await frames(page, new Function('D', near(0, 1.5) + `D.TUNE.foeDmg = [0, 0]; D.game.P.inv[0] = D.game.P.eq = 'sword'; if (D.view.show) throw new Error('in the middle of a fight'); if (!D.foes[0].hp || D.foes[0].hp <= 0 || (D.game.P.keys || {}).tower1) return true; D.swordAttack();`) as any);
  await expect.poll(keys, { timeout: 60_000 }).toBe('crypt1,tower1'); await expect(card.locator('b')).toHaveText('Old lighthouse key!', { timeout: 90_000 }); await expect(card).toBeVisible(); await expect.poll(far, { timeout: 30_000, intervals: [50] }).toBeLessThan(5); await shot(page, 'enemy');
  expect(errors).toEqual([]);
});
