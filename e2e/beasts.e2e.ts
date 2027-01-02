// The enemies that aren't ninjas, played for real: Rattlebones gets back up unless its skull is smashed, a Puddlet leaps, splits
// and bursts, and the Grubbins hide behind a lid and run off with your coins. Then the same with a friend, on both screens.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, swingUntil, st, shot } from './fights';
import { callTrip, landed, publish, stand } from './sail';

/** Each kind has its own corner, out of sight of the others and of where you land. */
const den = (name: string) => ({ name, blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [{ i: 'bones001', k: 'bones', n: 1, rad: 0, hp: 45, walk: 0, see: 2, x: 24, z: 0, coin: 0 }, { i: 'puddle01', k: 'puddlet', n: 1, rad: 0, hp: 35, walk: 0, see: 2, x: -24, z: 0, coin: 0 }, { i: 'grubs001', k: 'grubbin', n: 3, rad: 2, hp: 30, walk: 0, see: 2, x: 0, z: 26, coin: 0 }] });

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('each new enemy has its own trick, and each trick has its answer', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Hunter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await publish('e2ebeasts', den('Beast Den')); await callTrip(page, 'e2ebeasts'); await landed(page, 'Beast Den');
  // five of them, and the Puddlet's two halves waiting out of sight
  await expect.poll(() => D(page, (D) => D.foes.map((f: any) => f.b.k + f.b.part + f.st).join()), { timeout: 30_000 }).toBe('bonesidle,puddletidle,grubbinlididle,grubbinsackidle,grubbinsackidle,puddletminidead,puddletminidead');

  expect(await D(page, (D) => D.foes.slice(0, 5).every((f: any) => Math.hypot(f.c.g.position.x, f.c.g.position.z) > 20))).toBe(true); // drawn where they stand, even before anyone comes near

  // Rattlebones: beaten, it's a heap; left alone, it's back on its feet; its skull smashed, it stays down
  await swingUntil(page, 0, 'sword', async () => await st(page, 0) === 'heap');  await page.waitForTimeout(700); await shot(page, 'heap');
  await expect.poll(() => st(page, 0), { timeout: 240_000 }).toBe('fight'); expect(await D(page, (D) => D.foes[0].hp)).toBe(27);
  await swingUntil(page, 0, 'sword', async () => ['heap', 'dead'].includes(await st(page, 0))); await swingUntil(page, 0, 'sword', async () => await st(page, 0) === 'dead');

  // Puddlet: a katana splits it in two, and a dagger bursts a half in one stab
  await swingUntil(page, 1, 'katana', async () => await st(page, 1) === 'dead'); expect(await D(page, (D) => [5, 6].map((i) => D.foes[i].st + D.foes[i].c.g.visible).join())).toBe('fighttrue,fighttrue'); await page.waitForTimeout(300); await shot(page, 'split');
  for (const i of [5, 6]) await swingUntil(page, i, 'dagger', async () => await st(page, i) === 'dead');
  expect(await D(page, (D) => [1, 5, 6].some((i) => D.foes[i].c.g.visible))).toBe(false);

  // the Grubbins: coins go into the sack and come back out, the lid stops a sword from the front, and without it the rest run
  await D(page, (D) => { D.game.P.coins = 50; D.TUNE.foeDmg = [0, 0]; });
  await expect(async () => { await D(page, (D) => { const f = D.foes[3], me = D.game.me; D.game.P.hp = 100; if (me.pos.distanceTo(f.pos) > 3) me.pos.set(f.pos.x + 1.2, me.pos.y, f.pos.z); }); expect(await D(page, (D) => D.game.P.coins)).toBeLessThan(50); }).toPass({ timeout: 180_000, intervals: [300] });
  const [purse, sack] = await D(page, (D) => [D.game.P.coins, D.foes.reduce((n: number, f: any) => n + f.b.mine, 0)]); expect(purse + sack).toBe(50); await shot(page, 'thief');
  await swingUntil(page, 2, 'greatsword', async () => await st(page, 2) === 'dead'); await expect.poll(() => D(page, (D) => [3, 4].every((i) => D.foes[i].st === 'dead' || D.foes[i].b.panic > 0))).toBe(true); await page.waitForTimeout(400); await shot(page, 'panic');
  for (const i of [3, 4]) if (await st(page, i) !== 'dead') await swingUntil(page, i, 'cutlass', async () => await st(page, i) === 'dead');
  await expect(async () => { await D(page, (D) => { const f = D.foes[3 + (D.game.T | 0) % 2], a = D.game.T * 2, r = D.game.T % 2; D.game.me.pos.set(f.pos.x + Math.sin(a) * r, D.game.me.pos.y, f.pos.z + Math.cos(a) * r); }); expect(await D(page, (D) => D.game.P.coins)).toBeGreaterThanOrEqual(50); }).toPass({ timeout: 120_000, intervals: [200] });
  expect(errors).toEqual([]);
});

