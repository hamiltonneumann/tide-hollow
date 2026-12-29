// The animal shelter: from New Constructions to the island, animals boarded, visited, swapped and let go, and the choice you get when
// another one wants to come with you.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive } from './fights';
import { still } from './still';

const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/shelter-${n}.png` });
const PETS = { biscuit: { k: 'fox', c: 0, n: 'Biscuit', r: 1, j: 'scout' }, maple: { k: 'raccoon', c: 0, n: 'Maple', r: 3, j: 'feral' }, fern: { k: 'fawn', c: 0, n: 'Fern', r: 2, j: 'support' }, shelly: { k: 'turtle', c: 0, n: 'Shelly', r: 0, j: 'scout' }, otto: { k: 'otter', c: 0, n: 'Otto', r: 1, j: 'feral' } };
/** Who's with you, and who's in each stall. */
const who = (p: Page) => D(p, (D) => [D.game.P.pet, ...(D.game.P.boarded || [])].map((q: any) => q?.n || '-').join(' ') as string);
const drawn = (p: Page) => D(p, (D) => D.shelter().map((g: any) => g?.sign || '-').join(' ') as string);
const give = async (p: Page, pet: object | null) => { await D(p, (D, q) => { const P = D.game.P; P.pet = q; delete P.petHp; delete P.petDown; P.petGo = 9999; }, pet); };
const holdDown = async (p: Page, sel: string) => { const b = (await p.locator(sel).boundingBox())!; await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await expect(p.locator(sel)).toBeHidden({ timeout: 30_000 }).catch(() => {}); await p.mouse.up(); };
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('the animal shelter: built, five animals, and only one with you', async ({ browser }) => {
  test.setTimeout(900_000);
  const { page, errors } = await player(browser, 'Keeper'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o), pass = page.locator('#mPetPass'), card = page.locator('#mShelter'), act = page.locator('#act');
  const openPass = async () => { await page.click('#hud .pb.me'); await page.click('#pPaw'); await expect(pass).toBeVisible(); };
  // without a shelter there's nowhere to board anybody, and without a town hall there's no shelter
  await give(page, PETS.biscuit); await openPass(); await expect(page.locator('#ppFree')).toBeVisible(); await expect(page.locator('#ppBoard')).toBeHidden(); await page.keyboard.press('Escape'); if (await pass.isVisible()) await pass.click({ position: { x: 5, y: 200 } }); await expect(pass).toBeHidden();
  await send({ t: 'npc_home', npc: 'shelter', x: 6, z: 6, rot: 0 }); await page.waitForTimeout(800); expect(await D(page, (D) => !!D.game.npcHouses.shelter)).toBe(false);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  await D(page, (D) => { D.game.P.level = 9; }); // it's locked until then (e2e/unlocks.e2e.ts)
  await page.evaluate(() => { document.getElementById('twNew')!.click(); document.getElementById('mTown')!.classList.remove('hide'); });
  await page.locator('[data-pick="shelter"]').click(); await shot(page, 'permit'); await page.locator('[data-take="shelter"]').click(); expect(await D(page, (D) => D.game.P.inv.includes('shelter'))).toBe(true); await page.locator('#mTown [data-close]').click();
  await page.keyboard.press('Digit' + (1 + await D(page, (D) => D.game.P.inv.indexOf('shelter') as number))); await expect.poll(() => D(page, (D) => D.game.hp?.kind)).toBe('shelter');
  await page.evaluate(async () => { const g = (window as any).thDebug.game, frame = () => new Promise(r => requestAnimationFrame(r)); for (let r = 6; r < 24; r += 3) for (let a = 0; a < 6.3; a += 6.3 / (r * 2 + 1)) { g.hp.tx = Math.cos(a) * r; g.hp.tz = Math.sin(a) * r; await frame(); await frame(); if (g.hp.ok) return; } });
  await shot(page, 'placing'); await page.keyboard.press('KeyE'); await expect(page.locator('#mHouse')).toContainText('Build the animal shelter here?'); await page.locator('#hsYes').click();
  await expect.poll(() => D(page, (D) => !!D.game.npcHouses.shelter + ',' + D.game.P.inv.includes('shelter') + ',' + D.game.P.shelter)).toBe('true,false,true');
  const front = (out: number) => D(page, (D, o) => { const g = D.game, h = g.npcHouses.shelter; g.P.eq = null; g.me.pos.x = h.x + Math.sin(h.rot) * o; g.me.pos.z = h.z + Math.cos(h.rot) * o; g.me.wx = g.me.wz = 0; }, out);
  await front(5.5); await page.waitForTimeout(2500); await shot(page, 'outside');
  // from its passport, wherever you are
  await openPass(); await page.waitForTimeout(500); await shot(page, 'passport'); await page.click('#ppBoard'); await expect(pass).toBeHidden(); expect(await who(page)).toBe('- Biscuit - - -');
  // in through the door
  const inside = () => D(page, (D) => D.game.indoor?.h.npc || '');
  const knock = () => expect(async () => { if (await inside() !== 'shelter') { await front(2.6); await expect(act).toContainText('enter the animal shelter', { timeout: 5000 }); await page.keyboard.press('KeyE'); } await expect.poll(inside, { timeout: 10_000 }).toBe('shelter'); }).toPass({ timeout: 120_000 });
  await knock(); await expect.poll(() => drawn(page)).toBe('Biscuit - - -');
  /** Stands at a stall's fence, or the desk (-1), until the button says so. */
  const at = (n: number, says: string) => expect(async () => { await D(page, (D, n) => { const m = D.game.me; m.pos.x = 1000 + (n < 0 ? -3.2 : (n - 1.5) * 2.45); m.pos.z = n < 0 ? 1.6 : -1.7; m.yaw = Math.PI; m.wx = m.wz = 0; }, n); await expect(act).toContainText(says, { timeout: 5000 }); }).toPass({ timeout: 90_000 });
  // an empty stall takes whoever is with you, straight away, and you see it settle in; the rest fill up
  const done = async () => { await page.click('#penBox .x'); await expect(page.locator('#penBox')).toHaveCount(0); };
  await give(page, PETS.maple); await at(2, 'board Maple'); await page.keyboard.press('KeyE'); await expect.poll(() => who(page)).toBe('- Biscuit - Maple -'); await done();
  await give(page, PETS.fern); await at(1, 'board Fern'); await page.keyboard.press('KeyE'); await done(); await give(page, PETS.shelly); await at(3, 'board Shelly'); await page.keyboard.press('KeyE'); await page.waitForTimeout(3500); await shot(page, 'close-small'); await done(); await give(page, PETS.otto);
  await expect.poll(() => who(page)).toBe('Otto Biscuit Fern Maple Shelly'); await expect.poll(() => drawn(page)).toBe('Biscuit Fern Maple Shelly'); await D(page, (D) => { D.game.me.pos.x = 1000; D.game.me.pos.z = .6; }); await page.waitForTimeout(3000); await shot(page, 'inside');
  // the desk shows all five. There's no stall left for a sixth, so yours can only be let go
  await at(-1, 'see your animals'); await page.keyboard.press('KeyE'); await expect(card).toBeVisible(); await expect(card.locator('.ccard')).toHaveCount(5); await expect(card.locator('#shBoard')).toHaveCount(0); await expect(card.locator('#shFree')).toBeVisible(); await page.waitForTimeout(500); await shot(page, 'window');
  { const same = await still(page, '#mShelter .card,#mShelter .ccard,#mShelter .cic,#mShelter .cfoot .btn'); for (const k of ['0', '1', '2', '3', 'me']) await same('picking ' + k, `#mShelter [data-card="${k}"]`); }
  // at the pen the camera comes right in on the two of you, and walking off lets go again
  const pen = page.locator('#penBox'), lens = () => D(page, (D) => { const c = D.cam.position, m = D.game.me.pos; return Math.hypot(c.x - m.x, c.y - m.y, c.z - m.z) as number; }), wide = await lens();
  await card.locator('[data-close]').first().click(); await at(0, 'see Biscuit'); await page.keyboard.press('KeyE'); await expect(pen).toContainText('Biscuit'); await expect(card).toBeHidden(); await expect.poll(lens, { timeout: 60_000 }).toBeLessThan(wide * .5); await page.waitForTimeout(2500); await shot(page, 'close-left');
  await page.click('#penPet'); await page.waitForTimeout(400); await shot(page, 'close-pet'); await page.keyboard.down('KeyS'); await expect(pen).toHaveCount(0); await page.keyboard.up('KeyS'); await expect.poll(lens, { timeout: 60_000 }).toBeGreaterThan(wide * .8);
  // swap there: the two trade places
  await at(2, 'see Maple'); await page.keyboard.press('KeyE'); await expect(pen.locator('#penTake')).toContainText('Swap with Otto'); await page.waitForTimeout(3500); await shot(page, 'close-right'); await pen.locator('#penTake').click(); await expect(pen).toHaveCount(0);
  await expect.poll(() => who(page)).toBe('Maple Biscuit Fern Otto Shelly'); await expect.poll(() => drawn(page)).toBe('Biscuit Fern Otto Shelly'); await expect.poll(() => D(page, (D) => D.wild().pals.map((q: any) => q.k).join())).toBe('raccoon'); await page.waitForTimeout(1200); await shot(page, 'swapped');
  // a fainted one can't be left behind
  await D(page, (D) => { D.game.P.petHp = 0; D.game.P.petDown = 100; }); await at(0, 'see Biscuit'); await page.keyboard.press('KeyE'); await pen.locator('#penTake').click(); await expect(page.locator('body')).toContainText('Maple has fainted'); expect(await who(page)).toBe('Maple Biscuit Fern Otto Shelly'); await D(page, (D) => { delete D.game.P.petHp; delete D.game.P.petDown; });
  // a tap lets nobody go; holding it down does
  await pen.locator('#penFree').click(); expect(await who(page)).toBe('Maple Biscuit Fern Otto Shelly'); await holdDown(page, '#penFree'); await expect.poll(() => who(page)).toBe('Maple - Fern Otto Shelly'); await expect(pen).toHaveCount(0); await expect.poll(() => drawn(page)).toBe('- Fern Otto Shelly');
  // the same from the desk's window: board, and take along again
  await at(-1, 'see your animals'); await page.keyboard.press('KeyE'); await card.locator('#shBoard').click(); await expect.poll(() => who(page)).toBe('- Maple Fern Otto Shelly'); await at(-1, 'see your animals'); await page.keyboard.press('KeyE'); await card.locator('[data-card="0"]').click(); await page.waitForTimeout(400); await shot(page, 'swap'); await expect(card.locator('#shTake')).toHaveText('Take along'); await card.locator('#shTake').click(); await expect.poll(() => who(page)).toBe('Maple - Fern Otto Shelly');
  // still yours after a reload, and after the building is taken down
  await page.waitForTimeout(1500); await page.reload(); await expect.poll(() => D(page, (D) => D?.game.P.pet?.n).catch(() => ''), { timeout: 90_000 }).toBe('Maple'); expect(await who(page)).toBe('Maple - Fern Otto Shelly');
  expect(errors).toEqual([]);
});

