// Decorating your house: what's open and what's locked, putting things in, moving, turning and putting away, and it all still being there later.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive } from './fights';

const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/deco-${n}.png` });
test('your house: decorating it with what you have unlocked', async ({ browser }) => {
  test.setTimeout(600_000);
  const { page, errors } = await player(browser, 'Homebody'); await page.addInitScript(() => { const s = document.createElement('style'); s.textContent = '#mission,#mTask,#toasts{visibility:hidden}'; addEventListener('DOMContentLoaded', () => document.head.append(s)); }); await page.click('#bNew'); await page.locator('#bCreate').click(); await arrive(page);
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
  await page.waitForTimeout(600); const [x, y, x0] = await where(); expect(x).toBeLessThan(440); // the whole room is beside the menu, not under it
   await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 6, { steps: 4 }); await page.mouse.move(x + 70, y + 10, { steps: 4 }); await page.mouse.up(); await expect(page.locator('.dcTools')).toContainText('Chest'); expect((await where())[2]).toBeGreaterThan(x0 + .5); await expect(page.locator('[data-do="away"]')).toHaveCount(0); await shot(page, 'moved');
  // finished: it's saved, and it's there after coming back
  await page.locator('[data-do="done"]').click(); await expect(deco).toBeHidden(); await page.waitForTimeout(800); await shot(page, 'done'); expect(await D(page, (D) => D.game.paused)).toBe(false); await page.reload(); await expect.poll(() => layout().catch(() => ''), { timeout: 90_000 }).toBe('["bed","chest","nightstand","rug"]');
  // everything open: every single thing can be put in the room, and every wall and floor
  await page.locator('#bPlay').click(); await arrive(page); await D(page, (D) => { const P = D.game.P; P.level = 31; P.beat = ['takeda', 'blackfin', 'king', 'diablo', 'saltbeard', 'silkmaw', 'hollow']; P.worlds = ['s2', 'c2', 'w2', 'p2', 'f2']; P.life = { friends: 20, finds: 200, fish: 60, chests: 30 }; P.petsMade = 5; }); await goIn(); await page.locator('#bDeco').click({ timeout: 60_000 });
  for (const k of ['lv', 'boss', 'world', 'friends', 'pets', 'got']) {
    await tab(k); await expect(page.locator('.dcGrid .shut')).toHaveCount(0); await page.waitForTimeout(1500); await shot(page, 'page-' + k); const all = await page.locator('[data-ware]').evaluateAll(b => b.map(q => (q as HTMLElement).dataset.ware!));
    for (const q of all) { await ware(q).click(); await expect(page.locator('.dcTools')).toBeVisible(); await page.locator('[data-do="away"]').click(); }
  }
  for (const [k, list] of [['lv', ['roundrug', 'armchair', 'bookshelf', 'window', 'plant']], ['boss', ['throne', 'armour', 'wheel']], ['world', ['bonsai', 'hammock', 'banner']], ['friends', ['luckycat']], ['got', ['crystal', 'fishpic']]] as [string, string[]][]) { await tab(k); for (const q of list) await ware(q).click(); }
  await page.waitForTimeout(500); await shot(page, 'full');
  await tab('room'); for (const k of ['wall:sky', 'floor:checks']) { await ware(k).click(); await expect(ware(k)).toHaveClass(/on/); } await page.waitForTimeout(500); await shot(page, 'papers');
  expect(JSON.parse(await layout())).toHaveLength(18); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(deco).toBeHidden(); expect(errors).toEqual([]);
});
