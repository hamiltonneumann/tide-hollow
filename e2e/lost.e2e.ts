// Knocked out, a little ghost takes half your coins and your progress to the next level. Three hits get it all back.
import { test, expect } from '@playwright/test';
import { D, player, arrive, step } from './fights';
import { atHome, callTrip, camp, goHome, landed, publish } from './sail';

test('what you drop when knocked out waits for you, until you are knocked out again', async ({ browser }) => {
  test.setTimeout(1_500_000);
  const { page, ctx, errors } = await player(browser, 'Dropsy'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2elost', camp('Lost Cove')); await callTrip(page, 'e2elost'); await landed(page, 'Lost Cove');
  await D(page, (D) => { for (const f of D.foes) f.o.see = 0; });
  const down = (x: number, xp: number, coins: number) => D(page, (D, [x, xp, coins]) => { const P = D.game.P, m = D.game.me; P.tr = {}; P.xp = xp; P.coins = coins; m.pos.x = x; m.pos.z = -8; D.ME.stun = 0; D.hurtMe(500, 1, 0); return { xp: P.xp, coins: P.coins, lost: P.lost && [P.lost.xp, P.lost.coins, Math.round(P.lost.x)], ko: D.ME.ko > 0 }; }, [x, xp, coins]);
  const drawn = () => D(page, (D) => D.lostSeen());

  expect(await down(8, 40, 101)).toEqual({ xp: 0, coins: 51, lost: [20, 50, 8], ko: true });
  await step(page, `return D.lostSeen() && D.ME.ko <= 0`); expect(await D(page, (D) => !!D.game.P.lost)).toBe(true); // you wake where you landed, and it's still over there

  await page.screenshot({ path: 'test-results/lost-night.png' });

  // knocked out again first: only the new one is left
  expect(await down(-8, 10, 51)).toEqual({ xp: 0, coins: 26, lost: [5, 25, -8], ko: true });
  await step(page, `return D.ME.ko <= 0`);

  // it's on the map, and still there after a trip home
  await D(page, (D) => { D.takeItem('map'); }); await page.keyboard.press('KeyM'); await step(page, `return D.game.mapOpen && D.game.me.c.mapW > .95`); await page.screenshot({ path: 'test-results/lost-map.png' }); await page.keyboard.press('KeyM');
  await goHome(page); await atHome(page); await step(page, `return !D.lostSeen()`); await callTrip(page, 'e2elost'); await landed(page, 'Lost Cove'); await step(page, `return D.lostSeen()`);
  await D(page, (D) => { for (const f of D.foes) f.o.see = 0; });

  // walking up to it isn't enough
  const beside = () => D(page, (D) => { const m = D.game.me, l = D.game.P.lost; if (!l) return; /* on a slow machine the last blow can land after we looked, and then it's gone already */ m.pos.x = l.x + 1.3; m.pos.z = l.z; m.yaw = -Math.PI / 2; D.ME.en = 100; D.ME.stun = 0; D.t0 = D.game.T; });
  await beside(); await step(page, `return D.game.T > D.t0 + .5`); await page.screenshot({ path: 'test-results/lost-quiet.png' }); expect(await D(page, (D) => [D.game.P.lost.coins, D.game.P.coins])).toEqual([25, 26]);
  // it takes three blows from your weapon: nothing comes back before the last, how many it has taken is remembered, and no words pop up over it
  const hits = (n: number, how: string) => step(page, `const l = D.game.P.lost; if (!l || (l.hits | 0) >= ${n}) return true; D.ME.en = 100; ${how}`);
  const swing = `D.game.me.yaw = -Math.PI / 2; if (!D.game.me.c.act) D.swordAttack();`, own = () => D(page, (D) => { const l = D.game.P.lost; return [D.game.P.xp, D.game.P.coins, l && [l.xp, l.coins, l.hits]]; });
  await D(page, () => { const w = (window as any).words = [] as string[]; new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.matches('.ft,.toast')) w.push(n.textContent!); }).observe(document.body, { childList: true, subtree: true }); });
  await hits(1, swing); expect(await own()).toEqual([0, 26, [5, 25, 1]]); await page.screenshot({ path: 'test-results/lost-hit.png' });
  await beside(); await hits(2, swing); expect(await own()).toEqual([0, 26, [5, 25, 2]]);
  await beside(); await hits(3, swing); expect(await own()).toEqual([5, 51, null]); expect(await D(page, () => (window as any).words)).toEqual([]); expect(await drawn()).toBe(false);
  await step(page, `return !D.orbs.length`); expect((await own()).slice(0, 2)).toEqual([5, 51]); // what flew over was only for show

  // without a weapon, bare hands do it
  expect((await down(8, 40, 101)).lost).toEqual([20, 50, 8]); await step(page, `return D.lostSeen() && D.ME.ko <= 0`);
  await D(page, (D) => { const P = D.game.P; P.inv = P.inv.map((k: string) => k === 'map' ? k : null); P.packInv = null; P.eq = null; }); await beside();
  const taken = () => D(page, (D) => D.game.P.lost ? D.game.P.lost.hits | 0 : 3);
  // on a slow machine a hit can land after we've stopped waiting for it: look again before going up to a ghost that may be gone
  for (const n of [1, 2, 3]) { await expect(async () => { if (await taken() >= n) return; await beside(); await page.keyboard.press('KeyE'); await page.waitForTimeout(600); expect(await taken()).toBeGreaterThanOrEqual(n); }).toPass({ timeout: 60_000 }); }
  expect(await own()).toEqual([20, 101, null]);

  // with nothing to lose, nothing is dropped
  expect(await down(8, 0, 0)).toEqual({ xp: 0, coins: 0, lost: null, ko: true });
  await step(page, `return D.ME.ko <= 0`);

  // it only shows in the place it was dropped
  await D(page, (D) => { const m = D.game.me; D.game.P.lost = { at: 'home', x: m.pos.x, y: m.pos.y, z: m.pos.z, xp: 5, coins: 5 }; D.t0 = D.game.T; });
  await step(page, `return D.game.T > D.t0 + .5`); expect([await drawn(), await D(page, (D) => !!D.game.P.lost)]).toEqual([false, true]);
  expect(errors).toEqual([]); await ctx.close();
});

