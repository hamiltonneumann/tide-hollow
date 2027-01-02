// What a companion does for you: a Scout fetches things and finds places to dig, a Feral one fights whoever you fight, a Support one
// heals you; and any of them can faint, wakes up for a fruit, and is gone for good without one.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive, face, hold } from './fights';
import { callTrip, landed, publish } from './sail';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/companion-${n}.png` });
/** Gives them a companion of a kind, well and with nothing on its mind. */
const pet = async (p: Page, j: string, r: number, more: object = {}) => { await D(p, (D, [j, r, more]) => { const P = D.game.P; P.pet = { k: 'fox', c: 0, n: 'Biscuit', r, j, ...more }; delete P.petHp; delete P.petDown; P.petGo = 9999; }, [j, r, more]); await expect.poll(() => D(p, (D) => D.wild().pals[0]?.on)).toBe(j); };
/** Waits until the game has drawn a few frames: until then the action button still says, and does, what it did at the last spot. */
const settle = (p: Page) => p.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); });
const trip = (p: Page) => D(p, (D) => D.wild().st as string);

test('a Scout brings things back and finds places to dig, and a shovel breaks on its last dig', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Digger'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await D(page, (D) => { D.game.me.pos.x = 0; D.game.me.pos.z = 6; const P = D.game.P; P.gotKit = true; P.finds = {}; P.coins = 0; P.inv = P.inv.map(() => null); }); await pet(page, 'scout', 2, { nn: true });
  // its card says what it is, and takes a name once
  await expect(page.locator('#petChip')).toHaveCount(0); await page.click('#hud .pb.me'); await expect(page.locator('#pPaw i')).toHaveAttribute('data-r', '2'); await page.waitForTimeout(600); await shot(page, 'passport'); await page.click('#pPaw'); await expect(page.locator('#mPet .rareTag')).toContainText('Scout'); await page.fill('#petName', 'Pepper'); await shot(page, 'name'); await page.click('#petYes'); expect(await D(page, (D) => D.game.P.pet.n)).toBe('Pepper');
  // then its passport opens: what it is, how rare and what it can do, and no numbers. Your face takes you back to your own
  const pass = page.locator('#mPetPass'); await expect(page.locator('#ppName')).toHaveText('Pepper'); await expect(page.locator('#ppKind')).toHaveText('Fox'); await expect(page.locator('#ppRare')).toHaveText('Rare'); await expect(page.locator('#ppDoes')).toContainText('places to dig'); await expect(page.locator('#ppPhoto canvas')).toBeVisible(); expect(await pass.innerText()).not.toMatch(/\d/); await page.waitForTimeout(600); await shot(page, 'card');
  // dressing it up: what you pick is on it at once and goes out to friends, and a locked hat says how to get it
  await page.click('#ppWearGo'); await page.click('#pwGrid [data-id=straw]'); await shot(page, 'wear'); await page.click('#pwGrid [data-id=crown]'); await expect(page.locator('#toasts')).toContainText('Royal crown: reach level 24'); expect(await D(page, (D) => [D.game.P.pet.h, D.game.P.app.pet.h])).toEqual(['straw', 'straw']);
  await page.click('#pwTabs [data-part=t]'); await page.click('#pwGrid [data-id=sky]'); await page.click('#pwDone'); await expect(page.locator('#ppName')).toBeVisible(); expect(await D(page, (D) => D.game.P.pet.t)).toBe('sky');
  await page.click('#ppMe'); await expect(pass).toBeHidden(); await expect(page.locator('#pPhoto canvas')).toBeVisible(); await page.click('#pPaw'); await page.click('#ppBack'); await expect(page.locator('#pPhoto canvas')).toBeVisible(); await page.click('#pPaw');
  // a tap on Release Pet lets nobody go
  await page.click('#ppFree'); await expect(pass).toBeVisible(); expect(await D(page, (D) => D.game.P.pet.n)).toBe('Pepper'); await page.keyboard.press('Escape'); await pass.click({ position: { x: 5, y: 200 } }).catch(() => {}); await expect(pass).toBeHidden();
  // off it goes, and back with something
  const found = () => D(page, (D) => Object.values(D.game.P.finds || {}).reduce((a: number, b: any) => a + b, 0) as number);
  await D(page, (D) => D.sendOff(false)); await expect.poll(() => trip(page), { timeout: 150_000, intervals: [100] }).toBe('back'); await shot(page, 'fetch'); await expect.poll(found, { timeout: 150_000 }).toBe(1);
  // places to dig: the first without a shovel, which does nothing, and then with one that has two digs left. A dig is a few seconds on the game's own clock, and over a minute on GitHub's slowest machines
  for (let n = 0; n < 2; n++) {
    await D(page, (D) => D.sendOff(true)); await expect.poll(() => D(page, (D) => !!D.wild().spot), { timeout: 150_000 }).toBe(true);
    await D(page, (D) => { const s = D.wild().spot, m = D.game.me; m.pos.x = s.x; m.pos.z = s.z + 1.2; m.wx = m.wz = 0; }); await settle(page); await expect(page.locator('#act')).toContainText(n ? 'dig here' : 'look at the dig spot', { timeout: 30_000 });
    if (!n) { await page.keyboard.press('KeyE'); await expect(page.locator('body')).toContainText('need a treasure shovel'); await shot(page, 'spot'); await D(page, (D) => { D.game.P.inv[0] = 'spade'; D.game.P.spade = 1; }); await settle(page); await expect(page.locator('#act')).toContainText('dig here', { timeout: 30_000 }); }
    const had = await found() + await D(page, (D) => D.game.P.coins as number); await page.keyboard.press('KeyE'); if (!n) { await page.waitForTimeout(700); await shot(page, 'dig'); }
    await expect(async () => { // a press can still land between two frames on a very slow machine: say what the game was up to, and press again
      const dug = expect.poll(() => D(page, (D) => D.wild().spot ? JSON.stringify([D.game.P.eq, D.game.P.inv[0], D.wild().spot, D.game.me.pos, D.game.T, document.getElementById('act')!.textContent]) : 'dug'), { timeout: 30_000 }).toBe('dug');
      await dug.catch(async (e) => { console.log('dig', n, 'not done yet:', e.message); await page.keyboard.press('KeyE'); throw e; });
    }).toPass({ timeout: 180_000 }); expect(await found() + await D(page, (D) => D.game.P.coins as number)).toBeGreaterThan(had); expect(await D(page, (D) => D.game.P.inv.includes('spade'))).toBe(n < 1);
  }
  // fainted, with nobody bringing it a fruit: it's gone
  await D(page, (D) => { D.game.P.fruit = 0; D.game.P.petHp = 0; D.game.P.petDown = 4; }); await expect(page.locator('#petChip')).toContainText('0:0'); await shot(page, 'fainted'); await expect(page.locator('#petChip')).toHaveCount(0, { timeout: 150_000 }); expect(await D(page, (D) => D.game.P.pet)).toBeNull();
  expect(errors).toEqual([]);
});

test('in a fight: a Feral one bites who you hit, a Support one heals you, and a fruit wakes it up', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Tamer'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const foe = (i: string, x: number) => ({ i, k: 'sword', n: 1, rad: 0, hp: 900, walk: 0, see: 5, x, z: 0, coin: 0 });
  await publish('e2epets', { name: 'Pet Pit', blurb: 'For testing', listed: true, start: { x: 0, z: 0, r: 0 }, objs: [], foes: [foe('pit00001', 22), foe('pit00002', -22)] }); await callTrip(page, 'e2epets'); await landed(page, 'Pet Pit');
  await D(page, (D) => { D.TUNE.foeDmg = [0, 0]; }); await pet(page, 'feral', 3); const hp = (i: number) => D(page, (D, i) => D.foes[i].hp as number, i);
  // near an enemy but not fighting: it leaves them be. Hit them, and it joins in, with only that one losing health
  await hold(page, 'sword'); await expect(async () => { await face(page, 0, 'sword'); await page.keyboard.press('KeyE'); await page.waitForTimeout(350); expect(await hp(0)).toBeLessThan(900); }).toPass({ timeout: 120_000, intervals: [50] });
  const after = await hp(0); await D(page, (D) => { D.game.me.pos.x = D.foes[0].pos.x - 4; }); await expect.poll(() => hp(0), { timeout: 60_000, intervals: [100] }).toBeLessThan(after); await shot(page, 'feral'); expect(await hp(1)).toBe(900);
  // a Support one gives you health in the same fight. The first heart takes 80 frames or more to come, over two minutes on GitHub's slowest machines
  await pet(page, 'support', 3); await expect(async () => { await D(page, (D) => { const f = D.foes[0], P = D.game.P; D.game.me.pos.set(f.pos.x - 2.5, D.game.me.pos.y, f.pos.z); P.hp = 40; D.ME.out = 0; }); await expect.poll(() => D(page, (D) => D.game.P.hp as number), { timeout: 45_000, intervals: [100] }).toBeGreaterThanOrEqual(60); }).toPass({ timeout: 300_000 }); await shot(page, 'support');
  // and one big one when you're nearly beaten, once a fight
  await expect(async () => { await D(page, (D) => { const f = D.foes[0]; D.game.me.pos.set(f.pos.x - 2.5, D.game.me.pos.y, f.pos.z); if (D.game.P.hp > 25 || D.game.P.hp <= 0) D.game.P.hp = 20; D.ME.out = 0; }); await expect.poll(() => D(page, (D) => D.game.P.hp as number), { timeout: 45_000, intervals: [100] }).toBeGreaterThanOrEqual(85); }).toPass({ timeout: 300_000 }); await shot(page, 'clutch');
  // one blow too many, and it faints
  await pet(page, 'feral', 0);
  await expect(async () => { await D(page, (D) => { D.game.P.hp = 100; D.game.P.petHp = Math.min(1, D.game.P.petHp ?? 1); D.TUNE.foeDmg = [9, 9]; }); await face(page, 0, 'sword'); await page.keyboard.press('KeyE'); await page.waitForTimeout(500); expect(await D(page, (D) => D.game.P.petDown || 0)).toBeGreaterThan(0); }).toPass({ timeout: 150_000, intervals: [50] });
  // the fruit comes only now: with one in hand, the action button wakes it up before it swings a sword
  await D(page, (D) => { D.TUNE.foeDmg = [0, 0]; D.game.P.fruit = 2; D.game.P.inv[1] = 'fruit'; D.game.P.hp = 100; D.game.me.pos.set(0, D.game.me.pos.y, 0); }); await expect(page.locator('#petChip')).toContainText('Biscuit'); await shot(page, 'down');
  await expect(async () => { if (await D(page, (D) => D.game.P.petDown === 0)) return; await D(page, (D) => { const a = D.wild().pals[0]; D.game.P.hp = 100; D.game.me.pos.x = a.x + 1; D.game.me.pos.z = a.z; }); await expect(page.locator('#act')).toContainText('give Biscuit a fruit', { timeout: 4000 }); await page.keyboard.press('KeyE'); await expect.poll(() => D(page, (D) => D.game.P.petDown), { timeout: 4000 }).toBe(0); }).toPass({ timeout: 100_000 });
  await expect.poll(() => D(page, (D) => [D.game.P.petDown, D.game.P.fruit, D.game.P.petHp > 20].join())).toBe('0,1,true'); await expect(page.locator('#petChip')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a Packer carries a bag for you: a bigger one if you give it one, no bigger than its rarity allows, and nothing is lost when it goes', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Porter'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  await D(page, (D) => { const P = D.game.P; D.game.me.pos.x = 0; D.game.me.pos.z = 6; P.gotKit = true; P.inv = P.inv.map(() => null); P.pack = null; P.packInv = null; P.inv[0] = 'spade'; P.inv[1] = 'bigpack'; }); await pet(page, 'packer', 0);
  const inv = () => D(page, (D) => D.game.P.inv.filter(Boolean).sort().join()), bag = page.locator('#bag .pet .slot'), open = async () => { await page.click('#hud .pb.me'); await page.click('#pPaw'); await expect(page.locator('#ppJob')).toHaveText('Packer'); }, shut = async () => { await page.mouse.click(3, 200); await expect(page.locator('#mPetPass')).toBeHidden(); await page.click('#bBag'); await expect(page.locator('#bag')).toBeVisible(); }; // tapping your picture is a tap outside the bag, which closes it
  // it starts with the little satchel: two more places in your inventory, where things you pick up go once your own are full
  await page.click('#bBag'); await expect(bag).toHaveCount(2); await D(page, (D) => D.takeItem('dagger')); await expect(bag.first()).toHaveAttribute('data-item', 'dagger'); await shot(page, 'packer-bag');
  // a Common one can't carry the big backpack, and an Uncommon one can
  await open(); await expect(page.locator('#ppBag')).toHaveText('Little satchel'); await expect(page.locator('#ppBag button')).toHaveCount(0); await shut();
  await page.locator('#bag [data-item="bigpack"]').dragTo(bag.nth(1)); await expect(page.locator('body')).toContainText('too big for Biscuit'); expect(await D(page, (D) => D.game.P.petBag ?? null)).toBeNull();
  await pet(page, 'packer', 1); await open(); await page.locator('#ppBag button').click(); await expect(page.locator('#ppBag')).toContainText('Big backpack'); await page.waitForTimeout(500); await shot(page, 'packer'); await shut();
  await expect(bag).toHaveCount(7); expect(await inv()).toBe('dagger,spade'); await expect.poll(() => D(page, (D) => D.game.P.app.pet.b)).toBe('big');
  // taken back, it has the satchel again; dragged onto its places, it has the big one
  await open(); await page.locator('#ppBag button').first().click(); await expect(page.locator('#ppBag')).toContainText('Little satchel'); await shut(); await expect(bag).toHaveCount(2); expect(await inv()).toBe('bigpack,dagger,spade');
  await page.locator('#bag [data-item="bigpack"]').dragTo(bag.nth(1)); await expect(bag).toHaveCount(7);
  // released: what it carried goes to your free places, and the rest onto the ground
  await D(page, (D) => { const P = D.game.P, n = P.inv.length - 20; P.inv[n + 3] = 'sword'; P.inv[n + 5] = 'bow'; }); const had = await inv(); expect(had).toBe('bow,dagger,spade,sword');
  await open(); await page.locator('#ppFree').hover(); await page.mouse.down(); await expect(page.locator('#mPetPass')).toBeHidden({ timeout: 30_000 }); await page.mouse.up(); await page.click('#bBag'); await expect(page.locator('#bag')).toBeVisible(); await expect(bag).toHaveCount(0);
  await expect.poll(() => D(page, (D) => [...D.game.P.inv.filter(Boolean), ...D.game.drops.map((d: any) => d.k)].sort().join()), { timeout: 30_000 }).toBe('bigpack,bow,dagger,spade,sword'); expect(await D(page, (D) => D.game.P.inv.filter(Boolean).length)).toBe(2);
  expect(errors).toEqual([]);
});
