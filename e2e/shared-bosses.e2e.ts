// The two bosses with a friend: one frees the other, and both see the same thing.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, hold, near, caught, step } from './fights';
import { callTrip, landed, publish, stand } from './sail';

const court = { name: 'Court', blurb: 'For testing', time: 720, sky: 'sunny', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'queen001', k: 'silkmaw', n: 1, rad: 0, hp: 900, see: 10, x: 28, z: 0, coin: 0 }, { i: 'giant001', k: 'hollow', n: 1, rad: 0, hp: 1500, see: 11, x: -28, z: 0, coin: 0 }] };

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('two players fight the bosses: one cuts the other free, and both see the same legs, light and tide', async ({ browser }) => {
  test.setTimeout(1_800_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'), long = 150_000; await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2ecourt2', { ...court, name: 'Shared Court' }); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2ecourt2'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shared Court'); await landed(B.page, 'Shared Court');
  await hold(A.page, 'sword'); await hold(B.page, 'dual'); const webs = (p: Page) => D(p, (D) => D.webs.map((w: any) => w.id + ':' + w.x.toFixed(1)).sort().join()); expect(await webs(A.page)).toBe(await webs(B.page));
  // she wraps the guest up, and the host cuts them out. The host waits well off to the side: the fight moves towards where they landed, and she'd catch them both
  await D(A.page, (D) => { D.game.me.pos.x = 10; D.game.me.pos.z = 26; });
  await step(B.page, caught, 600_000); await step(B.page, `D.ME.wrap = 60; for (const w of D.wraps.values()) w.t = 60; return true;`); await expect.poll(() => D(A.page, (D) => D.wraps.size)).toBe(1); await step(A.page, `for (const w of D.wraps.values()) w.t = 60; return true;`);
  await step(A.page, `const [id] = [...D.wraps.keys()], b = D.game.bots.find(b => b.id === id), m = D.game.me; if (!b) return D.wraps.size === 0; D.ME.en = 100; D.ME.stun = 0; if (D.ME.wrap > 0) D.ME.wrap = .01; m.pos.x = b.pos.x + 1.2; m.pos.z = b.pos.z; m.yaw = -Math.PI / 2; if (!m.c.act) D.swordAttack(); return false;`, long);
  await expect.poll(() => D(B.page, (D) => D.ME.wrap)).toBe(0); await D(A.page, (D) => { D.game.me.pos.x = 0; D.game.me.pos.z = 0; });
  // the guest breaks her legs, and she's over for both
  await step(B.page, near(0, 2.6) + `if (!m.c.act) D.swordAttack(); return f.b.open > 0;`, long); await expect.poll(() => D(A.page, (D) => [D.foes[0].b.legs, D.foes[0].b.open > 0].join()), { intervals: [50] }).toBe('4,true');
  // The Hollow, for the guest alone: the light and the tide are the same for both
  for (const p of [A.page, B.page]) await D(p, (D) => { D.foes[1].hp = 990; D.foes[1].yaw = Math.PI / 2; });
  await hold(B.page, 'sword'); await step(B.page, near(1, 2.4) + `if (!m.c.act) D.swordAttack(); return D.tides.length > 0 && D.tides[0].k >= 1;`, long); await expect.poll(() => D(A.page, (D) => D.tides.length)).toBe(1); await expect(async () => expect(await D(A.page, (D) => D.foes[1].b.lamp)).toBe(await D(B.page, (D) => D.foes[1].b.lamp))).toPass({ timeout: 5000 });
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
