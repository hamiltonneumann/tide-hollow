// Knocked out with a friend about: you lie there for 15 seconds, and they can help you up with everything you had.
import { test, expect } from '@playwright/test';
import { D, player, arrive, step } from './fights';
import { callTrip, landed, publish, stand } from './sail';
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const doc = { name: 'Revive Field', blurb: 'For testing', listed: true, time: 720, sky: 'sunny', start: { x: 0, z: 0, r: 0 }, objs: [], foes: [] };

test('a friend helps you up, or your time runs out', async ({ browser }) => {
  test.setTimeout(900_000);
  const A = await player(browser, 'Hosti'), B = await player(browser, 'Guesti'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2erevive', doc); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2erevive'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Revive Field'); await landed(B.page, 'Revive Field');
  await D(B.page, (D) => { D.game.me.pos.x = 11; D.game.me.pos.z = -8; });
  const fall = () => D(A.page, (D) => { const P = D.game.P, m = D.game.me; P.tr = {}; P.xp = 20; P.coins = 101; P.lost = null; m.pos.x = 8; m.pos.z = -8; D.ME.stun = 0; D.hurtMe(500, 0, 0); return [D.ME.ko, P.coins, P.xp]; });
  expect(await fall()).toEqual([15, 51, 0]); await expect(A.page.locator('#downCard')).toContainText('You\'re down!'); await expect(B.page.locator('.atag.down')).toContainText('Hosti is down!');
  expect(await D(A.page, (D) => { D.hurtMe(500, 0, 0); return D.ME.ko > 2; })).toBe(true); // nothing more can happen to you
  await B.page.screenshot({ path: 'test-results/revive-friend.png' });
  await D(B.page, (D) => { D.game.me.pos.x = 9.6; }); await expect(B.page.locator('.atag.down')).toContainText('help Hosti up'); await B.page.keyboard.press('KeyE');
  await expect(A.page.locator('#downCard')).toContainText('Guesti is helping you up!'); await A.page.screenshot({ path: 'test-results/revive-me.png' });
  await expect.poll(() => D(A.page, (D) => D.ME.ko <= 0)).toBe(true); // (step would fill your health)
  expect(await D(A.page, (D) => { const P = D.game.P, m = D.game.me; return [P.coins, P.xp, P.lost, P.hp / P.hpMax, Math.round(m.pos.x)]; })).toEqual([101, 20, null, .4, 8]);
  await expect(A.page.locator('#downCard')).toBeHidden(); await expect(B.page.locator('.atag.down')).toHaveCount(0);
  // nobody comes in time: back at the start, and the ghost has your things
  await step(A.page, `return D.game.T > 0 && (D.hurtMe(0, 0, 0), D.ME.stun > 0);`); await fall(); await expect(B.page.locator('.atag.down')).toBeVisible();
  await A.page.locator('#downCard button').click(); await step(A.page, `return D.ME.ko <= 0;`);
  expect(await D(A.page, (D) => [D.game.P.coins, D.game.P.lost.coins, Math.hypot(D.game.me.pos.x, D.game.me.pos.z) < 3])).toEqual([51, 50, true]); await expect(B.page.locator('.atag.down')).toHaveCount(0);
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