test('another animal wants to come: yours can board, and the shelter coming down loses nobody', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Finder'); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o);
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  await expect(async () => { for (const [x, z] of [[8, 8], [10, -4], [0, 10], [12, 4], [-12, 6]]) { await send({ t: 'npc_home', npc: 'shelter', x, z, rot: 0 }); await page.waitForTimeout(700); if (await D(page, (D) => !!D.game.npcHouses.shelter)) return; } throw new Error('nowhere to build'); }).toPass({ timeout: 60_000 });
  await give(page, PETS.biscuit); await D(page, (D) => { const P = D.game.P; P.fruit = 5; P.inv[1] = 'fruit'; P.fish = { 'f:perch': 5 }; P.eq = null; });
  await expect.poll(() => D(page, (D) => D.wild().here.length as number), { timeout: 30_000 }).toBeGreaterThan(0);
  const id = await D(page, (D) => D.wild().here[0].id as string), hearts = () => D(page, (D, id) => (D.wild().here.find((w: any) => w.id === id)?.h ?? 3) as number, id), ask = page.locator('#mPet');
  await expect(async () => { if (!await ask.isVisible() && await hearts() < 3) { await D(page, (D, id) => { const q = D.wild().here.find((w: any) => w.id === id), m = D.game.me; m.pos.x = q.x + 1.1; m.pos.z = q.z; m.wx = m.wz = 0; }, id); await page.waitForTimeout(350); await page.keyboard.press('KeyE'); } await expect(ask).toBeVisible({ timeout: 4000 }); }).toPass({ timeout: 180_000 });
  await expect(ask).toContainText('Biscuit can board'); await expect(page.locator('#petOr')).toHaveText('Release Biscuit'); await page.waitForTimeout(500); await shot(page, 'choice'); await page.click('#petYes');
  const name = page.locator('#petName'); await expect(name).toBeVisible({ timeout: 90_000 }); await name.fill('Pip'); await page.click('#petYes'); await expect.poll(() => who(page)).toBe('Pip Biscuit - - -');
  await send({ t: 'npc_home', op: 'lift', npc: 'shelter' }); await expect.poll(() => D(page, (D) => !!D.game.npcHouses.shelter + ',' + D.game.P.shelter)).toBe('false,false'); expect(await who(page)).toBe('Pip Biscuit - - -');
  expect(errors).toEqual([]);
});
