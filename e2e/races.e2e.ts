// Racing the locals: Speedy Sal, a boat race and a foot race won, and what winning gives you, still there after coming back.
import { test, expect, type Page } from '@playwright/test';
import { D, player, arrive } from './fights';
import { callTrip, publish, site } from './sail';

const shot = (p: Page, n: string) => p.screenshot({ path: `test-results/race-${n}.png` });
const world = async (k: string) => (await fetch(`${site()}/ready/${k}.json`)).json() as Promise<object>;
/** These are whole worlds, far bigger than the other tests' camps: GitHub's slowest machines take minutes to build one. */
const landed = (page: Page, title: string) => expect.poll(() => page.evaluate(() => { const D = (window as any).thDebug; return D.AREA.on && D.game.mode === 'play' ? D.AREA.doc.name : ''; }), { timeout: 300_000 }).toBe(title);
const done = async (page: Page) => { await page.locator('#rcEnd').click(); await expect.poll(() => page.evaluate(() => !(window as any).thRace.R), { timeout: 120_000 }).toBe(true); };
/** Talks to Speedy Sal, starts, and is put just short of the line once the race is on. */
async function win(page: Page, name: string) {
  await expect(async () => {
    await page.evaluate(() => { const D = (window as any).thDebug, m = D.game.me, b = (window as any).thRaceHost(); m.pos.x = b.x + Math.sin(b.r) * 1.5; m.pos.z = b.z + Math.cos(b.r) * 1.5; m.wx = m.wz = 0; });
    await expect(page.locator('#act')).toContainText('Speedy Sal', { timeout: 60_000 }); await shot(page, name.split(' ')[0] + '-sal'); await page.keyboard.press('KeyE'); await expect(page.locator('#rcGo')).toBeVisible({ timeout: 30_000 });
  }).toPass({ timeout: 240_000 });
  await expect(page.locator('#mRace')).toContainText(name); await expect(page.locator('.rcSal')).toContainText('Speedy Sal'); await shot(page, name.split(' ')[0] + '-card' + await P(page, (P) => Object.keys(P.races || {}).length)); await page.locator('#rcGo').click();
  // the last bit of the countdown is enough: on GitHub's slowest machines a second in the game takes half a minute
  await expect.poll(() => page.evaluate(() => { const r = (window as any).thRace; if (r.R && r.count > .6) r.count = .6; return !!r.R && r.clock > .2 && !(window as any).thDebug.ME.lockF; }), { timeout: 300_000 }).toBe(true); await shot(page, name.split(' ')[0] + '-on');
  await page.evaluate(() => { const r = (window as any).thRace, q = r.me, p = r.T.at(r.total + .5), m = (window as any).thDebug.game.me; q.s = r.total - .5; if (q.boat) { q.boat.x = p.x; q.boat.z = p.z; } else { m.pos.x = p.x; m.pos.z = p.z; } });
  await expect(page.locator('#rcEnd')).toBeVisible({ timeout: 300_000 }); await page.waitForTimeout(500); await shot(page, name.split(' ')[0] + '-won');
}
/** High enough a level for every world. A new island may still be setting you back to level 1, so it's checked that it stays. */
const seasoned = (page: Page) => expect(async () => { await D(page, (D) => { D.game.P.level = 40; D.NET.stats(); }); await page.waitForTimeout(3000); expect(await D(page, (D) => D.game.P.level)).toBe(40); }).toPass({ timeout: 60_000 });
const P = <T>(page: Page, f: (P: any) => T) => D(page, new Function('D', `return (${f})(D.game.P)`) as any) as Promise<T>;

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); }); // or the games keep running, and slow down every test after this one

test('a boat race: won twice, and the prizes for a first win come once', async ({ browser }) => {
  test.setTimeout(1_200_000); await publish('e2eraceboat', { ...await world('pirate'), time: 720 });
  const { page, errors } = await player(browser, 'Sailor'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await seasoned(page);
  await callTrip(page, 'e2eraceboat'); await landed(page, 'Pirate Bay'); await arrive(page); const coins = await P(page, (P) => P.life.earned || 0), card = page.locator('#mRace');
  await win(page, 'Blue Lagoon Regatta'); await expect(card.locator('h2')).toHaveText('You won!'); for (const t of ['+60 coins', 'Rare cutlass', 'model sailboat']) await expect(card).toContainText(t);
  expect(await P(page, (P) => [P.inv.includes('cutlass'), P.life.boatwins, P.races.lagoon.wins, P.races.lagoon.got, P.life.earned].join())).toBe(`true,1,1,true,${coins + 60}`); await done(page);
  await win(page, 'Blue Lagoon Regatta'); await expect(card).toContainText('+30 coins'); await expect(card).not.toContainText('Rare cutlass'); await done(page);
  await page.reload(); await expect.poll(() => P(page, (P) => [P.races.lagoon.wins, P.life.boatwins].join()).catch(() => ''), { timeout: 90_000 }).toBe('2,2'); expect(errors).toEqual([]);
});

test('a foot race: with a full bag, Sal keeps the prize', async ({ browser }) => {
  test.setTimeout(1_200_000); await publish('e2eracefoot', { ...await world('samurai'), time: 720 });
  const { page, errors } = await player(browser, 'Runner'); await page.click('#bIsles'); await page.click('#cNew'); await page.locator('#bCreate').click(); await arrive(page); await seasoned(page);
  await callTrip(page, 'e2eracefoot'); await landed(page, 'Samurai World'); await arrive(page);
  const bag = await P(page, (P) => { const was = P.inv.slice(); P.inv = P.inv.map((k: string | null) => k || 'fruit'); return was; }), card = page.locator('#mRace');
  await D(page, (D) => { D.ME.lockF = D.foes[0]; const f = D.foes[0], m = D.game.me; f.pos.x = m.pos.x + 5; f.pos.z = m.pos.z; });
  await win(page, 'Sakura Village Dash'); await expect(card).toContainText('Speedy Sal is keeping your'); expect(await P(page, (P) => !!P.races.sakura.got)).toBe(false); await done(page);
  await D(page, (D, b) => { D.game.P.inv = b; }, bag); await win(page, 'Sakura Village Dash'); expect(await P(page, (P) => [P.inv.includes('katana'), P.races.sakura.got, P.life.footwins].join())).toBe('true,true,2'); await done(page); expect(errors).toEqual([]);
});