test('two players fight the same new enemies', async ({ browser }) => {
  test.setTimeout(1_200_000);
  const A = await player(browser, 'Hosto'), B = await player(browser, 'Guesto'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page);
  const code = await D(A.page, (D) => D.game.island.code as string); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page); await expect.poll(() => D(A.page, (D) => D.game.party.length)).toBe(2);
  await publish('e2ebeast2', den('Shared Den')); await stand(A.page, 'deck'); await stand(B.page, 'deck'); await callTrip(A.page, 'e2ebeast2'); await expect(B.page.locator('#sailBar')).toBeVisible(); await A.page.click('#sailGo'); await landed(A.page, 'Shared Den'); await landed(B.page, 'Shared Den');
  const both = async (i: number) => [await st(A.page, i), await st(B.page, i)].join();
  // the guest breaks the skeleton: a heap on both screens, up again on both, then down for good
  await swingUntil(B.page, 0, 'sword', async () => await both(0) === 'heap,heap'); await expect.poll(() => both(0), { timeout: 240_000 }).toBe('fight,fight'); // five seconds in the game, and over 90 on GitHub's slowest machines with two games open
  await swingUntil(B.page, 0, 'greatsword', async () => await both(0) === 'dead,dead');
  // and splits the Puddlet: both see the halves, in the same places
  await swingUntil(B.page, 1, 'greatsword', async () => await both(1) === 'dead,dead'); await expect.poll(() => both(5), { timeout: 90_000 }).toBe('fight,fight'); await expect.poll(() => both(6), { timeout: 90_000 }).toBe('fight,fight');
  const at = (p: Page) => D(p, (D) => [5, 6].flatMap((i) => [D.foes[i].pos.x, D.foes[i].pos.z]) as number[]); await expect(async () => { const [a, b] = [await at(A.page), await at(B.page)]; a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(1.5)); }).toPass({ timeout: 90_000 });
  for (const i of [5, 6]) await swingUntil(B.page, i, 'dagger', async () => await both(i) === 'dead,dead');
  // a Grubbin robs the guest: their coins, not the host's, and both see the full sack
  for (const p of [A.page, B.page]) await D(p, (D) => { D.game.P.coins = 40; });
  await expect(async () => { await D(B.page, (D) => { const f = D.foes[3], me = D.game.me; D.game.P.hp = 100; if (me.pos.distanceTo(f.pos) > 3) me.pos.set(f.pos.x + 1.2, me.pos.y, f.pos.z); }); expect(await D(B.page, (D) => D.game.P.coins)).toBeLessThan(40); }).toPass({ timeout: 180_000, intervals: [300] });
  expect(await D(A.page, (D) => D.game.P.coins)).toBe(40); await expect.poll(() => D(A.page, (D) => D.foes.some((f: any) => f.b.sack > 0))).toBe(true);
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