test('a jump attack and an arrow count as hits on the ghost too', async ({ browser }) => {
  test.setTimeout(720_000);
  const { page, ctx, errors } = await player(browser, 'Archie'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const yaw = 2.76, ghost = (far: number, wk: string) => D(page, (D, [far, wk, yaw]) => { const P = D.game.P, m = D.game.me; P.inv[0] = 'sword'; P.inv[1] = 'bow'; P.inv[2] = P.inv[3] = P.inv[4] = 'arrows'; P.quiver = true; P.eq = wk; m.yaw = yaw; P.lost = { at: 'home', x: m.pos.x + Math.sin(yaw) * far, y: m.pos.y, z: m.pos.z + Math.cos(yaw) * far, xp: 9, coins: 9 }; }, [far, wk, yaw]);
  const taken = () => D(page, (D) => D.game.P.lost.hits | 0);
  await ghost(1.5, 'sword'); await step(page, `if (!D.game.me.c.swD) D.drawSword(); return D.game.me.c.swIn && !D.game.me.c.act && D.lostSeen()`);
  await D(page, (D) => { const m = D.game.me; m.vy = 8.5; m.jy = .5; }); await step(page, `if (D.game.P.lost.hits) return true; if (D.game.me.jy > .6 && !D.ME.slam) D.swordAttack()`);
  expect([await taken(), await D(page, (D) => D.ME.move)]).toEqual([1, 4]);

  await step(page, `return !D.game.me.c.act && !(D.game.me.jy > 0)`); await ghost(6, 'bow'); await step(page, `return D.lostSeen() && !D.game.me.c.act`);
  let pitch = -.05; // a little lower with each shot
  await expect(async () => {
    pitch -= .05; await D(page, (D) => { D.ME.en = 100; D.ME.tired = false; }); await page.keyboard.down('KeyE'); await step(page, `D.game.me.yaw = D.view.aimYaw = ${yaw}; D.view.aimPitch = ${pitch}; return D.ME.bowT > .8`); await page.keyboard.up('KeyE');
    await D(page, (D) => { D.t0 = D.game.T; }); await step(page, `return D.game.T > D.t0 + 1`); const n = await taken(); console.log('aimed', pitch.toFixed(2), 'hits', n); expect(n).toBeGreaterThan(0);
  }).toPass({ timeout: 120_000 });
  expect(errors).toEqual([]); await ctx.close();
});
