// Decorating your house: what's open and what's locked, putting things in, moving, turning and putting away, and it all still being there later.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive } from './fights';

const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/deco-${n}.png` });
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one
test('your house: decorating it with what you have unlocked', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Homebody'); await page.addInitScript(() => { const s = document.createElement('style'); s.textContent = '#mission,#mTask,#toasts{visibility:hidden}'; addEventListener('DOMContentLoaded', () => document.head.append(s)); }); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page);
  const send = (o: object) => D(page, (D, m) => { D.NET.send(m); }, o), act = page.locator('#act'), deco = page.locator('#deco'), say = page.locator('.dcSay'), ware = (k: string) => page.locator(`[data-ware="${k}"]`), tab = (k: string) => page.locator(`[data-page="${k}"]`).click();
  await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => D(page, (D) => !!D.game.townhall)).toBe(true);
  await expect(async () => { for (const [x, z] of [[8, 8], [10, -4], [0, 10], [12, 4]]) { await send({ t: 'house_take' }); await send({ t: 'house', x, z, rot: 0 }); await page.waitForTimeout(700); if (await D(page, (D) => Object.keys(D.game.houses).length)) return; } throw new Error('nowhere to build'); }).toPass({ timeout: 60_000 });
  const inside = () => D(page, (D) => !!D.game.indoor), layout = () => D(page, (D) => JSON.stringify((D.game.P.home?.put || []).map((p: any) => p.k)));
  const goIn = () => expect(async () => {
    if (!await inside()) { await D(page, (D) => { const g = D.game, h = Object.values(g.houses)[0] as any; g.me.pos.x = h.x + Math.sin(h.rot) * 2.6; g.me.pos.z = h.z + Math.cos(h.rot) * 2.6; g.me.wx = g.me.wz = 0; }); await expect(act).toContainText('enter home', { timeout: 5000 }); await page.keyboard.press('KeyE'); await page.locator('#enGo').click({ timeout: 5000 }); }
    await expect.poll(inside, { timeout: 10_000 }).toBe(true);
  }).toPass({ timeout: 120_000 });
  // a new player: everything's there to see, and says what it takes
  await D(page, (D) => { D.game.P.level = 3; D.game.P.life = { friends: 2 }; }); await goIn(); await page.locator('#bDeco').click({ timeout: 60_000 }); await expect(deco).toBeVisible(); await expect(page.locator('.dcHead small')).toHaveText('2 of 14 open'); await page.waitForTimeout(2500); await shot(page, 'start');
  await ware('armchair').click(); await expect(say).toContainText('Reach level 5'); expect(await layout()).toBe('[]'); await tab('friends'); await ware('luckycat').click(); await expect(say).toContainText('2 of 5');
  // put in, turned, coloured, moved with a finger and put away
  await tab('lv'); await ware('nightstand').click(); expect(await layout()).toBe('["bed","chest","nightstand"]'); await ware('rug').click(); await expect(page.locator('.dcTools')).toContainText('Rug'); await page.locator('[data-dye="#5b8def"]').click(); await page.locator('[data-do="turn"]').click();
  expect(await D(page, (D) => { const p = D.game.P.home.put[3]; return p.c + p.r; })).toBe('#5b8def1'); await shot(page, 'rug');
  const where = () => D(page, (D) => { const p = D.game.P.home.put[1], v = D.game.me.pos.clone().set(1000 + p.x, -39.5, p.z).project(D.cam); return [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight, p.x, p.z]; });
  await page.locator('[data-do="place"]').click(); await expect(page.locator('.dcTools')).toBeHidden();
  await page.waitForTimeout(900); const [x, y, x0] = await where(); expect(x).toBeLessThan(440); // the whole room is beside the menu, not under it
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 6, { steps: 4 }); await page.mouse.move(x + 70, y + 10, { steps: 4 }); await page.mouse.up(); await expect(page.locator('.dcTools')).toContainText('Chest'); expect((await where())[2]).toBeGreaterThan(x0 + .5); await expect(page.locator('[data-do="away"]')).toBeHidden(); await shot(page, 'moved');
  // zoomed in, with your hand off to the side: it follows all the same, in small steps, and stays in your hand until it's placed
  const size = () => D(page, (D) => { const v = D.game.me.pos.clone(), at = (q: number) => v.set(1000 + q, -40, 0).project(D.cam).x; return at(1) - at(0); }), wide = await size(); for (let i = 0; i < 2; i++) await page.locator('[data-do="in"]').click(); await page.waitForTimeout(1200); expect(await size()).toBeGreaterThan(wide * 1.5); await shot(page, 'zoomed');
  const near = (await where())[2]; await page.mouse.move(120, 240); await page.mouse.down(); await page.mouse.move(150, 240, { steps: 4 }); await page.mouse.move(180, 242, { steps: 4 }); await page.mouse.up(); const off = (await where())[2]; expect(off).toBeGreaterThan(near + .1); expect(off).toBeLessThan(near + 1.5); await expect(page.locator('.dcTools')).toContainText('Chest');
  // where it can't go it won't be placed; letting go puts it back
  await page.locator('[data-do="out"]').click(); await page.locator('[data-do="out"]').click(); await page.waitForTimeout(1200); await page.mouse.move(400, 330); await page.mouse.down(); await page.mouse.move(300, 330, { steps: 6 }); await page.mouse.move(150, 325, { steps: 6 }); await page.mouse.up(); await page.locator('[data-do="place"]').click(); await expect(say).toContainText('already there'); await shot(page, 'taken'); await page.keyboard.press('Escape'); expect((await where())[2]).toBe(x0); await ware('rug').click(); await shot(page, 'away'); await page.locator('[data-do="away"]').click();
  // finished: it's saved, and it's there after coming back
  await page.locator('[data-do="done"]').click(); await expect(deco).toBeHidden(); await page.waitForTimeout(800); await shot(page, 'done'); expect(await D(page, (D) => D.game.paused)).toBe(false); await page.reload(); await expect.poll(() => layout().catch(() => ''), { timeout: 90_000 }).toBe('["bed","chest","nightstand","rug"]');
  // everything open: every single thing can be put in the room, and every wall and floor
  await page.click('#bIsles'); await page.click('#recent .big [data-code]'); await arrive(page); await D(page, (D) => { const P = D.game.P; P.level = 31; P.beat = ['takeda', 'blackfin', 'king', 'diablo', 'saltbeard', 'silkmaw', 'hollow', 'lantern', 'inkbeard', 'knotroot', 'marktwo']; P.worlds = ['s2', 'c2', 'w2', 'p2', 'f2']; P.life = { friends: 20, finds: 200, fish: 60, chests: 30, boatwins: 10, footwins: 10 }; P.races = { lagoon: { t: 50, wins: 10 }, sakura: { t: 40, wins: 10 } }; P.petsMade = 5; }); await goIn(); await page.locator('#bDeco').click({ timeout: 60_000 });
  for (const k of ['lv', 'boss', 'world', 'friends', 'pets', 'got', 'race']) {
    await tab(k); await expect(page.locator('.dcGrid .shut')).toHaveCount(0); await page.waitForTimeout(1500); await shot(page, 'page-' + k); const all = await page.locator('[data-ware]').evaluateAll(b => b.map(q => (q as HTMLElement).dataset.ware!));
    for (const q of all) { await ware(q).click(); await expect(page.locator('.dcTools')).toBeVisible(); await page.locator('[data-do="away"]').click(); }
  }
  for (const [k, list] of [['lv', ['roundrug', 'armchair', 'bookshelf', 'window', 'plant']], ['boss', ['throne', 'armour', 'wheel']], ['world', ['bonsai', 'hammock', 'banner']], ['friends', ['luckycat']], ['got', ['crystal', 'fishpic']]] as [string, string[]][]) { await tab(k); for (const q of list) await ware(q).click(); }
  await page.waitForTimeout(500); await shot(page, 'full');
  await tab('room'); for (const k of ['wall:sky', 'floor:checks']) { await ware(k).click(); await expect(ware(k)).toHaveClass(/on/); } await page.waitForTimeout(500); await shot(page, 'papers');
  expect(JSON.parse(await layout())).toHaveLength(18); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(deco).toBeHidden(); expect(errors).toEqual([]);
});

test('a friend who visits sees your house as you furnished it', async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await player(browser, 'Homebody'); await A.page.click('#bIsles'); await A.page.click('#cNew'); await A.page.locator('#bCreate').click(); await arrive(A.page); const code = await D(A.page, (D) => D.game.island.code as string);
  const send = (o: object) => D(A.page, (D, m) => { D.NET.send(m); }, o); await send({ t: 'thomas_th' }); await send({ t: 'townhall', x: -6, z: -6 }); await expect.poll(() => D(A.page, (D) => !!D.game.townhall)).toBe(true);
  await expect(async () => { for (const [x, z] of [[8, 8], [10, -4], [0, 10], [12, 4]]) { await send({ t: 'house_take' }); await send({ t: 'house', x, z, rot: 0 }); await A.page.waitForTimeout(700); if (await D(A.page, (D) => Object.keys(D.game.houses).length)) return; } throw new Error('nowhere to build'); }).toPass({ timeout: 60_000 });
  const goIn = (page: Page) => expect(async () => {
    if (!await D(page, (D) => !!D.game.indoor)) { await D(page, (D) => { const g = D.game, h = Object.values(g.houses)[0] as any; g.me.pos.x = h.x + Math.sin(h.rot) * 2.6; g.me.pos.z = h.z + Math.cos(h.rot) * 2.6; g.me.wx = g.me.wz = 0; }); await expect(page.locator('#act')).toContainText('enter home', { timeout: 5000 }); await page.keyboard.press('KeyE'); await page.locator('#enGo').click({ timeout: 5000 }); }
    await expect.poll(() => D(page, (D) => !!D.game.indoor), { timeout: 10_000 }).toBe(true);
  }).toPass({ timeout: 120_000 });
  const add = async (...ks: string[]) => { await A.page.locator('#bDeco').click({ timeout: 60_000 }); for (const k of ks) { if (k.includes(':')) await A.page.locator('[data-page="room"]').click(); await A.page.locator(`[data-ware="${k}"]`).click(); } await A.page.locator('[data-do="done"]').click(); await expect(A.page.locator('#deco')).toBeHidden(); };
  await D(A.page, (D) => { D.game.P.level = 6; }); await goIn(A.page); await add('armchair', 'floor:pale');
  // the friend comes later: it's there from the start, and the bed and chest with it
  const B = await player(browser, 'Guest'); await B.page.click('#bIsles'); await B.page.click(`[data-code=\"${code}\"]`); await arrive(B.page);
  const sees = () => D(B.page, (D) => { const r = Object.values(D.game.civic.rooms || {})[0] as any; return r ? r.put.map((p: any) => p.k).join() + '|' + r.floor : ''; }); await expect.poll(sees).toBe('bed,chest,armchair|pale');
  await goIn(B.page); const seats = () => D(B.page, (D) => D.game.seatSpots.filter((s: any) => s.x > 900).map((s: any) => s.furn).join()); expect(await seats()).toBe('bed,armchair'); await expect(B.page.locator('#bDeco:visible')).toHaveCount(0);
  // done up while they're in it, it changes around them
  await D(A.page, (D) => { D.game.P.life = { friends: 1 }; }); await A.page.locator('#bDeco').click(); await A.page.locator('[data-page="friends"]').click(); await A.page.locator('[data-ware="bench"]').click(); await A.page.locator('[data-do="done"]').click();
  await expect.poll(sees).toBe('bed,chest,armchair,bench|pale'); await expect.poll(seats).toContain('bench'); await shot(B.page, 'visit'); expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
