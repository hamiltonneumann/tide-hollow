// Your progress is yours on every island: a save from when each island had a kit of its own is put together once, everything comes
// along to a friend's island, what you earn there comes home, and building permits stay where they're from.
import { test, expect, type Page } from '@playwright/test';
import { D, arrive, player } from './fights';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });
const mine = (p: Page) => D(p, (D) => { const P = D.game.P; return { lv: P.level, coins: P.coins | 0, inv: P.inv.filter(Boolean), hat: P.app.hat, up: P.up, pal: !!P.samPal }; }) as Promise<{ lv: number; coins: number; inv: string[]; hat: string; up: object; pal: boolean }>;
const leave = async (p: Page) => { await p.locator('[data-go="leave"]').first().dispatchEvent('click'); await p.click('#bLeave'); await expect(p.locator('#title')).toBeVisible(); };

test('you keep everything on a friend\'s island, and bring home what you earn there', async ({ browser }) => {
  test.setTimeout(600_000);
  const A = await player(browser, 'Hosty'), B = await player(browser, 'Guesty');
  for (const q of [A, B]) { await q.page.click('#bNew'); await q.page.locator('#bCreate').click(); } await Promise.all([arrive(A.page), arrive(B.page)]);
  const [there, home] = [await D(A.page, (D) => D.game.island.code as string), await D(B.page, (D) => D.game.island.code as string)];
  // B's save as it was before: level 12 at home, and a fresh start on some other friend's island, which is where they were last
  await leave(B.page);
  await B.page.evaluate((home) => {
    const P = (window as any).thDebug.game.P, bag = (...k: string[]) => [...k, ...Array(P.inv.length - k.length).fill(null)], { inv: _, ...rest } = P;
    const main = { ...rest, kits: undefined, level: 12, xp: 7, coins: 500, tr: {}, inv: bag('katana', 'camera', 'pbuild', 'map'), pack: 'big', up: { katana: 2 }, ward: { hat: ['none', 'straw'] }, metThomas: true, gotKit: true, samPal: true };
    localStorage.setItem('th_player', JSON.stringify({ ...P, oneKit: undefined, kitCode: 'ZZZZ-9999', level: 1, xp: 0, coins: 40, inv: bag('cutlass', 'backpack'), pack: null, up: {}, ward: {}, samPal: false, kits: { [home]: main } }));
  }, home);
  await B.page.reload(); await expect(B.page.locator('#bIsles')).toBeVisible({ timeout: 150_000 });
  await B.page.click('#bIsles'); await B.page.click('#cJoin'); await B.page.fill('#iCode', there); await B.page.click('#bGo'); await arrive(B.page);
  // the friend's island: all of it, but not the permit
  const b = await mine(B.page); expect(b).toMatchObject({ lv: 12, coins: 540, up: { katana: 2 }, pal: true }); expect(b.inv.sort()).toEqual(['katana']); expect(await D(B.page, (D) => D.game.P.tools)).toEqual(['camera', 'map']);
  expect(await D(B.page, (D) => D.game.P.chest.filter(Boolean).map((s: any) => s.k).join())).toBe('cutlass');
  await expect(B.page.locator('#hud .pb.me')).toContainText('Lv 11'); await expect.poll(() => D(A.page, (D) => D.game.party.find((p: any) => !p.you)?.level)).toBe(12);
  await B.page.waitForTimeout(3000); await B.page.screenshot({ path: 'test-results/profile-visiting.png' }); await A.page.screenshot({ path: 'test-results/profile-host.png' });
  // earned there, and home again: it's all there, and so is the permit
  await D(B.page, (D) => { D.gainCoins(60); D.game.P.inv[D.game.P.inv.indexOf(null)] = 'spade'; D.game.P.ward.hat.push('crown'); }); await leave(B.page);
  await B.page.click('#bIsles'); await B.page.locator(`#recent [data-code="${home}"]`).click(); await expect(B.page.locator('#hud')).toBeVisible({ timeout: 150_000 });
  const h = await mine(B.page); expect([h.lv, h.coins]).toEqual([12, 600]); expect(h.inv.sort()).toEqual(['katana', 'pbuild', 'spade']); expect(await D(B.page, (D) => D.game.P.ward.hat.includes('crown'))).toBe(true);
  await B.page.waitForTimeout(1500); await B.page.screenshot({ path: 'test-results/profile-home.png' });
  expect(A.errors).toEqual([]); expect(B.errors).toEqual([]);
});
