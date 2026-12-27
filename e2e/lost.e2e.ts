// Knocked out, you drop half your coins and your progress to the next level, and can go back for them.
import { test, expect } from '@playwright/test';
import { D, player, arrive, step } from './fights';
import { atHome, callTrip, camp, goHome, landed, publish } from './sail';

test('what you drop when knocked out waits for you, until you are knocked out again', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, ctx, errors } = await player(browser, 'Dropsy'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2elost', camp('Lost Cove')); await callTrip(page, 'e2elost'); await landed(page, 'Lost Cove');
  await D(page, (D) => { for (const f of D.foes) f.o.see = 0; });
  const down = (x: number, xp: number, coins: number) => D(page, (D, [x, xp, coins]) => { const P = D.game.P, m = D.game.me; P.tr = {}; P.xp = xp; P.coins = coins; m.pos.x = x; m.pos.z = -8; D.ME.stun = 0; D.ME.roll = 0; D.hurtMe(500, 1, 0); return { xp: P.xp, coins: P.coins, lost: P.lost && [P.lost.xp, P.lost.coins, Math.round(P.lost.x)], ko: D.ME.ko > 0 }; }, [x, xp, coins]);
  const drawn = () => D(page, (D) => D.lostSeen());

  expect(await down(8, 40, 101)).toEqual({ xp: 0, coins: 51, lost: [20, 50, 8], ko: true });
  await step(page, `return D.lostSeen() && D.ME.ko <= 0`); expect(await D(page, (D) => !!D.game.P.lost)).toBe(true); // you wake where you landed, and it's still over there

  await page.screenshot({ path: 'test-results/lost-night.png' });

  // knocked out again first: only the new one is left
  expect(await down(-8, 10, 51)).toEqual({ xp: 0, coins: 26, lost: [5, 25, -8], ko: true });
  await step(page, `return D.ME.ko <= 0`);

  // it's on the map, and still there after a trip home
  await D(page, (D) => { D.game.P.inv[1] = 'map'; }); await page.keyboard.press('KeyM'); await step(page, `return D.game.mapOpen && D.game.me.c.mapW > .95`); await page.screenshot({ path: 'test-results/lost-map.png' }); await page.keyboard.press('KeyM');
  await goHome(page); await atHome(page); await step(page, `return !D.lostSeen()`); await callTrip(page, 'e2elost'); await landed(page, 'Lost Cove'); await step(page, `return D.lostSeen()`);
  await D(page, (D) => { for (const f of D.foes) f.o.see = 0; });

  // back you go
  await D(page, (D) => { const m = D.game.me, l = D.game.P.lost; m.pos.x = l.x + .5; m.pos.z = l.z; });
  await step(page, `return !D.game.P.lost`); expect(await D(page, (D) => [D.game.P.xp, D.game.P.coins])).toEqual([5, 51]); expect(await drawn()).toBe(false);

  // with nothing to lose, nothing is dropped
  expect(await down(8, 0, 0)).toEqual({ xp: 0, coins: 0, lost: null, ko: true });
  await step(page, `return D.ME.ko <= 0`);

  // it only shows in the place it was dropped
  await D(page, (D) => { const m = D.game.me; D.game.P.lost = { at: 'home', x: m.pos.x, y: m.pos.y, z: m.pos.z, xp: 5, coins: 5 }; D.t0 = D.game.T; });
  await step(page, `return D.game.T > D.t0 + .5`); expect([await drawn(), await D(page, (D) => !!D.game.P.lost)]).toEqual([false, true]);
  expect(errors).toEqual([]); await ctx.close();
});
