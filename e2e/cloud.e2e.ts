// Progress kept online: a new phone gets it back, two phones that were both played on ask, and another account gets its own.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { D, player } from './fights';

const coins = (p: Page) => D(p, (D) => D.game.P.coins || 0).catch(() => -1), rev = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem('th_cloud') || '{}').rev || 0).catch(() => 0);
const again = async (p: Page) => { await p.reload(); await expect(p.locator('#bMe')).toBeVisible({ timeout: 60_000 }); };
const earn = (p: Page, n: number) => D(p, (D, n) => { const P = D.game.P; P.metThomas = true; P.coins = n; P.inv[0] = 'katana'; P.chest = [{ k: 'bow' }]; P.pet = { k: 'fox', c: 0, n: 'Biscuit', r: 2, j: 'dig' }; localStorage.setItem('th_player', JSON.stringify(P)); }, n);
const phone = async (b: Browser, s: string) => { const ctx = await b.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)|accounts\.google/, (r) => r.abort()); await page.addInitScript((s) => { localStorage.setItem('th_world', '3'); if (!localStorage.getItem('th_sess')) localStorage.setItem('th_sess', s); }, s); await page.goto('/?debug&plants=0'); await expect(page.locator('#bMe')).toBeVisible({ timeout: 60_000 }); return { ctx, page, errors }; };
const first = async (b: Browser, name: string) => { const A = await player(b, name); await earn(A.page, 321); await again(A.page); await expect.poll(() => rev(A.page)).toBeGreaterThan(0); return { ...A, sess: await A.page.evaluate(() => localStorage.getItem('th_sess')!) }; };

test('Progress follows the account to a new device, and two that were both played on ask', async ({ browser }) => {
  test.setTimeout(400_000); const A = await first(browser, 'Cloudy');
  await A.page.evaluate(async () => { const s = JSON.parse(localStorage.getItem('th_sess')!), r = await (await fetch('/api/island', { method: 'POST', body: JSON.stringify({ name: 'Coral Cove', token: s.token }) })).json(), code = r.data.island_code; // a real one: the server is asked about it
    localStorage.setItem('th_islands', JSON.stringify({ [code]: { code, name: 'Coral Cove', seed: r.data.seed, owner: s.pid, created: 5, items: [] } })); });
  await earn(A.page, 322); await again(A.page); await expect.poll(() => rev(A.page)).toBeGreaterThan(1); await A.page.goto('about:blank'); // one game at a time: two are slow to draw without a graphics card
  const B = await phone(browser, A.sess); await expect.poll(() => coins(B.page), { timeout: 60_000 }).toBe(322);
  expect(await D(B.page, (D) => [D.game.P.inv[0], D.game.P.chest[0].k, D.game.P.pet.n])).toEqual(['katana', 'bow', 'Biscuit']); await expect(B.page.locator('#islesInfo')).toContainText('Coral Cove');
  await B.page.click('#bMe'); await expect(B.page.locator('#cloudSay')).toContainText('saved online'); await B.page.screenshot({ path: 'test-results/cloud-me.png' });
  // both played on: pick one
  const was = await rev(B.page); await earn(B.page, 500); await again(B.page); await expect.poll(() => rev(B.page)).toBeGreaterThan(was); expect(B.errors).toEqual([]); await B.ctx.close();
  await A.page.addInitScript(() => { const P = JSON.parse(localStorage.getItem('th_player') || '{}'); if (P.coins !== 322) return; P.coins = 400; localStorage.setItem('th_player', JSON.stringify(P)); }); await A.page.goto('/?debug&plants=0');
  await expect(A.page.locator('#mClash')).toBeVisible({ timeout: 60_000 }); await expect(A.page.locator('#clHere')).toContainText('400 coins'); await expect(A.page.locator('#clThere')).toContainText('500 coins'); await A.page.waitForTimeout(800); await A.page.screenshot({ path: 'test-results/cloud-ask.png' });
  await A.page.click('#clTake'); await expect.poll(() => coins(A.page).catch(() => 0), { timeout: 60_000 }).toBe(500); await expect(A.page.locator('#mClash')).toBeHidden();
  expect(A.errors).toEqual([]); await A.ctx.close();
});
test('Another account on the same device gets its own progress', async ({ browser }) => {
  test.setTimeout(400_000); const A = await first(browser, 'Cloudy'), sess = A.sess;
  const other = await A.page.evaluate(async () => { const r = await (await fetch('/api/login', { method: 'POST', body: JSON.stringify({ guest_id: 'p_someoneelse', epoch: 3 }) })).json(); return JSON.stringify({ pid: r.data.player_id, token: r.data.token, username: 'Other', google: false }); });
  await earn(A.page, 650); await A.page.evaluate((s) => localStorage.setItem('th_sess', s), other); await A.page.reload(); await expect.poll(() => A.page.evaluate(() => { const g = (window as any).thDebug?.game; return g && g.mode === 'title' && !g.P.coins; }).catch(() => false), { timeout: 60_000 }).toBe(true);
  await A.page.evaluate((s) => localStorage.setItem('th_sess', s), sess); await A.page.reload(); await expect.poll(() => coins(A.page).catch(() => 0), { timeout: 60_000 }).toBe(650);
  expect(A.errors).toEqual([]); await A.ctx.close();
});
